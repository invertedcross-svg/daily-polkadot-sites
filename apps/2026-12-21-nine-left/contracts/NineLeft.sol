// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Packs of classes, paid in advance and earned one at a time.
//
// A student pays for the whole pack, and the money waits here. "I'm here" at a class pays the teacher
// for that one class. What has not been taken stays the student's: it comes back at the pack's price
// when the teacher stops or teaches nobody for three weeks, and at the one-class price when the
// student leaves or lets the pack run out.
//
// Who can call what:
//   start, terms     a teacher, about their own classes. New terms count for new packs only.
//   add, callOff     the teacher, for classes that have not begun.
//   away             the teacher, before the time away begins: at most 35 days, 60 days apart.
//   stop             the teacher. Every pack can then be taken back at its own price.
//   buy              anyone, one open pack per teacher.
//   here             the pack's owner, from 30 minutes before a class until it ends.
//   walkIn           anyone, for one class. The money goes straight to the teacher.
//   takeBack         the pack's owner at any time. Anyone, for the owner, once the pack has run out
//                    or the teacher has stopped.
// Nobody else can move anything, and nobody has special powers.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract NineLeft {
    uint64 public constant DOOR = 30 minutes;
    uint64 public constant QUIET = 21 days;
    uint64 public constant LASTS = 140 days;
    uint64 public constant AWAY_MAX = 35 days;
    uint64 public constant AWAY_GAP = 60 days;

    struct Terms {
        uint8 count; // classes in a pack
        uint16 mats; // people a class fits
        uint128 price; // CASH units for the pack
        uint128 single; // CASH units for one class
    }

    struct Teacher {
        address who;
        Terms terms;
        string name;
        string what;
        string place;
        string zone; // IANA time zone, for showing times
        uint64 lastTaught; // start of the last class somebody came to
        uint64 awayFrom;
        uint64 awayTo;
        uint64 awayAll; // seconds of time away so far, all of it
        uint64 stoppedAt;
        uint32 open; // packs open
        uint128 aside; // CASH held for classes not taught yet
        uint128 earned; // CASH paid out for classes and closings
    }

    struct Class {
        uint32 teacher;
        uint64 start;
        uint16 minutes_;
        uint16 mats;
        uint16 came;
        bool off;
        uint128 paid;
    }

    struct Pack {
        uint32 teacher;
        address who;
        string name;
        uint8 count;
        uint8 taken;
        uint8 state; // 1 open, 2 used up, 3 taken back
        uint64 boughtAt;
        uint64 awayBefore; // the teacher's time away that was over when it was bought
        uint128 price;
        uint128 single;
        uint128 back; // what came back when it closed
    }

    struct Guest {
        address who;
        string name;
        uint64 at;
        uint32 pack; // 0 for a single class
    }

    ICash public immutable cash;
    Teacher[] private _teachers; // ids start at 1
    Class[] private _classes;
    Pack[] private _packs;
    mapping(address => uint32) public teacherOf;
    mapping(uint32 => uint32[]) private _classesOf;
    mapping(uint32 => uint32[]) private _packsWith;
    mapping(address => uint32[]) private _packsBy;
    mapping(uint32 => mapping(address => uint32)) public openPack; // teacher, student: 0 when none
    mapping(uint32 => Guest[]) private _guests;
    mapping(uint32 => mapping(address => bool)) public isIn;

    event Started(uint32 indexed teacher, address indexed who);
    event TermsSet(uint32 indexed teacher, uint8 count, uint128 price, uint128 single);
    event Added(uint32 indexed teacher, uint32 first, uint256 howMany);
    event CalledOff(uint32 indexed class);
    event Away(uint32 indexed teacher, uint64 from, uint64 to);
    event Stopped(uint32 indexed teacher);
    event Bought(uint32 indexed pack, uint32 indexed teacher, address indexed who, uint128 price);
    event Here(uint32 indexed class, address indexed who, uint32 pack, uint128 paid, uint8 left);
    event TakenBack(uint32 indexed pack, address indexed who, uint128 back, uint128 toTeacher, bool full);

    error AlreadyTeaching();
    error NotTeaching();
    error BadTerms();
    error BadText();
    error BadTime();
    error TooSoon();
    error HasStopped();
    error NoSuchTeacher();
    error NoSuchClass();
    error NoSuchPack();
    error NotYours();
    error TermsChanged();
    error AlreadyOpen();
    error NoPack();
    error PackEnded();
    error ClassOff();
    error DoorShut();
    error AlreadyIn();
    error Full();
    error Closed();
    error NoCash();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
        _teachers.push();
        _classes.push();
        _packs.push();
    }

    // ------------------------------------------------------------ the teacher

    /// Opens a teacher's page. One at a time per account; after stop() a new one can begin.
    function start(string calldata name, string calldata what, string calldata place, string calldata zone, Terms calldata terms_) external returns (uint32 id) {
        uint32 old = teacherOf[msg.sender];
        if (old != 0 && _teachers[old].stoppedAt == 0) revert AlreadyTeaching();
        _text(name, 40);
        _text(what, 40);
        _text(place, 60);
        _text(zone, 40);
        _check(terms_);
        id = uint32(_teachers.length);
        Teacher storage t = _teachers.push();
        t.who = msg.sender;
        t.name = name;
        t.what = what;
        t.place = place;
        t.zone = zone;
        t.terms = terms_;
        teacherOf[msg.sender] = id;
        emit Started(id, msg.sender);
    }

    /// New terms, for packs bought from now on.
    function terms(Terms calldata terms_) external {
        (uint32 id, Teacher storage t) = _mine();
        _check(terms_);
        t.terms = terms_;
        emit TermsSet(id, terms_.count, terms_.price, terms_.single);
    }

    /// Adds up to 30 classes of the same length.
    function add(uint64[] calldata starts, uint16 minutes_) external {
        (uint32 id, Teacher storage t) = _mine();
        if (starts.length == 0 || starts.length > 30 || minutes_ < 10 || minutes_ > 600) revert BadTime();
        uint32 first = uint32(_classes.length);
        for (uint256 i; i < starts.length; ++i) {
            if (starts[i] <= block.timestamp || starts[i] > block.timestamp + 366 days) revert BadTime();
            _classesOf[id].push(uint32(_classes.length));
            Class storage c = _classes.push();
            c.teacher = id;
            c.start = starts[i];
            c.minutes_ = minutes_;
            c.mats = t.terms.mats;
        }
        emit Added(id, first, starts.length);
    }

    /// Calls off a class nobody has come to yet.
    function callOff(uint32 class_) external {
        (uint32 id,) = _mine();
        Class storage c = _class(class_);
        if (c.teacher != id) revert NotYours();
        if (c.came != 0 || c.off) revert Closed();
        c.off = true;
        emit CalledOff(class_);
    }

    /// Time away, said before it begins. It adds its days to every pack. The next one may replace it
    /// until it begins, and otherwise starts 60 days or more after it ends.
    function away(uint64 from, uint64 to) external {
        (uint32 id, Teacher storage t) = _mine();
        if (from <= block.timestamp || to <= from || to - from > AWAY_MAX || from > block.timestamp + 180 days) revert BadTime();
        if (t.awayFrom > block.timestamp) {
            t.awayAll -= t.awayTo - t.awayFrom; // not begun: this one takes its place
        } else if (t.awayTo != 0 && from < t.awayTo + AWAY_GAP) {
            revert TooSoon();
        }
        t.awayFrom = from;
        t.awayTo = to;
        t.awayAll += to - from;
        emit Away(id, from, to);
    }

    /// Ends the page for good. Every open pack can be taken back at the price it was bought at.
    function stop() external {
        (uint32 id, Teacher storage t) = _mine();
        t.stoppedAt = uint64(block.timestamp);
        emit Stopped(id);
    }

    // ------------------------------------------------------------ the student

    /// Buys a pack. `count` and `price` are what the student saw: if they changed, nothing happens.
    function buy(uint32 teacher_, string calldata name, uint8 count, uint128 price) external returns (uint32 id) {
        Teacher storage t = _running(teacher_);
        _text(name, 24);
        if (t.terms.count != count || t.terms.price != price) revert TermsChanged();
        if (openPack[teacher_][msg.sender] != 0) revert AlreadyOpen();
        id = uint32(_packs.length);
        Pack storage p = _packs.push();
        p.teacher = teacher_;
        p.who = msg.sender;
        p.name = name;
        p.count = count;
        p.state = 1;
        p.boughtAt = uint64(block.timestamp);
        // Time away that is still to come adds to this pack too.
        p.awayBefore = t.awayAll - (t.awayTo > block.timestamp ? t.awayTo - (t.awayFrom > block.timestamp ? t.awayFrom : uint64(block.timestamp)) : 0);
        p.price = price;
        p.single = t.terms.single;
        openPack[teacher_][msg.sender] = id;
        _packsWith[teacher_].push(id);
        _packsBy[msg.sender].push(id);
        t.open += 1;
        t.aside += price;
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), price)))) revert NoCash();
        if (cash.balanceOf(address(this)) != before + price) revert NoCash();
        emit Bought(id, teacher_, msg.sender, price);
    }

    /// "I'm here": one class from the sender's pack, paid to the teacher now.
    function here(uint32 class_) external {
        Class storage c = _class(class_);
        uint32 id = openPack[c.teacher][msg.sender];
        if (id == 0) revert NoPack();
        Pack storage p = _packs[id];
        if (block.timestamp >= _ends(p)) revert PackEnded();
        _enter(class_, c, p.name, id);
        Teacher storage t = _teachers[c.teacher];
        uint128 part = _due(p, p.taken + 1) - _due(p, p.taken);
        p.taken += 1;
        t.aside -= part;
        t.earned += part;
        c.paid += part;
        if (p.taken == p.count) _close(p, t, 2);
        if (!_call(abi.encodeCall(ICash.transfer, (t.who, part)))) revert TransferFailed();
        emit Here(class_, msg.sender, id, part, p.count - p.taken);
    }

    /// One class without a pack, paid straight to the teacher.
    function walkIn(uint32 class_, string calldata name, uint128 single) external {
        Class storage c = _class(class_);
        Teacher storage t = _teachers[c.teacher];
        _text(name, 24);
        if (t.terms.single != single) revert TermsChanged();
        _enter(class_, c, name, 0);
        t.earned += single;
        c.paid += single;
        uint256 before = cash.balanceOf(t.who);
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, t.who, single)))) revert NoCash();
        if (t.who != msg.sender && cash.balanceOf(t.who) != before + single) revert NoCash();
        emit Here(class_, msg.sender, 0, single, 0);
    }

    /// Closes a pack and sends back what is left of it. quote() says how much.
    function takeBack(uint32 pack_) external {
        Pack storage p = _pack(pack_);
        Teacher storage t = _teachers[p.teacher];
        if (p.state != 1) revert Closed();
        if (msg.sender != p.who && t.stoppedAt == 0 && block.timestamp < _ends(p)) revert NotYours();
        (uint128 back, uint128 toTeacher, bool full) = _quote(p, t);
        p.back = back;
        t.aside -= back + toTeacher;
        t.earned += toTeacher;
        _close(p, t, 3);
        if (back != 0 && !_call(abi.encodeCall(ICash.transfer, (p.who, back)))) revert TransferFailed();
        if (toTeacher != 0 && !_call(abi.encodeCall(ICash.transfer, (t.who, toTeacher)))) revert TransferFailed();
        emit TakenBack(pack_, p.who, back, toTeacher, full);
    }

    // ------------------------------------------------------------ views

    function teacherCount() external view returns (uint256) {
        return _teachers.length - 1;
    }

    function teacher(uint32 id) external view returns (Teacher memory) {
        if (id == 0 || id >= _teachers.length) revert NoSuchTeacher();
        return _teachers[id];
    }

    function class(uint32 id) external view returns (Class memory) {
        return _class(id);
    }

    /// Classes of one teacher that end after `after_`, in the order they were added, at most `max`.
    function classesOf(uint32 teacher_, uint64 after_, uint256 max) external view returns (uint32[] memory ids, Class[] memory list) {
        uint32[] storage all = _classesOf[teacher_];
        uint256 n;
        for (uint256 i; i < all.length && n < max; ++i) if (_until(_classes[all[i]]) > after_) ++n;
        ids = new uint32[](n);
        list = new Class[](n);
        uint256 k;
        for (uint256 i; i < all.length && k < n; ++i) {
            Class storage c = _classes[all[i]];
            if (_until(c) <= after_) continue;
            ids[k] = all[i];
            list[k++] = c;
        }
    }

    /// Who has come to a class.
    function guests(uint32 class_) external view returns (Guest[] memory) {
        return _guests[class_];
    }

    function pack(uint32 id) external view returns (Pack memory p, uint64 ends) {
        p = _pack(id);
        ends = _ends(_packs[id]);
    }

    /// What comes back if the pack closes now, what the teacher gets, and whether it is at the pack's price.
    function quote(uint32 id) external view returns (uint128 back, uint128 toTeacher, bool full) {
        Pack storage p = _pack(id);
        if (p.state != 1) return (0, 0, false);
        return _quote(p, _teachers[p.teacher]);
    }

    /// When a pack can be taken back at its own price if nobody is taught before then.
    function quietAt(uint32 id) external view returns (uint64) {
        Pack storage p = _pack(id);
        return _quietAt(p, _teachers[p.teacher]);
    }

    /// Newest first.
    function packsWith(uint32 teacher_, uint256 skip, uint256 max) external view returns (uint32[] memory ids, Pack[] memory list) {
        return _page(_packsWith[teacher_], skip, max);
    }

    function packsBy(address who, uint256 skip, uint256 max) external view returns (uint32[] memory ids, Pack[] memory list) {
        return _page(_packsBy[who], skip, max);
    }

    // ------------------------------------------------------------ inside

    function _page(uint32[] storage all, uint256 skip, uint256 max) private view returns (uint32[] memory ids, Pack[] memory list) {
        uint256 n = all.length > skip ? all.length - skip : 0;
        if (n > max) n = max;
        ids = new uint32[](n);
        list = new Pack[](n);
        for (uint256 i; i < n; ++i) {
            ids[i] = all[all.length - 1 - skip - i];
            list[i] = _packs[ids[i]];
        }
    }

    function _enter(uint32 class_, Class storage c, string memory name, uint32 pack_) private {
        Teacher storage t = _teachers[c.teacher];
        if (t.stoppedAt != 0) revert HasStopped();
        if (c.off) revert ClassOff();
        if (block.timestamp + DOOR < c.start || block.timestamp >= _until(c)) revert DoorShut();
        if (isIn[class_][msg.sender]) revert AlreadyIn();
        if (c.came >= c.mats) revert Full();
        isIn[class_][msg.sender] = true;
        c.came += 1;
        if (c.start > t.lastTaught) t.lastTaught = c.start;
        _guests[class_].push(Guest(msg.sender, name, uint64(block.timestamp), pack_));
    }

    function _close(Pack storage p, Teacher storage t, uint8 state) private {
        p.state = state;
        t.open -= 1;
        openPack[p.teacher][p.who] = 0;
    }

    /// What `n` classes of a pack cost in all. The parts add up to the price, to the unit.
    function _due(Pack storage p, uint256 n) private view returns (uint128) {
        return uint128((uint256(p.price) * n) / p.count);
    }

    /// The closing rule. At the pack's price when the teacher stopped or went quiet. Otherwise the
    /// classes taken count at the one-class price, never more than was paid.
    function _quote(Pack storage p, Teacher storage t) private view returns (uint128 back, uint128 toTeacher, bool full) {
        uint128 had = _due(p, p.taken);
        full = t.stoppedAt != 0 || block.timestamp >= _quietAt(p, t);
        if (full) return (p.price - had, 0, true);
        uint256 kept = uint256(p.single) * p.taken;
        if (kept > p.price) kept = p.price;
        back = p.price - uint128(kept);
        toTeacher = uint128(kept) - had;
    }

    function _quietAt(Pack storage p, Teacher storage t) private view returns (uint64 at) {
        uint64 since = t.lastTaught > p.boughtAt ? t.lastTaught : p.boughtAt;
        at = since + QUIET;
        if (t.awayFrom < at && t.awayTo > since) at += t.awayTo - (t.awayFrom > since ? t.awayFrom : since);
    }

    function _ends(Pack storage p) private view returns (uint64) {
        return p.boughtAt + LASTS + (_teachers[p.teacher].awayAll - p.awayBefore);
    }

    function _until(Class storage c) private view returns (uint64) {
        return c.start + uint64(c.minutes_) * 60;
    }

    function _mine() private view returns (uint32 id, Teacher storage t) {
        id = teacherOf[msg.sender];
        if (id == 0) revert NotTeaching();
        t = _teachers[id];
        if (t.stoppedAt != 0) revert HasStopped();
    }

    function _running(uint32 id) private view returns (Teacher storage t) {
        if (id == 0 || id >= _teachers.length) revert NoSuchTeacher();
        t = _teachers[id];
        if (t.stoppedAt != 0) revert HasStopped();
    }

    function _class(uint32 id) private view returns (Class storage) {
        if (id == 0 || id >= _classes.length) revert NoSuchClass();
        return _classes[id];
    }

    function _pack(uint32 id) private view returns (Pack storage) {
        if (id == 0 || id >= _packs.length) revert NoSuchPack();
        return _packs[id];
    }

    /// A pack is never dearer per class than one class, and one class never costs more than a pack.
    function _check(Terms calldata x) private pure {
        if (x.count < 2 || x.count > 12 || x.mats == 0 || x.mats > 500) revert BadTerms();
        if (x.price < x.count || x.price > 1e12 || x.single > x.price || uint256(x.single) * x.count < x.price) revert BadTerms();
    }

    function _text(string calldata s, uint256 max) private pure {
        uint256 n = bytes(s).length;
        if (n == 0 || n > max) revert BadText();
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory out) = address(cash).call(data);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
