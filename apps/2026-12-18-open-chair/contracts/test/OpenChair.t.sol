// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {OpenChair, ICash} from "../OpenChair.sol";

/// A minimal CASH (6 decimals). refuses[to]: paying `to` answers false and moves nothing.
/// lazy: transferFrom answers true and moves nothing. broken: every transfer reverts.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public refuses;
    bool public lazy;
    bool public broken;

    function setRefuse(address who, bool on) external {
        refuses[who] = on;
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
        require(!broken, "broken");
        if (balanceOf[msg.sender] < amount || refuses[to]) return false;
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(!broken, "broken");
        if (lazy) return true;
        if (allowance[from][msg.sender] < amount || balanceOf[from] < amount) return false;
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// Stands in for the personhood precompile: a status and alias per account.
contract MockPersonhood {
    mapping(address => uint256) public status;
    mapping(address => bytes32) public aliasOf;

    function set(address who, uint256 s, bytes32 a) external {
        status[who] = s;
        aliasOf[who] = a;
    }

    function personhoodStatus(address who, bytes32) external view returns (uint256, bytes32) {
        return (status[who], aliasOf[who]);
    }
}

contract OpenChairTest is Test {
    address constant PRECOMPILE = 0x000000000000000000000000000000000a010000;
    uint256 constant T0 = 1_800_000_000; // on the hour
    uint256 constant D = 1e6;
    uint64 constant DEP = 10e6;
    uint64 constant STEP = 30 minutes;
    uint64 constant S = uint64(T0 + 10 hours); // the slot most tests book

    MockCash cash;
    MockPersonhood people;
    MockPersonhood impl;
    OpenChair oc;
    bytes32 barberAcct = keccak256("kemi's asset hub account");
    address barber;
    address ana = makeAddr("ana");
    address anaTwo = makeAddr("anaTwo");
    address ben = makeAddr("ben");
    address cy = makeAddr("cy");
    address dee = makeAddr("dee");
    address eve = makeAddr("eve");
    address fran = makeAddr("fran");
    address stranger = makeAddr("stranger");
    address[] actors;

    function setUp() public {
        vm.warp(T0);
        cash = new MockCash();
        impl = new MockPersonhood();
        vm.etch(PRECOMPILE, address(impl).code);
        people = MockPersonhood(PRECOMPILE);
        oc = new OpenChair(ICash(address(cash)), keccak256("open-chair"));
        barber = address(uint160(uint256(keccak256(abi.encodePacked(barberAcct)))));
        vm.prank(barber);
        oc.openChair(barberAcct, "Kemi's Cuts", "12 Allen Ave, Ikeja", "Africa/Lagos", _terms());
        address[8] memory all = [ana, anaTwo, ben, cy, dee, eve, fran, stranger];
        for (uint256 i; i < all.length; i++) {
            actors.push(all[i]);
            _fund(all[i]);
        }
    }

    // ------------------------------------------------------------------ helpers

    function _fund(address who) internal {
        cash.mint(who, 1_000 * D);
        vm.prank(who);
        cash.approve(address(oc), type(uint256).max);
    }

    /// Monday to Saturday 9:00 to 19:00, Sunday closed.
    function _week() internal pure returns (uint256 w) {
        for (uint256 d; d < 6; d++) w |= (uint256(540) << (d * 32)) | (uint256(1140) << (d * 32 + 16));
    }

    function _terms() internal pure returns (OpenChair.Terms memory t) {
        t.week = _week();
        t.deposit = DEP;
        t.price = 25e6;
        t.slotMins = 30;
        t.cutoffMins = 120;
    }

    function _openChair(bool peopleOnly) internal returns (uint256 id) {
        OpenChair.Terms memory t = _terms();
        t.peopleOnly = peopleOnly;
        vm.prank(barber);
        id = oc.openChair(barberAcct, "Kemi's Cuts II", "", "Africa/Lagos", t);
    }

    function _at(uint256 secs) internal pure returns (uint64) {
        return uint64(T0 + secs);
    }

    function _str(uint256 n) internal pure returns (string memory) {
        bytes memory b = new bytes(n);
        for (uint256 i; i < n; i++) b[i] = "a";
        return string(b);
    }

    function _book(address who, uint64 start) internal returns (uint256) {
        vm.prank(who);
        return oc.book(0, start);
    }

    function _take(address who, uint64 start) internal returns (uint256) {
        vm.prank(who);
        return oc.take(0, start);
    }

    function _cancel(address who, uint256 b) internal {
        vm.prank(who);
        oc.cancel(b);
    }

    function _checkIn(address who, uint256 b) internal {
        vm.prank(who);
        oc.checkIn(b);
    }

    function _join(address who, uint64 from, uint64 until, uint32 moveFrom) internal {
        vm.prank(who);
        oc.joinWaitlist(0, from, until, moveFrom);
    }

    function _expectBadChair(OpenChair.Terms memory t, string memory name, string memory place, string memory tz)
        internal
    {
        vm.prank(barber);
        vm.expectRevert(OpenChair.BadChair.selector);
        oc.openChair(barberAcct, name, place, tz, t);
    }

    function _assertState(uint256 b, OpenChair.State s) internal view {
        assertEq(uint256(oc.booking(b).state), uint256(s));
    }

    function _rec(uint256 id) internal view returns (OpenChair.Record memory r) {
        (bool ok, bytes memory out) = address(oc).staticcall(abi.encodeWithSelector(oc.records.selector, id));
        require(ok, "records");
        r = abi.decode(out, (OpenChair.Record));
    }

    function _client(address who) internal view returns (OpenChair.ClientRecord memory r) {
        (bool ok, bytes memory out) =
            address(oc).staticcall(abi.encodeWithSelector(oc.clientRecords.selector, uint256(0), who));
        require(ok, "clientRecords");
        r = abi.decode(out, (OpenChair.ClientRecord));
    }

    /// The chair contract's CASH is exactly the live deposits plus what it owes.
    function _assertBalanced() internal view {
        uint256 live;
        uint256 n = oc.chairCount();
        for (uint256 id; id < n; id++) {
            (, OpenChair.Booking[] memory list) = oc.chairBookingsTail(id, 100);
            for (uint256 j; j < list.length; j++) {
                if (list[j].state == OpenChair.State.Booked) live += list[j].deposit;
            }
        }
        uint256 owed = oc.owed(barber);
        for (uint256 i; i < actors.length; i++) owed += oc.owed(actors[i]);
        assertEq(cash.balanceOf(address(oc)), live + owed);
    }

    // ------------------------------------------------------------------ opening a chair

    function test_OpensAChairForTheCallersOwnAccount() public view {
        assertEq(oc.chairCount(), 1);
        assertEq(oc.addressOf(barberAcct), barber);
        OpenChair.Chair memory c = oc.chair(0);
        assertEq(c.barber, barber);
        assertEq(c.barberAccount, barberAcct);
        assertEq(c.name, "Kemi's Cuts");
        assertEq(c.timeZone, "Africa/Lagos");
        assertEq(c.terms.week, _week());
        assertEq(c.terms.deposit, DEP);
        assertEq(c.terms.slotMins, 30);
        assertEq(c.terms.cutoffMins, 120);
        assertFalse(c.terms.paused);
        assertEq(c.createdAt, T0);
        assertEq(oc.WINDOW(), 15 minutes);
    }

    function test_ConstructorNeedsCash() public {
        vm.expectRevert(OpenChair.BadChair.selector);
        new OpenChair(ICash(address(0)), bytes32(0));
    }

    function test_OpenChairNeedsTheCallersAccount() public {
        vm.prank(ana);
        vm.expectRevert(OpenChair.BadAccount.selector);
        oc.openChair(barberAcct, "Not mine", "", "Europe/Paris", _terms());
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.chair(1);
    }

    function test_EthereumDerivedAccountIsItsFirst20Bytes() public {
        bytes32 acct = bytes32(abi.encodePacked(ana, bytes12(0xeeeeeeeeeeeeeeeeeeeeeeee)));
        assertEq(oc.addressOf(acct), ana);
        bytes32 near = bytes32(abi.encodePacked(ana, bytes12(0xeeeeeeeeeeeeeeeeeeeeeeef)));
        assertEq(oc.addressOf(near), address(uint160(uint256(keccak256(abi.encodePacked(near))))));
        OpenChair.Terms memory t = _terms();
        t.paused = true; // a new chair always opens unpaused
        vm.prank(ana);
        uint256 id = oc.openChair(acct, "Ana's", "", "Europe/Lisbon", t);
        assertEq(id, 1);
        assertEq(oc.chair(1).barber, ana);
        assertEq(oc.chair(1).barberAccount, acct);
        assertFalse(oc.chair(1).terms.paused);
    }

    function test_RejectsBadChairs() public {
        OpenChair.Terms memory t = _terms();
        t.slotMins = 25;
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.deposit = 0;
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.deposit = uint64(500e6 + 1);
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.price = uint64(10_000e6 + 1);
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.cutoffMins = 2 days / 1 minutes + 1;
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.week = (t.week & ~(uint256(0xffffffff) << 64)) | (uint256(600) << 64) | (uint256(500) << 80); // Wednesday closes before it opens
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        t.week = uint256(1441) << 16; // Monday closes after midnight
        _expectBadChair(t, "Cuts", "", "Africa/Lagos");
        t = _terms();
        _expectBadChair(t, "", "", "Africa/Lagos");
        _expectBadChair(t, _str(41), "", "Africa/Lagos");
        _expectBadChair(t, "Cuts", _str(61), "Africa/Lagos");
        _expectBadChair(t, "Cuts", "", "");
        _expectBadChair(t, "Cuts", "", _str(41));
        // the edges that pass
        t.deposit = uint64(500e6);
        t.cutoffMins = 2 days / 1 minutes;
        t.slotMins = 60;
        vm.prank(barber);
        oc.openChair(barberAcct, _str(40), _str(60), _str(40), t);
        assertEq(oc.chairCount(), 2);
    }

    function test_SetTermsOnlyByTheBarberAndKeepsSlotLength() public {
        uint256 first = _book(ana, S);
        OpenChair.Terms memory t = _terms();
        t.deposit = 20e6;
        t.cutoffMins = 30;
        t.slotMins = 60;
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotBarber.selector);
        oc.setTerms(0, t);
        vm.prank(barber);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.setTerms(7, t);
        vm.prank(barber);
        oc.setTerms(0, t);
        OpenChair.Chair memory c = oc.chair(0);
        assertEq(c.terms.slotMins, 30);
        assertEq(c.terms.deposit, 20e6);
        assertEq(c.terms.cutoffMins, 30);
        uint256 second = _book(ben, S + STEP); // still half-hour slots
        assertEq(oc.booking(second).deposit, 20e6);
        assertEq(oc.booking(second).cutoffMins, 30);
        assertEq(oc.booking(first).deposit, DEP); // an old booking keeps its terms
        assertEq(oc.booking(first).cutoffMins, 120);
        t.deposit = 0;
        vm.prank(barber);
        vm.expectRevert(OpenChair.BadChair.selector);
        oc.setTerms(0, t);
        _assertBalanced();
    }

    // ------------------------------------------------------------------ booking

    function test_BookPullsTheDeposit() public {
        uint256 before = cash.balanceOf(ana);
        uint256 b = _book(ana, S);
        assertEq(b, 1);
        assertEq(cash.balanceOf(ana), before - DEP);
        assertEq(cash.balanceOf(address(oc)), DEP);
        OpenChair.Booking memory k = oc.booking(b);
        assertEq(k.chair, 0);
        assertEq(k.client, ana);
        assertEq(k.start, S);
        assertEq(k.deposit, DEP);
        assertEq(k.slotMins, 30);
        assertEq(k.cutoffMins, 120);
        assertEq(k.bookedAt, T0);
        assertFalse(k.viaWaitlist);
        assertEq(k.alias_, bytes32(0));
        assertEq(oc.slotBooking(0, S), 1);
        assertEq(oc.held(0, ana), 1);
        assertEq(_rec(0).bookings, 1);
        uint32[] memory s = oc.slots(0, S - STEP, 3);
        assertEq(s[0], 0);
        assertEq(s[1], 1);
        assertEq(s[2], 0);
        (uint32[] memory ids,) = oc.clientBookingsTail(ana, 10);
        assertEq(ids.length, 1);
        assertEq(ids[0], 1);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.booking(0);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.booking(2);
        _assertBalanced();
    }

    function test_BookRejectsBadSlots() public {
        vm.expectRevert(OpenChair.BadSlot.selector);
        _book(ana, S + 60); // not on the half hour
        vm.expectRevert(OpenChair.BadSlot.selector);
        _book(ana, uint64(T0)); // now is not the future
        vm.expectRevert(OpenChair.BadSlot.selector);
        _book(ana, uint64(T0 - STEP)); // the past
        vm.expectRevert(OpenChair.BadSlot.selector);
        _book(ana, uint64(T0 + 60 days + STEP)); // too far ahead
        _book(ana, uint64(T0 + 60 days)); // the furthest allowed
        _book(ana, uint64(T0 + STEP)); // the very next slot
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.book(3, S);
    }

    function test_SlotTaken() public {
        _book(ana, S);
        vm.expectRevert(OpenChair.SlotTaken.selector);
        _book(ben, S);
        vm.expectRevert(OpenChair.SlotTaken.selector);
        _book(ana, S);
    }

    function test_PausedChairTakesNoBookings() public {
        OpenChair.Terms memory t = _terms();
        t.paused = true;
        vm.prank(barber);
        oc.setTerms(0, t);
        vm.expectRevert(OpenChair.Paused.selector);
        _book(ana, S);
        t.paused = false;
        vm.prank(barber);
        oc.setTerms(0, t);
        _book(ana, S);
    }

    function test_AtMostFourLiveBookings() public {
        uint256 first = _book(ana, S);
        for (uint64 i = 1; i < 4; i++) _book(ana, S + i * STEP);
        assertEq(oc.held(0, ana), 4);
        vm.expectRevert(OpenChair.TooMany.selector);
        _book(ana, S + 4 * STEP);
        _cancel(ana, first);
        _book(ana, S + 4 * STEP);
        assertEq(oc.held(0, ana), 4);
        uint256 other = _openChair(false);
        vm.prank(ana); // the limit is per chair
        oc.book(other, S);
    }

    function test_NoCashWhenTheDepositDoesNotArrive() public {
        address poor = makeAddr("poor");
        cash.mint(poor, 100 * D); // no approval: transferFrom answers false
        vm.expectRevert(OpenChair.NoCash.selector);
        _book(poor, S);
        cash.setLazy(true); // answers true but moves nothing
        vm.expectRevert(OpenChair.NoCash.selector);
        _book(ana, S);
        cash.setLazy(false);
        cash.setBroken(true); // reverts
        vm.expectRevert(OpenChair.NoCash.selector);
        _book(ana, S);
        cash.setBroken(false);
        _book(ana, S);
        _assertBalanced();
    }

    function test_BlockedClientCantBookOrWait() public {
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotBarber.selector);
        oc.setBlocked(0, ben, true);
        vm.prank(barber);
        oc.setBlocked(0, ben, true);
        assertTrue(oc.blocked(0, ben));
        vm.expectRevert(OpenChair.IsBlocked.selector);
        _book(ben, S);
        vm.expectRevert(OpenChair.IsBlocked.selector);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        vm.prank(barber);
        oc.setBlocked(0, ben, false);
        _book(ben, S);
    }

    function test_BlockingAClientBlocksTheirOtherAccount() public {
        bytes32 human = keccak256("ana the human");
        people.set(ana, 2, human);
        people.set(anaTwo, 2, human);
        uint256 b = _book(ana, S);
        assertEq(oc.booking(b).alias_, human); // recorded even on an open chair
        vm.prank(barber);
        oc.setBlocked(0, ana, true);
        assertTrue(oc.blockedAlias(0, human));
        vm.expectRevert(OpenChair.IsBlocked.selector);
        _book(anaTwo, S + STEP);
        vm.prank(barber);
        oc.setBlocked(0, ana, false);
        assertFalse(oc.blockedAlias(0, human));
        _book(anaTwo, S + STEP);
    }

    function test_PeopleOnlyChair() public {
        uint256 id = _openChair(true);
        vm.prank(ana); // status 0
        vm.expectRevert(OpenChair.NotAPerson.selector);
        oc.book(id, S);

        vm.etch(PRECOMPILE, ""); // no precompile at all
        (uint8 st, bytes32 a) = oc.personOf(ana);
        assertEq(st, 255);
        assertEq(a, bytes32(0));
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotAPerson.selector);
        oc.book(id, S);

        vm.etch(PRECOMPILE, address(impl).code);
        people.set(cy, 7, keccak256("cy")); // a status it doesn't know
        (st, a) = oc.personOf(cy);
        assertEq(st, 255);
        assertEq(a, bytes32(0));
        vm.prank(cy);
        vm.expectRevert(OpenChair.NotAPerson.selector);
        oc.book(id, S);

        people.set(ana, 2, keccak256("ana the human"));
        (st, a) = oc.personOf(ana);
        assertEq(st, 2);
        assertEq(a, keccak256("ana the human"));
        vm.prank(ana);
        uint256 b = oc.book(id, S);
        assertEq(oc.booking(b).alias_, keccak256("ana the human"));

        people.set(ben, 1, keccak256("ben the human")); // lite personhood is enough
        vm.prank(ben);
        oc.book(id, S + STEP);
        _assertBalanced();
    }

    // ------------------------------------------------------------------ client cancels

    function test_CancelBeforeCutoffRefundsAtOnce() public {
        uint256 b = _book(ana, S);
        uint256 before = cash.balanceOf(ana);
        vm.warp(S - 120 minutes); // exactly at the cut-off is still on time
        _cancel(ana, b);
        assertEq(cash.balanceOf(ana), before + DEP);
        assertEq(cash.balanceOf(address(oc)), 0);
        _assertState(b, OpenChair.State.Cancelled);
        assertEq(oc.booking(b).settledAt, S - 120 minutes);
        OpenChair.Record memory r = _rec(0);
        assertEq(r.onTime, 1);
        assertEq(r.late, 0);
        assertEq(r.cashReturned, DEP);
        assertEq(r.cashKept, 0);
        assertEq(oc.held(0, ana), 0);
        assertEq(oc.slotBooking(0, S), 0);
        _book(ben, S); // nobody waiting: free at once
        vm.expectRevert(OpenChair.NotBooked.selector);
        _cancel(ana, b);
        _assertBalanced();
    }

    function test_CancelAfterCutoffPaysTheBarber() public {
        uint256 b = _book(ana, S);
        uint256 before = cash.balanceOf(ana);
        vm.warp(S - 120 minutes + 1);
        _cancel(ana, b);
        assertEq(cash.balanceOf(ana), before);
        assertEq(cash.balanceOf(barber), DEP);
        _assertState(b, OpenChair.State.LateCancelled);
        OpenChair.Record memory r = _rec(0);
        assertEq(r.late, 1);
        assertEq(r.onTime, 0);
        assertEq(r.cashKept, DEP);
        assertEq(r.cashReturned, 0);
        assertEq(_client(ana).late, 1);
        assertEq(oc.held(0, ana), 0);
        _assertBalanced();
    }

    function test_CancelOnlyByTheClientBeforeTheStart() public {
        uint256 b = _book(ana, S);
        vm.expectRevert(OpenChair.NotClient.selector);
        _cancel(ben, b);
        vm.expectRevert(OpenChair.NotFound.selector);
        _cancel(ana, 0);
        vm.expectRevert(OpenChair.NotFound.selector);
        _cancel(ana, 9);
        vm.warp(S);
        vm.expectRevert(OpenChair.TooLate.selector);
        _cancel(ana, b);
        vm.warp(S + 1);
        vm.expectRevert(OpenChair.TooLate.selector);
        _cancel(ana, b);
    }

    // ------------------------------------------------------------------ barber cancels

    function test_BarberCancelRefundsAndClosesTheSlot() public {
        uint256 b = _book(ana, S);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        uint256 before = cash.balanceOf(ana);
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotBarber.selector);
        oc.barberCancel(b);
        vm.prank(barber);
        oc.barberCancel(b);
        assertEq(cash.balanceOf(ana), before + DEP);
        _assertState(b, OpenChair.State.BarberCancelled);
        assertTrue(oc.slotClosed(0, S));
        assertEq(oc.held(0, ana), 0);
        OpenChair.Record memory r = _rec(0);
        assertEq(r.barberCancels, 1);
        assertEq(r.cashReturned, DEP);
        (uint64 freedAt,) = oc.offer(0, S);
        assertEq(freedAt, 0); // a closed slot isn't offered to the waitlist
        vm.expectRevert(OpenChair.BadSlot.selector);
        _book(ben, S);
        vm.prank(barber);
        vm.expectRevert(OpenChair.NotBooked.selector);
        oc.barberCancel(b);
        _assertBalanced();
    }

    function test_BarberCancelUntilTheSlotEnds() public {
        uint256 b = _book(ana, S);
        uint256 c = _book(ben, S + STEP);
        vm.warp(S + 30 minutes - 1);
        vm.prank(barber);
        oc.barberCancel(b);
        vm.warp(S + STEP + 30 minutes);
        vm.prank(barber);
        vm.expectRevert(OpenChair.TooLate.selector);
        oc.barberCancel(c);
    }

    // ------------------------------------------------------------------ check-in and no-shows

    function test_CheckInFromFifteenMinutesBefore() public {
        uint256 b = _book(ana, S);
        uint256 before = cash.balanceOf(ana);
        vm.warp(S - 15 minutes - 1);
        vm.expectRevert(OpenChair.TooEarly.selector);
        _checkIn(ana, b);
        vm.warp(S - 15 minutes);
        vm.expectRevert(OpenChair.NotClient.selector);
        _checkIn(ben, b);
        _checkIn(ana, b);
        assertEq(cash.balanceOf(ana), before + DEP);
        _assertState(b, OpenChair.State.CheckedIn);
        assertEq(oc.booking(b).settledAt, S - 15 minutes);
        OpenChair.Record memory r = _rec(0);
        assertEq(r.kept, 1);
        assertEq(r.cashReturned, DEP);
        assertEq(_client(ana).kept, 1);
        assertEq(oc.held(0, ana), 0);
        vm.expectRevert(OpenChair.SlotTaken.selector); // the chair is still hers
        _book(ben, S);
        vm.expectRevert(OpenChair.NotBooked.selector);
        _checkIn(ana, b);
        vm.warp(S + 30 minutes);
        vm.expectRevert(OpenChair.NotBooked.selector);
        oc.settleNoShow(b);
        _assertBalanced();
    }

    function test_CheckInUntilTheSlotEnds() public {
        uint256 b = _book(ana, S);
        uint256 c = _book(ben, S + STEP);
        vm.warp(S + 30 minutes - 1);
        _checkIn(ana, b);
        vm.warp(S + STEP + 30 minutes);
        vm.expectRevert(OpenChair.TooLate.selector);
        _checkIn(ben, c);
    }

    function test_NoShowGoesToTheBarber() public {
        uint256 b = _book(ana, S);
        uint256 before = cash.balanceOf(ana);
        vm.warp(S + 30 minutes - 1);
        vm.expectRevert(OpenChair.TooEarly.selector);
        oc.settleNoShow(b);
        vm.warp(S + 30 minutes);
        vm.prank(stranger); // anyone may settle
        oc.settleNoShow(b);
        assertEq(cash.balanceOf(barber), DEP);
        assertEq(cash.balanceOf(ana), before);
        _assertState(b, OpenChair.State.NoShow);
        OpenChair.Record memory r = _rec(0);
        assertEq(r.noShows, 1);
        assertEq(r.cashKept, DEP);
        assertEq(_client(ana).noShows, 1);
        assertEq(oc.held(0, ana), 0);
        vm.expectRevert(OpenChair.NotBooked.selector);
        oc.settleNoShow(b);
        _assertBalanced();
    }

    function test_WasntHere() public {
        uint256 b = _book(ana, S);
        uint256 c = _book(ben, S + STEP);
        vm.warp(S);
        _checkIn(ana, b);
        vm.prank(barber);
        vm.expectRevert(OpenChair.NotCheckedIn.selector); // still only booked
        oc.wasntHere(c);
        vm.warp(S + STEP);
        _checkIn(ben, c);
        uint256 barberBefore = cash.balanceOf(barber);
        uint256 anaBefore = cash.balanceOf(ana);
        vm.prank(ana);
        vm.expectRevert(OpenChair.NotBarber.selector);
        oc.wasntHere(b);
        vm.prank(barber);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.wasntHere(0);
        vm.warp(S + 30 minutes + 2 days); // the last moment for b
        vm.prank(barber);
        oc.wasntHere(b);
        assertTrue(oc.booking(b).disputed);
        assertEq(_rec(0).disputes, 1);
        assertEq(_client(ana).disputes, 1);
        assertEq(cash.balanceOf(barber), barberBefore); // no money moves
        assertEq(cash.balanceOf(ana), anaBefore);
        vm.prank(barber);
        vm.expectRevert(OpenChair.NotCheckedIn.selector); // only once
        oc.wasntHere(b);
        vm.warp(S + STEP + 30 minutes + 2 days + 1);
        vm.prank(barber);
        vm.expectRevert(OpenChair.TooLate.selector);
        oc.wasntHere(c);
        assertEq(_rec(0).disputes, 1);
    }

    // ------------------------------------------------------------------ the waitlist

    function test_JoinWaitlistRules() public {
        uint64 from = _at(9 hours);
        uint64 until = _at(11 hours);
        _join(ben, from, until, 0);
        OpenChair.Waiter[] memory w = oc.waitlist(0);
        assertEq(w.length, 1);
        assertEq(w[0].who, ben);
        assertEq(w[0].from, from);
        assertEq(w[0].until, until);
        assertEq(w[0].moveFrom, 0);
        assertEq(w[0].joinedAt, T0);
        assertTrue(w[0].active);
        assertEq(oc.waitingAt(0, ben), 1);
        vm.expectRevert(OpenChair.AlreadyWaiting.selector);
        _join(ben, from, until, 0);

        vm.expectRevert(OpenChair.BadSlot.selector);
        _join(cy, until, from, 0); // ends before it starts
        vm.expectRevert(OpenChair.BadSlot.selector);
        _join(cy, _at(59 days), uint64(T0 + 60 days + 1), 0); // past the booking horizon
        vm.expectRevert(OpenChair.BadSlot.selector);
        _join(cy, _at(1 hours), _at(1 hours + 14 days + 1), 0); // more than two weeks wide
        vm.expectRevert(OpenChair.BadSlot.selector);
        _join(cy, uint64(T0 - 2 hours), uint64(T0), 0); // all in the past
        _join(cy, _at(1 hours), _at(1 hours + 14 days), 0); // two weeks exactly
        vm.prank(dee);
        vm.expectRevert(OpenChair.NotFound.selector);
        oc.joinWaitlist(5, from, until, 0);

        vm.expectRevert(OpenChair.NotFound.selector);
        _join(dee, from, until, 99);
        uint256 anas = _book(ana, S + 10 hours);
        vm.expectRevert(OpenChair.NotClient.selector); // someone else's booking
        _join(dee, from, until, uint32(anas));
        uint256 other = _openChair(false);
        vm.prank(dee);
        uint256 elsewhere = oc.book(other, S + 10 hours);
        vm.expectRevert(OpenChair.NotClient.selector); // a booking at another chair
        _join(dee, from, until, uint32(elsewhere));
        uint256 gone = _book(dee, S + 11 hours);
        _cancel(dee, gone);
        vm.expectRevert(OpenChair.NotClient.selector); // no longer live
        _join(dee, from, until, uint32(gone));
        uint256 later = _book(dee, S + 12 hours);
        _join(dee, from, until, uint32(later));
        w = oc.waitlist(0);
        assertEq(w.length, 3);
        assertEq(w[2].who, dee);
        assertEq(w[2].moveFrom, later);
    }

    function test_WaitlistHoldsTwentyFour() public {
        for (uint256 i; i < 24; i++) {
            vm.prank(address(uint160(uint256(keccak256(abi.encode("waiter", i))))));
            oc.joinWaitlist(0, _at(9 hours), _at(11 hours), 0);
        }
        assertEq(oc.waitlist(0).length, 24);
        vm.expectRevert(OpenChair.WaitlistFull.selector);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        vm.prank(address(uint160(uint256(keccak256(abi.encode("waiter", uint256(3)))))));
        oc.leaveWaitlist(0);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        assertEq(oc.waitlist(0)[23].who, ben);
    }

    function test_LeaveWaitlistKeepsTheOrder() public {
        _join(ben, _at(9 hours), _at(11 hours), 0);
        _join(cy, _at(9 hours), _at(11 hours), 0);
        _join(dee, _at(9 hours), _at(11 hours), 0);
        vm.prank(cy);
        oc.leaveWaitlist(0);
        OpenChair.Waiter[] memory w = oc.waitlist(0);
        assertEq(w.length, 2);
        assertEq(w[0].who, ben);
        assertEq(w[1].who, dee);
        assertEq(oc.waitingAt(0, cy), 0);
        vm.prank(cy);
        vm.expectRevert(OpenChair.NotWaiting.selector);
        oc.leaveWaitlist(0);
        _join(cy, _at(9 hours), _at(11 hours), 0); // back of the line
        w = oc.waitlist(0);
        assertEq(w.length, 3);
        assertEq(w[2].who, cy);
    }

    function test_FreedSlotIsOfferedInJoinOrder() public {
        uint64 from = _at(9 hours);
        uint64 until = _at(11 hours);
        uint256 a = _book(ana, S);
        uint256 eveB = _book(eve, S - STEP); // eve holds an earlier slot
        uint256 deeB = _book(dee, S + 10 hours); // dee holds a later one
        _join(ana, from, until, 0); // the canceller: skipped
        _join(eve, from, until, uint32(eveB)); // would move to a later slot: skipped
        _join(ben, from, until, 0); // first
        _join(cy, _at(12 hours), _at(13 hours), 0); // other times: skipped
        _join(dee, from, until, uint32(deeB)); // second
        _join(fran, from, S - STEP, 0); // ends before the slot: skipped
        vm.warp(T0 + 1 hours);
        _cancel(ana, a);
        (uint64 freedAt, address[] memory who) = oc.offer(0, S);
        assertEq(freedAt, T0 + 1 hours);
        assertEq(who.length, 2);
        assertEq(who[0], ben);
        assertEq(who[1], dee);
        vm.expectRevert(OpenChair.OffersOpen.selector);
        _book(stranger, S);
        vm.expectRevert(OpenChair.OffersOpen.selector);
        _book(ana, S);
        vm.warp(T0 + 1 hours + 30 minutes - 1);
        vm.expectRevert(OpenChair.OffersOpen.selector);
        _book(stranger, S);
        vm.warp(T0 + 1 hours + 30 minutes); // every window has passed
        vm.expectRevert(OpenChair.NotYourTurn.selector);
        _take(dee, S);
        _book(stranger, S);
        _assertBalanced();
    }

    function test_TakeOnlyInYourOwnWindow() public {
        uint256 a = _book(ana, S);
        uint256 deeB = _book(dee, S + 10 hours);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        _join(dee, _at(9 hours), _at(11 hours), uint32(deeB));
        uint256 t1 = T0 + 1 hours;
        vm.warp(t1);
        _cancel(ana, a);
        vm.expectRevert(OpenChair.NotYourTurn.selector); // second in line, not yet
        _take(dee, S);
        vm.expectRevert(OpenChair.NotYourTurn.selector); // never offered
        _take(cy, S);
        vm.expectRevert(OpenChair.NotYourTurn.selector); // nothing freed there
        _take(ben, S + STEP);
        vm.warp(t1 + 15 minutes);
        vm.expectRevert(OpenChair.NotYourTurn.selector); // the first window is over
        _take(ben, S);
        vm.warp(t1 + 30 minutes);
        vm.expectRevert(OpenChair.NotYourTurn.selector); // and so is the second
        _take(dee, S);
        _book(stranger, S);
    }

    function test_FirstWaiterTakesDuringTheirWindow() public {
        uint256 a = _book(ana, S);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        _join(cy, _at(9 hours), _at(11 hours), 0);
        uint256 t1 = T0 + 1 hours;
        vm.warp(t1);
        _cancel(ana, a);
        uint256 before = cash.balanceOf(ben);
        vm.warp(t1 + 15 minutes - 1);
        uint256 b = _take(ben, S);
        assertEq(cash.balanceOf(ben), before - DEP);
        OpenChair.Booking memory k = oc.booking(b);
        assertEq(k.client, ben);
        assertEq(k.start, S);
        assertTrue(k.viaWaitlist);
        assertEq(oc.slotBooking(0, S), b);
        assertEq(_rec(0).fromWaitlist, 1);
        assertEq(oc.waitingAt(0, ben), 0);
        OpenChair.Waiter[] memory w = oc.waitlist(0);
        assertEq(w.length, 1);
        assertEq(w[0].who, cy);
        vm.warp(t1 + 15 minutes);
        vm.expectRevert(OpenChair.SlotTaken.selector);
        _take(cy, S);
        _assertBalanced();
    }

    function test_WaiterWhoLeftLosesTheirTurn() public {
        uint256 a = _book(ana, S);
        _join(ben, _at(9 hours), _at(11 hours), 0);
        vm.warp(T0 + 1 hours);
        _cancel(ana, a);
        vm.prank(ben);
        oc.leaveWaitlist(0);
        vm.expectRevert(OpenChair.NotYourTurn.selector);
        _take(ben, S);
    }

    function test_TakeMovesTheDepositAndPassesTheOldSlotOn() public {
        uint64 later = S + 10 hours;
        uint256 a = _book(ana, S);
        uint256 deeB = _book(dee, later);
        _join(dee, _at(9 hours), _at(11 hours), uint32(deeB));
        _join(fran, _at(19 hours), _at(21 hours), 0);
        _join(ben, _at(19 hours), _at(21 hours), 0);
        vm.warp(T0 + 1 hours);
        _cancel(ana, a);
        (, address[] memory who) = oc.offer(0, S);
        assertEq(who.length, 1);
        assertEq(who[0], dee);

        uint256 deeBefore = cash.balanceOf(dee);
        uint256 t2 = T0 + 1 hours + 5 minutes;
        vm.warp(t2);
        uint256 nb = _take(dee, S);
        assertEq(cash.balanceOf(dee), deeBefore); // no second deposit
        assertEq(cash.balanceOf(address(oc)), DEP);
        _assertState(deeB, OpenChair.State.Moved);
        assertEq(oc.booking(deeB).settledAt, t2);
        OpenChair.Booking memory k = oc.booking(nb);
        assertEq(k.client, dee);
        assertEq(k.start, S);
        assertEq(k.deposit, DEP);
        assertTrue(k.viaWaitlist);
        assertEq(oc.held(0, dee), 1);
        assertEq(oc.slotBooking(0, S), nb);
        assertEq(oc.slotBooking(0, later), 0);
        _assertBalanced();

        // the later slot passes down the waitlist
        (uint64 freedAt, address[] memory next) = oc.offer(0, later);
        assertEq(freedAt, t2);
        assertEq(next.length, 2);
        assertEq(next[0], fran);
        assertEq(next[1], ben);
        OpenChair.Waiter[] memory w = oc.waitlist(0);
        assertEq(w.length, 2);
        assertEq(w[0].who, fran);
        assertEq(oc.waitingAt(0, dee), 0);
        vm.expectRevert(OpenChair.OffersOpen.selector);
        _book(stranger, later);
        vm.expectRevert(OpenChair.NotYourTurn.selector);
        _take(ben, later);

        uint256 franBefore = cash.balanceOf(fran);
        _take(fran, later);
        assertEq(cash.balanceOf(fran), franBefore - DEP);
        assertEq(_rec(0).fromWaitlist, 2);
        assertEq(cash.balanceOf(address(oc)), 2 * DEP);
        _assertBalanced();
    }

    function test_MoveFromABookingNoLongerLivePaysAFreshDeposit() public {
        uint256 a = _book(ana, S);
        uint256 deeB = _book(dee, S + 10 hours);
        _join(dee, _at(9 hours), _at(11 hours), uint32(deeB));
        vm.warp(T0 + 1 hours);
        _cancel(ana, a);
        _cancel(dee, deeB); // refunded on time
        uint256 before = cash.balanceOf(dee);
        uint256 nb = _take(dee, S);
        assertEq(cash.balanceOf(dee), before - DEP);
        assertEq(oc.booking(nb).deposit, DEP);
        _assertState(deeB, OpenChair.State.Cancelled);
        _assertBalanced();
    }

    // ------------------------------------------------------------------ money that can't be delivered

    function test_RefusedRefundWaitsInOwed() public {
        uint256 b = _book(ana, S);
        cash.setRefuse(ana, true);
        uint256 before = cash.balanceOf(ana);
        _cancel(ana, b);
        _assertState(b, OpenChair.State.Cancelled);
        assertEq(cash.balanceOf(ana), before);
        assertEq(oc.owed(ana), DEP);
        assertEq(cash.balanceOf(address(oc)), DEP);
        _assertBalanced();
        vm.prank(ana);
        vm.expectRevert(OpenChair.TransferFailed.selector);
        oc.withdraw();
        assertEq(oc.owed(ana), DEP);
        cash.setRefuse(ana, false);
        vm.prank(ana);
        oc.withdraw();
        assertEq(cash.balanceOf(ana), before + DEP);
        assertEq(oc.owed(ana), 0);
        assertEq(cash.balanceOf(address(oc)), 0);
        vm.prank(ana);
        vm.expectRevert(OpenChair.NothingOwed.selector);
        oc.withdraw();
        _assertBalanced();
    }

    function test_RevertingPayoutStillSettles() public {
        uint256 b = _book(ana, S);
        uint256 c = _book(ben, S + STEP);
        vm.warp(S);
        cash.setBroken(true);
        _checkIn(ana, b); // the refund reverts: owed to her
        assertEq(oc.owed(ana), DEP);
        vm.warp(S + STEP + 30 minutes);
        oc.settleNoShow(c); // the payout reverts: owed to the barber
        assertEq(oc.owed(barber), DEP);
        _assertState(c, OpenChair.State.NoShow);
        _assertBalanced();
        cash.setBroken(false);
        vm.prank(barber);
        oc.withdraw();
        vm.prank(ana);
        oc.withdraw();
        assertEq(cash.balanceOf(barber), DEP);
        assertEq(cash.balanceOf(address(oc)), 0);
        _assertBalanced();
    }

    // ------------------------------------------------------------------ the books always balance

    /// Random bookings, cancels, check-ins, no-shows, waitlist moves, refused payments and the
    /// passing of time: the contract always holds exactly the live deposits plus what it owes, and
    /// each client's live count matches their live bookings.
    function testFuzz_CashCoversDepositsAndOwed(uint256 seed) public {
        address[4] memory cs = [ana, ben, cy, dee];
        for (uint256 step; step < 32; step++) {
            seed = uint256(keccak256(abi.encode(seed, step)));
            uint256 n = _rec(0).bookings; // one chair: booking ids are 1..n
            address c = cs[(seed >> 8) % 4];
            uint64 base = uint64(block.timestamp - (block.timestamp % STEP));
            uint64 slot = base + uint64((seed >> 16) % 16 + 1) * STEP;
            uint256 b = n == 0 ? 0 : (seed >> 24) % n + 1;
            address owner = b == 0 ? address(0) : oc.booking(b).client;
            uint256 pick = seed % 10;
            if (pick <= 1 || b == 0) {
                vm.prank(c);
                try oc.book(0, slot) {} catch {}
            } else if (pick == 2) {
                vm.prank(owner);
                try oc.cancel(b) {} catch {}
            } else if (pick == 3) {
                vm.prank(owner);
                try oc.checkIn(b) {} catch {}
            } else if (pick == 4) {
                vm.prank(stranger);
                try oc.settleNoShow(b) {} catch {}
            } else if (pick == 5) {
                vm.warp(block.timestamp + (seed >> 32) % 2 hours);
            } else if (pick == 6) {
                // half the time a client with a booking asks to move from it
                address w = (seed >> 40) % 2 == 0 ? owner : c;
                uint32 moveFrom = w == owner ? uint32(b) : 0;
                vm.prank(w); // leave first, so a waiter can change their range
                try oc.leaveWaitlist(0) {} catch {}
                vm.prank(w);
                try oc.joinWaitlist(0, uint64(block.timestamp), uint64(block.timestamp + 8 hours), moveFrom) {} catch {}
            } else if (pick == 7) {
                // try a slot someone may just have freed
                uint64 freed = oc.booking(b).start;
                vm.prank(c);
                try oc.take(0, freed) {} catch {}
            } else if (pick == 8) {
                cash.setRefuse(c, !cash.refuses(c));
                if ((seed >> 40) % 2 == 0) cash.setRefuse(barber, !cash.refuses(barber));
            } else {
                vm.prank((seed >> 40) % 2 == 0 ? c : barber);
                try oc.withdraw() {} catch {}
            }
            _assertBalanced();
            (, OpenChair.Booking[] memory list) = oc.chairBookingsTail(0, 100);
            uint256[4] memory live;
            for (uint256 j; j < list.length; j++) {
                if (list[j].state != OpenChair.State.Booked) continue;
                for (uint256 i; i < 4; i++) if (list[j].client == cs[i]) live[i]++;
            }
            for (uint256 i; i < 4; i++) {
                assertEq(oc.held(0, cs[i]), live[i]);
                assertLe(live[i], 4);
            }
        }
    }

    // ------------------------------------------------------------------ edge cases found in review

    function test_AMoveWorksAtTheFourBookingLimit() public {
        uint256 b1 = _book(ana, S);
        _book(ben, _at(5 hours));
        _book(ana, _at(11 hours));
        _book(ana, _at(12 hours));
        uint256 b4 = _book(ana, _at(13 hours));
        assertEq(oc.held(0, ana), 4);
        _join(ana, _at(4 hours), _at(9 hours), uint32(b4));
        _cancel(ben, 2);
        uint256 nb = _take(ana, _at(5 hours));
        _assertState(b4, OpenChair.State.Moved);
        assertEq(oc.held(0, ana), 4);
        assertTrue(nb != b1);
        _assertBalanced();
    }

    function test_BlockedWaiterIsLeftOutOfOffers() public {
        uint256 b = _book(ana, S);
        _join(ben, _at(1 hours), _at(20 hours), 0);
        _join(cy, _at(1 hours), _at(20 hours), 0);
        vm.prank(barber);
        oc.setBlocked(0, ben, true);
        assertEq(oc.waitingAt(0, ben), 0);
        _cancel(ana, b);
        (, address[] memory who) = oc.offer(0, S);
        assertEq(who.length, 1);
        assertEq(who[0], cy);
        _take(cy, S);
        _assertBalanced();
    }
}
