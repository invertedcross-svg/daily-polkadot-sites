// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {ByTheMinute, ICash} from "../ByTheMinute.sol";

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

/// A caller that tries to be paid twice from inside the payout.
contract Thief {
    ByTheMinute desk;
    uint256 id;
    bool public blocked;

    constructor(ByTheMinute desk_, MockCash cash) {
        desk = desk_;
        cash.approve(address(desk_), type(uint256).max);
    }

    function ask(uint256 page, uint64 limit) external {
        id = desk.ask(page, 1, limit, "");
    }

    function stop() external {
        desk.stop(id);
    }

    function onCash() external {
        try desk.stop(id) {} catch {
            blocked = true;
        }
    }
}

contract ByTheMinuteTest is Test {
    MockCash cash;
    ByTheMinute desk;
    address lina = makeAddr("lina");
    address ana = makeAddr("ana");
    address theo = makeAddr("theo");
    address ada = makeAddr("ada");
    address passer = makeAddr("passer");
    uint64 constant USD = 1e6;
    bytes32 constant KEY = bytes32(uint256(1));

    function setUp() public {
        vm.warp(1_798_000_000);
        cash = new MockCash();
        desk = new ByTheMinute(ICash(address(cash)));
        _fund(theo);
        _fund(ada);
        _fund(lina);
    }

    function _fund(address who) internal {
        cash.mint(who, 1000 * USD);
        vm.prank(who);
        cash.approve(address(desk), type(uint256).max);
    }

    function _terms(uint64 rate, uint16 free, uint16 every, bool walkIn) internal pure returns (ByTheMinute.Terms memory) {
        return ByTheMinute.Terms("Lina Duarte", "Portuguese", rate, free, every, walkIn);
    }

    function _page() internal returns (uint256 id) {
        vm.prank(lina);
        id = desk.openPage(_terms(USD, 2, 10, false), "Lina", KEY);
    }

    function _room() internal returns (uint256 id) {
        vm.prank(lina);
        id = desk.openPage(_terms(400_000, 0, 30, true), "", KEY);
    }

    function _ask(address who, uint256 page, uint64 limit) internal returns (uint256 id) {
        vm.prank(who);
        id = desk.ask(page, 1, limit, hex"0102");
    }

    /// Theo's $15 call, with the clock just started.
    function _running() internal returns (uint256 id) {
        id = _ask(theo, _page(), 15 * USD);
        vm.prank(lina);
        desk.ready(id);
        vm.prank(theo);
        desk.start(id);
    }

    function _see(uint256 id) internal view returns (ByTheMinute.AskView memory) {
        uint256[] memory one = new uint256[](1);
        one[0] = id;
        return desk.asks(one)[0];
    }

    function _keepOn(uint256 id, uint64 more) internal {
        vm.prank(theo);
        desk.keepOn(id, more);
    }

    function _stop(address who, uint256 id) internal {
        vm.prank(who);
        desk.stop(id);
    }

    // ------------------------------------------------------------ the story

    function test_sixteenMinutesWithTwoFreeIsFourteen() public {
        uint256 id = _running();
        assertEq(cash.balanceOf(address(desk)), 15 * USD);
        skip(12 minutes);
        (uint32 mins, uint64 cost) = desk.clock(id);
        assertEq(mins, 12);
        assertEq(cost, 10 * USD);
        _keepOn(id, 0);
        skip(4 minutes + 59);
        _stop(theo, id);
        assertEq(cash.balanceOf(lina), 1014 * USD);
        assertEq(cash.balanceOf(theo), 986 * USD);
        assertEq(cash.balanceOf(address(desk)), 0);
        ByTheMinute.AskView memory a = _see(id);
        assertEq(a.state, 3);
        assertEq(a.mins, 16);
        assertEq(a.paid, 14 * USD);
        assertEq(a.endedBy, theo);
        assertEq(a.sealed_.length, 0);
        ByTheMinute.PageView memory p = desk.page(1);
        assertEq(p.calls, 1);
        assertEq(p.mins, 16);
        assertEq(p.running, 0);
        (mins, cost) = desk.clock(id);
        assertEq(mins, 16);
        assertEq(cost, 14 * USD);
    }

    function test_clockStandsStillUntilTheCallerKeepsOn() public {
        uint256 id = _running();
        skip(3 hours);
        (, uint64 cost) = desk.clock(id);
        assertEq(cost, 10 * USD);
        _keepOn(id, 0);
        skip(1 minutes);
        (, cost) = desk.clock(id);
        assertEq(cost, 11 * USD);
        // Five minutes of money were left, not ten.
        assertEq(_see(id).until, block.timestamp + 4 minutes);
    }

    function test_limitIsUsedUpAndCanBeRaised() public {
        uint256 id = _running();
        skip(12 minutes);
        _keepOn(id, 0);
        skip(3 minutes);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.UsedUp.selector);
        desk.keepOn(id, 0);
        _keepOn(id, 5 * USD);
        skip(1 hours);
        _stop(lina, id);
        assertEq(cash.balanceOf(lina), 1020 * USD);
        assertEq(cash.balanceOf(theo), 980 * USD);
    }

    /// Griefing by never stopping: only what the clock counted is ever paid, and anyone can settle it.
    function test_forgottenStopCostsOneStretch() public {
        uint256 id = _running();
        skip(12 minutes + 15 minutes - 1);
        vm.prank(passer);
        vm.expectRevert(ByTheMinute.TooEarly.selector);
        desk.stop(id);
        skip(1);
        _stop(passer, id);
        assertEq(cash.balanceOf(lina), 1010 * USD);
        assertEq(cash.balanceOf(theo), 990 * USD);
        assertEq(cash.balanceOf(passer), 0);
    }

    /// Griefing by never answering.
    function test_unansweredGoesBack() public {
        uint256 id = _ask(theo, _page(), 15 * USD);
        skip(15 minutes);
        vm.prank(lina);
        vm.expectRevert(ByTheMinute.TooLate.selector);
        desk.ready(id);
        _stop(passer, id);
        assertEq(cash.balanceOf(theo), 1000 * USD);
        assertEq(desk.page(1).calls, 0);
    }

    function test_takenBackBeforeStart() public {
        uint256 page = _page();
        uint256 id = _ask(theo, page, 15 * USD);
        _stop(theo, id);
        id = _ask(theo, page, 15 * USD);
        vm.prank(lina);
        desk.ready(id);
        _stop(theo, id);
        id = _ask(theo, page, 15 * USD);
        _stop(lina, id); // the seller says no
        assertEq(cash.balanceOf(theo), 1000 * USD);
        assertEq(cash.balanceOf(lina), 1000 * USD);
    }

    function test_readyThenNeverStarted() public {
        uint256 id = _ask(theo, _page(), 15 * USD);
        vm.prank(lina);
        desk.ready(id);
        skip(15 minutes);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.TooLate.selector);
        desk.start(id);
        _stop(passer, id);
        assertEq(cash.balanceOf(theo), 1000 * USD);
    }

    function test_sellerEndsItForLess() public {
        uint256 id = _running();
        skip(10 minutes);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.stopFor(id, 0);
        vm.prank(lina);
        desk.stopFor(id, 3 * USD);
        assertEq(cash.balanceOf(lina), 1003 * USD);
        assertEq(cash.balanceOf(theo), 997 * USD);
    }

    function test_sellerCannotTakeMoreThanTheClock() public {
        uint256 id = _running();
        skip(10 minutes);
        vm.prank(lina);
        desk.stopFor(id, type(uint64).max);
        assertEq(cash.balanceOf(lina), 1008 * USD);
    }

    // ------------------------------------------------------------ a room

    function test_walkInStartsAtOnceAndHoldsTheRoom() public {
        uint256 page = _room();
        uint256 id = _ask(theo, page, 24 * USD);
        assertEq(_see(id).state, 2);
        vm.prank(ada);
        vm.expectRevert(ByTheMinute.InUse.selector);
        desk.ask(page, 1, 12 * USD, "");
        // Theo walks off without stopping. Ada's start settles his, up to where the clock stood still.
        skip(45 minutes);
        uint256 next = _ask(ada, page, 12 * USD);
        assertEq(_see(id).state, 3);
        assertEq(_see(next).state, 2);
        assertEq(cash.balanceOf(lina), 1012 * USD);
        assertEq(cash.balanceOf(theo), 988 * USD);
        assertEq(desk.page(page).running, 1);
    }

    function test_aPageThatBecomesARoomWaitsForItsCalls() public {
        uint256 id = _running();
        vm.prank(lina);
        desk.setPage(1, _terms(USD, 0, 30, true));
        vm.prank(ada);
        vm.expectRevert(ByTheMinute.InUse.selector);
        desk.ask(1, 2, 12 * USD, "");
        _stop(theo, id);
        vm.prank(ada);
        desk.ask(1, 2, 12 * USD, "");
    }

    // ------------------------------------------------------------ the page

    /// Front-running: a price raised between reading and asking.
    function test_changedPriceIsRefused() public {
        uint256 page = _page();
        uint256 id = _ask(theo, page, 15 * USD);
        vm.prank(lina);
        desk.setPage(page, _terms(9 * USD, 0, 10, false));
        vm.prank(ada);
        vm.expectRevert(ByTheMinute.Changed.selector);
        desk.ask(page, 1, 15 * USD, "");
        assertEq(_see(id).rate, USD);
        assertEq(desk.page(page).terms.rate, 9 * USD);
    }

    function test_closedPageTakesNoAsksAndFinishesItsOwn() public {
        uint256 id = _running();
        vm.prank(lina);
        desk.setOpen(1, false);
        vm.prank(ada);
        vm.expectRevert(ByTheMinute.PageClosed.selector);
        desk.ask(1, 1, 15 * USD, "");
        skip(5 minutes);
        _stop(theo, id);
        assertEq(cash.balanceOf(lina), 1003 * USD);
    }

    /// Two roles at once: the owner can't be their own caller, and a helper is never paid.
    function test_peopleOnAPage() public {
        uint256 page = _page();
        vm.prank(ana);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.addPerson(page, ana, "Ana", KEY);
        vm.startPrank(lina);
        desk.addPerson(page, ana, "Ana", KEY);
        vm.expectRevert(ByTheMinute.AlreadyThere.selector);
        desk.addPerson(page, ana, "Ana", KEY);
        vm.expectRevert(ByTheMinute.OwnPage.selector);
        desk.ask(page, 1, 15 * USD, "");
        vm.expectRevert(ByTheMinute.OwnPage.selector);
        desk.removePerson(page, lina);
        for (uint160 i = 1; i <= 6; i++) desk.addPerson(page, address(i), "", KEY);
        vm.expectRevert(ByTheMinute.Full.selector);
        desk.addPerson(page, address(99), "", KEY);
        vm.stopPrank();

        uint256 id = _ask(theo, page, 15 * USD);
        vm.prank(ana);
        desk.ready(id);
        assertEq(_see(id).who, ana);
        vm.prank(theo);
        desk.start(id);
        skip(5 minutes);
        _stop(ana, id);
        assertEq(cash.balanceOf(lina), 1003 * USD);
        assertEq(cash.balanceOf(ana), 0);

        vm.prank(ana);
        desk.setKey(page, bytes32(uint256(7)));
        assertEq(desk.page(page).people[1].key, bytes32(uint256(7)));
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.removePerson(page, ana);
        vm.prank(ana);
        desk.removePerson(page, ana);
        assertEq(desk.page(page).people.length, 7);
        assertEq(desk.page(page).people[1].who, address(6));
        vm.prank(lina);
        desk.removePerson(page, address(6));
        assertEq(desk.page(page).people[1].who, address(5));
        vm.prank(lina);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.removePerson(page, ana);
        id = _ask(theo, page, 15 * USD);
        vm.prank(ana);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.ready(id);
        vm.prank(ana);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.setKey(page, KEY);
    }

    function test_badPagesAreRefused() public {
        vm.startPrank(lina);
        vm.expectRevert(ByTheMinute.BadTerms.selector);
        desk.openPage(_terms(0, 2, 10, false), "", KEY);
        vm.expectRevert(ByTheMinute.BadTerms.selector);
        desk.openPage(_terms(USD, 61, 10, false), "", KEY);
        vm.expectRevert(ByTheMinute.BadTerms.selector);
        desk.openPage(_terms(USD, 0, 4, false), "", KEY);
        vm.expectRevert(ByTheMinute.BadTerms.selector);
        desk.openPage(_terms(USD, 0, 121, false), "", KEY);
        ByTheMinute.Terms memory t = _terms(USD, 0, 10, false);
        t.name = "";
        vm.expectRevert(ByTheMinute.BadWords.selector);
        desk.openPage(t, "", KEY);
        vm.expectRevert(ByTheMinute.BadWords.selector);
        desk.openPage(_terms(USD, 0, 10, false), "a name longer than twenty-four", KEY);
        vm.expectRevert(ByTheMinute.NoPage.selector);
        desk.setOpen(9, true);
        vm.expectRevert(ByTheMinute.NoPage.selector);
        desk.page(9);
        vm.stopPrank();
        _page();
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.setPage(1, _terms(USD, 0, 10, false));
    }

    // ------------------------------------------------------------ out of order, twice, for someone else

    function test_outOfOrder() public {
        uint256 id = _ask(theo, _page(), 15 * USD);
        vm.startPrank(theo);
        vm.expectRevert(ByTheMinute.NotReady.selector);
        desk.start(id);
        vm.expectRevert(ByTheMinute.NotRunning.selector);
        desk.keepOn(id, 0);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.ready(id);
        vm.expectRevert(ByTheMinute.NoAsk.selector);
        desk.start(99);
        vm.stopPrank();
        vm.prank(lina);
        desk.ready(id);
        vm.prank(lina);
        vm.expectRevert(ByTheMinute.NotAsked.selector);
        desk.ready(id);
        vm.prank(ada);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.start(id);
        vm.prank(theo);
        desk.start(id);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NotReady.selector);
        desk.start(id);
        vm.prank(lina);
        vm.expectRevert(ByTheMinute.NotYours.selector);
        desk.keepOn(id, 0);
        skip(1 minutes);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.TooEarly.selector);
        desk.keepOn(id, 0);
        _stop(theo, id);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.AlreadyOver.selector);
        desk.stop(id);
        vm.prank(lina);
        vm.expectRevert(ByTheMinute.AlreadyOver.selector);
        desk.stopFor(id, 0);
    }

    function test_dustAndTheMaximum() public {
        uint256 page = _page();
        vm.startPrank(theo);
        vm.expectRevert(ByTheMinute.BadAmount.selector);
        desk.ask(page, 1, USD - 1, "");
        vm.expectRevert(ByTheMinute.BadWords.selector);
        desk.ask(page, 1, USD, new bytes(1001));
        vm.expectRevert(ByTheMinute.NoCash.selector);
        desk.ask(page, 1, 1001 * USD, "");
        vm.stopPrank();
        vm.prank(lina);
        uint256 cheap = desk.openPage(_terms(1, 60, 120, false), "", KEY);
        cash.mint(theo, type(uint64).max);
        uint256 id = _ask(theo, cheap, type(uint64).max);
        vm.prank(lina);
        desk.ready(id);
        vm.prank(theo);
        desk.start(id);
        skip(180 minutes);
        vm.prank(theo);
        vm.expectRevert(); // a limit past the largest number
        desk.keepOn(id, 1);
        for (uint256 i = 0; i < 3; i++) {
            _keepOn(id, 0);
            skip(120 minutes);
        }
        _stop(lina, id);
        assertEq(cash.balanceOf(lina), 1000 * USD + 480);
    }

    // ------------------------------------------------------------ a token that misbehaves

    function test_silentOrLazyCashIsNoCash() public {
        uint256 page = _page();
        cash.set(false, true, false, address(0));
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NoCash.selector);
        desk.ask(page, 1, 15 * USD, "");
        cash.set(false, false, true, address(0));
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NoCash.selector);
        desk.ask(page, 1, 15 * USD, "");
    }

    function test_undeliveredCashWaits() public {
        uint256 id = _running();
        skip(5 minutes);
        cash.set(true, false, false, address(0));
        _stop(theo, id);
        assertEq(desk.owed(lina), 3 * USD);
        assertEq(desk.owed(theo), 12 * USD);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.TransferFailed.selector);
        desk.withdraw();
        cash.set(false, false, false, address(0));
        vm.prank(theo);
        desk.withdraw();
        assertEq(cash.balanceOf(theo), 997 * USD);
        vm.prank(theo);
        vm.expectRevert(ByTheMinute.NothingOwed.selector);
        desk.withdraw();
    }

    function test_noSecondPayoutFromInside() public {
        uint256 page = _page();
        Thief thief = new Thief(desk, cash);
        cash.mint(address(thief), 15 * USD);
        _ask(theo, page, 15 * USD);
        thief.ask(page, 15 * USD);
        cash.set(false, false, false, address(thief));
        thief.stop();
        assertTrue(thief.blocked());
        assertEq(cash.balanceOf(address(thief)), 15 * USD);
        assertEq(cash.balanceOf(address(desk)), 15 * USD);
    }

    // ------------------------------------------------------------ lists

    function test_listsAreNewestFirst() public {
        uint256 page = _page();
        for (uint256 i = 0; i < 3; i++) _ask(theo, page, 15 * USD);
        uint256[] memory l = desk.asksOf(page, 0, 2);
        assertEq(l.length, 2);
        assertEq(l[0], 3);
        l = desk.asksBy(theo, 1, 9);
        assertEq(l.length, 2);
        assertEq(l[0], 2);
        assertEq(desk.asksBy(theo, 9, 9).length, 0);
        assertEq(desk.pagesOf(lina, 0, 9)[0], page);
        assertEq(desk.askCount(), 3);
    }

    // ------------------------------------------------------------ whatever happens

    function testFuzz_nobodyPaysMoreThanTheirMinutes(uint64 limit, uint16 a, uint16 b, uint16 c, bool bySeller) public {
        limit = uint64(bound(limit, USD, 900 * USD));
        uint256 id = _ask(theo, _page(), limit);
        vm.prank(lina);
        desk.ready(id);
        vm.prank(theo);
        desk.start(id);
        skip(a);
        vm.prank(theo);
        try desk.keepOn(id, 0) {} catch {}
        skip(b);
        vm.prank(theo);
        try desk.keepOn(id, 0) {} catch {}
        skip(c);
        _stop(bySeller ? lina : theo, id);
        uint256 paid = cash.balanceOf(lina) - 1000 * USD;
        assertLe(paid, limit);
        assertLe(paid, ((uint256(a) + b + c) / 60) * USD);
        assertLe(paid, 30 * USD); // three stretches at most
        assertEq(cash.balanceOf(theo), 1000 * USD - paid);
        assertEq(cash.balanceOf(address(desk)), 0);
    }
}
