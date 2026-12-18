// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Reserved, ICash} from "../Reserved.sol";

/// A minimal CASH (6 decimals). refuses[to]: paying `to` answers false and moves nothing.
/// lazy: transferFrom answers true and moves nothing.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public refuses;
    bool public lazy;

    function setRefuse(address who, bool on) external {
        refuses[who] = on;
    }

    function setLazy(bool on) external {
        lazy = on;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (balanceOf[msg.sender] < amount || refuses[to]) return false;
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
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

contract ReservedTest is Test {
    address constant PRECOMPILE = 0x000000000000000000000000000000000a010000;
    uint256 constant T0 = 1_800_000_000; // on the hour
    uint256 constant D = 1e6;
    uint64 constant S = uint64(T0 + 2 days); // the time most tests book (on the half-hour grid)

    MockCash cash;
    MockPersonhood people;
    Reserved r;
    address marisol = makeAddr("marisol");
    address daniel = makeAddr("daniel");
    address danielTwo = makeAddr("danielTwo");
    address sofia = makeAddr("sofia");
    address kevin = makeAddr("kevin");
    address hannah = makeAddr("hannah");
    address stranger = makeAddr("stranger");
    uint256 id; // Cevichería Marisol

    function setUp() public {
        vm.warp(T0);
        cash = new MockCash();
        MockPersonhood impl = new MockPersonhood();
        vm.etch(PRECOMPILE, address(impl).code);
        people = MockPersonhood(PRECOMPILE);
        r = new Reserved(ICash(address(cash)), keccak256("reserved"));
        id = _open(_rules(), _tables());
        address[6] memory all = [daniel, danielTwo, sofia, kevin, hannah, stranger];
        for (uint256 i; i < all.length; i++) {
            cash.mint(all[i], 1_000 * D);
            vm.prank(all[i]);
            cash.approve(address(r), type(uint256).max);
        }
    }

    // ------------------------------------------------------------------ helpers

    /// Tuesday to Sunday 17:30 to 22:30 local time, Monday closed.
    function _week() internal pure returns (uint256 w) {
        for (uint256 d = 1; d < 7; d++) w |= (uint256(1050) << (d * 32)) | (uint256(1350) << (d * 32 + 16));
    }

    function _rules() internal pure returns (Reserved.Rules memory x) {
        x.slotMins = 30;
        x.tableMins = 120;
        x.cutoffMins = 180;
        x.maxParty = 8;
        x.depositFrom = 6;
        x.depositPerGuest = uint64(10 * D);
    }

    /// Tables 1-2 seat two, 3-4 seat four, 5 seats six (index 0..4).
    function _tables() internal pure returns (uint8[] memory t) {
        t = new uint8[](5);
        t[0] = 2;
        t[1] = 2;
        t[2] = 4;
        t[3] = 4;
        t[4] = 6;
    }

    function _open(Reserved.Rules memory x, uint8[] memory t) internal returns (uint256) {
        vm.prank(marisol);
        return r.openRestaurant("Cevicheria Marisol", "Little Havana, Miami", "America/New_York", _week(), x, t, bytes32(uint256(7)));
    }

    function _book(address who, uint64 start, uint8 party, uint8 table) internal returns (uint256) {
        vm.prank(who);
        return r.book(id, start, party, table, bytes32(uint256(1)), hex"aa");
    }

    function _state(uint256 b) internal view returns (Reserved.State) {
        return r.booking(b).state;
    }

    function _entry(uint64 start, uint8 party, uint8 table) internal pure returns (Reserved.Entry memory e) {
        e.start = start;
        e.party = party;
        e.table = table;
        e.details = hex"bb";
    }

    // ------------------------------------------------------------------ restaurants

    function test_OpensARestaurant() public view {
        Reserved.Restaurant memory x = r.restaurant(id);
        assertEq(x.owner, marisol);
        assertEq(x.name, "Cevicheria Marisol");
        assertEq(x.timeZone, "America/New_York");
        assertEq(x.tables.length, 5);
        assertEq(x.tables[4], 6);
        assertEq(x.rules.tableMins, 120);
        assertEq(x.sealKey, bytes32(uint256(7)));
        assertEq(r.restaurantCount(), 1);
    }

    function test_ConstructorNeedsCash() public {
        vm.expectRevert(Reserved.BadRestaurant.selector);
        new Reserved(ICash(address(0)), bytes32(0));
    }

    function test_RejectsBadRestaurants() public {
        Reserved.Rules memory x = _rules();
        x.slotMins = 20;
        vm.expectRevert(Reserved.BadRestaurant.selector);
        _open(x, _tables());

        x = _rules();
        x.tableMins = 20;
        vm.expectRevert(Reserved.BadRestaurant.selector);
        _open(x, _tables());

        x = _rules();
        x.depositPerGuest = uint64(101 * D);
        vm.expectRevert(Reserved.BadRestaurant.selector);
        _open(x, _tables());

        x = _rules();
        x.depositPerGuest = 0;
        vm.expectRevert(Reserved.BadRestaurant.selector);
        _open(x, _tables());

        x = _rules();
        x.maxParty = 0;
        vm.expectRevert(Reserved.BadRestaurant.selector);
        _open(x, _tables());

        vm.expectRevert(Reserved.BadTable.selector);
        _open(_rules(), new uint8[](0));

        uint8[] memory zero = new uint8[](1);
        vm.expectRevert(Reserved.BadTable.selector);
        _open(_rules(), zero);

        uint8[] memory many = new uint8[](41);
        for (uint256 i; i < 41; i++) many[i] = 2;
        vm.expectRevert(Reserved.BadTable.selector);
        _open(_rules(), many);

        vm.prank(marisol);
        vm.expectRevert(Reserved.BadRestaurant.selector);
        r.openRestaurant("", "", "America/New_York", _week(), _rules(), _tables(), bytes32(0));

        vm.prank(marisol);
        vm.expectRevert(Reserved.BadRestaurant.selector);
        r.openRestaurant("X", "", "America/New_York", uint256(1441) << 16, _rules(), _tables(), bytes32(0));
    }

    function test_RulesOnlyByTheOwnerAndKeepTheGrid() public {
        Reserved.Rules memory x = _rules();
        x.slotMins = 15;
        x.tableMins = 90;
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.setRules(id, x);
        vm.prank(marisol);
        r.setRules(id, x);
        assertEq(r.restaurant(id).rules.slotMins, 30);
        assertEq(r.restaurant(id).rules.tableMins, 90);
    }

    function test_TablesCanOnlyBeAdded() public {
        uint8[] memory more = new uint8[](2);
        more[0] = 8;
        more[1] = 2;
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.addTables(id, more);
        vm.prank(marisol);
        r.addTables(id, more);
        assertEq(r.restaurant(id).tables.length, 7);
        assertEq(r.restaurant(id).tables[5], 8);
    }

    function test_DetailsByTheOwner() public {
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.setDetails(id, "X", "", _week(), bytes32(0));
        vm.prank(marisol);
        r.setDetails(id, "Marisol", "SW 8th St", _week(), bytes32(uint256(9)));
        assertEq(r.restaurant(id).name, "Marisol");
        assertEq(r.restaurant(id).sealKey, bytes32(uint256(9)));
    }

    // ------------------------------------------------------------------ booking

    function test_BookAFreeTable() public {
        uint256 b = _book(daniel, S, 4, 2);
        assertEq(b, 1);
        Reserved.Booking memory k = r.booking(b);
        assertEq(k.guest, daniel);
        assertEq(k.party, 4);
        assertEq(k.table, 2);
        assertEq(k.deposit, 0);
        assertEq(k.tableMins, 120);
        assertEq(k.cutoffMins, 180);
        assertEq(k.details, hex"aa");
        assertEq(cash.balanceOf(address(r)), 0);
        (uint32 bookings,,,,,) = r.tallies(id);
        assertEq(bookings, 1);
    }

    function test_LargePartyPaysTheDeposit() public {
        uint256 b = _book(daniel, S, 6, 4);
        assertEq(r.booking(b).deposit, 60 * D);
        assertEq(cash.balanceOf(address(r)), 60 * D);
        assertEq(cash.balanceOf(daniel), 940 * D);
    }

    function test_NoCashWhenTheDepositDoesNotArrive() public {
        vm.prank(daniel);
        cash.approve(address(r), 0);
        vm.expectRevert(Reserved.NoCash.selector);
        _book(daniel, S, 6, 4);
        cash.setLazy(true);
        vm.prank(daniel);
        cash.approve(address(r), type(uint256).max);
        vm.expectRevert(Reserved.NoCash.selector);
        _book(daniel, S, 6, 4);
    }

    function test_BookRejectsBadRequests() public {
        vm.expectRevert(Reserved.BadTime.selector);
        _book(daniel, S + 10 minutes, 2, 0);
        vm.expectRevert(Reserved.BadTime.selector);
        _book(daniel, uint64(T0), 2, 0);
        vm.expectRevert(Reserved.BadTime.selector);
        _book(daniel, uint64(T0 + 91 days), 2, 0);
        vm.expectRevert(Reserved.BadParty.selector);
        _book(daniel, S, 0, 0);
        vm.expectRevert(Reserved.BadParty.selector);
        _book(daniel, S, 9, 4);
        vm.expectRevert(Reserved.BadTable.selector);
        _book(daniel, S, 4, 0); // a two-top
        vm.expectRevert(Reserved.BadTable.selector);
        _book(daniel, S, 2, 5); // no table 6
        vm.prank(daniel);
        vm.expectRevert(Reserved.TooLong.selector);
        r.book(id, S, 2, 0, bytes32(0), new bytes(301));
        vm.prank(daniel);
        vm.expectRevert(Reserved.NotFound.selector);
        r.book(9, S, 2, 0, bytes32(0), "");
    }

    function test_PausedRestaurantTakesNoOnlineBookings() public {
        Reserved.Rules memory x = _rules();
        x.paused = true;
        vm.prank(marisol);
        r.setRules(id, x);
        vm.expectRevert(Reserved.Paused.selector);
        _book(daniel, S, 2, 0);
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S, 2, 0);
        vm.prank(marisol);
        r.addBookings(id, e); // phone bookings still go in
    }

    function test_NoTwoPartiesOverlapAtOneTable() public {
        _book(daniel, S, 4, 2);
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(sofia, S, 2, 2);
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(sofia, S + 90 minutes, 2, 2); // still inside the two hours
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(sofia, S - 90 minutes, 2, 2); // would run into it
        _book(sofia, S + 120 minutes, 2, 2); // right after: fine
        _book(kevin, S - 120 minutes, 2, 2); // right before: fine
        _book(hannah, S, 4, 3); // another table at the same time: fine
    }

    function test_OverlapIsCaughtAcrossMidnightUtc() public {
        uint64 midnight = uint64((T0 / 1 days + 3) * 1 days);
        _book(daniel, midnight - 60 minutes, 2, 0);
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(sofia, midnight, 2, 0);
        _book(sofia, midnight + 60 minutes, 2, 0);
    }

    function test_AtMostFourUpcomingBookingsPerGuest() public {
        for (uint64 i; i < 4; i++) _book(daniel, S + i * 1 days, 2, 0);
        vm.expectRevert(Reserved.TooMany.selector);
        _book(daniel, S + 5 days, 2, 0);
        vm.prank(daniel);
        r.cancel(1);
        _book(daniel, S + 5 days, 2, 0);
    }

    // ------------------------------------------------------------------ the restaurant's own entries

    function test_RestaurantSavesSeveralBookingsAtOnce() public {
        Reserved.Entry[] memory e = new Reserved.Entry[](3);
        e[0] = _entry(S - 60 minutes, 2, 0);
        e[1] = _entry(S + 30 minutes, 5, 4);
        e[2] = _entry(S, 12, 3); // twelve people at a four-top
        vm.prank(marisol);
        vm.expectRevert(Reserved.BadTable.selector);
        r.addBookings(id, e);
        e[2] = _entry(S, 4, 3);
        vm.prank(marisol);
        uint256 first = r.addBookings(id, e);
        assertEq(first, 1);
        assertEq(r.booking(2).party, 5);
        assertEq(r.booking(2).guest, address(0));
        assertEq(r.booking(3).details, hex"bb");
        assertEq(cash.balanceOf(address(r)), 0);
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(daniel, S, 6, 4); // the six-top is held by the phone booking
    }

    function test_EntriesInOneSaveCannotOverlapEachOther() public {
        Reserved.Entry[] memory e = new Reserved.Entry[](2);
        e[0] = _entry(S, 2, 0);
        e[1] = _entry(S + 30 minutes, 2, 0);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TableTaken.selector);
        r.addBookings(id, e);
    }

    function test_OnlyTheOwnerSavesEntries() public {
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S, 2, 0);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.addBookings(id, e);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooMany.selector);
        r.addBookings(id, new Reserved.Entry[](0));
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooMany.selector);
        r.addBookings(id, new Reserved.Entry[](13));
    }

    function test_AWalkInCanBeSavedForNow() public {
        vm.warp(S + 5 minutes);
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S, 2, 0); // started five minutes ago: a walk-in
        vm.prank(marisol);
        r.addBookings(id, e);
        e[0] = _entry(S - 2 hours, 2, 1); // already over
        vm.prank(marisol);
        vm.expectRevert(Reserved.BadTime.selector);
        r.addBookings(id, e);
    }

    // ------------------------------------------------------------------ changes

    function test_GuestMakesItSix() public {
        uint256 b = _book(daniel, S, 4, 2);
        vm.prank(daniel);
        r.change(b, S, 6, 4);
        Reserved.Booking memory k = r.booking(b);
        assertEq(k.party, 6);
        assertEq(k.table, 4);
        assertEq(k.deposit, 60 * D);
        assertEq(cash.balanceOf(address(r)), 60 * D);
        _book(sofia, S, 4, 2); // the old table is free again
        vm.prank(daniel);
        r.change(b, S, 4, 3);
        assertEq(r.booking(b).deposit, 0);
        assertEq(cash.balanceOf(daniel), 1_000 * D);
    }

    function test_ChangeTimeChecksTheTable() public {
        uint256 b = _book(daniel, S, 4, 2);
        _book(sofia, S + 3 hours, 4, 3);
        vm.prank(daniel);
        vm.expectRevert(Reserved.TableTaken.selector);
        r.change(b, S + 3 hours, 4, 3);
        vm.prank(daniel);
        r.change(b, S + 3 hours, 4, 2);
        assertEq(r.booking(b).start, S + 3 hours);
        vm.prank(daniel);
        r.change(b, S + 3 hours + 30 minutes, 4, 2); // overlaps only itself
    }

    function test_OwnerWhoBookedTheirOwnPlaceActsAsTheGuest() public {
        cash.mint(marisol, 1_000 * D);
        vm.prank(marisol);
        cash.approve(address(r), type(uint256).max);
        uint256 b = _book(marisol, S, 2, 0);
        vm.prank(marisol);
        r.change(b, S, 4, 2); // a party change, which the restaurant side may not make
        assertEq(r.booking(b).party, 4);
        vm.prank(marisol);
        r.note(b, false, hex"01");
        vm.prank(marisol);
        r.note(b, true, hex"02");
        Reserved.Note[] memory n = r.notes(b);
        assertFalse(n[0].fromRestaurant);
        assertTrue(n[1].fromRestaurant);
    }

    function test_OnlyTheGuestOrTheRestaurantChanges() public {
        uint256 b = _book(daniel, S, 4, 2);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.change(b, S, 4, 2);
        vm.prank(marisol);
        vm.expectRevert(Reserved.BadParty.selector);
        r.change(b, S, 2, 2); // the party size is the guest's call
        vm.prank(marisol);
        r.change(b, S, 4, 3); // moving the table is the restaurant's
        assertEq(r.booking(b).table, 3);
        vm.warp(S);
        vm.prank(daniel);
        vm.expectRevert(Reserved.TooLate.selector);
        r.change(b, S + 1 hours, 4, 3);
    }

    function test_RestaurantChangesItsOwnEntry() public {
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S, 2, 0);
        vm.prank(marisol);
        r.addBookings(id, e);
        vm.prank(marisol);
        r.change(1, S + 30 minutes, 5, 4);
        assertEq(r.booking(1).party, 5);
        assertEq(r.booking(1).deposit, 0);
    }

    function test_LateHoldsTheTable() public {
        uint256 b = _book(hannah, S, 4, 2);
        vm.prank(hannah);
        vm.expectRevert(Reserved.TooEarly.selector);
        r.late(b, 15);
        vm.warp(S - 2 minutes);
        vm.prank(hannah);
        vm.expectRevert(Reserved.TooLong.selector);
        r.late(b, 46);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.late(b, 15);
        vm.prank(hannah);
        r.late(b, 15);
        assertEq(r.booking(b).late, 15);
        vm.warp(S + 20 minutes);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooEarly.selector);
        r.noShow(b); // held until 8:30
        vm.warp(S + 30 minutes);
        vm.prank(marisol);
        r.arrived(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.Arrived));
    }

    function test_ComingAndNotes() public {
        uint256 b = _book(sofia, S, 2, 0);
        vm.prank(sofia);
        r.coming(b);
        assertTrue(r.booking(b).coming);
        vm.prank(sofia);
        r.note(b, false, hex"0102");
        vm.prank(marisol);
        r.note(b, true, hex"0304");
        Reserved.Note[] memory n = r.notes(b);
        assertEq(n.length, 2);
        assertFalse(n[0].fromRestaurant);
        assertTrue(n[1].fromRestaurant);
        assertEq(n[1].body, hex"0304");
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.note(b, false, hex"01");
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.note(b, true, hex"01");
        vm.prank(sofia);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.note(b, true, hex"01");
        vm.prank(sofia);
        vm.expectRevert(Reserved.TooLong.selector);
        r.note(b, false, new bytes(601));
        vm.prank(sofia);
        vm.expectRevert(Reserved.TooLong.selector);
        r.note(b, false, "");
    }

    function test_NotesAreCapped() public {
        uint256 b = _book(sofia, S, 2, 0);
        for (uint256 i; i < 40; i++) {
            vm.prank(i % 2 == 0 ? sofia : marisol);
            r.note(b, i % 2 == 1, hex"01");
        }
        vm.prank(sofia);
        vm.expectRevert(Reserved.TooMany.selector);
        r.note(b, false, hex"01");
    }

    // ------------------------------------------------------------------ cancelling, arriving, no-shows

    function test_CancelBeforeTheCutoffRefunds() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.warp(S - 3 hours);
        vm.prank(daniel);
        r.cancel(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.Cancelled));
        assertEq(cash.balanceOf(daniel), 1_000 * D);
        _book(sofia, S, 2, 4); // the table is free again
    }

    function test_CancelAfterTheCutoffPaysTheRestaurant() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.warp(S - 3 hours + 1);
        vm.prank(daniel);
        r.cancel(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.LateCancelled));
        assertEq(cash.balanceOf(marisol), 60 * D);
        (,,, uint32 lateCancelled,,) = r.guestTallies(id, daniel);
        assertEq(lateCancelled, 1);
    }

    function test_OnlyTheGuestCancelsBeforeTheStart() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.cancel(b);
        vm.warp(S);
        vm.prank(daniel);
        vm.expectRevert(Reserved.TooLate.selector);
        r.cancel(b);
    }

    function test_RestaurantCancelRefunds() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.restaurantCancel(b);
        vm.prank(marisol);
        r.restaurantCancel(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.RestaurantCancelled));
        assertEq(cash.balanceOf(daniel), 1_000 * D);
        vm.prank(marisol);
        vm.expectRevert(Reserved.NotBooked.selector);
        r.restaurantCancel(b);
    }

    function test_ArrivedReturnsTheDeposit() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.warp(S - 61 minutes);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooEarly.selector);
        r.arrived(b);
        vm.warp(S - 2 minutes);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.arrived(b);
        vm.prank(marisol);
        r.arrived(b);
        assertEq(cash.balanceOf(daniel), 1_000 * D);
        assertEq(cash.balanceOf(address(r)), 0);
        (, uint32 arrived,,,,) = r.tallies(id);
        assertEq(arrived, 1);
        vm.expectRevert(Reserved.TableTaken.selector);
        _book(sofia, S + 60 minutes, 2, 4); // an arrived party keeps the table
    }

    function test_NoShowAfterTheGrace() public {
        uint256 b = _book(kevin, S, 6, 4);
        vm.warp(S + 14 minutes);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooEarly.selector);
        r.noShow(b);
        vm.warp(S + 15 minutes);
        vm.prank(marisol);
        r.noShow(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.NoShow));
        assertEq(cash.balanceOf(marisol), 60 * D);
        (,,,,, uint32 noShows) = r.guestTallies(id, kevin);
        assertEq(noShows, 1);
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S, 5, 4); // the walk-in gets the table
        vm.prank(marisol);
        r.addBookings(id, e);
    }

    function test_GuestTakesTheDepositBackWhenNothingWasMarked() public {
        uint256 b = _book(daniel, S, 6, 4);
        vm.warp(S + 2 hours + 1 days - 1);
        vm.prank(daniel);
        vm.expectRevert(Reserved.TooEarly.selector);
        r.claim(b);
        vm.warp(S + 2 hours + 1 days);
        vm.prank(marisol);
        vm.expectRevert(Reserved.TooLate.selector);
        r.noShow(b);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotGuest.selector);
        r.claim(b);
        vm.prank(daniel);
        r.claim(b);
        assertEq(uint8(_state(b)), uint8(Reserved.State.Claimed));
        assertEq(cash.balanceOf(daniel), 1_000 * D);
    }

    // ------------------------------------------------------------------ who may book

    function test_VerifiedPeopleOnly() public {
        Reserved.Rules memory x = _rules();
        x.peopleOnly = true;
        vm.prank(marisol);
        r.setRules(id, x);
        vm.expectRevert(Reserved.NotAPerson.selector);
        _book(daniel, S, 2, 0);
        people.set(daniel, 1, keccak256("daniel"));
        people.set(danielTwo, 2, keccak256("daniel"));
        _book(daniel, S, 2, 0);
        _book(danielTwo, S, 2, 1); // the same person on a second account
        vm.expectRevert(Reserved.TooMany.selector);
        _book(danielTwo, S + 1 days, 2, 0); // two upcoming per person
        (uint8 status, bytes32 a) = r.personOf(daniel);
        assertEq(status, 1);
        assertEq(a, keccak256("daniel"));
    }

    function test_NoPrecompileMeansNoVerifiedBookingsButOthersStillWork() public {
        vm.etch(PRECOMPILE, "");
        (uint8 status,) = r.personOf(daniel);
        assertEq(status, 255);
        _book(daniel, S, 2, 0);
        Reserved.Rules memory x = _rules();
        x.peopleOnly = true;
        vm.prank(marisol);
        r.setRules(id, x);
        vm.expectRevert(Reserved.NotAPerson.selector);
        _book(sofia, S, 2, 1);
    }

    function test_BlockingStopsTheGuestAndTheirOtherAccount() public {
        people.set(daniel, 1, keccak256("daniel"));
        people.set(danielTwo, 1, keccak256("daniel"));
        uint256 b = _book(daniel, S, 2, 0);
        vm.prank(stranger);
        vm.expectRevert(Reserved.NotOwner.selector);
        r.setBlocked(b, true);
        vm.prank(marisol);
        r.setBlocked(b, true);
        vm.expectRevert(Reserved.IsBlocked.selector);
        _book(daniel, S + 1 days, 2, 0);
        vm.expectRevert(Reserved.IsBlocked.selector);
        _book(danielTwo, S + 1 days, 2, 0);
        _book(sofia, S + 1 days, 2, 0);
        vm.prank(marisol);
        r.setBlocked(b, false);
        _book(danielTwo, S + 2 days, 2, 0);
    }

    // ------------------------------------------------------------------ money that can't be delivered

    function test_RefusedRefundWaitsInOwed() public {
        uint256 b = _book(daniel, S, 6, 4);
        cash.setRefuse(daniel, true);
        vm.prank(daniel);
        r.cancel(b);
        assertEq(r.owed(daniel), 60 * D);
        vm.prank(daniel);
        vm.expectRevert(Reserved.TransferFailed.selector);
        r.withdraw();
        cash.setRefuse(daniel, false);
        vm.prank(daniel);
        r.withdraw();
        assertEq(cash.balanceOf(daniel), 1_000 * D);
        vm.prank(daniel);
        vm.expectRevert(Reserved.NothingOwed.selector);
        r.withdraw();
    }

    // ------------------------------------------------------------------ reads

    function test_TonightsPlanAndTails() public {
        _book(daniel, S, 6, 4);
        _book(sofia, S - 30 minutes, 2, 0);
        _book(kevin, S + 1 days, 2, 0);
        Reserved.Entry[] memory e = new Reserved.Entry[](1);
        e[0] = _entry(S + 30 minutes, 4, 2);
        vm.prank(marisol);
        r.addBookings(id, e);
        vm.prank(sofia);
        r.cancel(2);
        (uint32[] memory ids, Reserved.Booking[] memory list) = r.bookingsBetween(id, S - 6 hours, 12 hours);
        assertEq(ids.length, 2); // Daniel and the phone booking, not Sofia's cancelled one or tomorrow's
        assertEq(list.length, 2);
        (ids,) = r.restaurantBookingsTail(id, 10);
        assertEq(ids.length, 4);
        assertEq(ids[3], 4);
        (ids,) = r.guestBookingsTail(sofia, 10);
        assertEq(ids.length, 1);
        assertEq(r.noteCount(1), 0);
        vm.expectRevert(Reserved.NotFound.selector);
        r.booking(0);
    }

    // ------------------------------------------------------------------ invariants under random use

    /// Whatever guests and the restaurant do, in any order: the contract holds exactly the
    /// deposits of open bookings plus what it owes, and no two live bookings share a table at once.
    function testFuzz_CashAndTablesStayConsistent(uint256 seed) public {
        address[4] memory guests = [daniel, sofia, kevin, hannah];
        cash.setRefuse(hannah, true);
        uint256 n;
        for (uint256 step; step < 60; step++) {
            seed = uint256(keccak256(abi.encode(seed, step)));
            uint256 op = seed % 9;
            address g = guests[(seed >> 8) % 4];
            uint64 start = uint64(T0 + 1 days + ((seed >> 16) % 16) * 30 minutes);
            uint8 party = uint8(1 + (seed >> 24) % 8);
            uint8 table = uint8((seed >> 32) % 5);
            uint256 b = n == 0 ? 0 : 1 + (seed >> 40) % n;
            vm.startPrank(op == 1 || op >= 5 ? marisol : g);
            if (op == 0) {
                try r.book(id, start, party, table, bytes32(0), "") {
                    n++;
                } catch {}
            } else if (op == 1) {
                Reserved.Entry[] memory e = new Reserved.Entry[](1);
                e[0] = _entry(start, party, table);
                try r.addBookings(id, e) {
                    n++;
                } catch {}
            } else if (op == 2 && b != 0) {
                try r.change(b, start, party, table) {} catch {}
            } else if (op == 3 && b != 0) {
                try r.cancel(b) {} catch {}
            } else if (op == 4) {
                vm.stopPrank();
                vm.warp(block.timestamp + (seed >> 48) % 6 hours);
                vm.startPrank(g);
                if (b != 0) try r.claim(b) {} catch {}
            } else if (op == 5 && b != 0) {
                try r.arrived(b) {} catch {}
            } else if (op == 6 && b != 0) {
                try r.noShow(b) {} catch {}
            } else if (op == 7 && b != 0) {
                try r.restaurantCancel(b) {} catch {}
            } else if (op == 8 && b != 0) {
                try r.change(b, start, party, table) {} catch {}
            }
            vm.stopPrank();
            _checkInvariants(n);
        }
    }

    function _checkInvariants(uint256 n) internal view {
        uint256 held;
        for (uint256 b = 1; b <= n; b++) {
            Reserved.Booking memory k = r.booking(b);
            if (k.state == Reserved.State.Booked) held += k.deposit;
            bool live = k.state == Reserved.State.Booked || k.state == Reserved.State.Arrived;
            if (!live) continue;
            assertLe(k.party, r.restaurant(id).tables[k.table]);
            for (uint256 c = b + 1; c <= n; c++) {
                Reserved.Booking memory o = r.booking(c);
                if (o.table != k.table) continue;
                if (o.state != Reserved.State.Booked && o.state != Reserved.State.Arrived) continue;
                bool overlap = o.start < uint256(k.start) + uint256(k.tableMins) * 60
                    && k.start < uint256(o.start) + uint256(o.tableMins) * 60;
                assertFalse(overlap, "two parties at one table");
            }
        }
        address[5] memory who = [daniel, sofia, kevin, hannah, marisol];
        uint256 owed;
        for (uint256 i; i < who.length; i++) owed += r.owed(who[i]);
        assertEq(cash.balanceOf(address(r)), held + owed, "cash held");
    }
}
