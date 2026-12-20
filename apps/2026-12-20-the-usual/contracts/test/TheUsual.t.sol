// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {TheUsual, ICash} from "../TheUsual.sol";

/// Called by MockCash on an address registered as a hook, right after CASH reaches it.
interface IHook {
    function onCash() external;
}

/// A minimal CASH (6 decimals) with switches for the ways a token can misbehave:
/// refuses[to] (paying `to` answers false), hooked[to] (calls back into `to` after paying it),
/// silent (answers with no data), lazy (transferFrom says true and moves nothing), broken (reverts).
contract MockCash {
    uint8 public constant decimals = 6;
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
        allowance[from][msg.sender] = allowed - amount;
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
            if (!ok) revert("CASH: failed");
            assembly {
                return(0, 0)
            }
        }
        return ok;
    }
}

/// A regular who tries to take a refund twice by calling back in while being paid.
contract Reenterer is IHook {
    TheUsual public u;
    uint32 public bakery;
    uint32 public week;
    uint256 public hits;
    bool public reentered;

    constructor(TheUsual u_) {
        u = u_;
    }

    function aim(uint32 bakery_, uint32 week_) external {
        bakery = bakery_;
        week = week_;
    }

    function approve(MockCash c, uint256 amount) external {
        c.approve(address(u), amount);
    }

    function join(uint32 b, uint8[] calldata qty, uint64 cap) external returns (uint32) {
        return u.join(b, qty, 1, cap);
    }

    function refund() external {
        u.refund(bakery, week);
    }

    function onCash() external {
        hits++;
        if (hits > 1) return;
        try u.refund(bakery, week) {
            reentered = true;
        } catch {}
    }
}

