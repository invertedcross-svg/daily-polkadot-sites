// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test, Vm} from "forge-std/Test.sol";
import {PensDown, ICash} from "../PensDown.sol";

/// Called by MockCash on an address registered as a hook, right after CASH reaches it.
interface IHook {
    function onCash() external;
}

/// A minimal CASH (6 decimals) with switches for the ways a token can misbehave:
/// - refuses[to]: paying `to` answers false and moves nothing;
/// - hooked[to]: after paying `to`, calls IHook(to).onCash(), so `to` can call back in;
/// - silent: answers with no return data at all (a failure then reverts);
/// - lazy: transferFrom answers "true" but moves nothing;
/// - broken: transfer and transferFrom revert.
contract MockCash {
    uint8 public constant decimals = 6;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    mapping(address => bool) public refuses;
    mapping(address => bool) public hooked;
    bool public silent;
    bool public lazy;
    bool public broken;

    function setRefuse(address who, bool on) external {
        refuses[who] = on;
    }

    function setHook(address who, bool on) external {
        hooked[who] = on;
    }

    function setSilent(bool on) external {
        silent = on;
    }

    function setLazy(bool on) external {
        lazy = on;
    }

    function setBroken(bool on) external {
        broken = on;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
        totalSupply += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (broken) revert("CASH: broken");
        if (balanceOf[msg.sender] < amount || refuses[to]) return _answer(false);
        _move(msg.sender, to, amount);
        return _answer(true);
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (broken) revert("CASH: broken");
        if (lazy) return _answer(true);
        uint256 allowed = allowance[from][msg.sender];
        if (allowed < amount || balanceOf[from] < amount || refuses[to]) return _answer(false);
        if (allowed != type(uint256).max) allowance[from][msg.sender] = allowed - amount;
        _move(from, to, amount);
        return _answer(true);
    }

    function _move(address from, address to, uint256 amount) internal {
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        if (hooked[to]) IHook(to).onCash();
    }

    function _answer(bool ok) internal view returns (bool) {
        if (silent) {
            // A token that returns nothing can only say "failed" by reverting.
            if (!ok) revert("CASH: failed");
            assembly {
                return(0, 0)
            }
        }
        return ok;
    }
}

/// A team that tries to withdraw twice by calling back in while being paid (through MockCash's
/// hook). With `swallow` off, the failed reentry bubbles up and undoes the payout; with it on,
/// the reentry's error is caught and recorded, so the first payout goes through once.
contract Reenterer is IHook {
    PensDown public p;
    uint256 public hits;
    bool public swallow;
    bytes4 public reentryError;

    constructor(PensDown p_) {
        p = p_;
    }

    function setSwallow(bool on) external {
        swallow = on;
    }

    function join(uint256 id) external {
        MockCash(address(p.cash())).approve(address(p), type(uint256).max);
        p.join(id, "reenterers", 1);
    }

    function withdraw() external {
        p.withdraw();
    }

    function onCash() external {
        hits++;
        if (hits >= 3) return;
        if (swallow) {
            try p.withdraw() {}
            catch (bytes memory err) {
                reentryError = bytes4(err);
            }
        } else {
            p.withdraw();
        }
    }
}

