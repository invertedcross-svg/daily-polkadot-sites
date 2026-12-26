// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {GoingDutch, ICash} from "../GoingDutch.sol";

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

/// Joins, then collects, and tries to collect again from inside the payout.
contract Thief {
    GoingDutch at;
    bool public blocked;

    constructor(GoingDutch at_, MockCash cash) {
        at = at_;
        cash.approve(address(at_), type(uint256).max);
    }

    function join() external {
        at.join(1, "Thief", type(uint128).max);
    }

    function collect() public {
        uint32[] memory ids = new uint32[](1);
        ids[0] = 1;
        at.collect(ids);
    }

    function onCash() external {
        try this.collect() {} catch {
            blocked = true;
        }
    }
}

contract GoingDutchTest is Test {
    MockCash cash;
    GoingDutch at;
    address mika = address(0xA1);
    address noor = address(0xB2);
    bytes32 constant KEY = bytes32(uint256(7));

    function setUp() public {
        cash = new MockCash();
        at = new GoingDutch(ICash(address(cash)));
        _rich(mika);
        _rich(noor);
    }

    function _rich(address who) private {
        cash.mint(who, 1000e6);
        vm.prank(who);
        cash.approve(address(at), type(uint256).max);
    }

    function _draft(uint128 ask, uint32 first) private pure returns (GoingDutch.Draft memory) {
        return GoingDutch.Draft("Harbor boats", "Mika", "24 boats that match", "3D model credits $28, coding agent $14", ask, first, bytes32(uint256(1)), KEY);
    }

    function _post(uint128 ask, uint32 first) private returns (uint32) {
        vm.prank(mika);
        return at.post(_draft(ask, first));
    }

    function _who(uint256 i) private pure returns (address) {
        return address(uint160(0x10000 + i));
    }

    function _join(uint32 id, uint256 from, uint256 to) private {
        for (uint256 i = from; i < to; ++i) {
            if (cash.balanceOf(_who(i)) == 0) _rich(_who(i));
            vm.prank(_who(i));
            at.join(id, "x", type(uint128).max);
        }
    }

    function _back(uint32 id, address who) private view returns (uint128 b) {
        (, b) = at.standing(id, who);
    }

    function _one(uint32 id) private pure returns (uint32[] memory ids) {
        ids = new uint32[](1);
        ids[0] = id;
    }

    function _paid(address who) private view returns (uint256) {
        return 1000e6 - cash.balanceOf(who);
    }

    /// The story in PRODUCT.md: $42 over 14 people, and Noor is the fifteenth.
    function test_the_fifteenth_pays_280_and_the_rest_get_20_cents() public {
        uint32 id = _post(3e6, 14);
        _join(id, 0, 14);
        assertEq(cash.balanceOf(mika), 1042e6);
        assertEq(cash.balanceOf(address(at)), 0);
        vm.prank(noor);
        assertEq(at.join(id, "Noor", 28e5), 28e5);
        assertEq(cash.balanceOf(mika), 1042e6);
        for (uint256 i; i < 14; ++i) assertEq(_back(id, _who(i)), 2e5);
        assertEq(_back(id, noor), 0);
        vm.prank(_who(3));
        at.collect(_one(id));
        assertEq(_paid(_who(3)), 28e5);
        assertEq(_back(id, _who(3)), 0);
    }

    /// Everyone ends even, the maker gets the cost and no more, and the contract can always pay.
    function testFuzz_everyone_ends_even(uint128 ask, uint32 first, uint16 more, uint256 seed) public {
        ask = uint128(bound(ask, 1e6, 25e6));
        first = uint32(bound(first, 1, 14));
        more = uint16(bound(more, 0, 24));
        uint32 id = _post(ask, first);
        uint256 cost = uint256(ask) * first;
        uint256 n;
        for (; n < uint256(first) + more; ++n) {
            (,, bool free) = at.get(id);
            if (free) break;
            _join(id, n, n + 1);
            // some of them collect along the way
            address some = _who(uint256(keccak256(abi.encode(seed, n))) % (n + 1));
            if (_back(id, some) > 0) {
                vm.prank(some);
                at.collect(_one(id));
            }
            uint256 owed;
            for (uint256 i; i <= n; ++i) owed += _back(id, _who(i));
            assertLe(owed, cash.balanceOf(address(at)));
        }
        for (uint256 i; i < n; ++i) {
            if (_back(id, _who(i)) == 0) continue;
            vm.prank(_who(i));
            at.collect(_one(id));
        }
        uint256 each = _paid(_who(0));
        for (uint256 i; i < n; ++i) assertEq(_paid(_who(i)), each);
        assertLe(cash.balanceOf(mika) - 1000e6, cost);
        if (n >= first) {
            assertEq(cash.balanceOf(mika) - 1000e6, cost);
            assertLt(cash.balanceOf(address(at)), n == 0 ? 1 : n); // only rounding is left behind
        }
    }

    /// A maker who fills the first places with accounts of their own ends with no more than the cost.
    function test_paying_your_own_bill_earns_nothing() public {
        uint32 id = _post(3e6, 14);
        for (uint256 i; i < 14; ++i) {
            address own = address(uint160(0x90000 + i));
            _rich(own);
            vm.prank(own);
            at.join(id, "me again", type(uint128).max);
        }
        _join(id, 0, 6);
        uint256 all = cash.balanceOf(mika);
        for (uint256 i; i < 14; ++i) {
            address own = address(uint160(0x90000 + i));
            vm.prank(own);
            at.collect(_one(id));
            all += cash.balanceOf(own);
        }
        assertLe(all - 15000e6, 42e6);
    }

    function test_at_50_cents_it_is_free_and_the_key_is_for_everyone() public {
        uint32 id = _post(1e6, 5);
        _join(id, 0, 9);
        vm.expectRevert(GoingDutch.NotIn.selector);
        at.keyOf(id, noor);
        _rich(_who(9));
        vm.expectEmit(address(at));
        emit GoingDutch.Joined(id, _who(9), 5e5, 5e5, 10);
        vm.expectEmit(address(at));
        emit GoingDutch.Freed(id);
        vm.prank(_who(9));
        at.join(id, "x", 5e5);
        (, uint128 next, bool free) = at.get(id);
        assertTrue(free);
        assertLt(next, 5e5);
        assertEq(at.keyOf(id, noor), KEY);
        vm.prank(noor);
        vm.expectRevert(GoingDutch.IsFree.selector);
        at.join(id, "Noor", type(uint128).max);
        assertEq(_back(id, _who(0)), 5e5);
    }

    /// A cost covered by one person at $1 is not free before a second one shares it.
    function test_nothing_is_free_before_the_cost_is_covered() public {
        uint32 id = _post(1e6, 1);
        (,, bool free) = at.get(id);
        assertFalse(free);
        _join(id, 0, 1);
        (,, free) = at.get(id);
        assertFalse(free);
        _join(id, 1, 2);
        (,, free) = at.get(id);
        assertTrue(free);
    }

    function test_the_key_is_for_people_who_may_have_it() public {
        uint32 id = _post(3e6, 14);
        assertEq(at.keyOf(id, mika), KEY);
        vm.expectRevert(GoingDutch.NotIn.selector);
        at.keyOf(id, noor);
        vm.prank(noor);
        at.join(id, "Noor", 3e6);
        assertEq(at.keyOf(id, noor), KEY);
    }

    function test_nobody_joins_twice_or_their_own() public {
        uint32 id = _post(3e6, 14);
        vm.startPrank(noor);
        at.join(id, "Noor", 3e6);
        vm.expectRevert(GoingDutch.AlreadyIn.selector);
        at.join(id, "Noor", 3e6);
        vm.stopPrank();
        vm.prank(mika);
        vm.expectRevert(GoingDutch.YoursAlready.selector);
        at.join(id, "Mika", 3e6);
    }

    function test_a_join_never_costs_more_than_was_shown() public {
        uint32 id = _post(3e6, 2);
        vm.prank(noor);
        vm.expectRevert(GoingDutch.ShareMoved.selector);
        at.join(id, "Noor", 3e6 - 1);
    }

    function test_closing_keeps_what_people_have() public {
        uint32 id = _post(3e6, 2);
        _join(id, 0, 3);
        vm.prank(noor);
        vm.expectRevert(GoingDutch.NotYours.selector);
        at.close(id);
        vm.startPrank(mika);
        at.close(id);
        vm.expectRevert(GoingDutch.IsClosed.selector);
        at.close(id);
        vm.stopPrank();
        vm.prank(noor);
        vm.expectRevert(GoingDutch.IsClosed.selector);
        at.join(id, "Noor", type(uint128).max);
        assertEq(at.keyOf(id, _who(0)), KEY);
        vm.prank(_who(0));
        at.collect(_one(id));
        assertEq(_paid(_who(0)), 2e6);
    }

    function test_only_people_who_joined_can_doubt_and_once_each() public {
        uint32 id = _post(3e6, 2);
        vm.prank(noor);
        vm.expectRevert(GoingDutch.NotIn.selector);
        at.doubt(id, true);
        _join(id, 0, 1);
        vm.startPrank(_who(0));
        at.doubt(id, true);
        at.doubt(id, true);
        (GoingDutch.Post memory p,,) = at.get(id);
        assertEq(p.doubts, 1);
        at.doubt(id, false);
        (p,,) = at.get(id);
        assertEq(p.doubts, 0);
        vm.stopPrank();
    }

    function test_collecting_from_many_at_once() public {
        uint32 a = _post(3e6, 2);
        uint32 b = _post(2e6, 1);
        _join(a, 0, 3);
        _join(b, 0, 2);
        uint32[] memory ids = new uint32[](3);
        (ids[0], ids[1], ids[2]) = (a, b, a); // a repeat adds nothing
        vm.startPrank(_who(0));
        assertEq(at.collect(ids), 1e6 + 1e6);
        vm.expectRevert(GoingDutch.NothingBack.selector);
        at.collect(ids);
        vm.expectRevert(GoingDutch.TooMany.selector);
        at.collect(new uint32[](41));
        vm.stopPrank();
    }

    function test_what_a_post_has_to_hold() public {
        vm.startPrank(mika);
        GoingDutch.Draft memory d = _draft(3e6, 14);
        d.title = "";
        vm.expectRevert(GoingDutch.BadText.selector);
        at.post(d);
        d = _draft(1e6 - 1, 14);
        vm.expectRevert(GoingDutch.BadShare.selector);
        at.post(d);
        d = _draft(25e6 + 1, 14);
        vm.expectRevert(GoingDutch.BadShare.selector);
        at.post(d);
        d = _draft(3e6, 0);
        vm.expectRevert(GoingDutch.BadShare.selector);
        at.post(d);
        d = _draft(3e6, 501);
        vm.expectRevert(GoingDutch.BadShare.selector);
        at.post(d);
        d = _draft(3e6, 14);
        d.file = 0;
        vm.expectRevert(GoingDutch.BadFile.selector);
        at.post(d);
        vm.stopPrank();
        vm.expectRevert(GoingDutch.NoSuchPost.selector);
        at.get(1);
    }

    function test_cash_that_misbehaves_changes_nothing() public {
        uint32 id = _post(3e6, 1);
        cash.set(false, false, true, address(0)); // says yes and moves nothing
        vm.prank(noor);
        vm.expectRevert(GoingDutch.NoCash.selector);
        at.join(id, "Noor", 3e6);
        cash.set(false, true, false, address(0)); // answers nothing
        vm.prank(noor);
        vm.expectRevert(GoingDutch.NoCash.selector);
        at.join(id, "Noor", 3e6);
        cash.set(false, false, false, address(0));
        address poor = address(0xC3);
        vm.prank(poor);
        vm.expectRevert(GoingDutch.NoCash.selector);
        at.join(id, "Poor", 3e6);
        _join(id, 0, 2);
        cash.set(true, false, false, address(0)); // refuses to pay out
        vm.prank(_who(0));
        vm.expectRevert(GoingDutch.TransferFailed.selector);
        at.collect(_one(id));
        cash.set(false, false, false, address(0));
        assertEq(_back(id, _who(0)), 15e5);
    }

    function test_a_payee_that_calls_back_gets_nothing_more() public {
        uint32 id = _post(4e6, 1);
        Thief thief = new Thief(at, cash);
        cash.mint(address(thief), 10e6);
        thief.join();
        _join(id, 0, 3);
        cash.set(false, false, false, address(thief));
        thief.collect();
        assertTrue(thief.blocked());
        assertEq(cash.balanceOf(address(thief)), 9e6);
    }

    function test_the_lists_read_newest_first() public {
        uint32 a = _post(3e6, 2);
        uint32 b = _post(2e6, 2);
        _join(b, 0, 2);
        (uint32[] memory ids, GoingDutch.Post[] memory list) = at.shelf(0, 10);
        assertEq(ids.length, 2);
        assertEq(ids[0], b);
        assertEq(list[0].count, 2);
        (ids,) = at.shelf(1, 10);
        assertEq(ids[0], a);
        assertEq(at.people(b, 0, 1)[0].who, _who(1));
        assertEq(at.joinedBy(_who(0))[0], b);
        assertEq(at.madeBy(mika).length, 2);
        assertEq(at.postCount(), 2);
    }
}
