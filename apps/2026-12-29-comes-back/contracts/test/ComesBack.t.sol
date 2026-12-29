// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {ComesBack, ICash} from "../ComesBack.sol";

/// CASH with switches for the ways a token can misbehave.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public blocked; // cannot be paid
    bool public silent; // transferFrom answers nothing
    bool public lazy; // transferFrom answers true and moves nothing
    address public reenter; // called back when it is paid

    function set(bool silent_, bool lazy_, address reenter_) external {
        (silent, lazy, reenter) = (silent_, lazy_, reenter_);
    }

    function block_(address who, bool yes) external {
        blocked[who] = yes;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (blocked[to]) return false;
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        if (to == reenter) Thief(to).onCash();
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (lazy) return true;
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        if (silent) {
            assembly {
                return(0, 0)
            }
        }
        return true;
    }
}

/// A borrower that asks for its money a second time while it is being paid.
contract Thief {
    ComesBack private place;
    uint256 private id;
    bool public stopped;

    constructor(ComesBack place_, MockCash cash) {
        place = place_;
        cash.approve(address(place_), type(uint256).max);
    }

    function lock(address lender, uint128 amount, uint64 day) external {
        id = place.lock(lender, address(0), amount, day, "thief");
    }

    function back() external {
        place.back(id);
    }

    function onCash() external {
        try place.back(id) {} catch {
            stopped = true;
        }
    }
}

