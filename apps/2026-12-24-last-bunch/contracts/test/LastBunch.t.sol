// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {LastBunch, ICash} from "../LastBunch.sol";

/// CASH with switches for the ways a token can misbehave. Keep this one when you replace the example.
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

/// A buyer that tries to be paid twice from inside the payout.
contract Thief {
    LastBunch market;
    uint256 id;
    bool public blocked;

    constructor(LastBunch market_, MockCash cash) {
        market = market_;
        cash.approve(address(market_), type(uint256).max);
    }

    function yes(uint256 id_, uint64 most) external {
        id = id_;
        market.yes(id_, most, "Thief");
    }

    function collect() external {
        market.collect(id);
    }

    function onCash() external {
        try market.collect(id) {} catch {
            blocked = true;
        }
    }
}

contract LastBunchTest is Test {
    MockCash cash;
    LastBunch market;
    address wren = makeAddr("wren");
    address nora = makeAddr("nora");
    address theo = makeAddr("theo");
    address ana = makeAddr("ana");
    uint40 constant ONE = 1_797_714_000; // Saturday, December 19, 2026, 1:00 pm in Los Angeles

    function setUp() public {
        vm.warp(ONE);
        cash = new MockCash();
        market = new LastBunch(ICash(address(cash)));
        address[4] memory all = [wren, nora, theo, ana];
        for (uint256 i = 0; i < 4; i++) _fund(all[i]);
    }

    function _fund(address who) private {
        cash.mint(who, 100e6);
        vm.prank(who);
        cash.approve(address(market), type(uint256).max);
    }

    /// Wren's Saturday: from $12.00, 50 cents every 3 minutes, never under $4.00, closes at 2, collect by 2:30.
    function _terms(uint16 count) private pure returns (LastBunch.Terms memory) {
        return LastBunch.Terms("Halloran Flowers", "Alder Street market", "Paperwhites and eucalyptus", count, 12e6, 4e6, 5e5, 180, ONE + 3600, ONE + 5400);
    }

    function _open(uint16 count) private returns (uint256) {
        vm.prank(wren);
        return market.open(_terms(count));
    }

    function _yes(uint256 id, address who) private returns (uint64 price) {
        (price,) = market.priceNow(id);
        vm.prank(who);
        market.yes(id, price, "Someone");
    }

    // ---------------------------------------------------------------- opening

    function test_open_reads_back() public {
        vm.expectEmit(address(market));
        emit LastBunch.Opened(1, wren, 14, 12e6, 4e6);
        uint256 id = _open(14);
        LastBunch.SaleView memory s = market.sale(id);
        assertEq(s.grower, wren);
        assertEq(s.left, 14);
        assertEq(s.stall, "Halloran Flowers");
        assertEq(s.closesAt, ONE + 3600);
        assertEq(market.openedBy(wren, 0, 5)[0], id);
        assertEq(market.saleCount(), 1);
    }

    function test_open_refuses_bad_terms() public {
        LastBunch.Terms memory t = _terms(0);
        _refused(t, LastBunch.BadCount.selector);
        t = _terms(61);
        _refused(t, LastBunch.BadCount.selector);
        t = _terms(5);
        t.stall = "";
        _refused(t, LastBunch.BadWords.selector);
        t = _terms(5);
        t.what = "0123456789012345678901234567890123456789012345678901234567890";
        _refused(t, LastBunch.BadWords.selector);
        t = _terms(5);
        t.floor = 0;
        _refused(t, LastBunch.BadPrice.selector);
        t = _terms(5);
        t.floor = 13e6;
        _refused(t, LastBunch.BadPrice.selector);
        t = _terms(5);
        t.step = 0;
        _refused(t, LastBunch.BadPrice.selector);
        t = _terms(5);
        t.every = 59;
        _refused(t, LastBunch.BadTimes.selector);
        t = _terms(5);
        t.closesAt = ONE;
        _refused(t, LastBunch.BadTimes.selector);
        t = _terms(5);
        t.closesAt = ONE + 12 hours + 1;
        _refused(t, LastBunch.BadTimes.selector);
        t = _terms(5);
        t.collectBy = t.closesAt - 1;
        _refused(t, LastBunch.BadTimes.selector);
        t = _terms(5);
        t.collectBy = t.closesAt + 12 hours + 1;
        _refused(t, LastBunch.BadTimes.selector);
    }

    function _refused(LastBunch.Terms memory t, bytes4 why) private {
        vm.prank(wren);
        vm.expectRevert(why);
        market.open(t);
    }

    // ---------------------------------------------------------------- the price

    function test_the_price_follows_the_clock() public {
        uint256 id = _open(14);
        uint64 price;
        bool running;
        (price, running) = market.priceNow(id);
        assertEq(price, 12e6);
        assertTrue(running);
        vm.warp(ONE + 179);
        (price,) = market.priceNow(id);
        assertEq(price, 12e6);
        vm.warp(ONE + 180);
        (price,) = market.priceNow(id);
        assertEq(price, 11.5e6);
        vm.warp(ONE + 24 minutes);
        (price,) = market.priceNow(id);
        assertEq(price, 8e6);
        vm.warp(ONE + 3599);
        (price, running) = market.priceNow(id);
        assertEq(price, 4e6);
        assertTrue(running);
        vm.warp(ONE + 3600);
        (price, running) = market.priceNow(id);
        assertEq(price, 4e6);
        assertFalse(running);
    }

    function test_the_last_bunch_sets_the_price_for_everybody() public {
        uint256 id = _open(3);
        vm.warp(ONE + 3 minutes);
        assertEq(_yes(id, nora), 11.5e6);
        vm.warp(ONE + 24 minutes);
        assertEq(_yes(id, theo), 8e6);
        vm.warp(ONE + 33 minutes);
        (uint64 at,) = market.priceNow(id);
        assertEq(at, 6.5e6);
        vm.expectEmit(address(market));
        emit LastBunch.Stopped(id, 6.5e6);
        _yes(id, ana);
        // the clock goes on, the price does not
        vm.warp(ONE + 50 minutes);
        (uint64 price, bool running) = market.priceNow(id);
        assertEq(price, 6.5e6);
        assertFalse(running);
        address[3] memory all = [nora, theo, ana];
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(all[i]);
            market.collect(id);
            assertEq(cash.balanceOf(all[i]), 93.5e6);
        }
        assertEq(cash.balanceOf(wren), 119.5e6);
        assertEq(cash.balanceOf(address(market)), 0);
    }

    function test_bunches_left_at_closing_go_at_the_price_the_clock_ended_on() public {
        uint256 id = _open(14);
        _yes(id, nora);
        vm.warp(ONE + 3600);
        vm.prank(nora);
        market.collect(id);
        assertEq(cash.balanceOf(nora), 96e6);
        assertEq(cash.balanceOf(wren), 104e6);
    }

    // ---------------------------------------------------------------- saying yes

    function test_yes_never_pays_more_than_agreed() public {
        uint256 id = _open(14);
        vm.prank(nora);
        vm.expectRevert(abi.encodeWithSelector(LastBunch.PriceMoved.selector, uint64(12e6)));
        market.yes(id, 11.99e6, "Nora");
        // agreed at 12, landed after a drop: pays the lower price
        vm.warp(ONE + 180);
        vm.prank(nora);
        market.yes(id, 12e6, "Nora");
        assertEq(cash.balanceOf(nora), 88.5e6);
    }

    function test_one_each_and_never_your_own() public {
        uint256 id = _open(14);
        _yes(id, nora);
        vm.prank(nora);
        vm.expectRevert(LastBunch.OneEach.selector);
        market.yes(id, 12e6, "Nora");
        vm.prank(wren);
        vm.expectRevert(LastBunch.OwnStall.selector);
        market.yes(id, 12e6, "Wren");
        vm.prank(theo);
        vm.expectRevert(LastBunch.BadWords.selector);
        market.yes(id, 12e6, "");
        vm.prank(theo);
        vm.expectRevert(LastBunch.NoSale.selector);
        market.yes(99, 12e6, "Theo");
    }

    function test_yes_after_the_stop_or_the_close() public {
        uint256 id = _open(1);
        _yes(id, nora);
        vm.prank(theo);
        vm.expectRevert(LastBunch.NotRunning.selector);
        market.yes(id, 12e6, "Theo");
        id = _open(2);
        vm.warp(ONE + 3600);
        vm.prank(theo);
        vm.expectRevert(LastBunch.NotRunning.selector);
        market.yes(id, 12e6, "Theo");
    }

    function test_yes_without_cash_changes_nothing() public {
        uint256 id = _open(14);
        address joss = makeAddr("joss");
        vm.prank(joss);
        vm.expectRevert(LastBunch.NoCash.selector);
        market.yes(id, 12e6, "Joss");
        assertEq(market.sale(id).left, 14);
        cash.set(false, false, true, address(0));
        vm.prank(nora);
        vm.expectRevert(LastBunch.NoCash.selector);
        market.yes(id, 12e6, "Nora");
        cash.set(false, true, false, address(0));
        vm.prank(nora);
        vm.expectRevert(LastBunch.NoCash.selector);
        market.yes(id, 12e6, "Nora");
        assertEq(market.placeOf(id, nora), 0);
    }

    // ---------------------------------------------------------------- sold for coins

    function test_sold_by_hand_comes_off_the_count_and_can_stop_the_price() public {
        uint256 id = _open(3);
        _yes(id, nora);
        vm.warp(ONE + 12 minutes);
        vm.prank(wren);
        market.soldByHand(id, 1);
        assertEq(market.sale(id).left, 1);
        vm.prank(wren);
        vm.expectRevert(LastBunch.NotThatMany.selector);
        market.soldByHand(id, 2);
        vm.prank(wren);
        vm.expectRevert(LastBunch.NotThatMany.selector);
        market.soldByHand(id, 0);
        vm.prank(nora);
        vm.expectRevert(LastBunch.NotYours.selector);
        market.soldByHand(id, 1);
        vm.prank(wren);
        market.soldByHand(id, 1);
        assertEq(market.sale(id).lastPrice, 10e6);
        vm.prank(wren);
        vm.expectRevert(LastBunch.NotRunning.selector);
        market.soldByHand(id, 1);
    }

    // ---------------------------------------------------------------- collecting

    function test_collect_out_of_order() public {
        uint256 id = _open(2);
        vm.prank(nora);
        vm.expectRevert(LastBunch.NoYes.selector);
        market.collect(id);
        _yes(id, nora);
        vm.prank(nora);
        vm.expectRevert(LastBunch.StillFalling.selector);
        market.collect(id);
        _yes(id, theo);
        vm.startPrank(nora);
        market.collect(id);
        vm.expectRevert(LastBunch.AlreadyDone.selector);
        market.collect(id);
        vm.expectRevert(LastBunch.AlreadyDone.selector);
        market.nobodyThere(id);
        vm.stopPrank();
    }

    function test_nobody_there_refunds_and_parts() public {
        uint256 id = _open(1);
        _yes(id, nora);
        vm.expectEmit(address(market));
        emit LastBunch.NobodyThere(id, nora, 12e6);
        vm.prank(nora);
        market.nobodyThere(id);
        assertEq(cash.balanceOf(nora), 100e6);
        assertEq(market.nobodyCount(wren), 1);
        uint256 next = _open(5);
        vm.prank(nora);
        vm.expectRevert(LastBunch.Parted.selector);
        market.yes(next, 12e6, "Nora");
        // only Wren's stall: another grower's is open to her
        vm.prank(theo);
        uint256 other = market.open(_terms(5));
        _yes(other, nora);
    }

    function test_a_refund_waits_while_others_are_collecting() public {
        uint256 id = _open(3);
        _yes(id, nora);
        _yes(id, theo);
        _yes(id, ana);
        vm.warp(ONE + 41 minutes);
        vm.prank(theo);
        market.collect(id);
        vm.startPrank(nora);
        vm.warp(ONE + 56 minutes - 1);
        vm.expectRevert(abi.encodeWithSelector(LastBunch.SomebodyThere.selector, uint40(ONE + 41 minutes)));
        market.nobodyThere(id);
        // a quarter of an hour with nobody served, and the money is Nora's to take
        vm.warp(ONE + 56 minutes);
        market.nobodyThere(id);
        vm.stopPrank();
        assertEq(cash.balanceOf(nora), 100e6);
    }

    function test_nobody_there_ends_with_collecting() public {
        uint256 id = _open(1);
        _yes(id, nora);
        vm.warp(ONE + 5401);
        vm.prank(nora);
        vm.expectRevert(LastBunch.TooLate.selector);
        market.nobodyThere(id);
    }

    function test_settle_pays_for_bunches_kept_for_people_who_never_came() public {
        uint256 id = _open(3);
        _yes(id, nora);
        vm.warp(ONE + 24 minutes);
        _yes(id, theo);
        _yes(id, ana);
        vm.prank(theo);
        market.collect(id);
        vm.expectRevert(LastBunch.TooEarly.selector);
        market.settle(id, 10);
        vm.warp(ONE + 5401);
        market.settle(id, 1);
        assertEq(cash.balanceOf(nora), 92e6);
        market.settle(id, 10);
        assertEq(cash.balanceOf(ana), 92e6);
        assertEq(cash.balanceOf(wren), 124e6);
        assertEq(cash.balanceOf(address(market)), 0);
        vm.expectRevert(LastBunch.NothingToSettle.selector);
        market.settle(id, 10);
    }

    // ---------------------------------------------------------------- calling it off

    function test_call_off_returns_everything() public {
        uint256 id = _open(3);
        _yes(id, nora);
        _yes(id, theo);
        vm.prank(nora);
        vm.expectRevert(LastBunch.NotYours.selector);
        market.callOff(id);
        vm.prank(wren);
        market.callOff(id);
        vm.prank(ana);
        vm.expectRevert(LastBunch.NotRunning.selector);
        market.yes(id, 12e6, "Ana");
        vm.prank(nora);
        vm.expectRevert(LastBunch.AlreadyDone.selector);
        market.collect(id);
        vm.prank(nora); // anyone can send the refunds
        market.settle(id, 60);
        assertEq(cash.balanceOf(nora), 100e6);
        assertEq(cash.balanceOf(theo), 100e6);
        assertEq(cash.balanceOf(wren), 100e6);
        vm.prank(wren);
        vm.expectRevert(LastBunch.AlreadyDone.selector);
        market.callOff(id);
    }

    function test_no_calling_off_once_a_bunch_has_gone_or_too_late() public {
        uint256 id = _open(1);
        _yes(id, nora);
        vm.prank(nora);
        market.collect(id);
        vm.prank(wren);
        vm.expectRevert(LastBunch.AlreadyDone.selector);
        market.callOff(id);
        id = _open(1);
        vm.warp(ONE + 5401);
        vm.prank(wren);
        vm.expectRevert(LastBunch.TooLate.selector);
        market.callOff(id);
    }

    // ---------------------------------------------------------------- payouts that misbehave

    function test_an_account_that_cannot_receive_holds_nobody_up() public {
        uint256 id = _open(1);
        _yes(id, nora);
        cash.set(true, false, false, address(0));
        vm.prank(nora);
        market.collect(id);
        assertEq(market.owed(wren), 12e6);
        vm.prank(wren);
        vm.expectRevert(LastBunch.TransferFailed.selector);
        market.withdraw();
        cash.set(false, false, false, address(0));
        vm.prank(wren);
        market.withdraw();
        assertEq(cash.balanceOf(wren), 112e6);
        vm.prank(wren);
        vm.expectRevert(LastBunch.NothingOwed.selector);
        market.withdraw();
    }

    function test_collecting_twice_from_inside_the_payout() public {
        uint256 id = _open(2);
        Thief thief = new Thief(market, cash);
        cash.mint(address(thief), 12e6);
        thief.yes(id, 12e6);
        vm.warp(ONE + 24 minutes);
        _yes(id, nora);
        cash.set(false, false, false, address(thief));
        thief.collect();
        assertTrue(thief.blocked());
        assertEq(cash.balanceOf(address(thief)), 4e6);
        assertEq(cash.balanceOf(address(market)), 8e6);
    }

    // ---------------------------------------------------------------- views

    function test_lists() public {
        uint256 id = _open(5);
        _yes(id, nora);
        _yes(id, theo);
        assertEq(market.yeses(id, 0, 10).length, 2);
        assertEq(market.yeses(id, 1, 10)[0].who, theo);
        assertEq(market.yeses(id, 5, 10).length, 0);
        assertEq(market.placeOf(id, theo), 2);
        assertEq(market.saidYesIn(nora, 0, 10)[0], id);
        uint256 id2 = _open(5);
        assertEq(market.openedBy(wren, 0, 1)[0], id2);
        assertEq(market.openedBy(wren, 1, 5)[0], id);
        assertEq(market.openedBy(wren, 9, 5).length, 0);
        vm.expectRevert(LastBunch.NoSale.selector);
        market.sale(9);
    }

    // ---------------------------------------------------------------- the promises, on random sales

    /// Everybody pays one price, nobody pays more than their yes, and every unit comes out again.
    function testFuzz_one_price_for_all_and_nothing_left_behind(uint8 count_, uint8 buyers_, uint256 seed) public {
        uint16 count = uint16(bound(count_, 1, 12));
        uint256 buyers = bound(buyers_, 1, 12);
        uint256 id = _open(count);
        address[] memory who = new address[](buyers);
        uint64[] memory paid = new uint64[](buyers);
        uint256 said = 0;
        for (uint256 i = 0; i < buyers; i++) {
            vm.warp(block.timestamp + (uint256(keccak256(abi.encode(seed, i))) % 500));
            (, bool running) = market.priceNow(id);
            if (!running) break;
            who[i] = address(uint160(0x1000 + i));
            _fund(who[i]);
            paid[i] = _yes(id, who[i]);
            said++;
        }
        vm.warp(ONE + 5401);
        (uint64 last,) = market.priceNow(id);
        for (uint256 i = 0; i < said; i++) {
            assertLe(last, paid[i]);
            if (seed % 2 == 0) {
                vm.prank(who[i]);
                market.collect(id);
            }
        }
        if (said > 0) market.settle(id, 60);
        for (uint256 i = 0; i < said; i++) assertEq(cash.balanceOf(who[i]), 100e6 - last);
        assertEq(cash.balanceOf(wren), 100e6 + said * last);
        assertEq(cash.balanceOf(address(market)), 0);
    }
}
