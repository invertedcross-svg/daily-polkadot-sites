// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Habit Pact: a few friends agree to do one small thing every day for a set number of
/// days. Each member marks a day done once, on that day only: nobody can fill in a
/// missed day afterwards, mark a day for someone else, or change the pact once it starts.
/// Days follow the creator's local midnight, fixed when the pact starts.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract HabitPact {
    uint256 public constant MAX_HABIT_BYTES = 60;
    uint256 public constant MAX_NAME_BYTES = 24;
    uint256 public constant MIN_DAYS = 3;
    uint256 public constant MAX_DAYS = 66;
    uint256 public constant MAX_MEMBERS = 8;
    int256 public constant MIN_OFFSET_MINUTES = -720;
    int256 public constant MAX_OFFSET_MINUTES = 840;
    uint256 public constant MAX_PAGE = 20;

    struct Pact {
        address creator;
        int16 offsetMinutes; // creator's UTC offset, so days turn at their midnight
        uint32 startDay; // local day number (days since 1970) of day 1
        uint16 length; // number of days
        string habit;
        address[] members;
    }

    Pact[] private pacts;
    /// pact id => member => bit d set when day d (0-based) is done.
    mapping(uint256 => mapping(address => uint256)) private marks;
    /// pact id => member => display name; empty means not a member.
    mapping(uint256 => mapping(address => string)) private names;
    /// account => ids of the pacts it started or joined, oldest first.
    mapping(address => uint256[]) private joined;

    error HabitEmpty();
    error HabitTooLong();
    error LengthOutOfRange();
    error OffsetOutOfRange();
    error NameEmpty();
    error NameTooLong();
    error NoSuchPact();
    error PactOver();
    error PactFull();
    error AlreadyJoined();
    error NotJoined();
    error AlreadyDoneToday();

    event PactStarted(uint256 indexed id, address indexed creator, uint32 startDay, uint16 length);
    event Joined(uint256 indexed id, address indexed member);
    event DayDone(uint256 indexed id, address indexed member, uint16 day);

    /// Seconds since 1970. pallet-revive versions differ on whether block.timestamp is in
    /// seconds or milliseconds, so normalise it here: seconds now are about 1.8e9.
    function _now() internal view returns (uint64) {
        uint256 t = block.timestamp;
        return uint64(t > 1e11 ? t / 1000 : t);
    }

    function _localDay(int16 offsetMinutes) internal view returns (uint32) {
        int256 t = int256(uint256(_now())) + int256(offsetMinutes) * 60;
        return uint32(uint256(t / 1 days));
    }

    function clock() external view returns (uint64) {
        return _now();
    }

    function pactCount() external view returns (uint256) {
        return pacts.length;
    }

    /// Start a pact today and join it as its first member. Returns the new pact's id.
    function createPact(string calldata habit, uint16 length, int16 offsetMinutes, string calldata name)
        external
        returns (uint256 id)
    {
        uint256 hLen = bytes(habit).length;
        if (hLen == 0) revert HabitEmpty();
        if (hLen > MAX_HABIT_BYTES) revert HabitTooLong();
        if (length < MIN_DAYS || length > MAX_DAYS) revert LengthOutOfRange();
        if (offsetMinutes < MIN_OFFSET_MINUTES || offsetMinutes > MAX_OFFSET_MINUTES) revert OffsetOutOfRange();
        _checkName(name);

        Pact storage p = pacts.push();
        p.creator = msg.sender;
        p.offsetMinutes = offsetMinutes;
        p.startDay = _localDay(offsetMinutes);
        p.length = length;
        p.habit = habit;
        id = pacts.length; // ids start at 1
        emit PactStarted(id, msg.sender, p.startDay, length);
        _join(id, p, name);
    }

    /// Join a pact that hasn't ended yet. Days before you joined stay empty.
    function join(uint256 id, string calldata name) external {
        Pact storage p = _pact(id);
        if (_localDay(p.offsetMinutes) >= uint256(p.startDay) + p.length) revert PactOver();
        if (bytes(names[id][msg.sender]).length != 0) revert AlreadyJoined();
        if (p.members.length >= MAX_MEMBERS) revert PactFull();
        _checkName(name);
        _join(id, p, name);
    }

    /// Mark today done. Only today, only once, only for yourself.
    function markToday(uint256 id) external {
        Pact storage p = _pact(id);
        if (bytes(names[id][msg.sender]).length == 0) revert NotJoined();
        uint32 today = _localDay(p.offsetMinutes);
        if (today >= uint256(p.startDay) + p.length) revert PactOver();
        uint16 day = uint16(today - p.startDay);
        uint256 bit = uint256(1) << day;
        uint256 m = marks[id][msg.sender];
        if (m & bit != 0) revert AlreadyDoneToday();
        marks[id][msg.sender] = m | bit;
        emit DayDone(id, msg.sender, day);
    }

    /// Everything the pact screen shows. `today` is the pact's local day number, so the
    /// day index is today - startDay (it can be past the end once the pact is over).
    function getPact(uint256 id)
        external
        view
        returns (
            address creator,
            int16 offsetMinutes,
            uint32 startDay,
            uint16 length,
            uint32 today,
            uint64 nowTs,
            string memory habit,
            address[] memory members,
            string[] memory memberNames,
            uint256[] memory memberMarks
        )
    {
        Pact storage p = _pact(id);
        uint256 n = p.members.length;
        members = p.members;
        memberNames = new string[](n);
        memberMarks = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            memberNames[i] = names[id][p.members[i]];
            memberMarks[i] = marks[id][p.members[i]];
        }
        return (p.creator, p.offsetMinutes, p.startDay, p.length, _localDay(p.offsetMinutes), _now(), p.habit, members, memberNames, memberMarks);
    }

    struct Row {
        uint256 id;
        string habit;
        uint16 length;
        uint32 dayIndex; // today minus the first day; equal to length or more once over
        uint256 marks; // the asking account's done days
        uint8 members;
    }

    /// The pacts `who` started or joined, newest first: up to `limit` (at most 20),
    /// skipping the newest `skip`, plus how many there are in all.
    function pactsOf(address who, uint256 skip, uint256 limit) external view returns (Row[] memory rows, uint256 total) {
        uint256[] storage list = joined[who];
        total = list.length;
        if (limit > MAX_PAGE) limit = MAX_PAGE;
        uint256 n = skip >= total ? 0 : (total - skip < limit ? total - skip : limit);
        rows = new Row[](n);
        for (uint256 k = 0; k < n; k++) {
            rows[k] = _row(list[total - 1 - skip - k], who);
        }
    }

    function _row(uint256 id, address who) internal view returns (Row memory r) {
        Pact storage p = pacts[id - 1];
        r.id = id;
        r.habit = p.habit;
        r.length = p.length;
        r.dayIndex = _localDay(p.offsetMinutes) - p.startDay;
        r.marks = marks[id][who];
        r.members = uint8(p.members.length);
    }

    function _join(uint256 id, Pact storage p, string calldata name) internal {
        p.members.push(msg.sender);
        names[id][msg.sender] = name;
        joined[msg.sender].push(id);
        emit Joined(id, msg.sender);
    }

    function _checkName(string calldata name) internal pure {
        uint256 len = bytes(name).length;
        if (len == 0) revert NameEmpty();
        if (len > MAX_NAME_BYTES) revert NameTooLong();
    }

    function _pact(uint256 id) internal view returns (Pact storage) {
        if (id == 0 || id > pacts.length) revert NoSuchPact();
        return pacts[id - 1];
    }
}
