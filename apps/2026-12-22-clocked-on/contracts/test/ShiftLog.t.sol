// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {ShiftLog} from "../ShiftLog.sol";

contract ShiftLogTest is Test {
    ShiftLog book;
    address marisol = address(0x4b0a01);
    address devon = address(0x4b0a02);

    event Written(address indexed who, uint256 indexed index, uint64 at, bytes32 print);

    function setUp() public {
        book = new ShiftLog();
        vm.warp(1_795_410_000);
    }

    function _body(uint256 seed) private pure returns (bytes memory b) {
        for (uint256 i; i < 6; ++i) b = bytes.concat(b, keccak256(abi.encode(seed, i)));
    }

    function _write(address who, uint256 index, bytes memory body) private {
        vm.prank(who);
        book.write(index, body);
    }

    function test_emptyLog() public view {
        assertEq(book.count(marisol), 0);
        assertEq(book.head(marisol), bytes32(0));
        assertEq(book.linesOf(marisol, 0, 10).length, 0);
        assertEq(book.linesOf(marisol, 9, 10).length, 0);
    }

    function test_writeStampsTheBlocksTimeAndLinksTheLine() public {
        bytes32 first = keccak256(abi.encodePacked(bytes32(0), marisol, uint256(0), uint64(1_795_410_000), _body(1)));
        vm.expectEmit();
        emit Written(marisol, 0, 1_795_410_000, first);
        _write(marisol, 0, _body(1));
        vm.warp(1_795_430_000);
        _write(marisol, 1, _body(2));

        ShiftLog.Line[] memory all = book.linesOf(marisol, 0, 10);
        assertEq(all.length, 2);
        assertEq(all[0].at, 1_795_410_000);
        assertEq(all[0].print, first);
        assertEq(all[0].body, _body(1));
        assertEq(all[1].at, 1_795_430_000);
        assertEq(all[1].print, keccak256(abi.encodePacked(first, marisol, uint256(1), uint64(1_795_430_000), _body(2))));
        assertEq(book.head(marisol), all[1].print);
    }

    /// Acting twice or out of order: a resent line, a gap and an old place are all refused.
    function test_onlyTheNextLine() public {
        _write(marisol, 0, _body(1));
        for (uint256 i; i < 4; ++i) {
            if (i == 1) continue;
            vm.expectRevert(abi.encodeWithSelector(ShiftLog.NotNext.selector, 1));
            _write(marisol, i, _body(2));
        }
        vm.expectRevert(abi.encodeWithSelector(ShiftLog.NotNext.selector, 1));
        _write(marisol, type(uint256).max, _body(2));
        assertEq(book.count(marisol), 1);
    }

    /// Dust or the maximum: a short, long or empty body would tell lines apart, so it is refused.
    function test_oneSizeOnly() public {
        uint256[4] memory sizes = [uint256(0), 191, 193, 4096];
        for (uint256 i; i < sizes.length; ++i) {
            vm.expectRevert(abi.encodeWithSelector(ShiftLog.WrongSize.selector, sizes[i]));
            _write(marisol, 0, new bytes(sizes[i]));
        }
        assertEq(book.count(marisol), 0);
    }

    /// Acting for someone else: a line lands in the sender's own log and nobody else's. An account that
    /// backs a coworker up and keeps a log of its own has two roles, and the logs stay apart.
    function test_logsStayApart() public {
        _write(marisol, 0, _body(1));
        bytes32 before = book.head(marisol);
        _write(devon, 0, _body(1));
        _write(devon, 1, _body(2));
        assertEq(book.count(marisol), 1);
        assertEq(book.head(marisol), before);
        assertEq(book.count(devon), 2);
        // The same words from two accounts never share a print.
        assertTrue(book.linesOf(devon, 0, 1)[0].print != before);
    }

    /// Front-running: someone who copies a waiting line writes to their own log, and hers still lands.
    function test_copyingAWaitingLineChangesNothing() public {
        _write(devon, 0, _body(7));
        _write(marisol, 0, _body(7));
        assertEq(book.linesOf(marisol, 0, 1)[0].body, _body(7));
    }

    /// Griefing by never acting: a long gap closes nothing, and the next line has the later time.
    function test_aLongGapClosesNothing() public {
        _write(marisol, 0, _body(1));
        vm.warp(block.timestamp + 3650 days);
        _write(marisol, 1, _body(2));
        assertEq(book.linesOf(marisol, 1, 1)[0].at, 1_795_410_000 + 3650 days);
    }

    /// The two sides of a time: a line in the second before midnight and one in the second after.
    function test_timesOnBothSidesOfMidnight() public {
        vm.warp(1_795_410_000 + 1 days - 1);
        _write(marisol, 0, _body(1));
        vm.warp(1_795_410_000 + 1 days);
        _write(marisol, 1, _body(2));
        ShiftLog.Line[] memory all = book.linesOf(marisol, 0, 2);
        assertEq(all[1].at - all[0].at, 1);
    }

    /// There is no other way in: no function edits, deletes, pays or changes hands.
    function test_nothingElseWrites() public {
        _write(marisol, 0, _body(1));
        bytes32 before = book.head(marisol);
        string[6] memory names = ["edit(uint256,bytes)", "remove(uint256)", "clear()", "pause()", "withdraw()", "transferOwnership(address)"];
        for (uint256 i; i < names.length; ++i) {
            (bool ok,) = address(book).call(abi.encodeWithSignature(names[i], 0, ""));
            assertFalse(ok);
        }
        (bool paid,) = address(book).call{value: 1}("");
        assertFalse(paid);
        assertEq(book.head(marisol), before);
    }

    function test_pages() public {
        for (uint256 i; i < 65; ++i) _write(marisol, i, _body(i));
        assertEq(book.linesOf(marisol, 0, 1000).length, 60);
        assertEq(book.linesOf(marisol, 60, 1000).length, 5);
        assertEq(book.linesOf(marisol, 3, 2)[1].body, _body(4));
        assertEq(book.linesOf(marisol, 0, 0).length, 0);
        assertEq(book.linesOf(marisol, type(uint256).max, type(uint256).max).length, 0);
    }

    /// What is written never changes, whatever anyone writes later.
    function testFuzz_writtenLinesNeverChange(uint8 first, uint8 more, uint32 gap) public {
        uint256 n = bound(first, 1, 12);
        for (uint256 i; i < n; ++i) _write(marisol, i, _body(i));
        bytes32 before = keccak256(abi.encode(book.linesOf(marisol, 0, n)));
        vm.warp(block.timestamp + gap);
        for (uint256 i; i < bound(more, 0, 12); ++i) {
            _write(marisol, n + i, _body(100 + i));
            _write(devon, i, _body(200 + i));
        }
        assertEq(keccak256(abi.encode(book.linesOf(marisol, 0, n))), before);
    }

    /// The same numbers are in src/domain/seal.test.ts, so the page and the contract agree on a print.
    function test_printMatchesThePage() public {
        bytes memory body = new bytes(192);
        for (uint256 i; i < 192; ++i) body[i] = bytes1(uint8(i));
        _write(marisol, 0, body);
        assertEq(book.head(marisol), 0x78e55391bcb587e3ff111e25b51f32f103d4a01e80da6a63aef4c78ea057ec63);
    }
}
