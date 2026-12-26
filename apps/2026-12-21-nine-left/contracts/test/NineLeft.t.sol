// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {NineLeft, ICash} from "../NineLeft.sol";

/// CASH with switches for the ways a token can misbehave.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    bool public refuses; // transfer answers false
    bool public silent; // transfer and transferFrom answer nothing
    bool public lazy; // transferFrom answers true and moves nothing
    address public reenter; // called back when it receives CASH

    function set(bool refuses_, bool silent_, bool lazy_, address reenter_) external {
        (refuses, silent, lazy, reenter) = (refuses_, silent_, lazy_, reenter_);
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (refuses) return false;
        _move(msg.sender, to, amount);
        if (to == reenter) Thief(to).onCash();
        return _answer();
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (lazy) return true;
        allowance[from][msg.sender] -= amount;
        _move(from, to, amount);
        return _answer();
    }

    function _move(address from, address to, uint256 amount) private {
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }

    function _answer() private view returns (bool) {
        if (silent) {
            assembly {
                return(0, 0)
            }
        }
        return true;
    }
}

/// Buys a pack, takes it back, and tries to take it back again from inside the payout.
contract Thief {
    NineLeft at;
    uint32 id;
    bool public blocked;

    constructor(NineLeft at_, MockCash cash) {
        at = at_;
        cash.approve(address(at_), type(uint256).max);
    }

    function buy(uint32 teacher) external {
        id = at.buy(teacher, "Thief", 10, 150e6);
    }

    function back() external {
        at.takeBack(id);
    }

    function onCash() external {
        try at.takeBack(id) {} catch {
            blocked = true;
        }
    }
}