contract PensDownTest is Test {
    uint256 constant T0 = 1_800_000_000;
    uint256 constant D = 1e6; // one CASH
    uint256 constant START = 1_000_000 * D; // CASH each team account starts with
    bytes32 constant KEY = bytes32(uint256(0xabc));
    bytes constant SHEET = hex"5ea1ed5ea1ed";

    // Copies of the contract's events, for vm.expectEmit. (PensDown's own "PensDown" event shares
    // the contract's name, so the tests read it with vm.recordLogs instead of declaring it here.)
    event Created(uint256 indexed id, address indexed host);
    event Joined(uint256 indexed id, address indexed team, bytes32 teamName, uint8 players, uint256 paid);
    event RoundOpened(uint256 indexed id, uint8 round);
    event HandedIn(uint256 indexed id, uint8 indexed round, address indexed team);
    event Marked(uint256 indexed id, uint8 round);
    event Finished(uint256 indexed id);
    event Won(uint256 indexed id, address indexed team, uint256 amount, uint8 place);
    event Cancelled(uint256 indexed id);
    event Withdrawn(address indexed who, uint256 amount);

    MockCash cash;
    PensDown p;
    address host = makeAddr("host");
    address stranger = makeAddr("stranger");
    address[] teams; // 25 accounts, so one more than a quiz can take

    function setUp() public {
        vm.warp(T0);
        cash = new MockCash();
        p = new PensDown(ICash(address(cash)));
        for (uint256 i; i < 25; i++) {
            address a = makeAddr(string.concat("team", vm.toString(i)));
            teams.push(a);
            cash.mint(a, START);
            vm.prank(a);
            cash.approve(address(p), type(uint256).max);
        }
    }

    // ------------------------------------------------------------------ helpers

    function _split(uint16 a, uint16 b, uint16 c) internal pure returns (uint16[3] memory s) {
        s[0] = a;
        s[1] = b;
        s[2] = c;
    }

    function _create(uint64 entry, uint8 rounds, uint8 questions, uint16[3] memory split) internal returns (uint256) {
        vm.prank(host);
        return p.create("Thursday at the Crown", entry, rounds, questions, split, KEY, uint64(block.timestamp + 1 days));
    }

    /// 5 CASH a head, 2 rounds of 10 questions, 70/30.
    function _default() internal returns (uint256) {
        return _create(uint64(5 * D), 2, 10, _split(7000, 3000, 0));
    }

    function _join(uint256 id, uint256 i, uint8 players) internal {
        vm.prank(teams[i]);
        p.join(id, bytes32(i + 1), players);
    }

    function _open(uint256 id) internal {
        vm.prank(host);
        p.openRound(id);
    }

    function _hand(uint256 id, uint8 round, uint256 i) internal {
        vm.prank(teams[i]);
        p.handIn(id, round, SHEET, keccak256(abi.encode(i, round)));
    }

    function _down(uint256 id) internal {
        vm.prank(host);
        p.pensDown(id);
    }

    function _mark(uint256 id, uint8 round, uint16[] memory m) internal {
        vm.prank(host);
        p.mark(id, round, m);
    }

    function _finish(uint256 id) internal {
        vm.prank(host);
        p.finish(id);
    }

    function _m(uint16 a) internal pure returns (uint16[] memory m) {
        m = new uint16[](1);
        m[0] = a;
    }

    function _m(uint16 a, uint16 b) internal pure returns (uint16[] memory m) {
        m = new uint16[](2);
        m[0] = a;
        m[1] = b;
    }

    function _m(uint16 a, uint16 b, uint16 c) internal pure returns (uint16[] memory m) {
        m = new uint16[](3);
        m[0] = a;
        m[1] = b;
        m[2] = c;
    }

    function _m(uint16 a, uint16 b, uint16 c, uint16 d) internal pure returns (uint16[] memory m) {
        m = new uint16[](4);
        m[0] = a;
        m[1] = b;
        m[2] = c;
        m[3] = d;
    }

    function _players(uint256 n, uint8 each) internal pure returns (uint8[] memory pl) {
        pl = new uint8[](n);
        for (uint256 i; i < n; i++) pl[i] = each;
    }

    /// A one-round quiz of 16 questions where team i scores scores[i] (teams scoring 0 hand in
    /// nothing), marked and finished.
    function _play(uint64 entry, uint16[3] memory split, uint16[] memory scores, uint8[] memory players)
        internal
        returns (uint256 id)
    {
        id = _playUntilFinish(entry, split, scores, players);
        _finish(id);
    }

    /// The same, stopping just before finish.
    function _playUntilFinish(uint64 entry, uint16[3] memory split, uint16[] memory scores, uint8[] memory players)
        internal
        returns (uint256 id)
    {
        id = _create(entry, 1, 16, split);
        for (uint256 i; i < scores.length; i++) _join(id, i, players[i]);
        _open(id);
        uint16[] memory m = new uint16[](scores.length);
        for (uint256 i; i < scores.length; i++) {
            if (scores[i] > 0) _hand(id, 1, i);
            m[i] = uint16((uint256(1) << scores[i]) - 1);
        }
        _down(id);
        _mark(id, 1, m);
    }

    /// One round, team 0 and 1 joined (2 and 3 players), round 1 open.
    function _roundOne() internal returns (uint256 id) {
        id = _default();
        _join(id, 0, 2);
        _join(id, 1, 3);
        _open(id);
    }

    // ------------------------------------------------------------------ create

    function test_create_storesEverything() public {
        vm.expectEmit(true, true, true, true, address(p));
        emit Created(1, host);
        uint256 id = _default();
        assertEq(id, 1);
        assertEq(p.quizCount(), 1);
        PensDown.Quiz memory q = p.getQuiz(id);
        assertEq(q.host, host);
        assertEq(q.name, bytes32("Thursday at the Crown"));
        assertEq(q.entryPerHead, 5 * D);
        assertEq(q.rounds, 2);
        assertEq(q.questions, 10);
        assertEq(q.splitBps[0], 7000);
        assertEq(q.splitBps[1], 3000);
        assertEq(q.splitBps[2], 0);
        assertEq(q.hostKey, KEY);
        assertEq(q.finishBy, T0 + 1 days);
        assertEq(q.currentRound, 0);
        assertFalse(q.roundOpen);
        assertEq(q.markedRounds, 0);
        assertEq(uint8(q.state), uint8(PensDown.State.Open));
        assertEq(q.pot, 0);
        assertEq(q.teamCount, 0);
        assertEq(_default(), 2);
        assertEq(p.quizCount(), 2);
    }

    function test_create_acceptsTheLimits() public {
        vm.startPrank(host);
        p.create("a", 0, 1, 1, _split(10000, 0, 0), KEY, uint64(T0 + 1 hours));
        p.create("b", type(uint64).max, 10, 16, _split(3334, 3333, 3333), KEY, uint64(T0 + 7 days));
        p.create("c", 1, 5, 8, _split(5000, 5000, 0), KEY, uint64(T0 + 2 hours));
        vm.stopPrank();
        assertEq(p.quizCount(), 3);
    }

    function test_create_revertsBadSplit() public {
        vm.startPrank(host);
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(7000, 2000, 0), KEY, uint64(T0 + 2 hours)); // 90%
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(7000, 3000, 1), KEY, uint64(T0 + 2 hours)); // over 100%
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(3000, 7000, 0), KEY, uint64(T0 + 2 hours)); // 2nd beats 1st
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(5000, 2000, 3000), KEY, uint64(T0 + 2 hours)); // 3rd beats 2nd
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(0, 0, 0), KEY, uint64(T0 + 2 hours));
        vm.expectRevert(PensDown.BadSplit.selector);
        p.create("x", 1, 1, 1, _split(65535, 65535, 65535), KEY, uint64(T0 + 2 hours)); // no overflow
        vm.stopPrank();
    }

    function test_create_revertsBadDeadline() public {
        vm.startPrank(host);
        vm.expectRevert(PensDown.BadDeadline.selector);
        p.create("x", 1, 1, 1, _split(10000, 0, 0), KEY, uint64(T0 + 1 hours - 1));
        vm.expectRevert(PensDown.BadDeadline.selector);
        p.create("x", 1, 1, 1, _split(10000, 0, 0), KEY, uint64(T0 + 7 days + 1));
        vm.expectRevert(PensDown.BadDeadline.selector);
        p.create("x", 1, 1, 1, _split(10000, 0, 0), KEY, 0);
        vm.stopPrank();
    }

    function test_create_revertsBadSize() public {
        vm.startPrank(host);
        vm.expectRevert(PensDown.BadSize.selector);
        p.create("x", 1, 0, 1, _split(10000, 0, 0), KEY, uint64(T0 + 2 hours));
        vm.expectRevert(PensDown.BadSize.selector);
        p.create("x", 1, 11, 1, _split(10000, 0, 0), KEY, uint64(T0 + 2 hours));
        vm.expectRevert(PensDown.BadSize.selector);
        p.create("x", 1, 1, 0, _split(10000, 0, 0), KEY, uint64(T0 + 2 hours));
        vm.expectRevert(PensDown.BadSize.selector);
        p.create("x", 1, 1, 17, _split(10000, 0, 0), KEY, uint64(T0 + 2 hours));
        vm.stopPrank();
    }

    function test_views_revertNoQuiz() public {
        vm.expectRevert(PensDown.NoQuiz.selector);
        p.getQuiz(0);
        vm.expectRevert(PensDown.NoQuiz.selector);
        p.getQuiz(1);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NoQuiz.selector);
        p.join(1, "x", 1);
        vm.prank(host);
        vm.expectRevert(PensDown.NoQuiz.selector);
        p.openRound(7);
        vm.expectRevert(PensDown.NoQuiz.selector);
        p.cancel(3);
    }

    // ------------------------------------------------------------------ join

    function test_join_paysAndRecords() public {
        uint256 id = _default();
        vm.expectEmit(true, true, true, true, address(p));
        emit Joined(id, teams[0], bytes32(uint256(1)), 4, 20 * D);
        _join(id, 0, 4);
        _join(id, 1, 1);
        assertEq(cash.balanceOf(address(p)), 25 * D);
        assertEq(cash.balanceOf(teams[0]), START - 20 * D);
        PensDown.Quiz memory q = p.getQuiz(id);
        assertEq(q.pot, 25 * D);
        assertEq(q.teamCount, 2);
        assertEq(p.teamOf(id, teams[0]), 1);
        assertEq(p.teamOf(id, teams[1]), 2);
        assertEq(p.teamOf(id, stranger), 0);
        (address[] memory who, bytes32[] memory names, uint8[] memory players, uint16[] memory scores) = p.getTeams(id);
        assertEq(who.length, 2);
        assertEq(who[1], teams[1]);
        assertEq(names[0], bytes32(uint256(1)));
        assertEq(players[0], 4);
        assertEq(players[1], 1);
        assertEq(scores[0], 0);
    }

    function test_join_freeQuizMovesNoCash() public {
        uint256 id = _create(0, 1, 5, _split(10000, 0, 0));
        _join(id, 0, 10);
        assertEq(cash.balanceOf(teams[0]), START);
        assertEq(p.getQuiz(id).pot, 0);
        assertEq(p.getQuiz(id).teamCount, 1);
    }

    function test_join_revertsBadSize() public {
        uint256 id = _default();
        vm.startPrank(teams[0]);
        vm.expectRevert(PensDown.BadSize.selector);
        p.join(id, "x", 0);
        vm.expectRevert(PensDown.BadSize.selector);
        p.join(id, "x", 11);
        p.join(id, "x", 10);
        vm.stopPrank();
    }

    function test_attack_joinTwice() public {
        uint256 id = _default();
        _join(id, 0, 2);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.AlreadyJoined.selector);
        p.join(id, "again", 1);
        // ... but the same account can play another quiz.
        uint256 other = _default();
        _join(other, 0, 2);
        assertEq(p.teamOf(other, teams[0]), 1);
    }

    function test_join_twentyFourTeamsThenFull() public {
        uint256 id = _default();
        for (uint256 i; i < 24; i++) _join(id, i, 1);
        assertEq(p.getQuiz(id).teamCount, 24);
        vm.prank(teams[24]);
        vm.expectRevert(PensDown.Full.selector);
        p.join(id, "late", 1);
    }

    function test_join_lateJoinerWhileRoundOneOpen() public {
        uint256 id = _roundOne();
        _join(id, 2, 1); // round 1 is open: still welcome
        assertEq(p.teamOf(id, teams[2]), 3);
        _down(id);
        vm.prank(teams[3]);
        vm.expectRevert(PensDown.TooLate.selector);
        p.join(id, "too late", 1);
    }

    function test_join_deadlineBothSides() public {
        uint256 id = _default();
        uint64 by = p.getQuiz(id).finishBy;
        vm.warp(by);
        _join(id, 0, 1);
        vm.warp(by + 1);
        vm.prank(teams[1]);
        vm.expectRevert(PensDown.TooLate.selector);
        p.join(id, "x", 1);
    }

    function test_join_revertsClosed() public {
        uint256 id = _default();
        vm.prank(host);
        p.cancel(id);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.Closed.selector);
        p.join(id, "x", 1);
    }

    function test_join_revertsNoCash_notApproved() public {
        uint256 id = _default();
        cash.mint(stranger, START);
        vm.prank(stranger);
        vm.expectRevert(PensDown.NoCash.selector);
        p.join(id, "x", 1);
    }

    function test_join_revertsNoCash_tooPoor() public {
        uint256 id = _create(type(uint64).max, 1, 5, _split(10000, 0, 0));
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NoCash.selector);
        p.join(id, "x", 1);
    }

    function test_join_revertsNoCash_tokenMovesNothing() public {
        uint256 id = _default();
        cash.setLazy(true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NoCash.selector);
        p.join(id, "x", 1);
        assertEq(p.getQuiz(id).pot, 0);
        assertEq(p.teamOf(id, teams[0]), 0);
    }

    function test_join_revertsNoCash_tokenReturnsNothing() public {
        uint256 id = _default();
        cash.setSilent(true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NoCash.selector);
        p.join(id, "x", 1);
    }

    function test_join_revertsNoCash_tokenReverts() public {
        uint256 id = _default();
        cash.setBroken(true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NoCash.selector);
        p.join(id, "x", 1);
    }

    // ------------------------------------------------------------------ openRound

    function test_openRound_opens() public {
        uint256 id = _default();
        _join(id, 0, 1);
        vm.expectEmit(true, true, true, true, address(p));
        emit RoundOpened(id, 1);
        _open(id);
        PensDown.Quiz memory q = p.getQuiz(id);
        assertEq(q.currentRound, 1);
        assertTrue(q.roundOpen);
    }

    function test_openRound_reverts() public {
        uint256 id = _default();
        vm.prank(host);
        vm.expectRevert(PensDown.NoTeams.selector);
        p.openRound(id);
        _join(id, 0, 1);
        vm.prank(stranger);
        vm.expectRevert(PensDown.NotHost.selector);
        p.openRound(id);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NotHost.selector);
        p.openRound(id);
        _open(id);
        vm.prank(host);
        vm.expectRevert(PensDown.RoundStillOpen.selector);
        p.openRound(id);
        _down(id);
        _open(id); // round 2 opens before round 1 is marked
        _down(id);
        vm.prank(host);
        vm.expectRevert(PensDown.WrongRound.selector); // both rounds played
        p.openRound(id);
    }

    function test_openRound_revertsClosed() public {
        uint256 id = _default();
        _join(id, 0, 1);
        vm.startPrank(host);
        p.cancel(id);
        vm.expectRevert(PensDown.Closed.selector);
        p.openRound(id);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ handIn

    function test_handIn_storesAndReplaces() public {
        uint256 id = _roundOne();
        vm.expectEmit(true, true, true, true, address(p));
        emit HandedIn(id, 1, teams[0]);
        _hand(id, 1, 0);
        (bytes memory sheet, bytes32 c) = p.getSheet(id, 1, teams[0]);
        assertEq(sheet, SHEET);
        assertEq(c, keccak256(abi.encode(uint256(0), uint8(1))));
        bool[] memory got = p.sheetsIn(id, 1);
        assertEq(got.length, 2);
        assertTrue(got[0]);
        assertFalse(got[1]);

        // A change of mind before pens down replaces the sheet (and still counts once).
        vm.prank(teams[0]);
        p.handIn(id, 1, hex"0102", bytes32(uint256(9)));
        (sheet, c) = p.getSheet(id, 1, teams[0]);
        assertEq(sheet, hex"0102");
        assertEq(c, bytes32(uint256(9)));

        vm.recordLogs();
        _down(id);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs.length, 1);
        assertEq(logs[0].topics[0], keccak256("Sealed(uint256,uint8,uint8)"));
        assertEq(logs[0].topics[1], bytes32(id));
        (uint8 round, uint8 n) = abi.decode(logs[0].data, (uint8, uint8));
        assertEq(round, 1);
        assertEq(n, 1);
    }

    function test_handIn_maxSheet() public {
        uint256 id = _roundOne();
        vm.prank(teams[0]);
        p.handIn(id, 1, new bytes(1024), bytes32(0));
        (bytes memory sheet,) = p.getSheet(id, 1, teams[0]);
        assertEq(sheet.length, 1024);
    }

    function test_handIn_revertsBadSize() public {
        uint256 id = _roundOne();
        vm.startPrank(teams[0]);
        vm.expectRevert(PensDown.BadSize.selector);
        p.handIn(id, 1, "", bytes32(0));
        vm.expectRevert(PensDown.BadSize.selector);
        p.handIn(id, 1, new bytes(1025), bytes32(0));
        vm.stopPrank();
    }

    function test_attack_handInForAnotherTeam() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        vm.prank(stranger);
        vm.expectRevert(PensDown.NotTeam.selector);
        p.handIn(id, 1, hex"bad0", bytes32(0));
        vm.prank(host);
        vm.expectRevert(PensDown.NotTeam.selector);
        p.handIn(id, 1, hex"bad0", bytes32(0));
        // Team 1 handing in writes only its own sheet.
        vm.prank(teams[1]);
        p.handIn(id, 1, hex"b0b0", bytes32(0));
        (bytes memory sheet,) = p.getSheet(id, 1, teams[0]);
        assertEq(sheet, SHEET);
        (sheet,) = p.getSheet(id, 1, stranger);
        assertEq(sheet.length, 0);
    }

    function test_attack_handInAfterPensDown() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _down(id);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.RoundNotOpen.selector);
        p.handIn(id, 1, hex"c4ea70", bytes32(0));
        vm.prank(teams[1]);
        vm.expectRevert(PensDown.RoundNotOpen.selector);
        p.handIn(id, 1, hex"c4ea70", bytes32(0));
        (bytes memory sheet,) = p.getSheet(id, 1, teams[0]);
        assertEq(sheet, SHEET);
        // ... and not into the next round before it opens, nor back into round 1 once it does.
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.WrongRound.selector);
        p.handIn(id, 2, SHEET, bytes32(0));
        _open(id);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.WrongRound.selector);
        p.handIn(id, 1, SHEET, bytes32(0));
        _hand(id, 2, 0);
    }

    function test_handIn_revertsBeforeAnyRound() public {
        uint256 id = _default();
        _join(id, 0, 1);
        vm.startPrank(teams[0]);
        vm.expectRevert(PensDown.RoundNotOpen.selector);
        p.handIn(id, 0, SHEET, bytes32(0));
        vm.expectRevert(PensDown.WrongRound.selector);
        p.handIn(id, 1, SHEET, bytes32(0));
        vm.stopPrank();
    }

    function test_handIn_revertsClosed() public {
        uint256 id = _roundOne();
        vm.prank(host);
        p.cancel(id); // still allowed: no pens down yet
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.Closed.selector);
        p.handIn(id, 1, SHEET, bytes32(0));
    }

    // ------------------------------------------------------------------ pensDown

    function test_pensDown_reverts() public {
        uint256 id = _default();
        vm.prank(host);
        vm.expectRevert(PensDown.RoundNotOpen.selector);
        p.pensDown(id);
        _join(id, 0, 1);
        _open(id);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NotHost.selector);
        p.pensDown(id);
        _down(id);
        assertFalse(p.getQuiz(id).roundOpen);
        vm.prank(host);
        vm.expectRevert(PensDown.RoundNotOpen.selector);
        p.pensDown(id);
    }

    function test_pensDown_withNoSheets() public {
        uint256 id = _roundOne();
        vm.recordLogs();
        _down(id);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        (, uint8 n) = abi.decode(logs[0].data, (uint8, uint8));
        assertEq(n, 0);
        bool[] memory got = p.sheetsIn(id, 1);
        assertFalse(got[0]);
        assertFalse(got[1]);
    }

    // ------------------------------------------------------------------ mark

    function test_mark_scores() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _hand(id, 1, 1);
        _down(id);
        assertEq(p.getMasks(id, 1).length, 0);
        vm.expectEmit(true, true, true, true, address(p));
        emit Marked(id, 1);
        _mark(id, 1, _m(0x3ff, 0x5));
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[0], 10);
        assertEq(scores[1], 2);
        uint16[] memory got = p.getMasks(id, 1);
        assertEq(got.length, 2);
        assertEq(got[0], 0x3ff);
        assertEq(got[1], 0x5);
        assertEq(p.getQuiz(id).markedRounds, 1);
    }

    function test_mark_duringTheNextRound() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _down(id);
        _open(id); // the pub marks round 1 while round 2 is played
        _mark(id, 1, _m(1, 0));
        _hand(id, 2, 1);
        vm.prank(host);
        vm.expectRevert(PensDown.NotSealed.selector);
        p.mark(id, 2, _m(0, 1));
        _down(id);
        _mark(id, 2, _m(0, 1));
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[0], 1);
        assertEq(scores[1], 1);
    }

    function test_mark_reverts() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        vm.startPrank(host);
        vm.expectRevert(PensDown.NotSealed.selector);
        p.mark(id, 1, _m(1, 0));
        vm.expectRevert(PensDown.WrongRound.selector);
        p.mark(id, 0, _m(1, 0));
        p.pensDown(id);
        vm.expectRevert(PensDown.BadSize.selector);
        p.mark(id, 1, _m(1));
        vm.expectRevert(PensDown.BadSize.selector);
        p.mark(id, 1, _m(1, 0, 0));
        vm.expectRevert(PensDown.BadMask.selector);
        p.mark(id, 1, _m(0x400, 0)); // question 11 of 10
        vm.stopPrank();
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NotHost.selector);
        p.mark(id, 1, _m(1, 0));
    }

    function test_mark_allSixteenQuestions() public {
        uint256 id = _create(uint64(D), 1, 16, _split(10000, 0, 0));
        _join(id, 0, 1);
        _open(id);
        _hand(id, 1, 0);
        _down(id);
        _mark(id, 1, _m(0xffff));
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[0], 16);
    }

    function test_attack_markOutOfOrder() public {
        uint256 id = _roundOne();
        _down(id);
        _open(id);
        _down(id);
        vm.startPrank(host);
        vm.expectRevert(PensDown.WrongRound.selector);
        p.mark(id, 2, _m(0, 0));
        vm.expectRevert(PensDown.WrongRound.selector);
        p.mark(id, 3, _m(0, 0));
        p.mark(id, 1, _m(0, 0));
        p.mark(id, 2, _m(0, 0));
        vm.stopPrank();
    }

    function test_attack_markTwice() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _down(id);
        _mark(id, 1, _m(1, 0));
        vm.prank(host);
        vm.expectRevert(PensDown.AlreadyMarked.selector);
        p.mark(id, 1, _m(0x3ff, 0));
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[0], 1);
    }

    function test_attack_hostGivesNoSheetTeamPoints() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _down(id);
        vm.prank(host);
        vm.expectRevert(PensDown.NoSheet.selector);
        p.mark(id, 1, _m(1, 1)); // team 1 handed in nothing
        _mark(id, 1, _m(1, 0));
    }

    // ------------------------------------------------------------------ finish and the payout table

    function test_finish_reverts() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        _down(id);
        _mark(id, 1, _m(1, 0));
        vm.prank(host);
        vm.expectRevert(PensDown.NotAllMarked.selector); // round 2 not played
        p.finish(id);
        _open(id);
        _down(id);
        vm.prank(host);
        vm.expectRevert(PensDown.NotAllMarked.selector); // round 2 not marked
        p.finish(id);
        _mark(id, 2, _m(0, 0));
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NotHost.selector);
        p.finish(id);
        _finish(id);
        assertEq(uint8(p.getQuiz(id).state), uint8(PensDown.State.Finished));
        vm.prank(host);
        vm.expectRevert(PensDown.Closed.selector);
        p.finish(id);
        vm.prank(host);
        vm.expectRevert(PensDown.Closed.selector);
        p.cancel(id);
        vm.prank(teams[2]);
        vm.expectRevert(PensDown.Closed.selector);
        p.join(id, "x", 1);
    }

    function test_payout_winnerTakesAll() public {
        uint16[] memory s = new uint16[](3);
        s[0] = 4;
        s[1] = 9;
        s[2] = 1;
        uint256 id = _playUntilFinish(uint64(10 * D), _split(10000, 0, 0), s, _players(3, 1));
        vm.expectEmit(true, true, true, true, address(p));
        emit Won(id, teams[1], 30 * D, 1);
        vm.expectEmit(true, true, true, true, address(p));
        emit Finished(id);
        _finish(id);
        assertEq(p.owed(teams[1]), 30 * D);
        assertEq(p.owed(teams[0]), 0);
        assertEq(p.owed(teams[2]), 0);
    }

    function test_payout_seventyThirty() public {
        uint16[] memory s = new uint16[](3);
        s[0] = 5;
        s[1] = 3;
        s[2] = 1;
        uint8[] memory pl = new uint8[](3);
        pl[0] = 2;
        pl[1] = 3;
        pl[2] = 5;
        uint256 id = _play(uint64(10 * D), _split(7000, 3000, 0), s, pl);
        assertEq(p.getQuiz(id).pot, 100 * D);
        assertEq(p.owed(teams[0]), 70 * D);
        assertEq(p.owed(teams[1]), 30 * D);
        assertEq(p.owed(teams[2]), 0);
    }

    function test_payout_threeWayTieForFirst() public {
        // Team 0 trails; teams 1-3 tie on top and share 1st+2nd+3rd = everything. 40 CASH / 3
        // leaves one unit over, which goes to team 1, the first of them to join.
        uint16[] memory s = new uint16[](4);
        s[0] = 2;
        s[1] = 7;
        s[2] = 7;
        s[3] = 7;
        _play(uint64(10 * D), _split(5000, 3000, 2000), s, _players(4, 1));
        assertEq(p.owed(teams[0]), 0);
        assertEq(p.owed(teams[1]), 13_333_334);
        assertEq(p.owed(teams[2]), 13_333_333);
        assertEq(p.owed(teams[3]), 13_333_333);
    }

    function test_payout_tieForSecond() public {
        // Pot 35 units: 1st gets 17 (half, rounded down); teams 1 and 2 share 2nd+3rd = 18.
        uint16[] memory s = new uint16[](4);
        s[0] = 9;
        s[1] = 5;
        s[2] = 5;
        s[3] = 1;
        uint8[] memory pl = new uint8[](4);
        pl[0] = 1;
        pl[1] = 1;
        pl[2] = 1;
        pl[3] = 2;
        uint256 id = _playUntilFinish(7, _split(5000, 3000, 2000), s, pl);
        vm.expectEmit(true, true, true, true, address(p));
        emit Won(id, teams[0], 17, 1);
        vm.expectEmit(true, true, true, true, address(p));
        emit Won(id, teams[1], 9, 2);
        vm.expectEmit(true, true, true, true, address(p));
        emit Won(id, teams[2], 9, 2);
        _finish(id);
        assertEq(p.owed(teams[0]), 17);
        assertEq(p.owed(teams[1]), 9);
        assertEq(p.owed(teams[2]), 9);
        assertEq(p.owed(teams[3]), 0);
    }

    function test_payout_fewerTeamsThanPlaces() public {
        uint16[] memory s = new uint16[](2);
        s[0] = 3;
        s[1] = 8;
        _play(uint64(10 * D), _split(5000, 3000, 2000), s, _players(2, 1));
        assertEq(p.owed(teams[1]), 14 * D); // 50% + the empty 3rd place's 20%
        assertEq(p.owed(teams[0]), 6 * D);
    }

    function test_payout_oneTeamTakesAll() public {
        uint16[] memory s = new uint16[](1);
        _play(uint64(10 * D), _split(5000, 3000, 2000), s, _players(1, 3)); // scored nothing, still wins
        assertEq(p.owed(teams[0]), 30 * D);
    }

    function test_payout_dustGoesToFirstJoinedTiedTeam() public {
        // Pot of 4 units, three teams tie for a winner-takes-all: 1 each and the leftover unit to
        // team 1, the first-joined of the three (team 0 trails).
        uint16[] memory s = new uint16[](4);
        s[0] = 1;
        s[1] = 5;
        s[2] = 5;
        s[3] = 5;
        _play(1, _split(10000, 0, 0), s, _players(4, 1));
        assertEq(p.owed(teams[0]), 0);
        assertEq(p.owed(teams[1]), 2);
        assertEq(p.owed(teams[2]), 1);
        assertEq(p.owed(teams[3]), 1);
    }

    function test_payout_tieSpillsPastThirdPlace() public {
        // Four teams level share the whole pot.
        uint16[] memory s = new uint16[](4);
        _play(uint64(10 * D), _split(5000, 3000, 2000), s, _players(4, 1));
        for (uint256 i; i < 4; i++) assertEq(p.owed(teams[i]), 10 * D);
    }

    function test_payout_dustAcrossPlaces() public {
        // A pot of 3 units split 3334/3333/3333: rounding the running total still pays 1 each.
        uint16[] memory s = new uint16[](3);
        s[0] = 3;
        s[1] = 2;
        s[2] = 1;
        _play(1, _split(3334, 3333, 3333), s, _players(3, 1)); // pot 3
        assertEq(p.owed(teams[0]) + p.owed(teams[1]) + p.owed(teams[2]), 3);
        assertEq(p.owed(teams[0]), 1);
        assertEq(p.owed(teams[1]), 1);
        assertEq(p.owed(teams[2]), 1);
    }

    function testFuzz_payoutsAddUpToPot(uint256 seed, uint64 entry) public {
        uint256 n = 1 + (seed % 24);
        uint16[3] memory split = _randomSplit(seed);
        (uint16[] memory scores, uint8[] memory players) = _randomTeams(seed, n, entry);
        uint256 id = _play(entry, split, scores, players);
        _assertPaidInFull(id, scores);
    }

    function _randomSplit(uint256 seed) internal pure returns (uint16[3] memory) {
        uint256 a = uint256(keccak256(abi.encode(seed, uint256(1)))) % 10001;
        uint256 b = uint256(keccak256(abi.encode(seed, uint256(2)))) % (10001 - a);
        uint256 c = 10000 - a - b;
        if (a < b) (a, b) = (b, a);
        if (b < c) (b, c) = (c, b);
        if (a < b) (a, b) = (b, a);
        return _split(uint16(a), uint16(b), uint16(c));
    }

    function _randomTeams(uint256 seed, uint256 n, uint64 entry)
        internal
        returns (uint16[] memory scores, uint8[] memory players)
    {
        uint256 range = 1 + (uint256(keccak256(abi.encode(seed, uint256(3)))) % 17); // 1 means everyone ties at 0
        scores = new uint16[](n);
        players = new uint8[](n);
        for (uint256 i; i < n; i++) {
            scores[i] = uint16(uint256(keccak256(abi.encode(seed, i, uint256(4)))) % range);
            players[i] = uint8(1 + (uint256(keccak256(abi.encode(seed, i, uint256(5)))) % 10));
            cash.mint(teams[i], uint256(entry) * players[i]);
        }
    }

    function _assertPaidInFull(uint256 id, uint16[] memory scores) internal view {
        uint256 sum;
        for (uint256 i; i < scores.length; i++) {
            uint256 got = p.owed(teams[i]);
            sum += got;
            uint256 ahead;
            for (uint256 j; j < scores.length; j++) if (scores[j] > scores[i]) ahead++;
            if (ahead >= 3) assertEq(got, 0); // three teams strictly ahead: out of the money
        }
        assertEq(sum, p.getQuiz(id).pot);
        assertEq(cash.balanceOf(address(p)), sum);
    }

    // ------------------------------------------------------------------ cancel

    function test_cancel_hostBeforeAnyRoundRefundsEveryone() public {
        uint256 id = _default();
        _join(id, 0, 2);
        _join(id, 1, 3);
        vm.expectEmit(true, true, true, true, address(p));
        emit Cancelled(id);
        vm.prank(host);
        p.cancel(id);
        assertEq(uint8(p.getQuiz(id).state), uint8(PensDown.State.Cancelled));
        assertEq(p.owed(teams[0]), 10 * D);
        assertEq(p.owed(teams[1]), 15 * D);
        vm.prank(teams[0]);
        p.withdraw();
        assertEq(cash.balanceOf(teams[0]), START);
    }

    function test_cancel_hostWithNoTeams() public {
        uint256 id = _default();
        vm.prank(host);
        p.cancel(id);
        assertEq(uint8(p.getQuiz(id).state), uint8(PensDown.State.Cancelled));
    }

    function test_cancel_hostWhileRoundOneOpen() public {
        uint256 id = _roundOne();
        _hand(id, 1, 0);
        vm.prank(host);
        p.cancel(id);
        assertEq(p.owed(teams[0]), 10 * D);
    }

    function test_attack_cancelAfterARoundIsSealed() public {
        uint256 id = _roundOne();
        _down(id);
        vm.prank(host);
        vm.expectRevert(PensDown.TooLate.selector);
        p.cancel(id);
        _open(id);
        vm.prank(host);
        vm.expectRevert(PensDown.TooLate.selector);
        p.cancel(id);
    }

    function test_cancel_anyoneAfterDeadlineBothSides() public {
        uint256 id = _roundOne();
        _down(id); // then the host goes quiet
        uint64 by = p.getQuiz(id).finishBy;
        vm.warp(by);
        vm.prank(stranger);
        vm.expectRevert(PensDown.TooEarly.selector);
        p.cancel(id);
        vm.prank(host);
        vm.expectRevert(PensDown.TooLate.selector);
        p.cancel(id);
        vm.warp(by + 1);
        vm.prank(stranger);
        p.cancel(id);
        assertEq(p.owed(teams[0]), 10 * D);
        assertEq(p.owed(teams[1]), 15 * D);
        vm.prank(host);
        vm.expectRevert(PensDown.Closed.selector);
        p.mark(id, 1, _m(0, 0));
    }

    function test_cancel_strangerBeforeAnyRound() public {
        uint256 id = _default();
        vm.prank(stranger);
        vm.expectRevert(PensDown.TooEarly.selector);
        p.cancel(id);
    }

    function test_cancel_twice() public {
        uint256 id = _default();
        _join(id, 0, 1);
        vm.prank(host);
        p.cancel(id);
        vm.prank(host);
        vm.expectRevert(PensDown.Closed.selector);
        p.cancel(id);
        assertEq(p.owed(teams[0]), 5 * D);
    }

    function test_finish_afterDeadlineStillWorks() public {
        uint256 id = _create(uint64(D), 1, 16, _split(10000, 0, 0));
        _join(id, 0, 1);
        _join(id, 1, 1);
        _open(id);
        _hand(id, 1, 0);
        _down(id);
        _mark(id, 1, _m(1, 0));
        vm.warp(p.getQuiz(id).finishBy + 1);
        _finish(id);
        assertEq(p.owed(teams[0]), 2 * D);
        vm.prank(stranger);
        vm.expectRevert(PensDown.Closed.selector);
        p.cancel(id);
    }

    // ------------------------------------------------------------------ withdraw

    function test_withdraw_paysAcrossQuizzes() public {
        uint256 a = _default();
        uint256 b = _default();
        _join(a, 0, 1);
        _join(b, 0, 2);
        vm.startPrank(host);
        p.cancel(a);
        p.cancel(b);
        vm.stopPrank();
        assertEq(p.owed(teams[0]), 15 * D);
        vm.expectEmit(true, true, true, true, address(p));
        emit Withdrawn(teams[0], 15 * D);
        vm.prank(teams[0]);
        p.withdraw();
        assertEq(p.owed(teams[0]), 0);
        assertEq(cash.balanceOf(teams[0]), START);
        assertEq(cash.balanceOf(address(p)), 0);
    }

    function test_attack_withdrawTwice() public {
        uint256 id = _default();
        _join(id, 0, 1);
        _join(id, 1, 1);
        vm.prank(host);
        p.cancel(id);
        vm.prank(teams[0]);
        p.withdraw();
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NothingOwed.selector);
        p.withdraw();
        assertEq(cash.balanceOf(address(p)), 5 * D); // team 1's entry is still there for team 1
    }

    function test_withdraw_revertsNothingOwed() public {
        vm.prank(stranger);
        vm.expectRevert(PensDown.NothingOwed.selector);
        p.withdraw();
    }

    function _owedToTeam0() internal returns (uint256 id) {
        id = _default();
        _join(id, 0, 1);
        vm.prank(host);
        p.cancel(id);
    }

    function test_withdraw_revertsTransferFailed_refused() public {
        _owedToTeam0();
        cash.setRefuse(teams[0], true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.TransferFailed.selector);
        p.withdraw();
        assertEq(p.owed(teams[0]), 5 * D); // nothing lost: try again later
        cash.setRefuse(teams[0], false);
        vm.prank(teams[0]);
        p.withdraw();
        assertEq(cash.balanceOf(teams[0]), START);
    }

    function test_withdraw_revertsTransferFailed_returnsNothing() public {
        _owedToTeam0();
        cash.setSilent(true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.TransferFailed.selector);
        p.withdraw();
        assertEq(p.owed(teams[0]), 5 * D);
    }

    function test_withdraw_revertsTransferFailed_tokenReverts() public {
        _owedToTeam0();
        cash.setBroken(true);
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.TransferFailed.selector);
        p.withdraw();
        assertEq(p.owed(teams[0]), 5 * D);
    }

    function test_attack_reentrancyThroughToken() public {
        uint256 id = _default();
        Reenterer r = new Reenterer(p);
        cash.mint(address(r), 100 * D);
        r.join(id);
        _join(id, 0, 1);
        vm.prank(host);
        p.cancel(id);
        cash.setHook(address(r), true);

        // The reentry fails (nothing owed any more), the token's transfer reverts with it, and
        // the whole withdrawal is undone.
        vm.expectRevert(PensDown.TransferFailed.selector);
        r.withdraw();
        assertEq(p.owed(address(r)), 5 * D);

        // Swallowing the reentry's error: paid once, exactly.
        r.setSwallow(true);
        r.withdraw();
        assertEq(bytes32(r.reentryError()), bytes32(PensDown.NothingOwed.selector));
        assertEq(cash.balanceOf(address(r)), 100 * D);
        assertEq(p.owed(address(r)), 0);
        assertEq(cash.balanceOf(address(p)), 5 * D); // team 0's entry untouched
    }

    // ------------------------------------------------------------------ amounts at the edges

    function test_maximumEntryDoesNotOverflow() public {
        uint64 top = type(uint64).max;
        uint16[] memory s = new uint16[](24);
        s[23] = 16;
        for (uint256 i; i < 24; i++) cash.mint(teams[i], uint256(top) * 10);
        uint256 id = _play(top, _split(10000, 0, 0), s, _players(24, 10));
        uint256 pot = uint256(top) * 240;
        assertEq(p.getQuiz(id).pot, pot);
        assertEq(p.owed(teams[23]), pot);
        vm.prank(teams[23]);
        p.withdraw();
        assertEq(cash.balanceOf(teams[23]), START + pot); // its own entry was minted on top of START
        assertEq(cash.balanceOf(address(p)), 0);
    }

    function test_dustEntry() public {
        uint16[] memory s = new uint16[](2);
        s[0] = 1;
        uint256 id = _play(1, _split(7000, 3000, 0), s, _players(2, 1)); // pot 2: 70% of 2 is 1.4
        assertEq(p.getQuiz(id).pot, 2);
        assertEq(p.owed(teams[0]), 1);
        assertEq(p.owed(teams[1]), 1);
    }

    // ------------------------------------------------------------------ a full night, 24 teams

    function test_fullNightTwentyFourTeams() public {
        uint256 id = _default();
        for (uint256 i; i < 24; i++) _join(id, i, uint8(1 + (i % 10)));
        for (uint8 round = 1; round <= 2; round++) {
            _open(id);
            for (uint256 i; i < 24; i++) if (i % 4 != 3) _hand(id, round, i); // every 4th team forgets
            _down(id);
            uint16[] memory m = new uint16[](24);
            for (uint256 i; i < 24; i++) if (i % 4 != 3) m[i] = uint16((uint256(1) << (i % 11)) - 1);
            _mark(id, round, m);
        }
        bool[] memory got = p.sheetsIn(id, 2);
        assertEq(got.length, 24);
        assertFalse(got[3]);
        assertTrue(got[4]);
        _finish(id);
        PensDown.Quiz memory q = p.getQuiz(id);
        assertEq(uint8(q.state), uint8(PensDown.State.Finished));
        assertEq(q.markedRounds, 2);
        // Scores are 2*(i % 11) for teams that handed in: team 10 and team 21 lead with 20 each,
        // so they share 1st+2nd (100%) and team 10, the first to join, gets any leftover unit.
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[10], 20);
        assertEq(scores[21], 20);
        uint256 half = q.pot / 2;
        assertEq(p.owed(teams[10]), q.pot - half);
        assertEq(p.owed(teams[21]), half);
        for (uint256 i; i < 24; i++) {
            if (i == 10 || i == 21) continue;
            assertEq(p.owed(teams[i]), 0);
        }
        for (uint256 i; i < 24; i++) {
            if (p.owed(teams[i]) == 0) continue;
            vm.prank(teams[i]);
            p.withdraw();
        }
        assertEq(cash.balanceOf(address(p)), 0);
    }

    // ------------------------------------------------------------------ paper teams

    function _hostCash() internal {
        cash.mint(host, START);
        vm.prank(host);
        cash.approve(address(p), type(uint256).max);
    }

    function test_paper_hostPaysEntryAndTeamIsListed() public {
        _hostCash();
        uint256 id = _default();
        _join(id, 0, 4);
        vm.prank(host);
        p.joinPaper(id, "Paper Lions", 3);
        assertEq(cash.balanceOf(host), START - 15 * D);
        (address[] memory who,, uint8[] memory players,) = p.getTeams(id);
        assertEq(who.length, 2);
        assertEq(who[1], host);
        assertEq(players[1], 3);
        bool[] memory paper = p.paperTeams(id);
        assertFalse(paper[0]);
        assertTrue(paper[1]);
        assertEq(p.getQuiz(id).pot, 35 * D);
        assertEq(p.teamOf(id, host), 0);
    }

    function test_paper_onlyHost() public {
        uint256 id = _default();
        vm.prank(teams[0]);
        vm.expectRevert(PensDown.NotHost.selector);
        p.joinPaper(id, "Paper", 2);
    }

    function test_paper_tooLateAfterPensDown() public {
        _hostCash();
        uint256 id = _default();
        _join(id, 0, 2);
        _open(id);
        _down(id);
        vm.prank(host);
        vm.expectRevert(PensDown.TooLate.selector);
        p.joinPaper(id, "Paper", 2);
    }

    function test_paper_badSizeAndFull() public {
        _hostCash();
        uint256 id = _default();
        vm.prank(host);
        vm.expectRevert(PensDown.BadSize.selector);
        p.joinPaper(id, "Paper", 0);
        for (uint256 i; i < 24; i++) _join(id, i, 1);
        vm.prank(host);
        vm.expectRevert(PensDown.Full.selector);
        p.joinPaper(id, "Paper", 1);
    }

    function test_paper_markedWithoutSheetAndWinningsOwedToHost() public {
        _hostCash();
        uint256 id = _create(uint64(5 * D), 1, 10, _split(10000, 0, 0));
        _join(id, 0, 2);
        vm.prank(host);
        p.joinPaper(id, "Paper", 2);
        _open(id);
        _hand(id, 1, 0);
        _down(id);
        _mark(id, 1, _m(uint16(1), uint16(7)));
        (,,, uint16[] memory scores) = p.getTeams(id);
        assertEq(scores[1], 3);
        vm.prank(host);
        p.finish(id);
        assertEq(p.owed(host), 20 * D);
        assertEq(p.owed(teams[0]), 0);
    }

    function test_paper_refundOnCancelGoesToHost() public {
        _hostCash();
        uint256 id = _default();
        vm.prank(host);
        p.joinPaper(id, "Paper", 2);
        vm.prank(host);
        p.cancel(id);
        assertEq(p.owed(host), 10 * D);
    }
}
