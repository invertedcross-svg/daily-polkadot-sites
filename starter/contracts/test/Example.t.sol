// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Example, ICash} from "../Example.sol";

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

/// Tries to take twice from inside the payout.
contract Thief {
    Example jar;
    bool public blocked;

    constructor(Example jar_, MockCash cash) {
        jar = jar_;
        cash.approve(address(jar_), type(uint256).max);
    }

    function put(uint256 amount) external {
        jar.put(amount);
    }

    function take() external {
        jar.take();
    }

    function onCash() external {
        try jar.take() {} catch {
            blocked = true;
        }
    }
}

contract ExampleTest is Test {
    MockCash cash;
    Example jar;
    address ana = makeAddr("ana");
    address ben = makeAddr("ben");

    function setUp() public {
        cash = new MockCash();
        jar = new Example(ICash(address(cash)));
        for (uint256 i = 0; i < 2; i++) {
            address who = i == 0 ? ana : ben;
            cash.mint(who, 100e6);
            vm.prank(who);
            cash.approve(address(jar), type(uint256).max);
        }
    }

    function test_put_and_take() public {
        vm.expectEmit(address(jar));
        emit Example.Put(ana, 5e6);
        vm.prank(ana);
        jar.put(5e6);
        assertEq(jar.held(ana), 5e6);
        assertEq(cash.balanceOf(address(jar)), 5e6);
        vm.expectEmit(address(jar));
        emit Example.Taken(ana, 5e6);
        vm.prank(ana);
        jar.take();
        assertEq(cash.balanceOf(ana), 100e6);
        assertEq(jar.total(), 0);
    }

    function test_nothing_to_put_or_take() public {
        vm.startPrank(ana);
        vm.expectRevert(Example.NothingToPut.selector);
        jar.put(0);
        vm.expectRevert(Example.NothingToTake.selector);
        jar.take();
    }

    function test_nobody_takes_what_is_not_theirs() public {
        vm.prank(ana);
        jar.put(5e6);
        vm.prank(ben);
        vm.expectRevert(Example.NothingToTake.selector);
        jar.take();
    }

    function test_no_allowance() public {
        address cy = makeAddr("cy");
        cash.mint(cy, 5e6);
        vm.prank(cy);
        vm.expectRevert(Example.NoCash.selector);
        jar.put(5e6);
    }

    function test_a_token_that_lies_or_stays_silent() public {
        cash.set(false, false, true, address(0));
        vm.prank(ana);
        vm.expectRevert(Example.NoCash.selector);
        jar.put(5e6);
        cash.set(false, true, false, address(0));
        vm.prank(ana);
        vm.expectRevert(Example.NoCash.selector);
        jar.put(5e6);
    }

    function test_a_refused_payout_changes_nothing() public {
        vm.prank(ana);
        jar.put(5e6);
        cash.set(true, false, false, address(0));
        vm.prank(ana);
        vm.expectRevert(Example.TransferFailed.selector);
        jar.take();
        assertEq(jar.held(ana), 5e6);
    }

    function test_taking_twice_from_inside_the_payout() public {
        vm.prank(ana);
        jar.put(50e6);
        Thief thief = new Thief(jar, cash);
        cash.mint(address(thief), 5e6);
        thief.put(5e6);
        cash.set(false, false, false, address(thief));
        thief.take();
        assertTrue(thief.blocked());
        assertEq(cash.balanceOf(address(thief)), 5e6);
        assertEq(cash.balanceOf(address(jar)), 50e6);
    }

    function testFuzz_the_jar_holds_what_people_hold(uint64 a, uint64 b, bool takes) public {
        uint256 x = bound(a, 1, 100e6);
        uint256 y = bound(b, 1, 100e6);
        vm.prank(ana);
        jar.put(x);
        vm.prank(ben);
        jar.put(y);
        if (takes) {
            vm.prank(ana);
            jar.take();
        }
        assertEq(jar.held(ana) + jar.held(ben), jar.total());
        assertEq(cash.balanceOf(address(jar)), jar.total());
    }
}
