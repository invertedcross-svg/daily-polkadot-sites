// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// A piano bar's requests. Guests put money on a song. It goes to the player when they play it, and
// back to the guests when they don't.
//
// Who can call what, and what it changes:
// - open: a player, with the songs they can play. Starts a night of their own. One at a time.
// - addSong: a player, to add one more title to their own list, also while a night is open.
// - back: anyone but the player, while the night is open. Puts money on one song, or more on the same.
// - takeOff: a guest, for their own money only: any time before the player starts the song, and again
//   once the night is over or the song turned out not to have been played.
// - start: the player. From here the money on that song can't be taken off, and it is theirs in 10 minutes.
// - notPlayed: a guest with money on a started song, in those 10 minutes. When more than half the money
//   says so, all of it goes back, and the accounts that said so can't put money down again that night.
// - close: the player. Ends the night early.
// - settle: anyone. Pays the player for songs whose 10 minutes are over and, once the night is over, sends
//   the money on unplayed songs back in the same call. So the player who collects also pays everyone back.
// - withdraw: anyone, for CASH that could not be delivered to them.
//
// Nobody can reach money that isn't theirs: no owner, no fee, and no way to change a rule.

interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract AnyRequests {
    /// Waiting: money on it, not played. Started: played, the 10 minutes run. Paid: the player has it.
    /// Returned: the guests said it wasn't played.
    enum State { Waiting, Started, Paid, Returned }

    struct Night {
        address player;
        uint40 openedAt;
        uint40 closesAt;
        uint32 book;
        uint16 undone;
        string name;
        string place;
    }

    /// The money on one song. A song that was played can be asked for again: that is a new pile.
    struct Pile {
        uint16 song;
        State state;
        uint16 sent;
        uint40 at;
        uint40 startedAt;
        uint64 total;
        uint64 against;
    }

    struct Pledge {
        address who;
        uint64 amount;
        bool against;
        bool returned;
        string name;
    }

    uint256 public constant WINDOW = 10 minutes;
    uint256 public constant LONGEST = 12 hours;
    uint256 public constant MOST_GUESTS = 40;
    uint256 public constant MOST_PILES = 120;
    uint256 public constant MOST_SONGS = 200;
    uint256 public constant BOOK_BYTES = 4000;
    /// How many guests one call pays back.
    uint256 public constant AT_ONCE = 8;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;

    uint256 public nightCount;
    mapping(uint256 => Night) private _nights;
    mapping(uint256 => Pile[]) private _piles;
    mapping(uint256 => mapping(uint256 => Pledge[])) private _pledges;
    /// night => pile => account => place in the list plus one, so 0 means "no money on it".
    mapping(uint256 => mapping(uint256 => mapping(address => uint256))) private _place;
    /// night => song => the pile that is waiting for it, plus one.
    mapping(uint256 => mapping(uint256 => uint256)) private _waiting;
    mapping(address => uint256[]) private _played;
    mapping(address => uint256[]) private _backed;
    mapping(uint256 => mapping(address => bool)) private _seen;

    /// Song titles, one to a line. A night keeps the list it opened with, and songs are only ever added.
    string[] private _books;
    uint16[] private _counts;
    /// A player's list, plus one. 0 before the first.
    mapping(address => uint256) public bookOf;

    /// night => account that undid a payment there.
    mapping(uint256 => mapping(address => bool)) public out;
    /// CASH that could not be delivered, waiting for its owner.
    mapping(address => uint256) public owed;

    event BookSet(address indexed player, uint256 book, uint16 songs);
    event SongAdded(address indexed player, uint256 book, uint16 song);
    event Opened(uint256 indexed id, address indexed player, uint40 closesAt);
    event Backed(uint256 indexed id, uint256 indexed pile, address indexed who, uint64 amount, uint64 total);
    event TakenOff(uint256 indexed id, uint256 indexed pile, address indexed who, uint64 amount);
    event Started(uint256 indexed id, uint256 indexed pile, uint16 song, uint64 total);
    event SaidNotPlayed(uint256 indexed id, uint256 indexed pile, address indexed who, bool undone);
    event Closed(uint256 indexed id);
    event Collected(uint256 indexed id, uint256 indexed pile, uint64 total);
    event GivenBack(uint256 indexed id, uint256 indexed pile, uint16 upTo);

    error BadWords();
    error BadTimes();
    error BadSongs();
    error BadAmount();
    error NoList();
    error NoNight();
    error NoSong();
    error NotYours();
    error OwnNight();
    error StillOpen();
    error NightOver();
    error AlreadyStarted();
    error NothingThere();
    error NotStarted();
    error SaidSo();
    error TooLate();
    error TooEarly();
    error OutTonight();
    error Full();
    error NoCash();
    error NothingOwed();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ------------------------------------------------------------ the player

    /// One more title at the end of the list, also while a night is open.
    function addSong(string calldata title) external {
        uint256 book = bookOf[msg.sender];
        if (book == 0) revert NoList();
        if (_songsIn(title) != 1) revert BadSongs();
        string memory all = string.concat(_books[book - 1], "\n", title);
        if (bytes(all).length > BOOK_BYTES || _counts[book - 1] >= MOST_SONGS) revert BadSongs();
        _books[book - 1] = all;
        uint16 song = _counts[book - 1]++;
        emit SongAdded(msg.sender, book, song);
    }

    /// Opens a night with these songs, one title to a line, or with the player's last list when there are none.
    function open(string calldata name, string calldata place, uint40 closesAt, string calldata titles)
        external
        returns (uint256 id)
    {
        if (!_fits(name, 1, 24) || !_fits(place, 1, 40)) revert BadWords();
        if (bytes(titles).length > 0) _setBook(titles);
        if (bookOf[msg.sender] == 0) revert NoList();
        if (closesAt <= block.timestamp || closesAt > block.timestamp + LONGEST) revert BadTimes();
        uint256[] storage mine = _played[msg.sender];
        if (mine.length > 0 && block.timestamp < _nights[mine[mine.length - 1]].closesAt) revert StillOpen();
        id = ++nightCount;
        mine.push(id);
        _write(id, name, place, closesAt);
        emit Opened(id, msg.sender, closesAt);
    }

    function _write(uint256 id, string calldata name, string calldata place, uint40 closesAt) private {
        Night storage n = _nights[id];
        n.player = msg.sender;
        n.openedAt = uint40(block.timestamp);
        n.closesAt = closesAt;
        n.book = uint32(bookOf[msg.sender]);
        n.name = name;
        n.place = place;
    }

    function start(uint256 id, uint256 pile) external {
        Night storage n = _mine(id);
        Pile storage p = _pile(id, pile);
        if (block.timestamp >= n.closesAt) revert NightOver();
        if (p.state != State.Waiting) revert AlreadyStarted();
        if (p.total == 0) revert NothingThere();
        p.state = State.Started;
        p.startedAt = uint40(block.timestamp);
        delete _waiting[id][p.song];
        emit Started(id, pile, p.song, p.total);
    }

    function close(uint256 id) external {
        Night storage n = _mine(id);
        if (block.timestamp >= n.closesAt) revert NightOver();
        n.closesAt = uint40(block.timestamp);
        emit Closed(id);
    }

    // ------------------------------------------------------------ a guest

    function back(uint256 id, uint16 song, uint64 amount, string calldata name) external {
        Night storage n = _known(id);
        if (block.timestamp >= n.closesAt) revert NightOver();
        if (msg.sender == n.player) revert OwnNight();
        if (out[id][msg.sender]) revert OutTonight();
        if (song >= _counts[n.book - 1]) revert NoSong();
        if (amount == 0) revert BadAmount();
        if (!_fits(name, 0, 24)) revert BadWords();
        _add(id, _pileFor(id, song), amount, name);
        if (!_seen[id][msg.sender]) {
            _seen[id][msg.sender] = true;
            _backed[msg.sender].push(id);
        }
        _pull(amount);
    }

    function takeOff(uint256 id, uint256 pile) external {
        Night storage n = _known(id);
        Pile storage p = _pile(id, pile);
        Pledge storage g = _own(id, pile);
        uint64 amount = g.amount;
        if (p.state == State.Waiting && block.timestamp < n.closesAt) {
            g.amount = 0;
            p.total -= amount;
        } else if (p.state == State.Waiting || p.state == State.Returned) {
            g.returned = true;
        } else {
            revert AlreadyStarted();
        }
        emit TakenOff(id, pile, msg.sender, amount);
        _pay(msg.sender, amount);
    }

    function notPlayed(uint256 id, uint256 pile) external {
        Night storage n = _known(id);
        Pile storage p = _pile(id, pile);
        Pledge storage g = _own(id, pile);
        if (p.state == State.Waiting) revert NotStarted();
        if (p.state != State.Started || block.timestamp >= p.startedAt + WINDOW) revert TooLate();
        if (g.against) revert SaidSo();
        g.against = true;
        p.against += g.amount;
        bool undone = uint256(p.against) * 2 > p.total;
        emit SaidNotPlayed(id, pile, msg.sender, undone);
        if (!undone) return;
        p.state = State.Returned;
        n.undone += 1;
        Pledge[] storage all = _pledges[id][pile];
        for (uint256 i = 0; i < all.length; i++) if (all[i].against) out[id][all[i].who] = true;
        g.returned = true;
        _pay(msg.sender, g.amount);
        _sendBack(id, pile, p);
    }

    // ------------------------------------------------------------ anyone

    /// Pays the player for these played songs, and sends the money on these unplayed ones back, in one go:
    /// the next few guests of each, oldest first. A song in the wrong place stops the whole call.
    function settle(uint256 id, uint16[] calldata played, uint16[] calldata unplayed) external {
        Night storage n = _known(id);
        if (played.length + unplayed.length == 0) revert NothingThere();
        uint256 sum = 0;
        for (uint256 i = 0; i < played.length; i++) {
            Pile storage p = _pile(id, played[i]);
            if (p.state != State.Started) revert NotStarted();
            if (block.timestamp < p.startedAt + WINDOW) revert TooEarly();
            p.state = State.Paid;
            sum += p.total;
            emit Collected(id, played[i], p.total);
        }
        _pay(n.player, sum);
        for (uint256 i = 0; i < unplayed.length; i++) _giveBack(id, unplayed[i], n.closesAt);
    }

    function _giveBack(uint256 id, uint256 pile, uint256 closesAt) private {
        Pile storage p = _pile(id, pile);
        if (p.state == State.Started || p.state == State.Paid) revert AlreadyStarted();
        if (p.state == State.Waiting && block.timestamp < closesAt) revert TooEarly();
        if (p.sent >= _pledges[id][pile].length) revert NothingThere();
        _sendBack(id, pile, p);
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert TransferFailed();
    }

    // ------------------------------------------------------------ views

    struct NightView {
        uint256 id;
        address player;
        string name;
        string place;
        uint40 openedAt;
        uint40 closesAt;
        uint32 book;
        uint16 undone;
        uint16 piles;
    }

    struct PileView {
        uint16 song;
        uint8 state;
        uint16 guests;
        uint16 sent;
        uint40 at;
        uint40 startedAt;
        uint64 total;
        uint64 against;
    }

    function night(uint256 id) external view returns (NightView memory v) {
        Night storage n = _known(id);
        v.id = id;
        v.player = n.player;
        v.name = n.name;
        v.place = n.place;
        v.openedAt = n.openedAt;
        v.closesAt = n.closesAt;
        v.book = n.book;
        v.undone = n.undone;
        v.piles = uint16(_piles[id].length);
    }

    /// The songs with money on them, in the order they were first asked for.
    function piles(uint256 id, uint256 from, uint256 max) external view returns (PileView[] memory list) {
        Pile[] storage all = _piles[id];
        uint256 n = _span(all.length, from, max);
        list = new PileView[](n);
        for (uint256 i = 0; i < n; i++) list[i] = _show(all[from + i], _pledges[id][from + i].length);
    }

    function _show(Pile storage p, uint256 guests) private view returns (PileView memory v) {
        v.song = p.song;
        v.state = uint8(p.state);
        v.guests = uint16(guests);
        v.sent = p.sent;
        v.at = p.at;
        v.startedAt = p.startedAt;
        v.total = p.total;
        v.against = p.against;
    }

    /// One account's money on each of these songs, in the same order as piles(). Amount 0 where it has none.
    function held(uint256 id, address who, uint256 from, uint256 max) external view returns (Pledge[] memory list) {
        uint256 n = _span(_piles[id].length, from, max);
        list = new Pledge[](n);
        for (uint256 i = 0; i < n; i++) {
            uint256 place = _place[id][from + i][who];
            if (place != 0) list[i] = _pledges[id][from + i][place - 1];
        }
    }

    /// Who put how much on one song, in the order they came.
    function pledges(uint256 id, uint256 pile, uint256 from, uint256 max) external view returns (Pledge[] memory list) {
        Pledge[] storage all = _pledges[id][pile];
        uint256 n = _span(all.length, from, max);
        list = new Pledge[](n);
        for (uint256 i = 0; i < n; i++) list[i] = all[from + i];
    }

    /// Titles, one to a line, in the order the song numbers follow.
    function songs(uint256 book) external view returns (string memory) {
        if (book == 0 || book > _books.length) revert NoList();
        return _books[book - 1];
    }

    /// Nights a player opened, newest first.
    function nightsOf(address player, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_played[player], skip, max);
    }

    /// Nights an account put money down in, newest first.
    function backedIn(address who, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_backed[who], skip, max);
    }

    // ------------------------------------------------------------ inside

    function _known(uint256 id) private view returns (Night storage n) {
        n = _nights[id];
        if (n.player == address(0)) revert NoNight();
    }

    function _mine(uint256 id) private view returns (Night storage n) {
        n = _known(id);
        if (n.player != msg.sender) revert NotYours();
    }

    function _pile(uint256 id, uint256 pile) private view returns (Pile storage) {
        if (pile >= _piles[id].length) revert NoSong();
        return _piles[id][pile];
    }

    /// The caller's own money on a song, as long as it is still there.
    function _own(uint256 id, uint256 pile) private view returns (Pledge storage g) {
        uint256 place = _place[id][pile][msg.sender];
        if (place == 0) revert NothingThere();
        g = _pledges[id][pile][place - 1];
        if (g.amount == 0 || g.returned) revert NothingThere();
    }

    /// The pile waiting for this song, or a new one.
    function _pileFor(uint256 id, uint16 song) private returns (uint256 pile) {
        uint256 at = _waiting[id][song];
        if (at != 0) return at - 1;
        pile = _piles[id].length;
        if (pile >= MOST_PILES) revert Full();
        _piles[id].push().song = song;
        _waiting[id][song] = pile + 1;
    }

    function _add(uint256 id, uint256 pile, uint64 amount, string calldata name) private {
        Pledge[] storage all = _pledges[id][pile];
        uint256 place = _place[id][pile][msg.sender];
        if (place == 0) {
            if (all.length >= MOST_GUESTS) revert Full();
            Pledge storage g = all.push();
            g.who = msg.sender;
            g.amount = amount;
            g.name = name;
            _place[id][pile][msg.sender] = all.length;
        } else {
            Pledge storage g = all[place - 1];
            g.amount += amount;
            g.name = name;
        }
        Pile storage p = _piles[id][pile];
        // checked arithmetic: a total that would not fit reverts
        p.total += amount;
        p.at = uint40(block.timestamp);
        emit Backed(id, pile, msg.sender, amount, p.total);
    }

    function _sendBack(uint256 id, uint256 pile, Pile storage p) private {
        Pledge[] storage all = _pledges[id][pile];
        uint256 end = p.sent + AT_ONCE > all.length ? all.length : p.sent + AT_ONCE;
        uint256 i = p.sent;
        p.sent = uint16(end);
        for (; i < end; i++) {
            Pledge storage g = all[i];
            if (g.returned || g.amount == 0) continue;
            g.returned = true;
            _pay(g.who, g.amount);
        }
        emit GivenBack(id, pile, uint16(end));
    }

    /// A new list. A night that is already open keeps its own.
    function _setBook(string calldata titles) private {
        uint16 count = _songsIn(titles);
        _books.push(titles);
        _counts.push(count);
        bookOf[msg.sender] = _books.length;
        emit BookSet(msg.sender, _books.length, count);
    }

    /// How many titles there are. Each has 1 to 48 bytes, and none is empty.
    function _songsIn(string calldata titles) private pure returns (uint16 count) {
        bytes calldata b = bytes(titles);
        if (b.length == 0 || b.length > BOOK_BYTES) revert BadSongs();
        uint256 long = 0;
        for (uint256 i = 0; i < b.length; i++) {
            if (b[i] == "\n") {
                if (long == 0) revert BadSongs();
                count++;
                long = 0;
            } else if (++long > 48) {
                revert BadSongs();
            }
        }
        if (long == 0 || ++count > MOST_SONGS) revert BadSongs();
    }

    function _fits(string calldata text, uint256 min, uint256 max) private pure returns (bool) {
        return bytes(text).length >= min && bytes(text).length <= max;
    }

    function _span(uint256 length, uint256 from, uint256 max) private pure returns (uint256 n) {
        n = from >= length ? 0 : length - from;
        if (n > max) n = max;
    }

    function _newest(uint256[] storage list, uint256 skip, uint256 max) private view returns (uint256[] memory some) {
        uint256 n = _span(list.length, skip, max);
        some = new uint256[](n);
        for (uint256 i = 0; i < n; i++) some[i] = list[list.length - 1 - skip - i];
    }

    function _pull(uint256 amount) private {
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
    }

    /// One account that can't receive must not hold up the others, so its CASH waits here instead.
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
