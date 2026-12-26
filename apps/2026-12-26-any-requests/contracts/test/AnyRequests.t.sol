// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {AnyRequests, ICash} from "../AnyRequests.sol";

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

/// A guest that tries to be paid twice from inside the payout.
contract Thief {
    AnyRequests bar;
    uint256 id;
    bool public blocked;

    constructor(AnyRequests bar_, MockCash cash) {
        bar = bar_;
        cash.approve(address(bar_), type(uint256).max);
    }

    function back(uint256 id_, uint16 song, uint64 amount) external {
        id = id_;
        bar.back(id_, song, amount, "Thief");
    }

    function takeOff() external {
        bar.takeOff(id, 0);
    }

    function onCash() external {
        try bar.takeOff(id, 0) {} catch {
            blocked = true;
        }
    }
}

contract AnyRequestsTest is Test {
    MockCash cash;
    AnyRequests bar;
    address nina = makeAddr("nina");
    address grace = makeAddr("grace");
    address walt = makeAddr("walt");
    address june = makeAddr("june");
    uint64 constant USD = 1e6;

    function setUp() public {
        vm.warp(1_798_000_000);
        cash = new MockCash();
        bar = new AnyRequests(ICash(address(cash)));
        address[3] memory guests = [grace, walt, june];
        for (uint256 i = 0; i < 3; i++) _fund(guests[i]);
    }

    function _fund(address who) internal {
        cash.mint(who, 1000 * USD);
        vm.prank(who);
        cash.approve(address(bar), type(uint256).max);
    }

    function _open() internal returns (uint256 id) {
        vm.startPrank(nina);
        id = bar.open("Nina", "The Alder Room", uint40(block.timestamp + 3 hours), "Moon River\nAt Last\nPiano Man");
        vm.stopPrank();
    }

    function _back(address who, uint256 id, uint16 song, uint64 dollars) internal {
        vm.prank(who);
        bar.back(id, song, dollars * USD, "x");
    }

    function _start(uint256 id, uint256 pile) internal {
        vm.prank(nina);
        bar.start(id, pile);
    }

    function _one(uint16 a) internal pure returns (uint16[] memory l) {
        l = new uint16[](1);
        l[0] = a;
    }

    function _collect(uint256 id, uint16 pile) internal {
        bar.settle(id, _one(pile), new uint16[](0));
    }

    function _giveBack(uint256 id, uint16 pile) internal {
        bar.settle(id, new uint16[](0), _one(pile));
    }

    function _has(address who, uint256 dollars) internal view {
        assertEq(cash.balanceOf(who), dollars * USD);
    }

    // ---- the promise

    function test_paidWhenPlayed() public {
        uint256 id = _open();
        _back(walt, id, 1, 4);
        _back(june, id, 1, 2);
        _back(grace, id, 1, 3);
        _start(id, 0);
        vm.expectRevert(AnyRequests.TooEarly.selector);
        _collect(id, 0);
        skip(10 minutes);
        _collect(id, 0);
        _has(nina, 9);
        _has(address(bar), 0);
        vm.expectRevert(AnyRequests.NotStarted.selector);
        _collect(id, 0);
    }

    function test_backWholeWhenNotPlayed() public {
        uint256 id = _open();
        _back(walt, id, 2, 7);
        _back(grace, id, 2, 1);
        vm.expectRevert(AnyRequests.TooEarly.selector);
        _giveBack(id, 0);
        skip(3 hours);
        vm.expectRevert(AnyRequests.NightOver.selector);
        _start(id, 0);
        vm.prank(grace);
        bar.takeOff(id, 0); // her own, by hand
        _giveBack(id, 0); // anyone, for the rest: grace is not paid twice
        _has(walt, 1000);
        _has(grace, 1000);
        _has(address(bar), 0);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        _giveBack(id, 0);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        vm.prank(walt);
        bar.takeOff(id, 0);
    }

    /// She collects, and the same call pays everyone else back.
    function test_oneCallEndsTheNight() public {
        uint256 id = _open();
        _back(walt, id, 1, 4);
        _back(grace, id, 2, 7);
        _back(june, id, 0, 2);
        _start(id, 0);
        skip(3 hours);
        uint16[] memory rest = new uint16[](2);
        (rest[0], rest[1]) = (1, 2);
        vm.prank(nina);
        bar.settle(id, _one(0), rest);
        _has(nina, 4);
        _has(grace, 1000);
        _has(june, 1000);
        _has(address(bar), 0);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        bar.settle(id, new uint16[](0), new uint16[](0));
    }

    function test_takeOffUntilStarted() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        _back(walt, id, 1, 2);
        vm.prank(grace);
        bar.takeOff(id, 0);
        _has(grace, 1000);
        assertEq(bar.piles(id, 0, 9)[0].total, 2 * USD);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        vm.prank(grace);
        bar.takeOff(id, 0);
        _back(grace, id, 1, 5); // and on again, in the same place
        assertEq(bar.piles(id, 0, 9)[0].guests, 2);
        _start(id, 0);
        vm.expectRevert(AnyRequests.AlreadyStarted.selector);
        vm.prank(grace);
        bar.takeOff(id, 0);
    }

    function test_moreOnTheSameSongIsOnePile() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        _back(grace, id, 1, 2);
        AnyRequests.PileView[] memory p = bar.piles(id, 0, 9);
        assertEq(p.length, 1);
        assertEq(p[0].total, 5 * USD);
        assertEq(p[0].guests, 1);
        assertEq(bar.held(id, grace, 0, 9)[0].amount, 5 * USD);
        assertEq(bar.held(id, walt, 0, 9)[0].amount, 0);
        assertEq(bar.backedIn(grace, 0, 9).length, 1);
    }

    function test_aSongCanBeAskedForAgain() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        _start(id, 0);
        _back(walt, id, 1, 4);
        AnyRequests.PileView[] memory p = bar.piles(id, 0, 9);
        assertEq(p.length, 2);
        assertEq(p[0].total, 3 * USD);
        assertEq(p[1].total, 4 * USD);
        assertEq(p[1].song, 1);
    }

    // ---- it wasn't that song

    function test_overHalfTheMoneyUndoes() public {
        uint256 id = _open();
        _back(walt, id, 1, 4);
        _back(june, id, 1, 2);
        _back(grace, id, 1, 2);
        vm.expectRevert(AnyRequests.NotStarted.selector);
        vm.prank(walt);
        bar.notPlayed(id, 0);
        _start(id, 0);
        vm.prank(walt);
        bar.notPlayed(id, 0); // exactly half is not enough
        assertEq(bar.piles(id, 0, 1)[0].state, uint8(AnyRequests.State.Started));
        vm.expectRevert(AnyRequests.SaidSo.selector);
        vm.prank(walt);
        bar.notPlayed(id, 0);
        vm.prank(june);
        bar.notPlayed(id, 0);
        _has(walt, 1000);
        _has(june, 1000);
        _has(grace, 1000);
        _has(address(bar), 0);
        assertEq(bar.night(id).undone, 1);
        assertTrue(bar.out(id, walt) && bar.out(id, june) && !bar.out(id, grace));
        vm.expectRevert(AnyRequests.OutTonight.selector);
        _back(walt, id, 0, 1);
        skip(1 hours);
        vm.expectRevert(AnyRequests.NotStarted.selector);
        _collect(id, 0);
    }

    function test_tooLateToSayAfterTenMinutes() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        _start(id, 0);
        skip(10 minutes);
        vm.expectRevert(AnyRequests.TooLate.selector);
        vm.prank(grace);
        bar.notPlayed(id, 0);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        vm.prank(walt);
        bar.notPlayed(id, 0);
    }

    function test_aFullSongGoesBackInParts() public {
        uint256 id = _open();
        for (uint256 i = 0; i < 40; i++) {
            address who = address(uint160(0x1000 + i));
            _fund(who);
            _back(who, id, 1, 1);
        }
        vm.expectRevert(AnyRequests.Full.selector);
        _back(grace, id, 1, 1);
        skip(3 hours);
        for (uint256 i = 0; i < 5; i++) _giveBack(id, 0);
        _has(address(bar), 0);
        _has(address(uint160(0x1000 + 39)), 1000);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        _giveBack(id, 0);
    }

    // ---- who may do what

    function test_onlyThePlayer() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        vm.startPrank(grace);
        vm.expectRevert(AnyRequests.NotYours.selector);
        bar.start(id, 0);
        vm.expectRevert(AnyRequests.NotYours.selector);
        bar.close(id);
        vm.stopPrank();
        vm.expectRevert(AnyRequests.OwnNight.selector);
        _back(nina, id, 1, 1);
        vm.expectRevert(AnyRequests.NoNight.selector);
        bar.night(9);
        vm.expectRevert(AnyRequests.NoSong.selector);
        _back(grace, id, 3, 1);
        vm.expectRevert(AnyRequests.BadAmount.selector);
        _back(grace, id, 1, 0);
        _start(id, 0);
        vm.expectRevert(AnyRequests.AlreadyStarted.selector);
        _start(id, 0);
        _back(walt, id, 0, 1);
        vm.prank(walt);
        bar.takeOff(id, 1);
        vm.expectRevert(AnyRequests.NothingThere.selector);
        _start(id, 1);
    }

    function test_oneNightAtATime() public {
        uint256 id = _open();
        vm.startPrank(nina);
        vm.expectRevert(AnyRequests.StillOpen.selector);
        bar.open("Nina", "Elsewhere", uint40(block.timestamp + 1 hours), "");
        bar.close(id);
        vm.expectRevert(AnyRequests.NightOver.selector);
        bar.close(id);
        assertEq(bar.open("Nina", "Elsewhere", uint40(block.timestamp + 1 hours), ""), 2);
        vm.stopPrank();
        uint256[] memory l = bar.nightsOf(nina, 0, 9);
        assertEq(l.length, 2);
        assertEq(l[0], 2);
    }

    // ---- the list

    function test_theList() public {
        uint256 id = _open();
        uint256 book = bar.night(id).book;
        vm.startPrank(nina);
        bar.addSong("La Vie en Rose");
        assertEq(bar.songs(book), "Moon River\nAt Last\nPiano Man\nLa Vie en Rose");
        vm.stopPrank();
        _back(grace, id, 3, 1);
        vm.startPrank(nina);
        bar.close(id);
        uint256 next = bar.open("Nina", "The Alder Room", uint40(block.timestamp + 1 hours), "");
        assertEq(bar.night(next).book, book); // the same list again
        bar.close(next);
        skip(1);
        next = bar.open("Nina", "The Alder Room", uint40(block.timestamp + 1 hours), "Just one");
        assertEq(bar.songs(bar.night(next).book), "Just one");
        assertEq(bar.night(id).book, book); // and the old night keeps its own
        bar.close(next);
        string[5] memory bad = ["\na", "\n", "a\n", "a\n\nb", "0123456789012345678901234567890123456789012345678"];
        for (uint256 i = 0; i < 5; i++) {
            vm.expectRevert(AnyRequests.BadSongs.selector);
            bar.open("Nina", "Here", uint40(block.timestamp + 1), bad[i]);
        }
        vm.expectRevert(AnyRequests.BadSongs.selector);
        bar.addSong("two\nlines");
        vm.stopPrank();
        vm.expectRevert(AnyRequests.NoList.selector);
        vm.prank(grace);
        bar.addSong("One");
    }

    function test_badNights() public {
        _open();
        vm.startPrank(grace);
        vm.expectRevert(AnyRequests.NoList.selector);
        bar.open("Grace", "Here", uint40(block.timestamp + 1), "");
        vm.expectRevert(AnyRequests.BadWords.selector);
        bar.open("", "Here", uint40(block.timestamp + 1), "One");
        vm.expectRevert(AnyRequests.BadTimes.selector);
        bar.open("Grace", "Here", uint40(block.timestamp), "One");
        vm.expectRevert(AnyRequests.BadTimes.selector);
        bar.open("Grace", "Here", uint40(block.timestamp + 12 hours + 1), "One");
        vm.stopPrank();
    }

    // ---- a token that misbehaves

    function test_aLazyOrSilentTokenIsRefused() public {
        uint256 id = _open();
        cash.set(false, false, true, address(0));
        vm.expectRevert(AnyRequests.NoCash.selector);
        _back(grace, id, 1, 1);
        cash.set(false, true, false, address(0));
        vm.expectRevert(AnyRequests.NoCash.selector);
        _back(grace, id, 1, 1);
    }

    function test_undeliverableCashWaits() public {
        uint256 id = _open();
        _back(grace, id, 1, 3);
        _start(id, 0);
        skip(10 minutes);
        cash.set(true, false, false, address(0));
        _collect(id, 0);
        assertEq(bar.owed(nina), 3 * USD);
        vm.expectRevert(AnyRequests.TransferFailed.selector);
        vm.prank(nina);
        bar.withdraw();
        cash.set(false, false, false, address(0));
        vm.prank(nina);
        bar.withdraw();
        _has(nina, 3);
        vm.expectRevert(AnyRequests.NothingOwed.selector);
        vm.prank(nina);
        bar.withdraw();
    }

    function test_noSecondPayoutFromInside() public {
        uint256 id = _open();
        Thief thief = new Thief(bar, cash);
        cash.mint(address(thief), 5 * USD);
        thief.back(id, 1, 5 * USD);
        _back(grace, id, 1, 9);
        cash.set(false, false, false, address(thief));
        thief.takeOff();
        assertTrue(thief.blocked());
        _has(address(thief), 5);
        _has(address(bar), 9);
    }

    // ---- any night at all: money in is money out

    function testFuzz_moneyInIsMoneyOut(uint256 seed) public {
        uint256 id = _open();
        address[3] memory who = [grace, walt, june];
        uint256 paid;
        for (uint256 i = 0; i < 24; i++) {
            uint256 r = uint256(keccak256(abi.encode(seed, i)));
            address g = who[r % 3];
            uint256 n = bar.night(id).piles;
            uint256 act = (r >> 8) % 6;
            uint256 pile = n == 0 ? 0 : (r >> 16) % n;
            if (act <= 2) {
                vm.prank(g);
                try bar.back(id, uint16((r >> 24) % 3), uint64((r >> 32) % 9) * USD, "x") {} catch {}
            } else if (act == 3) {
                vm.prank(g);
                try bar.takeOff(id, pile) {} catch {}
            } else if (act == 4) {
                vm.prank(nina);
                try bar.start(id, pile) {} catch {}
            } else {
                vm.prank(g);
                try bar.notPlayed(id, pile) {} catch {}
            }
            skip((r >> 40) % 9 minutes);
        }
        skip(4 hours);
        AnyRequests.PileView[] memory p = bar.piles(id, 0, 200);
        for (uint16 i = 0; i < p.length; i++) {
            if (p[i].state == uint8(AnyRequests.State.Started)) {
                _collect(id, i);
                paid += p[i].total;
            } else if (p[i].guests > 0) {
                try bar.settle(id, new uint16[](0), _one(i)) {} catch {}
            }
        }
        assertEq(cash.balanceOf(nina), paid);
        assertEq(cash.balanceOf(address(bar)), 0);
        assertEq(cash.balanceOf(grace) + cash.balanceOf(walt) + cash.balanceOf(june) + paid, 3000 * USD);
    }
}
