// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// One log per account. A line goes at the end, once, with the block's time on it, and stays.
//
// Who can call what:
// - write(index, body): anyone, for their own log only. Adds one line at the end. Changes nothing else.
// - count, head, linesOf: anyone, free. They read one account's log.
//
// There is no edit, no delete, no owner and no money. The body is sealed on the writer's phone. Every
// body has the same size, so the network cannot tell a clock-in from a missed lunch. It does show that
// an account wrote something, and when.
//
// Each line's print covers the print before it, the account, the place, the time and the body
// (linked timestamping, Haber and Stornetta, 1991). One print therefore stands for the whole log up to it.

contract ShiftLog {
    /// Bytes in every body.
    uint256 public constant SIZE = 192;
    /// The most lines linesOf returns at once.
    uint256 public constant PAGE = 60;

    struct Line {
        uint64 at;
        bytes32 print;
        bytes body;
    }

    mapping(address => Line[]) private logs;

    event Written(address indexed who, uint256 indexed index, uint64 at, bytes32 print);

    /// Only the next line can be written. `next` is its place.
    error NotNext(uint256 next);
    /// Every line has the same size.
    error WrongSize(uint256 size);

    /// Writes line number `index` of the sender's log. A repeat, or a line from an old copy, is refused.
    function write(uint256 index, bytes calldata body) external {
        Line[] storage log = logs[msg.sender];
        if (index != log.length) revert NotNext(log.length);
        if (body.length != SIZE) revert WrongSize(body.length);
        uint64 at = uint64(block.timestamp);
        bytes32 print = keccak256(abi.encodePacked(head(msg.sender), msg.sender, index, at, body));
        log.push(Line(at, print, body));
        emit Written(msg.sender, index, at, print);
    }

    /// How many lines an account has.
    function count(address who) external view returns (uint256) {
        return logs[who].length;
    }

    /// The print of an account's last line, or zero before the first.
    function head(address who) public view returns (bytes32) {
        uint256 n = logs[who].length;
        return n == 0 ? bytes32(0) : logs[who][n - 1].print;
    }

    /// An account's lines from place `from`, at most `max` of them and never more than PAGE.
    function linesOf(address who, uint256 from, uint256 max) external view returns (Line[] memory page) {
        Line[] storage log = logs[who];
        if (from >= log.length) return page;
        uint256 n = log.length - from;
        if (n > max) n = max;
        if (n > PAGE) n = PAGE;
        page = new Line[](n);
        for (uint256 i; i < n; ++i) page[i] = log[from + i];
    }
}