contract TheUsualTest is Test {
    TheUsual u;
    MockCash cash;

    address ines = address(0x1E5);
    address mira = address(0x111A);
    address theo = address(0x7E0);
    address june = address(0x1035);
    address leo = address(0x1E0);
    address sam = address(0x5A3);
    address mallory = address(0xBAD);

    uint64 constant C = 1e6; // one CASH
    uint64 constant COUNTRY = 12 * C;
    uint64 constant RYE = 13 * C;
    uint64 constant OLIVE = 14 * C;
    uint64 constant BUNS = 16 * C;

    uint64 constant T0 = 1_766_000_000; // a Monday morning
    uint64 firstPickup;
    uint32 constant PICKUP = 2 hours;
    uint32 constant CUTOFF = 37 hours; // Thursday 8 pm before a Saturday 9 am pickup

    uint32 b; // Ines's bakery

    function setUp() public {
        vm.warp(T0);
        cash = new MockCash();
        u = new TheUsual(ICash(address(cash)));
        firstPickup = T0 + 5 days; // Saturday 9 am
        b = _openBakery(ines);
        address[5] memory people = [mira, theo, june, leo, sam];
        for (uint256 i = 0; i < people.length; i++) {
            cash.mint(people[i], 500 * C);
            vm.prank(people[i]);
            cash.approve(address(u), 200 * C);
        }
    }

    // ------------------------------------------------------------ helpers

    function _openBakery(address who) internal returns (uint32) {
        bytes32[] memory names = new bytes32[](4);
        names[0] = "Country loaf";
        names[1] = "Seeded rye";
        names[2] = "Olive and rosemary";
        names[3] = "Morning buns";
        uint64[] memory prices = new uint64[](4);
        prices[0] = COUNTRY;
        prices[1] = RYE;
        prices[2] = OLIVE;
        prices[3] = BUNS;
        uint16[] memory spares = new uint16[](4);
        spares[0] = 6;
        spares[1] = 2;
        spares[2] = 2;
        spares[3] = 2;
        vm.prank(who);
        return u.openBakery("Small Hours Bakery", names, prices, spares, firstPickup, PICKUP, CUTOFF);
    }

    function _q(uint8 a, uint8 r, uint8 o, uint8 bun) internal pure returns (uint8[] memory q) {
        q = new uint8[](4);
        q[0] = a;
        q[1] = r;
        q[2] = o;
        q[3] = bun;
    }

    function _join(address who, uint8[] memory q, uint8 every, uint64 cap) internal returns (uint32) {
        vm.prank(who);
        return u.join(b, q, every, cap);
    }

    function _ids(uint32 a) internal pure returns (uint32[] memory ids) {
        ids = new uint32[](1);
        ids[0] = a;
    }

    function _ids(uint32 a, uint32 c) internal pure returns (uint32[] memory ids) {
        ids = new uint32[](2);
        ids[0] = a;
        ids[1] = c;
    }

    function _toCutoff(uint32 week) internal {
        vm.warp(u.cutoff(b, week));
    }

    function _toPickupEnd(uint32 week) internal {
        vm.warp(u.pickupEnd(b, week));
    }

    function _run(uint32 week, uint32[] memory ids) internal {
        u.buyUsuals(b, week, ids);
    }

    // ------------------------------------------------------------ the bakery

    function test_openBakery_recordsMenuAndSchedule() public view {
        TheUsual.Bakery memory bk = u.getBakery(b);
        assertEq(bk.baker, ines);
        assertEq(bk.name, bytes32("Small Hours Bakery"));
        assertEq(bk.itemCount, 4);
        assertEq(bk.firstPickup, firstPickup);
        TheUsual.Item[] memory menu = u.getMenu(b);
        assertEq(menu.length, 4);
        assertEq(menu[2].price, OLIVE);
        assertEq(menu[0].spares, 6);
        assertEq(u.cutoff(b, 0), firstPickup - CUTOFF);
        assertEq(u.pickupStart(b, 1), firstPickup + 7 days);
        assertEq(u.openWeek(b), 0);
    }

    function test_openBakery_rejectsBadMenus() public {
        bytes32[] memory none = new bytes32[](0);
        uint64[] memory noPrices = new uint64[](0);
        uint16[] memory noSpares = new uint16[](0);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery("X", none, noPrices, noSpares, firstPickup, PICKUP, CUTOFF);

        bytes32[] memory seven = new bytes32[](7);
        uint64[] memory p7 = new uint64[](7);
        uint16[] memory s7 = new uint16[](7);
        for (uint256 i = 0; i < 7; i++) {
            seven[i] = "Loaf";
            p7[i] = C;
        }
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery("X", seven, p7, s7, firstPickup, PICKUP, CUTOFF);

        bytes32[] memory one = new bytes32[](1);
        one[0] = "Loaf";
        uint64[] memory zero = new uint64[](1);
        uint16[] memory s1 = new uint16[](1);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery("X", one, zero, s1, firstPickup, PICKUP, CUTOFF);

        uint64[] memory p1 = new uint64[](1);
        p1[0] = C;
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery(bytes32(0), one, p1, s1, firstPickup, PICKUP, CUTOFF);

        uint64[] memory p2 = new uint64[](2);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery("X", one, p2, s1, firstPickup, PICKUP, CUTOFF);

        uint16[] memory tooMany = new uint16[](1);
        tooMany[0] = 1000;
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.openBakery("X", one, p1, tooMany, firstPickup, PICKUP, CUTOFF);
    }

    function test_openBakery_rejectsBadTimes() public {
        bytes32[] memory one = new bytes32[](1);
        one[0] = "Loaf";
        uint64[] memory p1 = new uint64[](1);
        p1[0] = C;
        uint16[] memory s1 = new uint16[](1);
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, firstPickup, 0, CUTOFF);
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, firstPickup, 13 hours, CUTOFF);
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, firstPickup, PICKUP, 4 minutes);
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, firstPickup + 10 days, PICKUP, 7 days);
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, T0 + 1 hours, PICKUP, CUTOFF); // cutoff already passed
        vm.expectRevert(TheUsual.BadTimes.selector);
        u.openBakery("X", one, p1, s1, T0 + 40 days, PICKUP, CUTOFF);
    }

    function test_setItem_changesAndAdds() public {
        vm.prank(ines);
        u.setItem(b, 3, "Morning buns", 17 * C, 4);
        assertEq(u.getMenu(b)[3].price, 17 * C);
        vm.prank(ines);
        u.setItem(b, 4, "Focaccia", 9 * C, 3);
        assertEq(u.getBakery(b).itemCount, 5);
        vm.prank(ines);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.setItem(b, 6, "Too far", C, 1);
        vm.prank(ines);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.setItem(b, 0, "Free", 0, 1);
    }

    function test_setItem_onlyBaker() public {
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.setItem(b, 0, "Country loaf", 1, 6);
        vm.expectRevert(TheUsual.NoBakery.selector);
        u.setItem(99, 0, "Country loaf", 1, 6);
    }

    function test_setSpares_perWeek() public {
        uint16[] memory sp = new uint16[](4);
        sp[0] = 10;
        vm.prank(ines);
        u.setSpares(b, 0, sp);
        assertEq(u.sparesOf(b, 0, 0), 10);
        assertEq(u.sparesOf(b, 0, 1), 0);
        assertEq(u.sparesOf(b, 1, 0), 6); // other weeks keep the menu's
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.setSpares(b, 0, sp);
        uint16[] memory wrong = new uint16[](3);
        vm.prank(ines);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.setSpares(b, 0, wrong);
    }

    function test_setSpares_notBelowSold_norPast() public {
        vm.prank(sam);
        u.buySpares(b, 0, _q(2, 0, 0, 0));
        uint16[] memory sp = new uint16[](4);
        sp[0] = 1;
        vm.prank(ines);
        vm.expectRevert(TheUsual.BadMenu.selector);
        u.setSpares(b, 0, sp);
        _toPickupEnd(0);
        sp[0] = 9;
        vm.prank(ines);
        vm.expectRevert(TheUsual.PastWeek.selector);
        u.setSpares(b, 0, sp);
    }

    // ------------------------------------------------------------ the usual

    function test_join_recordsStandingOrder() public {
        uint32 id = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        TheUsual.Usual memory us = u.getUsual(id);
        assertEq(us.regular, mira);
        assertEq(us.bakery, b);
        assertEq(us.qty[0], 1);
        assertEq(us.every, 1);
        assertEq(us.weeklyCap, COUNTRY);
        assertTrue(us.active);
        assertEq(us.startWeek, 0);
        assertEq(u.usualsOf(mira).length, 1);
        assertEq(u.usualsAtBakery(b, 0, 10).length, 1);
        assertEq(u.costOf(id), COUNTRY);
        assertTrue(u.isDue(id, 0));
        assertEq(u.getBakery(b).usualCount, 1);
    }

    function test_join_rejectsOverCapAndBadOrders() public {
        vm.prank(mira);
        vm.expectRevert(TheUsual.OverCap.selector);
        u.join(b, _q(1, 1, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, _q(0, 0, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, _q(13, 0, 0, 0), 1, 1000 * C);
        vm.prank(mira);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, _q(1, 0, 0, 0), 3, COUNTRY);
        uint8[] memory five = new uint8[](5);
        five[0] = 1;
        vm.prank(mira);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, five, 1, COUNTRY);
        uint8[] memory none = new uint8[](0);
        vm.prank(mira);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, none, 1, COUNTRY);
        vm.prank(mira);
        vm.expectRevert(TheUsual.NoBakery.selector);
        u.join(7, _q(1, 0, 0, 0), 1, COUNTRY);
    }

    function test_join_atMostTwentyEach() public {
        for (uint256 i = 0; i < 20; i++) _join(mallory, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(mallory);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.join(b, _q(1, 0, 0, 0), 1, COUNTRY);
    }

    function test_join_afterCutoffStartsNextWeek() public {
        _toCutoff(0);
        uint32 id = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        assertEq(u.getUsual(id).startWeek, 1);
        assertFalse(u.isDue(id, 0));
        assertEq(u.openWeek(b), 1);
    }

    function test_everyOtherWeek_isDueOnAlternateWeeks() public {
        uint32 id = _join(theo, _q(0, 1, 0, 0), 2, RYE);
        assertTrue(u.isDue(id, 0));
        assertFalse(u.isDue(id, 1));
        assertTrue(u.isDue(id, 2));
        assertFalse(u.isDue(99, 0));
    }

    function test_change_onlyHolder_andCap() public {
        uint32 id = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotYours.selector);
        u.change(id, _q(2, 0, 0, 0), 1, 30 * C);
        vm.prank(mira);
        vm.expectRevert(TheUsual.OverCap.selector);
        u.change(id, _q(2, 0, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        u.change(id, _q(2, 0, 0, 0), 1, 24 * C);
        assertEq(u.getUsual(id).qty[0], 2);
        vm.prank(mira);
        vm.expectRevert(TheUsual.NoUsual.selector);
        u.change(42, _q(1, 0, 0, 0), 1, COUNTRY);
    }

    function test_change_cadenceRestartsFromOpenWeek() public {
        uint32 id = _join(theo, _q(0, 1, 0, 0), 1, RYE);
        _toCutoff(0);
        vm.prank(theo);
        u.change(id, _q(0, 1, 0, 0), 2, RYE);
        assertEq(u.getUsual(id).startWeek, 1);
        assertTrue(u.isDue(id, 1));
        assertFalse(u.isDue(id, 2));
    }

    function test_leave_stopsBuying() public {
        uint32 id = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        u.leave(id);
        assertFalse(u.getUsual(id).active);
        vm.prank(mira);
        vm.expectRevert(TheUsual.Ended.selector);
        u.leave(id);
        vm.prank(mira);
        vm.expectRevert(TheUsual.Ended.selector);
        u.skip(id, 0, true);
        _toCutoff(0);
        uint256 before = cash.balanceOf(mira);
        _run(0, _ids(id));
        assertEq(cash.balanceOf(mira), before);
        assertEq(uint8(u.results(id, 0)), uint8(TheUsual.Result.None));
    }

    function test_skip_untilCutoff_andUndo() public {
        uint32 id = _join(june, _q(0, 0, 1, 0), 1, OLIVE);
        vm.prank(june);
        u.skip(id, 0, true);
        assertTrue(u.skipped(id, 0));
        vm.prank(june);
        u.skip(id, 0, false);
        assertFalse(u.skipped(id, 0));
        vm.prank(june);
        u.skip(id, 1, true); // a week ahead
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotYours.selector);
        u.skip(id, 0, true);
        _toCutoff(0);
        vm.prank(june);
        vm.expectRevert(TheUsual.TooLate.selector);
        u.skip(id, 0, true);
    }

    function test_skip_notDue() public {
        uint32 id = _join(theo, _q(0, 1, 0, 0), 2, RYE);
        vm.prank(theo);
        vm.expectRevert(TheUsual.NotDue.selector);
        u.skip(id, 1, true);
    }

    // ------------------------------------------------------------ running the standing orders

    function test_buyUsuals_buysDueAndLeavesReceipts() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 t = _join(theo, _q(1, 1, 0, 0), 1, 25 * C);
        _toCutoff(0);
        vm.expectEmit(true, true, true, true);
        emit TheUsual.Bought(m, 0, mira, COUNTRY);
        _run(0, _ids(m, t));
        assertEq(uint8(u.results(m, 0)), uint8(TheUsual.Result.Bought));
        assertEq(u.paidBy(t, 0), 25 * C);
        assertEq(cash.balanceOf(address(u)), 37 * C);
        TheUsual.Week memory w = u.getWeek(b, 0);
        assertEq(w.held, 37 * C);
        assertEq(w.bought, 2);
        assertEq(cash.allowance(mira, address(u)), 200 * C - COUNTRY);
    }

    function test_buyUsuals_neverTwiceForOneWeek() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        _toCutoff(0);
        _run(0, _ids(m));
        _run(0, _ids(m, m));
        assertEq(cash.balanceOf(address(u)), COUNTRY);
        assertEq(u.getWeek(b, 0).bought, 1);
    }

    function test_buyUsuals_notBeforeCutoff_notAfterPickup() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.expectRevert(TheUsual.TooEarly.selector);
        _run(0, _ids(m));
        _toPickupEnd(0);
        vm.expectRevert(TheUsual.PastWeek.selector);
        _run(0, _ids(m));
        vm.expectRevert(TheUsual.NoBakery.selector);
        u.buyUsuals(9, 0, _ids(m));
    }

    function test_buyUsuals_skippedAndNotDuePayNothing() public {
        uint32 j = _join(june, _q(0, 0, 1, 0), 1, OLIVE);
        uint32 t = _join(theo, _q(0, 1, 0, 0), 2, RYE);
        vm.prank(june);
        u.skip(j, 0, true);
        vm.warp(u.cutoff(b, 1));
        _run(1, _ids(j, t)); // week 1: June due, Theo not
        assertEq(uint8(u.results(j, 1)), uint8(TheUsual.Result.Bought));
        assertEq(uint8(u.results(t, 1)), uint8(TheUsual.Result.None));
        assertEq(cash.balanceOf(address(u)), OLIVE);
    }

    function test_buyUsuals_overCapAfterPriceRise() public {
        uint32 p = _join(mira, _q(0, 0, 0, 1), 1, BUNS);
        vm.prank(ines);
        u.setItem(b, 3, "Morning buns", 17 * C, 2);
        _toCutoff(0);
        vm.expectEmit(true, true, true, true);
        emit TheUsual.NotBought(p, 0, mira, TheUsual.Result.OverCap);
        _run(0, _ids(p));
        assertEq(uint8(u.results(p, 0)), uint8(TheUsual.Result.OverCap));
        assertEq(cash.balanceOf(address(u)), 0);
    }

    function test_buyUsuals_couldNotPay_othersStillRun() public {
        uint32 l = _join(leo, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(leo);
        cash.approve(address(u), 5 * C); // allowance ran down
        _toCutoff(0);
        _run(0, _ids(l, m));
        assertEq(uint8(u.results(l, 0)), uint8(TheUsual.Result.CouldNotPay));
        assertEq(uint8(u.results(m, 0)), uint8(TheUsual.Result.Bought));
        assertEq(cash.balanceOf(leo), 500 * C);
    }

    function test_buyUsuals_couldNotPay_whenBroke() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        cash.transfer(mallory, 495 * C);
        _toCutoff(0);
        _run(0, _ids(m));
        assertEq(uint8(u.results(m, 0)), uint8(TheUsual.Result.CouldNotPay));
    }

    function test_buyUsuals_otherBakerysUsualIgnored() public {
        uint32 b2 = _openBakery(sam);
        vm.prank(mira);
        uint32 other = u.join(b2, _q(1, 0, 0, 0), 1, COUNTRY);
        _toCutoff(0);
        _run(0, _ids(other));
        assertEq(uint8(u.results(other, 0)), uint8(TheUsual.Result.None));
    }

    function test_buyUsuals_atMostSixtyAtOnce() public {
        _toCutoff(0);
        uint32[] memory many = new uint32[](61);
        vm.expectRevert(TheUsual.BadOrder.selector);
        _run(0, many);
    }

    function test_buyUsuals_lazyOrSilentOrBrokenToken() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 t = _join(theo, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 j = _join(june, _q(1, 0, 0, 0), 1, COUNTRY);
        _toCutoff(0);
        cash.setLazy(true);
        _run(0, _ids(m));
        assertEq(uint8(u.results(m, 0)), uint8(TheUsual.Result.CouldNotPay));
        cash.setLazy(false);
        cash.setBroken(true);
        _run(0, _ids(t));
        assertEq(uint8(u.results(t, 0)), uint8(TheUsual.Result.CouldNotPay));
        cash.setBroken(false);
        cash.setSilent(true);
        _run(0, _ids(j)); // answers nothing but moves the money: the balance says it's paid
        assertEq(uint8(u.results(j, 0)), uint8(TheUsual.Result.Bought));
        assertEq(cash.balanceOf(address(u)), COUNTRY);
    }

    function test_buyUsuals_weekOff() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(ines);
        u.cancelWeek(b, 0);
        _toCutoff(0);
        vm.expectRevert(TheUsual.WeekOff.selector);
        _run(0, _ids(m));
    }

    // ------------------------------------------------------------ spares

    function test_buySpares_paysNow_andCannotOversell() public {
        vm.prank(sam);
        u.buySpares(b, 0, _q(2, 0, 0, 0));
        assertEq(cash.balanceOf(address(u)), 24 * C);
        assertEq(u.sparesPaid(b, 0, sam), 24 * C);
        assertEq(u.getSparesBought(b, 0, sam)[0], 2);
        assertEq(u.getWeek(b, 0).sparesSold[0], 2);
        vm.prank(theo);
        vm.expectRevert(TheUsual.SoldOut.selector);
        u.buySpares(b, 0, _q(5, 0, 0, 0));
        vm.prank(theo);
        u.buySpares(b, 0, _q(4, 0, 0, 0));
        vm.prank(mira);
        vm.expectRevert(TheUsual.SoldOut.selector);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
    }

    function test_buySpares_afterCutoffUntilPickupEnds() public {
        _toCutoff(0);
        vm.prank(sam);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
        _toPickupEnd(0);
        vm.prank(sam);
        vm.expectRevert(TheUsual.PastWeek.selector);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
    }

    function test_buySpares_needsCash() public {
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NoCash.selector);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
        vm.prank(sam);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.buySpares(b, 0, _q(0, 0, 0, 0));
        vm.prank(ines);
        u.cancelWeek(b, 0);
        vm.prank(sam);
        vm.expectRevert(TheUsual.WeekOff.selector);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
    }

    // ------------------------------------------------------------ the bake list's views

    function test_weekLines_andSpareLines() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 j = _join(june, _q(0, 0, 1, 0), 1, OLIVE);
        vm.prank(june);
        u.skip(j, 0, true);
        vm.prank(sam);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
        vm.prank(sam);
        u.buySpares(b, 0, _q(1, 0, 0, 0));
        _toCutoff(0);
        _run(0, _ids(m, j));
        address[] memory who = new address[](1);
        who[0] = mira;
        vm.prank(ines);
        u.handOver(b, 0, who);
        TheUsual.Line[] memory lines = u.weekLines(b, 0, 0, 10);
        assertEq(lines.length, 2);
        assertEq(lines[0].id, m);
        assertEq(uint8(lines[0].result), uint8(TheUsual.Result.Bought));
        assertEq(lines[0].paid, COUNTRY);
        assertTrue(lines[0].handedOver);
        assertTrue(lines[1].skipped);
        assertEq(u.weekLines(b, 0, 5, 10).length, 0);
        assertEq(u.weekLines(b, 0, 1, 10).length, 1);
        TheUsual.SpareLine[] memory sp = u.spareLines(b, 0);
        assertEq(sp.length, 1, "one row per buyer");
        assertEq(sp[0].buyer, sam);
        assertEq(sp[0].qty[0], 2);
        assertEq(sp[0].paid, 24 * C);
    }

    // ------------------------------------------------------------ baking, pickup, money

    function test_markBaked_rules() public {
        vm.prank(ines);
        vm.expectRevert(TheUsual.TooEarly.selector);
        u.markBaked(b, 0);
        _toCutoff(0);
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.markBaked(b, 0);
        vm.prank(ines);
        u.markBaked(b, 0);
        assertTrue(u.getWeek(b, 0).baked);
        vm.prank(ines);
        vm.expectRevert(TheUsual.AlreadyBaked.selector);
        u.markBaked(b, 0);
        vm.prank(ines);
        vm.expectRevert(TheUsual.AlreadyBaked.selector);
        u.cancelWeek(b, 0);
        vm.warp(u.pickupEnd(b, 1));
        vm.prank(ines);
        vm.expectRevert(TheUsual.PastWeek.selector);
        u.markBaked(b, 1);
    }

    function test_cancelWeek_rules() public {
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.cancelWeek(b, 0);
        vm.prank(ines);
        u.cancelWeek(b, 0);
        vm.prank(ines);
        vm.expectRevert(TheUsual.WeekOff.selector);
        u.cancelWeek(b, 0);
        vm.prank(ines);
        vm.expectRevert(TheUsual.WeekOff.selector);
        u.markBaked(b, 0);
        _toPickupEnd(1);
        vm.prank(ines);
        vm.expectRevert(TheUsual.PastWeek.selector);
        u.cancelWeek(b, 1);
    }

    function test_handOver_recordsOnce() public {
        address[] memory who = new address[](2);
        who[0] = mira;
        who[1] = mira;
        vm.prank(ines);
        u.handOver(b, 0, who);
        assertTrue(u.handedOver(b, 0, mira));
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.handOver(b, 0, who);
        address[] memory many = new address[](61);
        vm.prank(ines);
        vm.expectRevert(TheUsual.BadOrder.selector);
        u.handOver(b, 0, many);
    }

    function test_collect_paysBakerAfterWindow() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(sam);
        u.buySpares(b, 0, _q(2, 0, 0, 0));
        _toCutoff(0);
        _run(0, _ids(m));
        vm.prank(ines);
        vm.expectRevert(TheUsual.NotBaked.selector);
        u.collect(b, 0);
        vm.prank(ines);
        u.markBaked(b, 0);
        vm.prank(ines);
        vm.expectRevert(TheUsual.NotYet.selector);
        u.collect(b, 0);
        _toPickupEnd(0);
        vm.prank(mallory);
        vm.expectRevert(TheUsual.NotBaker.selector);
        u.collect(b, 0);
        vm.prank(ines);
        u.collect(b, 0);
        assertEq(cash.balanceOf(ines), 36 * C);
        assertEq(cash.balanceOf(address(u)), 0);
        vm.prank(ines);
        vm.expectRevert(TheUsual.AlreadyPaidOut.selector);
        u.collect(b, 0);
        // a baked week can't be refunded, even by a no-show
        vm.prank(mira);
        vm.expectRevert(TheUsual.NotYet.selector);
        u.refund(b, 0);
    }

    function test_collect_refusedTransferFails() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        _toCutoff(0);
        _run(0, _ids(m));
        vm.prank(ines);
        u.markBaked(b, 0);
        _toPickupEnd(0);
        cash.setRefuse(ines, true);
        vm.prank(ines);
        vm.expectRevert(TheUsual.TransferFailed.selector);
        u.collect(b, 0);
        assertFalse(u.getWeek(b, 0).paidOut); // nothing half done: she can try again
        cash.setRefuse(ines, false);
        vm.prank(ines);
        u.collect(b, 0);
        assertEq(cash.balanceOf(ines), COUNTRY);
    }

    function test_refund_whenCancelled_usualsAndSpares() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(mira);
        u.buySpares(b, 0, _q(0, 1, 0, 0));
        _toCutoff(0);
        _run(0, _ids(m));
        vm.prank(mira);
        vm.expectRevert(TheUsual.NotYet.selector);
        u.refund(b, 0);
        vm.prank(ines);
        u.cancelWeek(b, 0);
        uint256 before = cash.balanceOf(mira);
        vm.prank(mira);
        u.refund(b, 0);
        assertEq(cash.balanceOf(mira), before + COUNTRY + RYE);
        vm.prank(mira);
        vm.expectRevert(TheUsual.NothingToRefund.selector);
        u.refund(b, 0);
        vm.prank(sam);
        vm.expectRevert(TheUsual.NothingToRefund.selector);
        u.refund(b, 0);
        assertEq(u.getWeek(b, 0).refunded, COUNTRY + RYE);
        vm.prank(ines);
        vm.expectRevert(TheUsual.NotBaked.selector);
        u.collect(b, 0);
    }

    function test_refund_whenBakerNeverMarksBaked() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        _toCutoff(0);
        _run(0, _ids(m));
        vm.prank(mira);
        vm.expectRevert(TheUsual.NotYet.selector);
        u.refund(b, 0);
        _toPickupEnd(0);
        vm.prank(mira);
        u.refund(b, 0);
        assertEq(cash.balanceOf(mira), 500 * C);
    }

    function test_refund_reentryIsRefused() public {
        Reenterer r = new Reenterer(u);
        cash.mint(address(r), 100 * C);
        r.approve(cash, 100 * C);
        uint32 id = r.join(b, _q(1, 0, 0, 0), COUNTRY);
        _toCutoff(0);
        _run(0, _ids(id));
        vm.prank(ines);
        u.cancelWeek(b, 0);
        r.aim(b, 0);
        cash.setHook(address(r), true);
        r.refund();
        assertFalse(r.reentered());
        assertEq(cash.balanceOf(address(r)), 100 * C);
        assertEq(cash.balanceOf(address(u)), 0);
    }

    // ------------------------------------------------------------ the scenario, end to end

    function test_scenario_week() public {
        uint32 m = _join(mira, _q(1, 0, 0, 0), 1, COUNTRY);
        uint32 t = _join(theo, _q(1, 1, 0, 0), 1, 25 * C);
        uint32 j = _join(june, _q(0, 0, 1, 0), 1, OLIVE);
        uint32 l = _join(leo, _q(1, 0, 0, 0), 1, COUNTRY);
        vm.prank(june);
        u.skip(j, 0, true);
        vm.prank(theo);
        u.buySpares(b, 0, _q(0, 0, 1, 0));
        vm.prank(sam);
        u.buySpares(b, 0, _q(2, 0, 0, 0));
        vm.prank(leo);
        cash.approve(address(u), 0);
        _toCutoff(0);
        uint32[] memory all = new uint32[](4);
        all[0] = m;
        all[1] = t;
        all[2] = j;
        all[3] = l;
        _run(0, all);
        TheUsual.Week memory w = u.getWeek(b, 0);
        assertEq(w.bought, 2);
        assertEq(w.held, COUNTRY + 25 * C + OLIVE + 24 * C);
        vm.prank(ines);
        u.markBaked(b, 0);
        address[] memory here = new address[](1);
        here[0] = mira;
        vm.prank(ines);
        u.handOver(b, 0, here);
        _toPickupEnd(0);
        vm.prank(ines);
        u.collect(b, 0);
        assertEq(cash.balanceOf(ines), w.held);
        // next week, Mira's order runs again; June's isn't skipped any more
        vm.warp(u.cutoff(b, 1));
        _run(1, all);
        assertEq(uint8(u.results(j, 1)), uint8(TheUsual.Result.Bought));
        assertEq(u.getWeek(b, 1).bought, 3);
    }

    // ------------------------------------------------------------ properties

    /// Whatever the prices, quantities and caps, a standing order never pays more than its cap,
    /// and the contract holds exactly what was paid.
    function testFuzz_neverAboveCap(uint8 a, uint8 r, uint64 price, uint64 cap) public {
        a = uint8(bound(a, 0, 12));
        r = uint8(bound(r, 0, 12));
        vm.assume(a + r > 0);
        price = uint64(bound(price, 1, 1000 * C));
        vm.prank(ines);
        u.setItem(b, 0, "Country loaf", price, 6);
        uint256 cost = uint256(a) * price + uint256(r) * RYE;
        cap = uint64(bound(cap, cost, type(uint64).max));
        cash.mint(mira, cost);
        vm.prank(mira);
        cash.approve(address(u), type(uint256).max);
        uint32 id = _join(mira, _q(a, r, 0, 0), 1, cap);
        // the baker raises the price after the order is set
        vm.prank(ines);
        u.setItem(b, 0, "Country loaf", price * 2, 6);
        _toCutoff(0);
        _run(0, _ids(id));
        uint256 paid = u.paidBy(id, 0);
        assertLe(paid, cap);
        assertEq(cash.balanceOf(address(u)), paid);
        assertEq(u.getWeek(b, 0).held, paid);
    }

    /// The largest order there can be (12 of six things at a high price) adds up without overflow.
    function test_largestOrder() public {
        bytes32[] memory names = new bytes32[](6);
        uint64[] memory prices = new uint64[](6);
        uint16[] memory spares = new uint16[](6);
        uint8[] memory q = new uint8[](6);
        for (uint256 i = 0; i < 6; i++) {
            names[i] = "Big";
            prices[i] = type(uint64).max / 50;
            spares[i] = 999;
            q[i] = 12;
        }
        vm.prank(sam);
        uint32 big = u.openBakery("Big", names, prices, spares, firstPickup, PICKUP, CUTOFF);
        vm.prank(mira);
        vm.expectRevert(TheUsual.OverCap.selector);
        u.join(big, q, 1, type(uint64).max);
    }

    /// Dust: a one-unit price runs like any other.
    function test_dustPrice() public {
        vm.prank(ines);
        u.setItem(b, 0, "Crumb", 1, 6);
        uint32 id = _join(mira, _q(1, 0, 0, 0), 1, 1);
        _toCutoff(0);
        _run(0, _ids(id));
        assertEq(u.paidBy(id, 0), 1);
    }
}
