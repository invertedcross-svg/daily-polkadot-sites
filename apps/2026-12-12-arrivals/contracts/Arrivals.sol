// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Arrivals: a shared trip board.
/// Anyone can start a board for a trip (a wedding, a weekend away, an offsite) and share its link.
/// Everyone going posts when and how they arrive and leave, and whether they would like a lift
/// or have a car to share. Each account keeps exactly one entry per board and can change or
/// clear it at any time; nobody can change anyone else's.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract Arrivals {
    uint256 public constant MAX_TITLE = 48; // bytes
    uint256 public constant MAX_PLACE = 40;
    uint256 public constant MAX_TZ = 40;
    uint256 public constant MAX_PERSON = 24;
    uint256 public constant MAX_BY = 40;
    uint256 public constant MAX_POINT = 40;
    uint8 public constant MAX_MODE = 5; // 0 plane, 1 train, 2 bus, 3 car, 4 boat, 5 other
    uint8 public constant MAX_FLAGS = 3; // 1 would like a lift, 2 has a car to share
    uint32 public constant MAX_PEOPLE = 80; // per board, so every view loop stays bounded
    uint256 public constant MAX_PAGE = 40;
    uint256 public constant MAX_MY_BOARDS = 20;

    struct Board {
        string title;
        string place;
        string tz; // IANA time zone of the place, used to show times
        address starter;
        uint64 startedAt;
    }

    /// One way in or out. `at` is a unix time in seconds; 0 means not known yet.
    struct Leg {
        uint64 at;
        uint8 mode;
        string by; // e.g. "FR 1234 from Dublin"
        string point; // e.g. "Malta airport"
    }

    struct Entry {
        string name;
        Leg arrive;
        Leg leave;
        uint8 flags;
        uint64 postedAt;
        uint64 updatedAt;
        bool here; // false after the person takes themselves off
    }

    struct EntryView {
        address who;
        string name;
        Leg arrive;
        Leg leave;
        uint8 flags;
        uint64 postedAt;
        uint64 updatedAt;
        bool here;
    }

    struct BoardRow {
        uint256 id;
        string title;
        string place;
        string tz;
        uint32 people; // on the board now
        bool mine; // the asked-about account is on it now
        uint64 myArrive;
    }

    Board[] private boards; // id = index + 1
    mapping(uint256 => address[]) private people;
    mapping(uint256 => mapping(address => Entry)) private entries;
    mapping(uint256 => mapping(address => bool)) private listed;
    mapping(uint256 => uint32) private hereCount;
    mapping(address => uint256[]) private joined;

    error NoSuchBoard();
    error TitleEmpty();
    error TitleTooLong();
    error PlaceTooLong();
    error TimeZoneBad();
    error YourNameNeeded();
    error YourNameTooLong();
    error NoTimes();
    error LeaveBeforeArrive();
    error BadMode();
    error BadFlags();
    error TextTooLong();
    error BoardFull();
    error NotOnBoard();

    event BoardStarted(uint256 indexed board, address indexed starter, string title);
    event TimesSet(uint256 indexed board, address indexed who, uint64 arriveAt, uint64 leaveAt, uint8 flags);
    event TimesCleared(uint256 indexed board, address indexed who);

    // ── Writes ──

    function startBoard(string calldata title, string calldata place, string calldata tz)
        external
        returns (uint256 id)
    {
        uint256 n = bytes(title).length;
        if (n == 0) revert TitleEmpty();
        if (n > MAX_TITLE) revert TitleTooLong();
        if (bytes(place).length > MAX_PLACE) revert PlaceTooLong();
        n = bytes(tz).length;
        if (n == 0 || n > MAX_TZ) revert TimeZoneBad();
        boards.push(Board({title: title, place: place, tz: tz, starter: msg.sender, startedAt: uint64(block.timestamp)}));
        id = boards.length;
        emit BoardStarted(id, msg.sender, title);
    }

    /// Posts or replaces the caller's own entry: when and how they arrive and leave.
    function setTimes(uint256 board, string calldata name, Leg calldata arrive, Leg calldata leave, uint8 flags)
        external
    {
        _board(board);
        uint256 n = bytes(name).length;
        if (n == 0) revert YourNameNeeded();
        if (n > MAX_PERSON) revert YourNameTooLong();
        _leg(arrive);
        _leg(leave);
        if (arrive.at == 0 && leave.at == 0) revert NoTimes();
        if (arrive.at != 0 && leave.at != 0 && leave.at < arrive.at) revert LeaveBeforeArrive();
        if (flags > MAX_FLAGS) revert BadFlags();

        if (!listed[board][msg.sender]) {
            if (people[board].length >= MAX_PEOPLE) revert BoardFull();
            listed[board][msg.sender] = true;
            people[board].push(msg.sender);
            joined[msg.sender].push(board);
        }
        Entry storage e = entries[board][msg.sender];
        if (!e.here) {
            hereCount[board] += 1;
            e.here = true;
            e.postedAt = uint64(block.timestamp);
        }
        e.name = name;
        e.arrive = arrive;
        e.leave = leave;
        e.flags = flags;
        e.updatedAt = uint64(block.timestamp);
        emit TimesSet(board, msg.sender, arrive.at, leave.at, flags);
    }

    /// Takes the caller off the board. They can post again later.
    function clearTimes(uint256 board) external {
        _board(board);
        Entry storage e = entries[board][msg.sender];
        if (!e.here) revert NotOnBoard();
        e.here = false;
        e.updatedAt = uint64(block.timestamp);
        hereCount[board] -= 1;
        emit TimesCleared(board, msg.sender);
    }

    // ── Views ──

    function boardCount() external view returns (uint256) {
        return boards.length;
    }

    struct BoardView {
        string title;
        string place;
        string tz;
        address starter;
        uint64 startedAt;
        uint32 listed; // everyone who ever posted, including people who left
        uint32 here; // on the board now
        uint64 nowTs; // the chain's clock
        string yourName; // the asker's name on this board, empty if none
    }

    /// Everything the board header needs, plus the chain's clock and the asker's own name.
    function getBoard(uint256 board, address you) external view returns (BoardView memory v) {
        Board storage b = _board(board);
        v.title = b.title;
        v.place = b.place;
        v.tz = b.tz;
        v.starter = b.starter;
        v.startedAt = b.startedAt;
        v.listed = uint32(people[board].length);
        v.here = hereCount[board];
        v.nowTs = uint64(block.timestamp);
        v.yourName = entries[board][you].name;
    }

    /// Entries in the order people first posted, `from` counted from 1. Includes people who left (here = false).
    function getEntries(uint256 board, uint32 from, uint32 count) external view returns (EntryView[] memory out) {
        _board(board);
        address[] storage list = people[board];
        uint256 len = list.length;
        if (from == 0) from = 1;
        if (count > MAX_PAGE) count = uint32(MAX_PAGE);
        if (from > len) return new EntryView[](0);
        uint256 end = uint256(from) - 1 + count;
        if (end > len) end = len;
        out = new EntryView[](end - (from - 1));
        for (uint256 i = from - 1; i < end; i++) {
            address w = list[i];
            Entry storage e = entries[board][w];
            out[i - (from - 1)] = EntryView({
                who: w,
                name: e.name,
                arrive: e.arrive,
                leave: e.leave,
                flags: e.flags,
                postedAt: e.postedAt,
                updatedAt: e.updatedAt,
                here: e.here
            });
        }
    }

    /// The boards an account has posted on, newest first (at most MAX_MY_BOARDS), and the total.
    function boardsOf(address who) external view returns (BoardRow[] memory rows, uint256 total) {
        uint256[] storage ids = joined[who];
        total = ids.length;
        uint256 n = total > MAX_MY_BOARDS ? MAX_MY_BOARDS : total;
        rows = new BoardRow[](n);
        for (uint256 i = 0; i < n; i++) {
            uint256 id = ids[total - 1 - i];
            Board storage b = boards[id - 1];
            Entry storage e = entries[id][who];
            rows[i] = BoardRow({
                id: id,
                title: b.title,
                place: b.place,
                tz: b.tz,
                people: hereCount[id],
                mine: e.here,
                myArrive: e.arrive.at
            });
        }
    }

    // ── Internals ──

    function _board(uint256 board) private view returns (Board storage) {
        if (board == 0 || board > boards.length) revert NoSuchBoard();
        return boards[board - 1];
    }

    function _leg(Leg calldata l) private pure {
        if (l.mode > MAX_MODE) revert BadMode();
        if (bytes(l.by).length > MAX_BY || bytes(l.point).length > MAX_POINT) revert TextTooLong();
    }
}
