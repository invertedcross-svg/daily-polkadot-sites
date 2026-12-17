// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {OpenBooks, ICash} from "../OpenBooks.sol";

/// A minimal CASH (6 decimals). refuses[to]: paying `to` answers false and moves nothing.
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
    mapping(address => uint8) public status;
    mapping(address => bytes32) public aliasOf;

    function set(address who, uint8 s, bytes32 a) external {
        status[who] = s;
        aliasOf[who] = a;
    }

    function personhoodStatus(address who, bytes32) external view returns (uint8, bytes32) {
        return (status[who], aliasOf[who]);
    }
}

contract OpenBooksTest is Test {
    address constant PRECOMPILE = 0x000000000000000000000000000000000a010000;
    uint256 constant D = 1e6;

    MockCash cash;
    MockPersonhood people;
    OpenBooks fund;
    address ana = makeAddr("ana");
    address tomasz = makeAddr("tomasz");
    address joy = makeAddr("joy");
    address kemi = makeAddr("kemi");
    address anaSecond = makeAddr("anaSecond");
    address treasury = makeAddr("treasury");

    function setUp() public {
        vm.warp(1_800_000_000);
        cash = new MockCash();
        MockPersonhood impl = new MockPersonhood();
        vm.etch(PRECOMPILE, address(impl).code);
        people = MockPersonhood(PRECOMPILE);
        people.set(ana, 2, keccak256("ana"));
        people.set(tomasz, 2, keccak256("tomasz"));
        people.set(joy, 1, keccak256("joy"));
        people.set(kemi, 1, keccak256("kemi"));
        fund = _fund(false);
        cash.mint(address(fund), 20_000 * D); // a treasury payout arrives as a plain transfer
    }

    function _fund(bool peopleOnly) internal returns (OpenBooks) {
        string[] memory names = new string[](4);
        uint256[] memory amounts = new uint256[](4);
        names[0] = "Guides";
        amounts[0] = 18_000 * D;
        names[1] = "Workshops";
        amounts[1] = 6_000 * D;
        names[2] = "Translations";
        amounts[2] = 9_000 * D;
        names[3] = "Curators";
        amounts[3] = 3_000 * D;
        address[] memory cs = new address[](3);
        cs[0] = ana;
        cs[1] = tomasz;
        cs[2] = joy;
        return new OpenBooks(ICash(address(cash)), keccak256("open-books"), "Education fund 2027", "Guides and workshops", names, amounts, 3, cs, 2, peopleOnly);
    }

    function _ask(address who, uint32 line, uint256 amount) internal returns (uint256) {
        vm.prank(who);
        return fund.ask(line, amount, "Lagos workshop, 32 people", "https://example.org/report");
    }

    // ------------------------------------------------------------------ creation

    function test_CreatedWithLinesAndTotals() public view {
        OpenBooks.Info memory i = fund.info();
        assertEq(i.approvedTotal, 36_000 * D);
        assertEq(i.threshold, 2);
        assertEq(i.curatorCount, 3);
        assertEq(i.balance, 20_000 * D);
        assertEq(i.createdBlock, block.number);
        assertEq(fund.lines().length, 4);
        assertEq(fund.lines()[1].name, "Workshops");
    }

    function test_RejectsBadFunds() public {
        string[] memory names = new string[](1);
        uint256[] memory amounts = new uint256[](1);
        names[0] = "All";
        amounts[0] = 1;
        address[] memory cs = new address[](2);
        cs[0] = ana;
        cs[1] = ana; // the same curator twice
        vm.expectRevert(OpenBooks.BadFund.selector);
        new OpenBooks(ICash(address(cash)), bytes32(0), "F", "", names, amounts, 0, cs, 2, false);
        cs[1] = tomasz;
        vm.expectRevert(OpenBooks.BadFund.selector);
        new OpenBooks(ICash(address(cash)), bytes32(0), "F", "", names, amounts, 0, cs, 3, false); // threshold above curators
        vm.expectRevert(OpenBooks.BadFund.selector);
        new OpenBooks(ICash(address(cash)), bytes32(0), "F", "", names, amounts, 1, cs, 2, false); // curator line out of range
        amounts[0] = 0;
        vm.expectRevert(OpenBooks.BadFund.selector);
        new OpenBooks(ICash(address(cash)), bytes32(0), "F", "", names, amounts, 0, cs, 2, false);
    }

    // ------------------------------------------------------------------ the core flow

    function test_TwoDifferentPeoplePayAVerifiedPayee() public {
        uint256 id = _ask(kemi, 1, 400 * D);
        OpenBooks.Request memory r = fund.getRequest(id);
        assertEq(r.needed, 2);
        assertEq(fund.lines()[1].held, 400 * D);
        vm.prank(tomasz);
        fund.sign(id);
        assertEq(cash.balanceOf(kemi), 0);
        vm.prank(joy);
        fund.sign(id);
        assertEq(cash.balanceOf(kemi), 400 * D);
        r = fund.getRequest(id);
        assertEq(uint8(r.state), uint8(OpenBooks.State.Paid));
        OpenBooks.Line memory l = fund.lines()[1];
        assertEq(l.spent, 400 * D);
        assertEq(l.held, 0);
        assertEq(fund.info().spentTotal, 400 * D);
        uint8[] memory ps = fund.signerPersons(id);
        assertEq(ps[0], 255);
        assertEq(ps[1], 2);
        assertEq(ps[2], 1);
    }

    function test_CantAskForMoreThanIsLeftOnTheLine() public {
        _ask(kemi, 1, 5_000 * D);
        vm.expectRevert(OpenBooks.OverLine.selector);
        _ask(kemi, 1, 1_001 * D); // 6,000 approved, 5,000 held
        _ask(kemi, 1, 1_000 * D);
    }

    function test_UnverifiedPayeeNeedsEveryCurator() public {
        address stranger = makeAddr("stranger");
        uint256 id = _ask(stranger, 0, 100 * D);
        assertEq(fund.getRequest(id).needed, 3);
        vm.prank(ana);
        fund.sign(id);
        vm.prank(tomasz);
        fund.sign(id);
        assertEq(cash.balanceOf(stranger), 0);
        vm.prank(joy);
        fund.sign(id);
        assertEq(cash.balanceOf(stranger), 100 * D);
    }

    function test_MissingPrecompileCountsAsUnverified() public {
        vm.etch(PRECOMPILE, "");
        uint256 id = _ask(kemi, 0, 100 * D);
        OpenBooks.Request memory r = fund.getRequest(id);
        assertEq(r.payeePerson, 255);
        assertEq(r.needed, 3);
    }

    // ------------------------------------------------------------------ nobody pays themselves

    function test_CuratorIsPaidOnlyFromTheCuratorsLine() public {
        vm.expectRevert(OpenBooks.CuratorPayWrongLine.selector);
        _ask(ana, 0, 100 * D);
        uint256 id = _ask(ana, 3, 250 * D);
        assertTrue(fund.getRequest(id).payeeIsCurator);
        assertEq(fund.getRequest(id).needed, 2);
        vm.prank(ana);
        vm.expectRevert(OpenBooks.SelfSign.selector);
        fund.sign(id);
    }

    function test_CuratorsSecondAccountIsStillTheCurator() public {
        people.set(anaSecond, 2, keccak256("ana")); // the same human, another account
        vm.expectRevert(OpenBooks.CuratorPayWrongLine.selector);
        _ask(anaSecond, 1, 400 * D);
        uint256 id = _ask(anaSecond, 3, 100 * D);
        vm.prank(ana);
        vm.expectRevert(OpenBooks.SelfSign.selector); // her alias is the payee's
        fund.sign(id);
    }

    function test_UnverifiedSecondAccountNeedsTheOtherCurators() public {
        // A second account the precompile doesn't know: every curator must sign, so Ana alone can't pass it.
        uint256 id = _ask(anaSecond, 1, 400 * D);
        assertEq(fund.getRequest(id).needed, 3);
        vm.prank(ana);
        fund.sign(id);
        vm.prank(tomasz);
        fund.sign(id);
        assertEq(cash.balanceOf(anaSecond), 0);
        vm.prank(joy);
        fund.refuse(id);
        assertEq(uint8(fund.getRequest(id).state), uint8(OpenBooks.State.Refused));
        assertEq(fund.lines()[1].held, 0);
    }

    function test_OneHumanCantSignTwiceWithTwoSeats() public {
        people.set(joy, 2, keccak256("tomasz")); // Joy's seat is really Tomasz
        uint256 id = _ask(kemi, 1, 400 * D);
        vm.prank(tomasz);
        fund.sign(id);
        vm.prank(joy);
        vm.expectRevert(OpenBooks.SameHuman.selector);
        fund.sign(id);
    }

    function test_SignOnlyOnceAndOnlyCurators() public {
        uint256 id = _ask(kemi, 1, 400 * D);
        vm.prank(kemi);
        vm.expectRevert(OpenBooks.NotCurator.selector);
        fund.sign(id);
        vm.prank(tomasz);
        fund.sign(id);
        vm.prank(tomasz);
        vm.expectRevert(OpenBooks.AlreadyVoted.selector);
        fund.sign(id);
        vm.prank(tomasz);
        vm.expectRevert(OpenBooks.AlreadyVoted.selector);
        fund.refuse(id);
    }

    function test_PeopleOnlyFundRefusesUnverifiedCurator() public {
        fund = _fund(true);
        cash.mint(address(fund), 1_000 * D);
        people.set(joy, 0, bytes32(0));
        uint256 id = _ask(kemi, 1, 400 * D);
        vm.prank(joy);
        vm.expectRevert(OpenBooks.NotAPerson.selector);
        fund.sign(id);
    }

    // ------------------------------------------------------------------ money

    function test_LastSignatureWaitsForMoney() public {
        OpenBooks empty = _fund(false);
        fund = empty;
        uint256 id = _ask(kemi, 1, 400 * D);
        vm.prank(tomasz);
        fund.sign(id);
        vm.prank(joy);
        vm.expectRevert(OpenBooks.NotFunded.selector);
        fund.sign(id);
        cash.mint(treasury, 500 * D);
        vm.startPrank(treasury);
        cash.approve(address(fund), 500 * D);
        fund.topUp(500 * D);
        vm.stopPrank();
        assertEq(fund.info().toppedUp, 500 * D);
        vm.prank(joy);
        fund.sign(id);
        assertEq(cash.balanceOf(kemi), 400 * D);
    }

    function test_TopUpThatMovesNothingFails() public {
        cash.setLazy(true);
        vm.prank(treasury);
        vm.expectRevert(OpenBooks.NoCash.selector);
        fund.topUp(1 * D);
    }

    function test_FailedPayoutUndoesEverything() public {
        cash.setRefuse(kemi, true);
        uint256 id = _ask(kemi, 1, 400 * D);
        vm.prank(tomasz);
        fund.sign(id);
        vm.prank(joy);
        vm.expectRevert(OpenBooks.TransferFailed.selector);
        fund.sign(id);
        assertEq(fund.lines()[1].held, 400 * D);
        assertEq(fund.lines()[1].spent, 0);
    }

    // ------------------------------------------------------------------ closing requests

    function test_WithdrawAndExpireReleaseTheLine() public {
        uint256 a = _ask(kemi, 1, 1_000 * D);
        vm.prank(tomasz);
        vm.expectRevert(OpenBooks.NotPayee.selector);
        fund.withdraw(a);
        vm.prank(kemi);
        fund.withdraw(a);
        assertEq(fund.lines()[1].held, 0);
        uint256 b = _ask(kemi, 1, 1_000 * D);
        vm.expectRevert(OpenBooks.NotYet.selector);
        fund.expire(b);
        vm.warp(block.timestamp + 31 days);
        vm.prank(tomasz);
        vm.expectRevert(OpenBooks.TooLate.selector);
        fund.sign(b);
        fund.expire(b);
        assertEq(uint8(fund.getRequest(b).state), uint8(OpenBooks.State.Expired));
        assertEq(fund.lines()[1].held, 0);
        vm.prank(kemi);
        vm.expectRevert(OpenBooks.NotOpen.selector);
        fund.withdraw(b);
    }

    function test_RefusalClosesOnlyWhenItCantPass() public {
        uint256 id = _ask(kemi, 1, 400 * D); // needs 2 of 3
        vm.prank(ana);
        fund.refuse(id);
        assertEq(uint8(fund.getRequest(id).state), uint8(OpenBooks.State.Open));
        vm.prank(tomasz);
        fund.refuse(id);
        assertEq(uint8(fund.getRequest(id).state), uint8(OpenBooks.State.Refused));
    }

    function test_ReferendumNotedOnceByACurator() public {
        vm.prank(kemi);
        vm.expectRevert(OpenBooks.NotCurator.selector);
        fund.noteReferendum(7);
        vm.prank(ana);
        fund.noteReferendum(7);
        assertEq(fund.info().referendum, 7);
        vm.prank(tomasz);
        vm.expectRevert(OpenBooks.AlreadyNoted.selector);
        fund.noteReferendum(8);
    }

    function test_RequestsPageAndBadIds() public {
        _ask(kemi, 1, 1 * D);
        _ask(kemi, 2, 2 * D);
        assertEq(fund.requestsFrom(0, 10).length, 2);
        assertEq(fund.requestsFrom(1, 10)[0].amount, 2 * D);
        assertEq(fund.requestsFrom(5, 10).length, 0);
        vm.expectRevert(OpenBooks.NotFound.selector);
        fund.getRequest(9);
        vm.expectRevert(OpenBooks.BadRequest.selector);
        _ask(kemi, 9, 1 * D);
    }

    // ------------------------------------------------------------------ the budget always holds

    /// Random asks, signatures, refusals and withdrawals never spend or hold more than a line allows.
    function testFuzz_LinesNeverOverspend(uint256 seed) public {
        address[3] memory cs = [ana, tomasz, joy];
        for (uint256 step; step < 24; step++) {
            seed = uint256(keccak256(abi.encode(seed, step)));
            uint256 n = fund.info().requestCount;
            uint256 pick = seed % 4;
            if (pick == 0 || n == 0) {
                uint32 line = uint32(seed % 3);
                uint256 amount = ((seed >> 8) % 4_000 + 1) * D;
                vm.prank(kemi);
                try fund.ask(line, amount, "work", "") {} catch {}
            } else {
                uint256 id = (seed >> 16) % n;
                address c = cs[(seed >> 24) % 3];
                vm.prank(c);
                if (pick == 1 || pick == 2) {
                    try fund.sign(id) {} catch {}
                } else {
                    try fund.refuse(id) {} catch {}
                }
            }
            OpenBooks.Line[] memory ls = fund.lines();
            uint256 spent;
            for (uint256 i; i < ls.length; i++) {
                assertLe(ls[i].spent + ls[i].held, ls[i].approved);
                spent += ls[i].spent;
            }
            assertEq(spent, fund.info().spentTotal);
            assertEq(cash.balanceOf(kemi), spent);
        }
    }
}
