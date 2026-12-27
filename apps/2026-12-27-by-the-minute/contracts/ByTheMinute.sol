// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Time, sold by the minute. A seller puts up a page with a price. A caller puts in the most they
// will spend, the clock runs, and whichever of them stops it settles it: the minutes go to the
// page's owner and the rest goes back, in the same call.
//
// Who can call what, and what it changes:
// - openPage: anyone. Makes a page of their own and puts them on it as the first who can answer.
// - setPage, setOpen: the page's owner. Asks already made keep the terms they were made on.
// - addPerson: the owner. Someone else who can answer. The money still goes to the owner.
// - removePerson: the owner, or that person for themselves.
// - setKey: someone on the page, for their own key. Callers seal their number to it.
// - ask: anyone but the owner. Puts CASH in. On a walk-in page the clock starts at once.
// - ready: someone on the page, within 15 minutes of the ask.
// - start: the caller, within 15 minutes of ready. The clock starts here and nowhere else.
// - keepOn: the caller, while the clock runs or stands still. Buys no time that isn't used.
// - stop: the caller or someone on the page, at any time. Anyone, once it has been left 15 minutes.
// - stopFor: someone on the page. Ends it for less than the clock says, down to nothing.
// - withdraw: anyone, for CASH that could not be delivered to them.
//
// Nobody can reach money that isn't theirs: no owner of the contract, no fee, and no way to change
// a rule. Only whole minutes count.

interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract ByTheMinute {
    /// Asked: paid in, nobody has answered. Ready: someone will take it. Running: the clock counts, or
    /// stands still at `until`. Over: settled.
    enum State { Asked, Ready, Running, Over }

    struct Terms {
        string name;
        string about;
        uint64 rate; // CASH units for one minute
        uint16 free; // minutes at the start that cost nothing
        uint16 every; // minutes the clock runs before it stands still, unless the caller keeps on
        bool walkIn; // no ready step, and one at a time
    }

    struct Page {
        address owner;
        uint40 at;
        bool open;
        uint32 version;
        uint32 calls;
        uint32 running;
        uint64 mins;
        Terms terms;
    }

    struct Person {
        address who;
        bytes32 key;
        string name;
    }

    struct Ask {
        address caller;
        uint32 page;
        State state;
        uint16 free;
        uint16 every;
        address who; // who said ready
        uint64 rate;
        uint64 limit;
        uint40 at; // asked, then ready
        uint40 startedAt;
        uint40 since; // the clock counts from here
        uint40 until; // and stands still here
        uint40 done; // seconds counted before `since`
        uint40 endedAt;
        uint32 mins;
        uint64 paid;
        address endedBy;
        bytes sealed_;
    }

    uint256 public constant WAIT = 15 minutes;
    uint256 public constant MOST_PEOPLE = 8;
    uint256 public constant MOST_SEALED = 1000;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;

    uint256 public pageCount;
    uint256 public askCount;
    mapping(uint256 => Page) private _pages;
    mapping(uint256 => Person[]) private _people;
    /// page => account => place in the list plus one, so 0 means "not on it".
    mapping(uint256 => mapping(address => uint256)) private _place;
    mapping(uint256 => Ask) private _asks;
    mapping(uint256 => uint256[]) private _asksOf;
    mapping(address => uint256[]) private _asksBy;
    /// Pages an account is on, or was.
    mapping(address => uint256[]) private _pagesOf;
    mapping(uint256 => mapping(address => bool)) private _listed;
    /// CASH that could not be delivered, waiting for its owner.
    mapping(address => uint256) public owed;

    event PageSet(uint256 indexed page, address indexed owner, uint32 version, bool open);
    event PersonAdded(uint256 indexed page, address indexed who);
    event PersonRemoved(uint256 indexed page, address indexed who);
    event KeySet(uint256 indexed page, address indexed who, bytes32 key);
    event Asked(uint256 indexed id, uint256 indexed page, address indexed caller, uint64 limit);
    event Ready(uint256 indexed id, address indexed who);
    event Started(uint256 indexed id, uint40 until);
    event KeptOn(uint256 indexed id, uint40 until, uint64 limit);
    event Over(uint256 indexed id, uint256 indexed page, uint32 mins, uint64 paid, uint64 back, address endedBy);

    error BadWords();
    error BadTerms();
    error NoPage();
    error NoAsk();
    error NotYours();
    error AlreadyThere();
    error Full();
    error PageClosed();
    error Changed();
    error OwnPage();
    error BadAmount();
    error InUse();
    error NotAsked();
    error NotReady();
    error NotRunning();
    error TooLate();
    error TooEarly();
    error UsedUp();
    error AlreadyOver();
    error NoCash();
    error NothingOwed();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ------------------------------------------------------------ the page

    function openPage(Terms calldata terms, string calldata person, bytes32 key) external returns (uint256 id) {
        _check(terms);
        id = ++pageCount;
        Page storage p = _pages[id];
        p.owner = msg.sender;
        p.at = uint40(block.timestamp);
        p.open = true;
        p.version = 1;
        _terms(p.terms, terms);
        emit PageSet(id, msg.sender, 1, true);
        _put(id, msg.sender, person, key);
    }

    function setPage(uint256 id, Terms calldata terms) external {
        Page storage p = _mine(id);
        _check(terms);
        p.version += 1;
        _terms(p.terms, terms);
        emit PageSet(id, msg.sender, p.version, p.open);
    }

    /// A closed page takes no new asks. Those already made go on.
    function setOpen(uint256 id, bool open) external {
        Page storage p = _mine(id);
        p.open = open;
        emit PageSet(id, msg.sender, p.version, open);
    }

    function addPerson(uint256 id, address who, string calldata name, bytes32 key) external {
        _mine(id);
        _put(id, who, name, key);
    }

    function removePerson(uint256 id, address who) external {
        Page storage p = _known(id);
        if (msg.sender != p.owner && msg.sender != who) revert NotYours();
        // Without its owner a page would have nobody to answer for it.
        if (who == p.owner) revert OwnPage();
        uint256 place = _place[id][who];
        if (place == 0) revert NotYours();
        Person[] storage all = _people[id];
        Person storage last = all[all.length - 1];
        if (last.who != who) {
            all[place - 1] = last;
            _place[id][last.who] = place;
        }
        all.pop();
        delete _place[id][who];
        emit PersonRemoved(id, who);
    }

    function setKey(uint256 id, bytes32 key) external {
        uint256 place = _place[id][msg.sender];
        if (place == 0) revert NotYours();
        _people[id][place - 1].key = key;
        emit KeySet(id, msg.sender, key);
    }

    // ------------------------------------------------------------ the caller

    /// `version` is the one the caller read the price at: a page changed since then is refused.
    function ask(uint256 page, uint32 version, uint64 limit, bytes calldata sealed_) external returns (uint256 id) {
        Page storage p = _known(page);
        if (!p.open) revert PageClosed();
        if (p.version != version) revert Changed();
        if (msg.sender == p.owner) revert OwnPage();
        if (limit < p.terms.rate) revert BadAmount();
        if (sealed_.length > MOST_SEALED) revert BadWords();
        bool walkIn = p.terms.walkIn;
        uint256 last = walkIn ? _leftBehind(page, p) : 0;

        id = ++askCount;
        _write(id, page, p, limit, sealed_);
        emit Asked(id, page, msg.sender, limit);
        if (walkIn) _start(id, _asks[id], p);

        _pull(limit);
        // The one before left without stopping the clock: it is settled now, up to where it stood still.
        if (last != 0) _settle(last, type(uint64).max);
    }

    function start(uint256 id) external {
        Ask storage a = _ask(id);
        if (msg.sender != a.caller) revert NotYours();
        if (a.state != State.Ready) revert NotReady();
        if (block.timestamp >= a.at + WAIT) revert TooLate();
        _start(id, a, _pages[a.page]);
    }

    /// Lets the clock run on for `every` minutes from now, and raises the limit by `more`.
    function keepOn(uint256 id, uint64 more) external {
        Ask storage a = _ask(id);
        if (msg.sender != a.caller) revert NotYours();
        if (a.state != State.Running) revert NotRunning();
        a.limit += more; // checked arithmetic: a limit that would not fit reverts
        if (block.timestamp > a.until) {
            a.done += a.until - a.since;
            a.since = uint40(block.timestamp);
            a.until = a.since;
        }
        uint256 end = a.since + _longest(a) - a.done;
        uint256 next = block.timestamp + uint256(a.every) * 60;
        if (next > end) next = end;
        if (next <= a.until && more == 0) {
            if (a.until >= end) revert UsedUp();
            revert TooEarly();
        }
        if (next > a.until) a.until = uint40(next);
        emit KeptOn(id, a.until, a.limit);
        if (more > 0) _pull(more);
    }

    // ------------------------------------------------------------ the seller

    function ready(uint256 id) external {
        Ask storage a = _ask(id);
        if (_place[a.page][msg.sender] == 0) revert NotYours();
        if (a.state != State.Asked) revert NotAsked();
        if (block.timestamp >= a.at + WAIT) revert TooLate();
        a.state = State.Ready;
        a.who = msg.sender;
        a.at = uint40(block.timestamp);
        emit Ready(id, msg.sender);
    }

    /// Ends it for at most this much, whatever the clock says.
    function stopFor(uint256 id, uint64 most) external {
        Ask storage a = _ask(id);
        if (_place[a.page][msg.sender] == 0) revert NotYours();
        _settle(id, most);
    }

    // ------------------------------------------------------------ either, and anyone

    /// Before the clock has started this takes the money back, or says no. After, it settles.
    function stop(uint256 id) external {
        Ask storage a = _ask(id);
        if (msg.sender != a.caller && _place[a.page][msg.sender] == 0) {
            // Nobody has touched it for 15 minutes: anyone can send the money where it belongs.
            uint256 left = a.state == State.Running ? a.until : a.at;
            if (a.state != State.Over && block.timestamp < left + WAIT) revert TooEarly();
        }
        _settle(id, type(uint64).max);
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert TransferFailed();
    }

    // ------------------------------------------------------------ views

    struct PageView {
        uint256 id;
        address owner;
        uint40 at;
        bool open;
        uint32 version;
        uint32 calls; // settled with at least one minute counted
        uint32 running;
        uint64 mins;
        Terms terms;
        Person[] people;
    }

    struct AskView {
        uint256 id;
        uint256 page;
        address caller;
        uint8 state;
        address who;
        uint64 rate;
        uint16 free;
        uint16 every;
        uint64 limit;
        uint40 at;
        uint40 startedAt;
        uint40 since;
        uint40 until;
        uint40 done;
        uint40 endedAt;
        uint32 mins;
        uint64 paid;
        address endedBy;
        bytes sealed_;
    }

    function page(uint256 id) external view returns (PageView memory v) {
        Page storage p = _known(id);
        v.id = id;
        v.owner = p.owner;
        v.at = p.at;
        v.open = p.open;
        v.version = p.version;
        v.calls = p.calls;
        v.running = p.running;
        v.mins = p.mins;
        v.terms = p.terms;
        v.people = _people[id];
    }

    function asks(uint256[] calldata ids) external view returns (AskView[] memory list) {
        list = new AskView[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) list[i] = _show(ids[i]);
    }

    /// What the clock says at this block: whole minutes, and what they cost.
    function clock(uint256 id) external view returns (uint32 mins, uint64 cost) {
        Ask storage a = _ask(id);
        if (a.state == State.Over) return (a.mins, a.paid);
        return _count(a);
    }

    /// Asks made on a page, newest first.
    function asksOf(uint256 id, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_asksOf[id], skip, max);
    }

    /// Asks an account made, newest first.
    function asksBy(address who, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_asksBy[who], skip, max);
    }

    /// Pages an account can answer, or once could, newest first.
    function pagesOf(address who, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_pagesOf[who], skip, max);
    }

    // ------------------------------------------------------------ inside

    function _known(uint256 id) private view returns (Page storage p) {
        p = _pages[id];
        if (p.owner == address(0)) revert NoPage();
    }

    function _mine(uint256 id) private view returns (Page storage p) {
        p = _known(id);
        if (p.owner != msg.sender) revert NotYours();
    }

    function _ask(uint256 id) private view returns (Ask storage a) {
        a = _asks[id];
        if (a.caller == address(0)) revert NoAsk();
    }

    function _check(Terms calldata t) private pure {
        if (!_fits(t.name, 1, 40) || !_fits(t.about, 0, 80)) revert BadWords();
        if (t.rate == 0 || t.free > 60 || t.every < 5 || t.every > 120) revert BadTerms();
    }

    function _terms(Terms storage to, Terms calldata t) private {
        to.name = t.name;
        to.about = t.about;
        to.rate = t.rate;
        to.free = t.free;
        to.every = t.every;
        to.walkIn = t.walkIn;
    }

    function _put(uint256 id, address who, string calldata name, bytes32 key) private {
        if (!_fits(name, 0, 24)) revert BadWords();
        if (who == address(0) || _place[id][who] != 0) revert AlreadyThere();
        Person[] storage all = _people[id];
        if (all.length >= MOST_PEOPLE) revert Full();
        Person storage n = all.push();
        n.who = who;
        n.name = name;
        n.key = key;
        _place[id][who] = all.length;
        if (!_listed[id][who]) {
            _listed[id][who] = true;
            _pagesOf[who].push(id);
        }
        emit PersonAdded(id, who);
    }

    /// The ask still running on a walk-in page, when it was left standing for 15 minutes. 0 for none.
    function _leftBehind(uint256 id, Page storage p) private view returns (uint256 last) {
        if (p.running == 0) return 0;
        uint256[] storage all = _asksOf[id];
        // The one before may have been asked for while this page still took calls.
        for (uint256 i = all.length; i > 0 && all.length - i < 8; i--) {
            Ask storage a = _asks[all[i - 1]];
            if (a.state != State.Running) continue;
            if (block.timestamp < a.until + WAIT) revert InUse();
            return all[i - 1];
        }
        revert InUse();
    }

    function _write(uint256 id, uint256 page_, Page storage p, uint64 limit, bytes calldata sealed_) private {
        Ask storage a = _asks[id];
        a.caller = msg.sender;
        a.page = uint32(page_);
        a.rate = p.terms.rate;
        a.free = p.terms.free;
        a.every = p.terms.every;
        a.limit = limit;
        a.at = uint40(block.timestamp);
        a.sealed_ = sealed_;
        _asksOf[page_].push(id);
        _asksBy[msg.sender].push(id);
    }

    /// The first stretch holds the free minutes and `every` more.
    function _start(uint256 id, Ask storage a, Page storage p) private {
        uint256 first = (uint256(a.free) + a.every) * 60;
        uint256 longest = _longest(a);
        a.state = State.Running;
        a.startedAt = uint40(block.timestamp);
        a.since = uint40(block.timestamp);
        a.until = uint40(block.timestamp + (first < longest ? first : longest));
        p.running += 1;
        emit Started(id, a.until);
    }

    /// Seconds the money lasts: the free minutes, and those the limit pays for.
    function _longest(Ask storage a) private view returns (uint256) {
        uint256 minutes_ = uint256(a.free) + a.limit / a.rate;
        // Ten years. It only keeps the sum inside the clock's numbers.
        return minutes_ > 5_256_000 ? 315_360_000 : minutes_ * 60;
    }

    function _count(Ask storage a) private view returns (uint32 mins, uint64 cost) {
        if (a.state != State.Running) return (0, 0);
        uint256 end = block.timestamp < a.until ? block.timestamp : a.until;
        uint256 whole = (uint256(a.done) + end - a.since) / 60;
        uint256 due = whole > a.free ? (whole - a.free) * a.rate : 0;
        return (uint32(whole), due > a.limit ? a.limit : uint64(due));
    }

    /// Everything is written down before any CASH moves.
    function _settle(uint256 id, uint64 most) private {
        Ask storage a = _asks[id];
        if (a.state == State.Over) revert AlreadyOver();
        Page storage p = _pages[a.page];
        (uint32 mins, uint64 cost) = _count(a);
        if (cost > most) cost = most;
        if (a.state == State.Running) p.running -= 1;
        if (mins > 0) {
            p.calls += 1;
            p.mins += mins;
        }
        a.state = State.Over;
        a.mins = mins;
        a.paid = cost;
        a.endedAt = uint40(block.timestamp);
        a.endedBy = msg.sender;
        delete a.sealed_;
        uint64 back = a.limit - cost;
        emit Over(id, a.page, mins, cost, back, msg.sender);
        _pay(p.owner, cost);
        _pay(a.caller, back);
    }

    function _show(uint256 id) private view returns (AskView memory v) {
        Ask storage a = _ask(id);
        v.id = id;
        v.page = a.page;
        v.caller = a.caller;
        v.state = uint8(a.state);
        v.who = a.who;
        v.rate = a.rate;
        v.free = a.free;
        v.every = a.every;
        v.limit = a.limit;
        _showClock(a, v);
    }

    function _showClock(Ask storage a, AskView memory v) private view {
        v.at = a.at;
        v.startedAt = a.startedAt;
        v.since = a.since;
        v.until = a.until;
        v.done = a.done;
        v.endedAt = a.endedAt;
        v.mins = a.mins;
        v.paid = a.paid;
        v.endedBy = a.endedBy;
        v.sealed_ = a.sealed_;
    }

    function _fits(string calldata text, uint256 min, uint256 max) private pure returns (bool) {
        return bytes(text).length >= min && bytes(text).length <= max;
    }

    function _newest(uint256[] storage list, uint256 skip, uint256 max) private view returns (uint256[] memory some) {
        uint256 n = skip >= list.length ? 0 : list.length - skip;
        if (n > max) n = max;
        some = new uint256[](n);
        for (uint256 i = 0; i < n; i++) some[i] = list[list.length - 1 - skip - i];
    }

    function _pull(uint256 amount) private {
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
    }

    /// One account that can't receive must not hold up the other, so its CASH waits here instead.
    function _pay(address to, uint256 amount) private {
        if (amount == 0) return;
        if (!_call(abi.encodeCall(ICash.transfer, (to, amount)))) owed[to] += amount;
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory ret) = address(cash).call(data);
        return ok && ret.length == 32 && abi.decode(ret, (uint256)) == 1;
    }
}
