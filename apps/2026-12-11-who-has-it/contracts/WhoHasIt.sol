// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Who Has It: a lending shelf for neighbours, friends or a building.
/// Anyone can start a shelf and share its link. Members add things they are happy to lend.
/// Whoever takes a thing checks it out for a few days; the owner or the borrower checks it
/// back in. The shelf always shows who has what and since when, so nobody has to remember.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract WhoHasIt {
    uint256 public constant MAX_SHELF_NAME = 48; // bytes
    uint256 public constant MAX_THING_NAME = 40;
    uint256 public constant MAX_NOTE = 120;
    uint256 public constant MAX_PERSON = 24;
    uint32 public constant MAX_THINGS = 200; // per shelf, so every view loop stays bounded
    uint16 public constant MIN_DAYS = 1;
    uint16 public constant MAX_DAYS = 60;
    uint256 public constant MAX_PAGE = 50;
    uint256 public constant MAX_MY_SHELVES = 20;

    struct Shelf {
        string name;
        address starter;
        uint64 startedAt;
    }

    struct Thing {
        address owner;
        uint64 addedAt;
        address holder; // zero when it is on the shelf
        uint64 since; // when the holder took it
        uint64 due; // when it should be back
        uint32 loans; // how many times it has been checked out
        bool removed;
        address lastHolder; // the previous borrower, kept after a return
        uint64 lastBack; // when it last came back
        string name;
        string note;
    }

    /// What the site shows for one thing, names resolved.
    struct ThingView {
        uint32 id;
        address owner;
        string ownerName;
        string name;
        string note;
        uint64 addedAt;
        address holder;
        string holderName;
        uint64 since;
        uint64 due;
        uint32 loans;
        bool removed;
        string lastHolderName;
        uint64 lastBack;
    }

    struct ShelfRow {
        uint256 id;
        string name;
        uint32 things; // not removed
        uint32 out; // checked out now
        uint32 overdue;
        uint32 withMe; // things I am holding
        uint32 mineOut; // my things someone else holds
    }

    Shelf[] private shelves; // id = index + 1
    mapping(uint256 => Thing[]) private things; // thing id = index + 1
    mapping(uint256 => mapping(address => string)) private names;
    mapping(address => uint256[]) private joined;
    mapping(uint256 => mapping(address => bool)) private isMember;

    error NoSuchShelf();
    error NoSuchThing();
    error NameEmpty();
    error NameTooLong();
    error NoteTooLong();
    error YourNameNeeded();
    error YourNameTooLong();
    error ShelfFull();
    error ThingRemoved();
    error AlreadyOut();
    error YourOwnThing();
    error BadDays();
    error NotOut();
    error NotYourLoan();
    error NotYourThing();
    error StillOut();

    event ShelfStarted(uint256 indexed shelf, address indexed starter, string name);
    event ThingAdded(uint256 indexed shelf, uint32 indexed thing, address indexed owner, string name);
    event CheckedOut(uint256 indexed shelf, uint32 indexed thing, address indexed holder, uint64 due);
    event CheckedIn(uint256 indexed shelf, uint32 indexed thing, address indexed holder, address by);
    event ThingTakenOff(uint256 indexed shelf, uint32 indexed thing);
    event NameSet(uint256 indexed shelf, address indexed who, string name);

    // ── Writes ──

    function startShelf(string calldata name, string calldata yourName) external returns (uint256 id) {
        _checkText(name, MAX_SHELF_NAME);
        shelves.push(Shelf({name: name, starter: msg.sender, startedAt: uint64(block.timestamp)}));
        id = shelves.length;
        emit ShelfStarted(id, msg.sender, name);
        _member(id, yourName);
    }

    function addThing(uint256 shelf, string calldata name, string calldata note, string calldata yourName)
        external
        returns (uint32 id)
    {
        _shelf(shelf);
        _checkText(name, MAX_THING_NAME);
        if (bytes(note).length > MAX_NOTE) revert NoteTooLong();
        Thing[] storage list = things[shelf];
        if (list.length >= MAX_THINGS) revert ShelfFull();
        _member(shelf, yourName);
        Thing storage t = list.push();
        t.owner = msg.sender;
        t.addedAt = uint64(block.timestamp);
        t.name = name;
        t.note = note;
        id = uint32(list.length);
        emit ThingAdded(shelf, id, msg.sender, name);
    }

    function checkOut(uint256 shelf, uint32 thing, uint16 days_, string calldata yourName) external {
        Thing storage t = _thing(shelf, thing);
        if (t.removed) revert ThingRemoved();
        if (t.holder != address(0)) revert AlreadyOut();
        if (t.owner == msg.sender) revert YourOwnThing();
        if (days_ < MIN_DAYS || days_ > MAX_DAYS) revert BadDays();
        _member(shelf, yourName);
        t.holder = msg.sender;
        t.since = uint64(block.timestamp);
        t.due = uint64(block.timestamp) + uint64(days_) * 1 days;
        t.loans += 1;
        emit CheckedOut(shelf, thing, msg.sender, t.due);
    }

    /// The borrower ("I gave it back") or the owner ("It's back") ends a loan.
    function checkIn(uint256 shelf, uint32 thing) external {
        Thing storage t = _thing(shelf, thing);
        address h = t.holder;
        if (h == address(0)) revert NotOut();
        if (msg.sender != h && msg.sender != t.owner) revert NotYourLoan();
        t.lastHolder = h;
        t.lastBack = uint64(block.timestamp);
        t.holder = address(0);
        t.since = 0;
        t.due = 0;
        emit CheckedIn(shelf, thing, h, msg.sender);
    }

    /// The owner takes a thing off the shelf for good. It must be back first.
    function removeThing(uint256 shelf, uint32 thing) external {
        Thing storage t = _thing(shelf, thing);
        if (t.owner != msg.sender) revert NotYourThing();
        if (t.removed) revert ThingRemoved();
        if (t.holder != address(0)) revert StillOut();
        t.removed = true;
        emit ThingTakenOff(shelf, thing);
    }

    function setName(uint256 shelf, string calldata yourName) external {
        _shelf(shelf);
        if (bytes(yourName).length == 0) revert YourNameNeeded();
        _member(shelf, yourName);
    }

    // ── Views ──

    function shelfCount() external view returns (uint256) {
        return shelves.length;
    }

    /// Name, who started it, when, how many things (removed included), the chain's clock, and the caller's name.
    function getShelf(uint256 shelf, address who)
        external
        view
        returns (string memory name, string memory starterName, uint64 startedAt, uint32 count, uint64 nowTs, string memory yourName)
    {
        Shelf storage s = _shelf(shelf);
        return (s.name, names[shelf][s.starter], s.startedAt, uint32(things[shelf].length), uint64(block.timestamp), names[shelf][who]);
    }

    /// Things from id `from` (1-based), at most `count` (capped at MAX_PAGE), removed ones included.
    function getThings(uint256 shelf, uint32 from, uint32 count) external view returns (ThingView[] memory out) {
        _shelf(shelf);
        Thing[] storage list = things[shelf];
        uint256 n = list.length;
        if (from == 0) from = 1;
        if (from > n) return new ThingView[](0);
        uint256 end = uint256(from) - 1 + (count > MAX_PAGE ? MAX_PAGE : count);
        if (end > n) end = n;
        out = new ThingView[](end - (from - 1));
        for (uint256 i = from - 1; i < end; i++) {
            Thing storage t = list[i];
            out[i - (from - 1)] = ThingView({
                id: uint32(i + 1),
                owner: t.owner,
                ownerName: names[shelf][t.owner],
                name: t.name,
                note: t.note,
                addedAt: t.addedAt,
                holder: t.holder,
                holderName: t.holder == address(0) ? "" : names[shelf][t.holder],
                since: t.since,
                due: t.due,
                loans: t.loans,
                removed: t.removed,
                lastHolderName: t.lastHolder == address(0) ? "" : names[shelf][t.lastHolder],
                lastBack: t.lastBack
            });
        }
    }

    /// The shelves an account has joined (started, added to or borrowed from), newest first, with counts.
    function shelvesOf(address who) external view returns (ShelfRow[] memory rows, uint64 nowTs) {
        uint256[] storage ids = joined[who];
        uint256 n = ids.length > MAX_MY_SHELVES ? MAX_MY_SHELVES : ids.length;
        rows = new ShelfRow[](n);
        for (uint256 k = 0; k < n; k++) {
            uint256 id = ids[ids.length - 1 - k];
            ShelfRow memory r = rows[k];
            r.id = id;
            r.name = shelves[id - 1].name;
            Thing[] storage list = things[id];
            for (uint256 i = 0; i < list.length; i++) {
                Thing storage t = list[i];
                if (t.removed) continue;
                r.things++;
                if (t.holder == address(0)) continue;
                r.out++;
                if (t.due < block.timestamp) r.overdue++;
                if (t.holder == who) r.withMe++;
                if (t.owner == who) r.mineOut++;
            }
        }
        nowTs = uint64(block.timestamp);
    }

    // ── Internal ──

    function _shelf(uint256 shelf) private view returns (Shelf storage) {
        if (shelf == 0 || shelf > shelves.length) revert NoSuchShelf();
        return shelves[shelf - 1];
    }

    function _thing(uint256 shelf, uint32 thing) private view returns (Thing storage) {
        _shelf(shelf);
        Thing[] storage list = things[shelf];
        if (thing == 0 || thing > list.length) revert NoSuchThing();
        return list[thing - 1];
    }

    function _checkText(string calldata s, uint256 max) private pure {
        if (bytes(s).length == 0) revert NameEmpty();
        if (bytes(s).length > max) revert NameTooLong();
    }

    /// Records the caller as a member and sets their name on first use (or renames them).
    function _member(uint256 shelf, string calldata yourName) private {
        uint256 len = bytes(yourName).length;
        if (len > MAX_PERSON) revert YourNameTooLong();
        if (len > 0) {
            names[shelf][msg.sender] = yourName;
            emit NameSet(shelf, msg.sender, yourName);
        } else if (bytes(names[shelf][msg.sender]).length == 0) {
            revert YourNameNeeded();
        }
        if (!isMember[shelf][msg.sender]) {
            isMember[shelf][msg.sender] = true;
            joined[msg.sender].push(shelf);
        }
    }
}