contract NineLeftTest is Test {
    uint64 constant T0 = 1_798_000_000;
    MockCash cash;
    NineLeft app;
    address ines = makeAddr("ines");
    address maren = makeAddr("maren");
    address priya = makeAddr("priya");
    address cy = makeAddr("cy");
    uint32 T; // Ines's page

    function setUp() public {
        vm.warp(T0);
        cash = new MockCash();
        app = new NineLeft(ICash(address(cash)));
        address[4] memory all = [ines, maren, priya, cy];
        for (uint256 i; i < 4; ++i) {
            cash.mint(all[i], 1000e6);
            vm.prank(all[i]);
            cash.approve(address(app), type(uint256).max);
        }
        T = _start(ines, _terms(10, 12, 150e6, 20e6));
    }

    function _terms(uint8 count, uint16 mats, uint128 price, uint128 single) private pure returns (NineLeft.Terms memory) {
        return NineLeft.Terms(count, mats, price, single);
    }

    function _start(address who, NineLeft.Terms memory t) private returns (uint32) {
        vm.prank(who);
        return app.start("Ines", "Yoga", "Trinity Hall", "America/New_York", t);
    }

    /// One class that begins `in_` from now. Returns its id.
    function _add(uint64 in_) private returns (uint32 id) {
        uint64[] memory s = new uint64[](1);
        s[0] = uint64(block.timestamp) + in_;
        vm.prank(ines);
        app.add(s, 60);
        (uint32[] memory ids,) = app.classesOf(T, 0, 1000);
        id = ids[ids.length - 1];
    }

    function _buy(address who) private returns (uint32 id) {
        vm.prank(who);
        id = app.buy(T, "Maren", 10, 150e6);
    }

    /// Holds a class now and has `who` say "I'm here".
    function _attend(address who) private returns (uint32 id) {
        id = _add(10 minutes);
        vm.prank(who);
        app.here(id);
        vm.warp(block.timestamp + 2 days);
    }

    // ------------------------------------------------------------ the core

    function test_one_class_is_paid_and_nine_are_left() public {
        uint32 p = _buy(maren);
        assertEq(cash.balanceOf(address(app)), 150e6);
        assertEq(cash.balanceOf(ines), 1000e6); // she has none of it yet
        uint32 c = _add(10 minutes);
        vm.expectEmit(address(app));
        emit NineLeft.Here(c, maren, p, 15e6, 9);
        vm.prank(maren);
        app.here(c);
        assertEq(cash.balanceOf(ines), 1015e6);
        assertEq(app.teacher(T).aside, 135e6);
        assertEq(app.teacher(T).earned, 15e6);
        (NineLeft.Pack memory pack,) = app.pack(p);
        assertEq(pack.taken, 1);
        NineLeft.Guest[] memory g = app.guests(c);
        assertEq(g.length, 1);
        assertEq(g[0].name, "Maren");
        assertEq(g[0].pack, p);
    }

    /// Out of order, twice, for someone else, too early, too late.
    function test_the_door() public {
        uint32 c = _add(2 hours);
        vm.expectRevert(NineLeft.NoPack.selector);
        vm.prank(maren);
        app.here(c);
        _buy(maren);
        vm.prank(maren);
        vm.expectRevert(NineLeft.DoorShut.selector);
        app.here(c);
        vm.warp(T0 + 90 minutes); // 30 minutes before
        vm.prank(maren);
        app.here(c);
        vm.prank(maren);
        vm.expectRevert(NineLeft.AlreadyIn.selector);
        app.here(c);
        vm.prank(ines); // the teacher cannot spend a student's class
        vm.expectRevert(NineLeft.NoPack.selector);
        app.here(c);
        _buy(priya);
        vm.warp(T0 + 3 hours - 1);
        vm.prank(priya);
        app.here(c);
        _buy(cy);
        vm.warp(T0 + 3 hours); // over
        vm.prank(cy);
        vm.expectRevert(NineLeft.DoorShut.selector);
        app.here(c);
    }

    function test_no_such_class() public {
        vm.expectRevert(NineLeft.NoSuchClass.selector);
        app.here(0);
        vm.expectRevert(NineLeft.NoSuchClass.selector);
        app.here(99);
    }

    function test_the_whole_pack_adds_up_and_then_another_can_be_bought() public {
        uint32 p = _buy(maren);
        vm.prank(maren);
        vm.expectRevert(NineLeft.AlreadyOpen.selector);
        app.buy(T, "Maren", 10, 150e6);
        for (uint256 i; i < 10; ++i) _attend(maren);
        assertEq(cash.balanceOf(ines), 1150e6);
        assertEq(cash.balanceOf(address(app)), 0);
        (NineLeft.Pack memory pack,) = app.pack(p);
        assertEq(pack.state, 2);
        assertEq(app.teacher(T).open, 0);
        vm.prank(maren);
        vm.expectRevert(NineLeft.Closed.selector);
        app.takeBack(p);
        _buy(maren);
        assertEq(app.openPack(T, maren), 2);
    }

    function test_a_full_class() public {
        vm.prank(ines);
        app.terms(_terms(10, 1, 150e6, 20e6));
        uint32 c = _add(10 minutes);
        _buy(maren);
        _buy(priya);
        vm.prank(maren);
        app.here(c);
        vm.prank(priya);
        vm.expectRevert(NineLeft.Full.selector);
        app.here(c);
    }

    function test_walking_in_for_one_class() public {
        uint32 c = _add(10 minutes);
        vm.prank(cy);
        vm.expectRevert(NineLeft.TermsChanged.selector);
        app.walkIn(c, "Cy", 19e6);
        vm.prank(cy);
        app.walkIn(c, "Cy", 20e6);
        assertEq(cash.balanceOf(ines), 1020e6);
        assertEq(cash.balanceOf(address(app)), 0);
        vm.prank(cy);
        vm.expectRevert(NineLeft.AlreadyIn.selector);
        app.walkIn(c, "Cy", 20e6);
    }

    /// One account in both roles gains nothing.
    function test_a_teacher_in_her_own_class() public {
        uint32 p = _buy(ines);
        uint32 c = _add(10 minutes);
        vm.prank(ines);
        app.here(c);
        uint32 d = _add(20 minutes);
        vm.prank(ines);
        vm.expectRevert(NineLeft.AlreadyIn.selector);
        app.here(c);
        vm.prank(ines);
        app.here(d);
        vm.prank(ines);
        app.takeBack(p);
        assertEq(cash.balanceOf(ines), 1000e6);
        assertEq(cash.balanceOf(address(app)), 0);
    }

    // ------------------------------------------------------------ taking it back

    function test_leaving_counts_classes_at_the_one_class_price() public {
        uint32 p = _buy(maren);
        for (uint256 i; i < 6; ++i) _attend(maren);
        (uint128 back, uint128 more, bool full) = app.quote(p);
        assertEq(back, 30e6); // 150 less 6 at 20
        assertEq(more, 30e6);
        assertFalse(full);
        vm.prank(maren);
        app.takeBack(p);
        assertEq(cash.balanceOf(maren), 1000e6 - 120e6);
        assertEq(cash.balanceOf(ines), 1000e6 + 120e6);
        assertEq(cash.balanceOf(address(app)), 0);
    }

    function test_leaving_late_gives_nothing_back_and_never_costs_more() public {
        uint32 p = _buy(maren);
        for (uint256 i; i < 9; ++i) _attend(maren);
        vm.prank(maren);
        app.takeBack(p);
        assertEq(cash.balanceOf(maren), 850e6);
        assertEq(cash.balanceOf(ines), 1150e6);
    }

    function test_three_quiet_weeks_give_it_all_back() public {
        uint32 p = _buy(maren);
        uint32 c = _add(10 minutes);
        vm.prank(maren);
        app.here(c);
        uint64 quiet = app.quietAt(p);
        assertEq(quiet, T0 + 10 minutes + 21 days);
        vm.warp(quiet - 1);
        (uint128 back,, bool full) = app.quote(p);
        assertEq(back, 130e6);
        assertFalse(full);
        vm.warp(quiet);
        vm.prank(cy); // not a stranger's to press while the pack still runs
        vm.expectRevert(NineLeft.NotYours.selector);
        app.takeBack(p);
        vm.prank(maren);
        app.takeBack(p);
        assertEq(cash.balanceOf(maren), 985e6);
        assertEq(cash.balanceOf(ines), 1015e6);
    }

    function test_time_away_moves_both_dates() public {
        uint32 p = _buy(maren);
        (, uint64 ends) = app.pack(p);
        vm.prank(ines);
        app.away(T0 + 3 days, T0 + 14 days);
        (, uint64 later) = app.pack(p);
        assertEq(later, ends + 11 days);
        assertEq(app.quietAt(p), T0 + 21 days + 11 days);
        vm.prank(ines); // changed her mind before it began
        app.away(T0 + 4 days, T0 + 6 days);
        (, later) = app.pack(p);
        assertEq(later, ends + 2 days);
    }

    /// A pack bought after the teacher named her time away lasts longer by it too, and a change of
    /// mind before it begins never makes the pack end early or locks its money.
    function test_a_pack_bought_before_time_away_begins_gets_all_of_it() public {
        vm.prank(ines);
        app.away(T0 + 3 days, T0 + 14 days);
        uint32 p = _buy(maren);
        (, uint64 ends) = app.pack(p);
        assertEq(ends, T0 + 140 days + 11 days);
        vm.prank(ines);
        app.away(T0 + 4 days, T0 + 6 days);
        (, ends) = app.pack(p);
        assertEq(ends, T0 + 140 days + 2 days);
        vm.prank(maren);
        app.takeBack(p);
        vm.warp(T0 + 5 days); // half way through it
        p = _buy(maren);
        (, ends) = app.pack(p);
        assertEq(ends, T0 + 5 days + 140 days + 1 days);
    }

    /// Time away cannot be used to sit on the money.
    function test_time_away_has_limits() public {
        vm.startPrank(ines);
        vm.expectRevert(NineLeft.BadTime.selector);
        app.away(T0, T0 + 1 days);
        vm.expectRevert(NineLeft.BadTime.selector);
        app.away(T0 + 1 days, T0 + 1 days);
        vm.expectRevert(NineLeft.BadTime.selector);
        app.away(T0 + 1 days, T0 + 37 days);
        app.away(T0 + 1 days, T0 + 36 days);
        vm.warp(T0 + 2 days);
        vm.expectRevert(NineLeft.TooSoon.selector);
        app.away(T0 + 40 days, T0 + 41 days);
        app.away(T0 + 96 days, T0 + 97 days);
        vm.stopPrank();
    }

    function test_stopping_lets_anyone_send_the_money_home() public {
        uint32 p = _buy(maren);
        _attend(maren);
        uint32 c = _add(1 hours);
        vm.prank(ines);
        app.stop();
        vm.prank(maren);
        vm.warp(block.timestamp + 40 minutes);
        vm.expectRevert(NineLeft.HasStopped.selector);
        app.here(c);
        vm.prank(cy);
        app.takeBack(p);
        assertEq(cash.balanceOf(maren), 985e6);
        assertEq(cash.balanceOf(address(app)), 0);
        vm.prank(cy);
        vm.expectRevert(NineLeft.Closed.selector);
        app.takeBack(p);
        vm.prank(cy);
        vm.expectRevert(NineLeft.HasStopped.selector);
        app.buy(T, "Cy", 10, 150e6);
        assertEq(_start(ines, _terms(5, 8, 80e6, 20e6)), 2); // and she can begin again
    }

    function test_a_pack_runs_out_after_twenty_weeks() public {
        uint32 p = _buy(maren);
        _buy(priya);
        (, uint64 ends) = app.pack(p);
        assertEq(ends, T0 + 140 days);
        vm.warp(ends - 1 hours);
        uint32 c = _add(20 minutes);
        vm.prank(priya);
        app.here(c); // she is still teaching
        vm.warp(ends - 1);
        vm.prank(cy);
        vm.expectRevert(NineLeft.NotYours.selector);
        app.takeBack(p);
        vm.warp(ends);
        vm.prank(maren);
        vm.expectRevert(NineLeft.PackEnded.selector);
        app.here(c);
        vm.prank(cy); // griefing by never closing does not work: anyone can
        app.takeBack(p);
        assertEq(cash.balanceOf(maren), 1000e6);
    }

    // ------------------------------------------------------------ the teacher

    /// Front-running: terms that move between the look and the purchase stop it.
    function test_new_terms_never_touch_a_pack_already_bought() public {
        uint32 p = _buy(maren);
        vm.prank(ines);
        app.terms(_terms(10, 12, 200e6, 40e6));
        vm.prank(priya);
        vm.expectRevert(NineLeft.TermsChanged.selector);
        app.buy(T, "Priya", 10, 150e6);
        _attend(maren);
        assertEq(cash.balanceOf(ines), 1015e6);
        (uint128 back,,) = app.quote(p);
        assertEq(back, 130e6);
    }

    function test_calling_off() public {
        uint32 c = _add(10 minutes);
        _buy(maren);
        vm.prank(maren);
        vm.expectRevert(NineLeft.NotTeaching.selector);
        app.callOff(c);
        vm.prank(cy);
        app.start("Cy", "Pilates", "Room 2", "UTC", _terms(5, 5, 50e6, 12e6));
        vm.prank(cy);
        vm.expectRevert(NineLeft.NotYours.selector);
        app.callOff(c);
        vm.prank(ines);
        app.callOff(c);
        vm.prank(maren);
        vm.expectRevert(NineLeft.ClassOff.selector);
        app.here(c);
        uint32 d = _add(10 minutes);
        vm.prank(maren);
        app.here(d);
        vm.prank(ines); // not once somebody has paid for it
        vm.expectRevert(NineLeft.Closed.selector);
        app.callOff(d);
    }

    function test_bad_terms_text_and_times() public {
        NineLeft.Terms[6] memory bad = [
            _terms(1, 12, 150e6, 20e6),
            _terms(13, 12, 150e6, 20e6),
            _terms(10, 0, 150e6, 20e6),
            _terms(10, 12, 0, 20e6),
            _terms(10, 12, 150e6, 14e6), // a pack dearer than ten single classes
            _terms(10, 12, 150e6, 151e6)
        ];
        vm.startPrank(ines);
        for (uint256 i; i < 6; ++i) {
            vm.expectRevert(NineLeft.BadTerms.selector);
            app.terms(bad[i]);
        }
        uint64[] memory none = new uint64[](0);
        vm.expectRevert(NineLeft.BadTime.selector);
        app.add(none, 60);
        uint64[] memory past = new uint64[](1);
        past[0] = T0;
        vm.expectRevert(NineLeft.BadTime.selector);
        app.add(past, 60);
        vm.expectRevert(NineLeft.AlreadyTeaching.selector);
        app.start("Ines", "Yoga", "Hall", "UTC", _terms(10, 12, 150e6, 20e6));
        vm.stopPrank();
        vm.prank(maren);
        vm.expectRevert(NineLeft.BadText.selector);
        app.buy(T, "", 10, 150e6);
        vm.prank(maren);
        vm.expectRevert(NineLeft.NoSuchTeacher.selector);
        app.buy(9, "Maren", 10, 150e6);
    }

    function test_views_page_newest_first() public {
        _buy(maren);
        _buy(priya);
        (uint32[] memory ids, NineLeft.Pack[] memory list) = app.packsWith(T, 0, 1);
        assertEq(ids[0], 2);
        assertEq(list[0].who, priya);
        (ids,) = app.packsWith(T, 1, 5);
        assertEq(ids.length, 1);
        (ids,) = app.packsBy(maren, 0, 5);
        assertEq(ids[0], 1);
        (ids,) = app.packsBy(cy, 0, 5);
        assertEq(ids.length, 0);
        uint32 c = _add(1 hours);
        (ids,) = app.classesOf(T, T0 + 2 hours - 1, 5);
        assertEq(ids[0], c);
        (ids,) = app.classesOf(T, T0 + 2 hours, 5);
        assertEq(ids.length, 0);
        assertEq(app.teacherCount(), 1);
    }

    // ------------------------------------------------------------ the money

    function test_a_token_that_lies_or_stays_silent() public {
        cash.set(false, false, true, address(0));
        vm.prank(maren);
        vm.expectRevert(NineLeft.NoCash.selector);
        app.buy(T, "Maren", 10, 150e6);
        cash.set(false, true, false, address(0));
        vm.prank(maren);
        vm.expectRevert(NineLeft.NoCash.selector);
        app.buy(T, "Maren", 10, 150e6);
        cash.set(false, false, false, address(0));
        uint32 p = _buy(maren);
        uint32 c = _add(10 minutes);
        cash.set(true, false, false, address(0));
        vm.prank(maren);
        vm.expectRevert(NineLeft.TransferFailed.selector);
        app.here(c);
        vm.prank(maren);
        vm.expectRevert(NineLeft.TransferFailed.selector);
        app.takeBack(p);
    }

    function test_no_taking_it_back_twice_from_inside() public {
        Thief thief = new Thief(app, cash);
        cash.mint(address(thief), 150e6);
        _buy(maren);
        thief.buy(T);
        cash.set(false, false, false, address(thief));
        thief.back();
        assertTrue(thief.blocked());
        assertEq(cash.balanceOf(address(thief)), 150e6);
        assertEq(cash.balanceOf(address(app)), 150e6);
    }

    /// Whatever the terms and however many classes were taken: every unit is accounted for, leaving
    /// never pays more than the teacher stopping, and nobody pays more than the pack's price.
    function testFuzz_the_closing_rule(uint8 count, uint128 price, uint128 single, uint8 taken) public {
        count = uint8(bound(count, 2, 12));
        price = uint128(bound(price, count, 1000e6));
        single = uint128(bound(single, (uint256(price) + count - 1) / count, price));
        taken = uint8(bound(taken, 0, count - 1));
        vm.prank(ines);
        app.terms(_terms(count, 12, price, single));
        vm.prank(maren);
        uint32 p = app.buy(T, "Maren", count, price);
        for (uint256 i; i < taken; ++i) _attend(maren);
        (uint128 leave, uint128 more, bool full) = app.quote(p);
        assertFalse(full);
        uint256 paid = cash.balanceOf(ines) - 1000e6;
        assertEq(uint256(leave) + more + paid, price);
        uint256 snap = vm.snapshotState();
        vm.prank(ines);
        app.stop();
        (uint128 all, uint128 none, bool now_) = app.quote(p);
        assertTrue(now_);
        assertEq(none, 0);
        assertGe(all, leave);
        assertEq(uint256(all) + paid, price);
        vm.revertToState(snap);
        vm.prank(maren);
        app.takeBack(p);
        assertEq(cash.balanceOf(address(app)), 0);
        assertLe(cash.balanceOf(ines), 1000e6 + uint256(price));
        assertEq(app.teacher(T).aside, 0);
    }
}