contract ComesBackTest is Test {
    MockCash cash;
    ComesBack place;
    address dan = address(0xDA);
    address priya = address(0xB0);
    address sam = address(0x5A);
    address stranger = address(0x99);
    uint128 constant D = 1_000_000;
    uint64 day;

    function setUp() public {
        vm.warp(1_798_000_000);
        cash = new MockCash();
        place = new ComesBack(ICash(address(cash)));
        for (uint256 i = 0; i < 3; i++) {
            address who = [dan, priya, sam][i];
            cash.mint(who, 1000 * D);
            vm.prank(who);
            cash.approve(address(place), type(uint256).max);
        }
        day = uint64(block.timestamp + 5 days);
    }

    function _lock() internal returns (uint256 id) {
        vm.prank(priya);
        id = place.lock(dan, sam, 150 * D, day, "trailer");
    }

    function _claim(uint128 sum) internal returns (uint256 id) {
        id = _lock();
        vm.prank(dan);
        place.claim(id, sum, "light");
    }

    function _worth(address who) internal view returns (uint256) {
        return cash.balanceOf(who) / D;
    }

    // ------------------------------------------------ the promise: it comes back

    function test_quietDayGoesBack() public {
        uint256 id = _lock();
        assertEq(_worth(priya), 850);
        vm.warp(day);
        place.back(id); // anyone may ask, and it still pays Priya
        assertEq(_worth(priya), 1000);
        assertEq(cash.balanceOf(address(place)), 0);
        assertEq(uint8(place.loan(id).state), 3);
    }

    function test_notBeforeTheDay() public {
        uint256 id = _lock();
        vm.warp(day - 1);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.TooEarly.selector, uint256(day)));
        vm.prank(priya);
        place.back(id);
    }

    function test_lenderSendsItBackEarly() public {
        uint256 id = _lock();
        vm.prank(dan);
        place.fine(id);
        assertEq(_worth(priya), 1000);
    }

    function test_onlyTheLenderCanSayFine() public {
        uint256 id = _lock();
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(priya);
        place.fine(id);
    }

    // ------------------------------------------------ a claim

    function test_theRestGoesBackAtOnce() public {
        _claim(40 * D);
        assertEq(_worth(priya), 960);
        assertEq(cash.balanceOf(address(place)), 40 * D);
        assertEq(_worth(dan), 1000);
    }

    function test_borrowerAgrees() public {
        uint256 id = _claim(40 * D);
        vm.prank(priya);
        place.answer(id, 40 * D);
        assertEq(_worth(dan), 1040);
        assertEq(_worth(priya), 960);
        assertEq(place.loan(id).paid, 40 * D);
    }

    function test_lenderTakesAnOffer() public {
        uint256 id = _claim(40 * D);
        vm.prank(priya);
        place.answer(id, 25 * D);
        vm.prank(dan);
        place.accept(id, 25 * D);
        assertEq(_worth(dan), 1025);
        assertEq(_worth(priya), 975);
    }

    /// Attack: the borrower lowers the offer in front of the lender's yes.
    function test_aChangedOfferIsNotAccepted() public {
        uint256 id = _claim(40 * D);
        vm.prank(priya);
        place.answer(id, 25 * D);
        vm.prank(priya);
        place.answer(id, 1 * D);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.OfferChanged.selector, uint256(1 * D)));
        vm.prank(dan);
        place.accept(id, 25 * D);
    }

    function test_noOfferToAccept() public {
        uint256 id = _claim(40 * D);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.OfferChanged.selector, uint256(0)));
        vm.prank(dan);
        place.accept(id, 0);
    }

    function test_deciderAfterAnAnswer() public {
        uint256 id = _claim(40 * D);
        vm.prank(priya);
        place.answer(id, 0);
        vm.prank(sam);
        place.decide(id, 25 * D);
        assertEq(_worth(dan), 1025);
        assertEq(_worth(priya), 975);
        assertEq(cash.balanceOf(address(place)), 0);
    }

    function test_deciderWaitsTwoDaysForAnAnswer() public {
        uint256 id = _claim(40 * D);
        uint256 opens = block.timestamp + 2 days;
        vm.warp(opens - 1);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.TooEarly.selector, opens));
        vm.prank(sam);
        place.decide(id, 40 * D);
        vm.warp(opens);
        vm.prank(sam);
        place.decide(id, 40 * D);
        assertEq(_worth(dan), 1040);
    }

    function test_silenceSendsItBack() public {
        uint256 id = _claim(150 * D);
        uint256 end = block.timestamp + 7 days;
        vm.warp(end - 1);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.TooEarly.selector, end));
        place.back(id);
        vm.warp(end);
        vm.expectRevert(ComesBack.TooLate.selector);
        vm.prank(sam);
        place.decide(id, 150 * D);
        place.back(id);
        assertEq(_worth(priya), 1000);
        assertEq(_worth(dan), 1000);
    }

    /// A claim made just before the day keeps its seven days: the day itself does not end it.
    function test_theDayDoesNotEndAClaim() public {
        uint256 id = _lock();
        vm.warp(day - 1);
        vm.prank(dan);
        place.claim(id, 10 * D, "scratch");
        vm.warp(day);
        vm.expectRevert(abi.encodeWithSelector(ComesBack.TooEarly.selector, uint256(day) - 1 + 7 days));
        place.back(id);
    }

    function test_lenderDropsAClaim() public {
        uint256 id = _claim(40 * D);
        vm.prank(dan);
        place.fine(id);
        assertEq(_worth(priya), 1000);
    }

    /// Attack: the lender claims after the day, or twice, or more than there is, or nothing.
    function test_claimLimits() public {
        uint256 id = _lock();
        vm.startPrank(dan);
        vm.expectRevert(ComesBack.NoAmount.selector);
        place.claim(id, 0, "");
        vm.expectRevert(ComesBack.TooMuch.selector);
        place.claim(id, 150 * D + 1, "");
        place.claim(id, 1, "");
        vm.expectRevert(ComesBack.AlreadyClaimed.selector);
        place.claim(id, 2, "");
        vm.stopPrank();
        vm.prank(priya);
        uint256 other = place.lock(dan, address(0), 5 * D, day, "tent");
        vm.warp(day);
        vm.expectRevert(ComesBack.TooLate.selector);
        vm.prank(dan);
        place.claim(other, 1, "");
    }

    function test_answerAndDecideLimits() public {
        uint256 id = _claim(40 * D);
        vm.expectRevert(ComesBack.TooMuch.selector);
        vm.prank(priya);
        place.answer(id, 40 * D + 1);
        vm.prank(priya);
        place.answer(id, 0);
        vm.expectRevert(ComesBack.TooMuch.selector);
        vm.prank(sam);
        place.decide(id, 40 * D + 1);
    }

    /// Attack: acting in someone else's part.
    function test_everyoneKeepsToTheirPart() public {
        uint256 id = _lock();
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(priya);
        place.claim(id, 1, "");
        vm.prank(dan);
        place.claim(id, 40 * D, "");
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(dan);
        place.answer(id, 40 * D);
        vm.prank(priya);
        place.answer(id, 0);
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(priya);
        place.accept(id, 0);
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(dan);
        place.decide(id, 40 * D);
        vm.expectRevert(ComesBack.NotYours.selector);
        vm.prank(stranger);
        place.decide(id, 40 * D);
    }

    /// With nobody to decide, only the borrower's yes can pay the lender.
    function test_nobodyDecides() public {
        vm.prank(priya);
        uint256 id = place.lock(dan, address(0), 20 * D, day, "drill");
        vm.prank(dan);
        place.claim(id, 20 * D, "");
        vm.warp(block.timestamp + 3 days);
        vm.expectRevert(ComesBack.NotYours.selector);
        place.decide(id, 20 * D);
        vm.warp(block.timestamp + 4 days);
        place.back(id);
        assertEq(_worth(priya), 1000);
    }

    /// Attack: acting out of order, or once it is over.
    function test_order() public {
        uint256 id = _lock();
        vm.expectRevert(ComesBack.NoClaim.selector);
        vm.prank(priya);
        place.answer(id, 0);
        vm.prank(dan);
        place.fine(id);
        vm.expectRevert(ComesBack.AlreadyOver.selector);
        place.back(id);
        vm.expectRevert(ComesBack.AlreadyOver.selector);
        vm.prank(dan);
        place.claim(id, 1, "");
        vm.expectRevert(ComesBack.NoLoan.selector);
        place.back(99);
        vm.expectRevert(ComesBack.NoLoan.selector);
        place.loan(99);
    }

    // ------------------------------------------------ locking

    function test_lockLimits() public {
        vm.startPrank(priya);
        vm.expectRevert(ComesBack.NoAmount.selector);
        place.lock(dan, sam, 0, day, "a");
        vm.expectRevert(ComesBack.BadDay.selector);
        place.lock(dan, sam, D, uint64(block.timestamp), "a");
        vm.expectRevert(ComesBack.BadDay.selector);
        place.lock(dan, sam, D, uint64(block.timestamp + 400 days + 1), "a");
        vm.expectRevert(ComesBack.SamePerson.selector);
        place.lock(address(0), sam, D, day, "a");
        vm.stopPrank();
    }

    /// Attack: one account in two parts, such as a lender who also decides.
    function test_threeDifferentPeople() public {
        vm.startPrank(priya);
        vm.expectRevert(ComesBack.SamePerson.selector);
        place.lock(priya, sam, D, day, "a");
        vm.expectRevert(ComesBack.SamePerson.selector);
        place.lock(dan, dan, D, day, "a");
        vm.expectRevert(ComesBack.SamePerson.selector);
        place.lock(dan, priya, D, day, "a");
        vm.stopPrank();
    }

    function test_aLinkWorksOnce() public {
        uint256 id = _lock();
        vm.expectRevert(abi.encodeWithSelector(ComesBack.LinkUsed.selector, id));
        vm.prank(priya);
        place.lock(dan, sam, 150 * D, day, "trailer");
        assertEq(place.used(dan, "trailer"), id);
    }

    function test_noMoneyNoLoan() public {
        vm.expectRevert(ComesBack.NoCash.selector);
        vm.prank(stranger);
        place.lock(dan, sam, D, day, "a");
        cash.set(false, true, address(0));
        vm.expectRevert(ComesBack.NoCash.selector);
        vm.prank(priya);
        place.lock(dan, sam, D, day, "a");
        cash.set(true, false, address(0));
        vm.expectRevert(ComesBack.NoCash.selector);
        vm.prank(priya);
        place.lock(dan, sam, D, day, "a");
        assertEq(place.count(), 0);
    }

    // ------------------------------------------------ paying out

    /// Attack: a borrower whose account refuses money, so the claim's refund fails and blocks the claim.
    function test_aBlockedAccountCannotStopAClaim() public {
        uint256 id = _lock();
        cash.block_(priya, true);
        vm.prank(dan);
        place.claim(id, 40 * D, "");
        assertEq(place.owed(priya), 110 * D);
        vm.expectRevert(ComesBack.NoCash.selector);
        vm.prank(priya);
        place.withdraw();
        cash.block_(priya, false);
        vm.prank(priya);
        place.withdraw();
        assertEq(_worth(priya), 960);
        vm.expectRevert(ComesBack.NothingOwed.selector);
        vm.prank(priya);
        place.withdraw();
    }

    /// Attack: calling back in while being paid.
    function test_noSecondHelping() public {
        _lock(); // someone else's 150 is in there too
        Thief thief = new Thief(place, cash);
        cash.mint(address(thief), 50 * D);
        thief.lock(dan, 50 * D, day);
        cash.set(false, false, address(thief));
        vm.warp(day);
        thief.back();
        assertTrue(thief.stopped());
        assertEq(cash.balanceOf(address(thief)), 50 * D);
        assertEq(cash.balanceOf(address(place)), 150 * D);
    }

    /// Whatever happens, what went in comes out, and never more than the claim goes to the lender.
    function testFuzz_everyCentIsPaid(uint64 amount, uint64 asked, uint64 offered, uint64 decided, uint8 path) public {
        uint128 a = uint128(bound(amount, 1, 900 * D));
        uint128 c = uint128(bound(asked, 1, a));
        uint128 o = uint128(bound(offered, 0, c));
        uint128 d = uint128(bound(decided, 0, c));
        vm.prank(priya);
        uint256 id = place.lock(dan, sam, a, day, "fuzz");
        uint256 want = 0;
        if (path % 5 == 0) {
            vm.warp(day);
            place.back(id);
        } else {
            vm.prank(dan);
            place.claim(id, c, "");
            if (path % 5 == 1) {
                vm.prank(priya);
                place.answer(id, c);
                want = c;
            } else if (path % 5 == 2 && o < c) {
                vm.prank(priya);
                place.answer(id, o);
                vm.prank(dan);
                place.accept(id, o);
                want = o;
            } else if (path % 5 == 3) {
                vm.warp(block.timestamp + 2 days);
                vm.prank(sam);
                place.decide(id, d);
                want = d;
            } else {
                vm.warp(block.timestamp + 7 days);
                place.back(id);
            }
        }
        assertEq(cash.balanceOf(address(place)), 0);
        assertEq(cash.balanceOf(dan), 1000 * D + want);
        assertEq(cash.balanceOf(priya), 1000 * D - want);
    }

    // ------------------------------------------------ lists

    function test_listsNewestFirst() public {
        for (uint256 i = 0; i < 5; i++) {
            vm.prank(priya);
            place.lock(dan, i == 0 ? sam : address(0), D, day, bytes32(i + 1));
        }
        (uint256[] memory ids, ComesBack.Loan[] memory list) = place.loansOf(dan, 0, 2);
        assertEq(ids.length, 2);
        assertEq(ids[0], 5);
        assertEq(list[1].terms, bytes32(uint256(4)));
        (ids,) = place.loansOf(dan, 4, 10);
        assertEq(ids.length, 1);
        assertEq(ids[0], 1);
        (ids,) = place.loansOf(dan, 9, 10);
        assertEq(ids.length, 0);
        assertEq(place.howMany(sam), 1);
    }
}
