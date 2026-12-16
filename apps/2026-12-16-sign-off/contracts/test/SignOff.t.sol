// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {SignOff, IPersonhoodStatus, ICash} from "../SignOff.sol";

/// Called by MockCash on an address registered as a hook, right after CASH reaches it.
interface IHook {
    function onCash() external;
}

/// A minimal CASH (6 decimals) with switches for the ways a token can misbehave:
/// - refuses[to]: paying `to` answers false and moves nothing;
/// - hooked[to]: after paying `to`, calls IHook(to).onCash(), so `to` can call back in;
/// - silent: answers with no return data at all (a failure then reverts);
/// - lazy: transferFrom answers "true" but moves nothing;
/// - broken: transfer and transferFrom revert.
contract MockCash {
    string public constant name = "Cash";
    string public constant symbol = "CASH";
    uint8 public constant decimals = 6;
    uint256 public totalSupply;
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
        totalSupply += amount;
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
        if (allowed != type(uint256).max) allowance[from][msg.sender] = allowed - amount;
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
            // A token that returns nothing can only say "failed" by reverting.
            if (!ok) revert("CASH: failed");
            assembly {
                return(0, 0)
            }
        }
        return ok;
    }
}

/// A client that the token refuses to pay (the test registers it with MockCash.setRefuse),
/// so a payout to it fails.
contract Refuser {
    function lock(SignOff s, uint256 id, bytes32 invite) external {
        MockCash(address(s.cash())).approve(address(s), type(uint256).max);
        s.lock(id, invite, "");
    }

    function reclaim(SignOff s, uint256 id) external {
        s.reclaim(id);
    }
}

/// Tries to take its refund twice by calling back in while being paid (through MockCash's hook).
/// With `swallow` off, the failed reentry bubbles up and undoes the payout; with it on, the
/// reentry's error is caught and recorded, so the first payout goes through.
contract Reenterer is IHook {
    SignOff public s;
    uint256 public id;
    uint256 public hits;
    bool public swallow;
    bytes4 public reentryError;

    function setSwallow(bool on) external {
        swallow = on;
    }

    function lock(SignOff s_, uint256 id_, bytes32 invite) external {
        s = s_;
        id = id_;
        MockCash(address(s_.cash())).approve(address(s_), type(uint256).max);
        s_.lock(id_, invite, "");
    }

    function reclaim() external {
        s.reclaim(id);
    }

    function onCash() external {
        hits++;
        if (hits >= 3) return;
        if (swallow) {
            try s.reclaim(id) {}
            catch (bytes memory err) {
                reentryError = bytes4(err);
            }
        } else {
            s.reclaim(id);
        }
    }
}

contract SignOffTest is Test {
    address constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    bytes32 constant CONTEXT = keccak256("sign-off-dec16");
    uint128 constant AMOUNT = 600e6; // 600 CASH in 6-decimal units
    uint256 constant START = 10_000e6; // CASH each client starts with
    bytes32 constant INVITE = keccak256("invite from Ana's link");
    bytes32 constant SECRET = keccak256("Ana's file secret");

    SignOff s;
    MockCash cash;
    address ana = makeAddr("ana");
    address marco = makeAddr("marco");
    address eve = makeAddr("eve");
    uint64 t0 = 1_800_000_000;

    function setUp() public {
        vm.warp(t0);
        cash = new MockCash();
        s = new SignOff(CONTEXT, ICash(address(cash)));
        cash.mint(marco, START);
        cash.mint(eve, START);
        vm.prank(marco);
        cash.approve(address(s), type(uint256).max);
        vm.prank(eve);
        cash.approve(address(s), type(uint256).max);
        vm.etch(PERSONHOOD, hex"00");
        // No personhood precompile in plain Foundry: calls to an empty address succeed with no data,
        // which the contract records as "not checked" (255). Tests that need a status mock it.
    }

    // ---- helpers ----

    function terms() internal view returns (SignOff.Terms memory t) {
        t.sealedTerms = new bytes(96);
        t.items = 3;
        t.amount = AMOUNT;
        t.kickoffBps = 5000;
        t.deliverBy = uint64(block.timestamp) + 4 days;
        t.rounds = 2;
        t.reviewDays = 5;
        t.turnaroundDays = 3;
        t.peopleOnly = false;
        t.inviteHash = keccak256(abi.encodePacked(INVITE));
    }

    function created() internal returns (uint256 id) {
        vm.prank(ana);
        id = s.create(terms());
    }

    function locked() internal returns (uint256 id) {
        id = created();
        vm.prank(marco);
        s.lock(id, INVITE, "");
    }

    function delivered() internal returns (uint256 id) {
        id = locked();
        vm.prank(ana);
        s.deliver(id, "bafy-preview", "bafy-files", keccak256(abi.encodePacked(SECRET)));
    }

    function mockPerson(address who, uint8 status) internal {
        vm.mockCall(
            PERSONHOOD,
            abi.encodeWithSelector(IPersonhoodStatus.personhoodStatus.selector, who, CONTEXT),
            abi.encode(uint256(status), bytes32(uint256(uint160(who))))
        );
    }

    function phase(uint256 id) internal view returns (SignOff.Phase) {
        return s.getJob(id).phase;
    }

    function bal(address who) internal view returns (uint256) {
        return cash.balanceOf(who);
    }

    /// A failed lock leaves the job exactly as written: still Open, no client, no CASH moved.
    function assertStillOpen(uint256 id, address payer, uint256 payerBefore) internal {
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Open));
        assertEq(j.client, address(0));
        assertEq(j.clientNote.length, 0);
        assertEq(s.jobsOf(payer).length, 0);
        assertEq(s.trailOf(id).length, 1);
        assertEq(bal(payer), payerBefore);
        assertEq(bal(address(s)), 0);
    }

    // ---- the token ----

    function test_cash_is_the_mock() public {
        assertEq(address(s.cash()), address(cash));
        assertEq(cash.decimals(), 6);
        assertEq(s.MAX_AMOUNT(), 1_000_000e6);
    }

    // ---- create ----

    function test_create_records_terms() public {
        uint256 id = created();
        SignOff.Job memory j = s.getJob(id);
        assertEq(id, 0);
        assertEq(s.nextId(), 1);
        assertEq(j.freelancer, ana);
        assertEq(j.amount, AMOUNT);
        assertEq(j.kickoffAmount, AMOUNT / 2);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Open));
        assertEq(j.freelancerPerson, 255);
        assertEq(s.jobsOf(ana).length, 1);
    }

    function test_create_records_personhood() public {
        mockPerson(ana, 2);
        uint256 id = created();
        assertEq(s.getJob(id).freelancerPerson, 2);
    }

    function test_create_rejects_bad_terms() public {
        SignOff.Terms memory t;
        uint8[14] memory cases = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
        for (uint256 i = 0; i < cases.length; i++) {
            t = terms();
            if (i == 0) t.amount = 0;
            if (i == 1) t.amount = uint128(s.MAX_AMOUNT() + 1);
            if (i == 2) t.kickoffBps = 5001;
            if (i == 3) t.rounds = 6;
            if (i == 4) t.reviewDays = 2;
            if (i == 5) t.reviewDays = 8;
            if (i == 6) t.turnaroundDays = 0;
            if (i == 7) t.sealedTerms = new bytes(30);
            if (i == 8) t.items = 0;
            if (i == 9) t.items = 9;
            if (i == 10) t.inviteHash = bytes32(0);
            if (i == 11) t.deliverBy = t0 + 30 minutes;
            if (i == 12) t.deliverBy = t0 + 91 days;
            if (i == 13) t.sealedTerms = new bytes(1025);
            vm.prank(ana);
            vm.expectRevert(SignOff.BadTerms.selector);
            s.create(t);
        }
    }

    function test_create_accepts_edges() public {
        SignOff.Terms memory t = terms();
        t.kickoffBps = 0;
        t.rounds = 0;
        t.reviewDays = 3;
        t.turnaroundDays = 7;
        t.deliverBy = t0 + 1 hours;
        t.items = 8;
        t.sealedTerms = new bytes(1024);
        t.amount = uint128(s.MAX_AMOUNT());
        vm.prank(ana);
        uint256 id = s.create(t);
        assertEq(s.getJob(id).kickoffAmount, 0);
        assertEq(s.getJob(id).amount, 1_000_000e6);
    }

    // ---- cancel ----

    function test_cancel() public {
        uint256 id = created();
        vm.prank(ana);
        s.cancel(id);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Cancelled));
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.lock(id, INVITE, "");
    }

    function test_cancel_only_freelancer_and_only_open() public {
        uint256 id = created();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.cancel(id);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.cancel(id);
    }

    function test_not_found() public {
        vm.expectRevert(SignOff.NotFound.selector);
        s.getJob(7);
        vm.prank(ana);
        vm.expectRevert(SignOff.NotFound.selector);
        s.cancel(7);
    }

    // ---- lock ----

    function test_lock_takes_money_and_role() public {
        uint256 id = locked();
        SignOff.Job memory j = s.getJob(id);
        assertEq(j.client, marco);
        assertEq(bal(address(s)), AMOUNT);
        assertEq(bal(marco), START - AMOUNT);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Locked));
        assertEq(s.jobsOf(marco)[0], id);
    }

    function test_lock_errors() public {
        uint256 id = created();
        cash.mint(ana, AMOUNT);
        vm.prank(ana);
        cash.approve(address(s), type(uint256).max);
        vm.prank(ana);
        vm.expectRevert(SignOff.SelfDeal.selector);
        s.lock(id, INVITE, "");

        vm.prank(marco);
        vm.expectRevert(SignOff.BadInvite.selector);
        s.lock(id, keccak256("guess"), "");

        vm.warp(t0 + 4 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooLate.selector);
        s.lock(id, INVITE, "");
    }

    function test_lock_without_approval_is_no_cash() public {
        uint256 id = created();
        vm.prank(marco);
        cash.approve(address(s), 0);
        vm.prank(marco);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, hex"0102");
        assertStillOpen(id, marco, START);
    }

    function test_lock_with_short_allowance_is_no_cash() public {
        uint256 id = created();
        vm.prank(marco);
        cash.approve(address(s), AMOUNT - 1);
        vm.prank(marco);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, "");
        assertStillOpen(id, marco, START);
        // the exact amount is enough
        vm.prank(marco);
        cash.approve(address(s), AMOUNT);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        assertEq(bal(address(s)), AMOUNT);
        assertEq(cash.allowance(marco, address(s)), 0);
    }

    function test_lock_with_short_balance_is_no_cash() public {
        address dan = makeAddr("dan");
        cash.mint(dan, AMOUNT - 1);
        vm.prank(dan);
        cash.approve(address(s), type(uint256).max);
        uint256 id = created();
        vm.prank(dan);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, "");
        assertStillOpen(id, dan, AMOUNT - 1);
    }

    function test_lock_with_token_that_moves_nothing_is_no_cash() public {
        uint256 id = created();
        // answers true but moves nothing
        cash.setLazy(true);
        vm.prank(marco);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, "");
        assertStillOpen(id, marco, START);
        // answers nothing and moves nothing
        cash.setSilent(true);
        vm.prank(marco);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, "");
        assertStillOpen(id, marco, START);
    }

    function test_lock_with_reverting_token_is_no_cash() public {
        uint256 id = created();
        cash.setBroken(true);
        vm.prank(marco);
        vm.expectRevert(SignOff.NoCash.selector);
        s.lock(id, INVITE, "");
        assertStillOpen(id, marco, START);
    }

    function test_lock_keeps_the_client_note() public {
        uint256 id = created();
        vm.prank(marco);
        s.lock(id, INVITE, hex"0102");
        assertEq(s.getJob(id).clientNote, hex"0102");
        uint256 id2 = created();
        vm.prank(marco);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.lock(id2, INVITE, new bytes(257));
    }

    function test_lock_twice_fails() public {
        uint256 id = locked();
        vm.prank(eve);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.lock(id, INVITE, "");
        assertEq(bal(eve), START);
    }

    function test_people_only() public {
        SignOff.Terms memory t = terms();
        t.peopleOnly = true;
        vm.prank(ana);
        uint256 id = s.create(t);
        // no precompile answer: refused
        vm.prank(marco);
        vm.expectRevert(SignOff.NotAPerson.selector);
        s.lock(id, INVITE, "");
        // answered "not a person": refused
        mockPerson(marco, 0);
        vm.prank(marco);
        vm.expectRevert(SignOff.NotAPerson.selector);
        s.lock(id, INVITE, "");
        // a lite person: accepted and recorded
        mockPerson(marco, 1);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        assertEq(s.getJob(id).clientPerson, 1);
    }

    function test_personhood_garbage_reads_as_unchecked() public {
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhoodStatus.personhoodStatus.selector), abi.encode(uint256(9), bytes32(0)));
        uint256 id = created();
        assertEq(s.getJob(id).freelancerPerson, 255);
        vm.clearMockedCalls();
        vm.mockCallRevert(PERSONHOOD, abi.encodeWithSelector(IPersonhoodStatus.personhoodStatus.selector), "nope");
        id = created();
        assertEq(s.getJob(id).freelancerPerson, 255);
    }

    // ---- deliver ----

    function test_deliver_pays_kickoff_and_starts_clock() public {
        uint256 id = locked();
        vm.warp(t0 + 3 days);
        vm.prank(ana);
        s.deliver(id, "bafy-preview", "bafy-files", keccak256(abi.encodePacked(SECRET)));
        SignOff.Job memory j = s.getJob(id);
        assertEq(bal(ana), AMOUNT / 2);
        assertEq(bal(address(s)), AMOUNT / 2);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Delivered));
        assertEq(j.reviewEnds, t0 + 3 days + 5 days);
        assertTrue(j.kickoffPaid);
    }

    function test_deliver_errors() public {
        uint256 id = created();
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.deliver(id, "p", "f", SECRET);

        vm.prank(marco);
        s.lock(id, INVITE, "");
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.deliver(id, "p", "f", SECRET);

        vm.prank(ana);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.deliver(id, "", "f", SECRET);
        vm.prank(ana);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.deliver(id, "p", "f", bytes32(0));

        vm.warp(t0 + 4 days + 1);
        vm.prank(ana);
        vm.expectRevert(SignOff.TooLate.selector);
        s.deliver(id, "p", "f", SECRET);
    }

    function test_deliver_exactly_at_deadline() public {
        uint256 id = locked();
        vm.warp(t0 + 4 days);
        vm.prank(ana);
        s.deliver(id, "p", "f", SECRET);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Delivered));
    }

    function test_deliver_twice_fails() public {
        uint256 id = delivered();
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
    }

    // ---- changes ----

    function test_changes_round_trip_pays_kickoff_once() public {
        uint256 id = delivered();
        vm.warp(t0 + 1 days);
        vm.prank(marco);
        s.askChanges(id);
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Changes));
        assertEq(j.roundsUsed, 1);
        assertEq(j.deliverBy, t0 + 1 days + 3 days);
        vm.warp(t0 + 3 days);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        assertEq(bal(ana), AMOUNT / 2); // not paid twice
        assertEq(s.getJob(id).reviewEnds, t0 + 3 days + 5 days);
    }

    function test_changes_errors() public {
        uint256 id = delivered();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotClient.selector);
        s.askChanges(id);
        for (uint256 r = 0; r < 2; r++) {
            vm.prank(marco);
            s.askChanges(id);
            vm.prank(ana);
            s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        }
        vm.prank(marco);
        vm.expectRevert(SignOff.NoRoundsLeft.selector);
        s.askChanges(id);
        vm.warp(block.timestamp + 5 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooLate.selector);
        s.askChanges(id);
    }

    function test_changes_wrong_phase() public {
        uint256 id = locked();
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.askChanges(id);
    }

    function test_new_delivery_must_keep_key() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.askChanges(id);
        vm.prank(ana);
        vm.expectRevert(SignOff.BadKey.selector);
        s.deliver(id, "p", "f", keccak256("another key"));
    }

    function test_missed_changes_deadline_refunds_rest() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.askChanges(id);
        vm.warp(t0 + 3 days + 1);
        uint256 before = bal(marco);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(bal(marco) - before, AMOUNT / 2);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Refunded));
    }

    // ---- something's missing ----

    function flaggable() internal returns (uint256 id) {
        SignOff.Terms memory t = terms();
        t.rounds = 0;
        vm.prank(ana);
        id = s.create(t);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        vm.prank(ana);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
    }

    function test_flag_needs_rounds_used() public {
        uint256 id = delivered();
        vm.prank(marco);
        vm.expectRevert(SignOff.ChangesLeft.selector);
        s.flag(id, 1);
    }

    function test_flag_then_fix_then_sign_off() public {
        uint256 id = flaggable();
        vm.prank(marco);
        s.flag(id, 2);
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Flagged));
        assertEq(j.flaggedItem, 2);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        assertTrue(s.getJob(id).isFix);
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(bal(ana), AMOUNT);
    }

    function test_flag_on_fix_refunds_and_keeps_files_locked() public {
        uint256 id = flaggable();
        vm.prank(marco);
        s.flag(id, 1);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        uint256 before = bal(marco);
        vm.prank(marco);
        s.flag(id, 1);
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Refunded));
        assertEq(bal(marco) - before, AMOUNT / 2);
        assertEq(bal(ana), AMOUNT / 2); // kickoff stays with Ana
        assertEq(bal(address(s)), 0);
        assertEq(j.key, bytes32(0)); // files never unlocked
        vm.prank(marco);
        vm.expectRevert(SignOff.NothingToTake.selector);
        s.reclaim(id);
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.collect(id, SECRET);
        assertEq(s.statsOf(ana).refundedJobs, 1);
    }

    function test_fix_cannot_ask_changes() public {
        uint256 id = flaggable();
        vm.prank(marco);
        s.flag(id, 1);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        vm.prank(marco);
        vm.expectRevert(SignOff.NoRoundsLeft.selector);
        s.askChanges(id);
    }

    function test_flag_errors() public {
        uint256 id = flaggable();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotClient.selector);
        s.flag(id, 1);
        vm.prank(marco);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.flag(id, 0);
        vm.prank(marco);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.flag(id, 4);
        vm.warp(block.timestamp + 5 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooLate.selector);
        s.flag(id, 1);
        uint256 id2 = locked();
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.flag(id2, 1);
    }

    function test_missed_fix_deadline_refunds() public {
        uint256 id = flaggable();
        vm.prank(marco);
        s.flag(id, 1);
        vm.warp(block.timestamp + 3 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooEarly.selector);
        s.reclaim(id);
        vm.warp(block.timestamp + 1);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Refunded));
    }

    // ---- sign off and collect ----

    function test_sign_off_and_collect() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Paid));
        assertEq(j.key, SECRET);
        assertEq(bal(ana), AMOUNT);
        assertEq(bal(address(s)), 0);
        assertEq(s.statsOf(ana).paidJobs, 1);
        assertEq(s.statsOf(ana).paidTotal, AMOUNT);
    }

    /// The whole happy path, with a round of changes: every CASH unit Marco locked ends with Ana.
    function test_happy_path_settles_in_cash() public {
        uint256 id = created();
        assertEq(bal(address(s)), 0);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        assertEq(bal(address(s)), AMOUNT);
        vm.prank(ana);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        vm.warp(t0 + 1 days);
        vm.prank(marco);
        s.askChanges(id);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(bal(address(s)), 0);
        assertEq(bal(ana), AMOUNT);
        assertEq(bal(marco), START - AMOUNT);
        assertEq(cash.totalSupply(), 2 * START);
    }

    /// A token that answers with no data at all still works end to end.
    function test_silent_token_still_works() public {
        cash.setSilent(true);
        uint256 id = delivered();
        assertEq(bal(ana), AMOUNT / 2);
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(bal(ana), AMOUNT);
        assertEq(bal(address(s)), 0);
    }

    /// When the token reverts on a payout, the payout reverts TransferFailed and nothing moves.
    function test_reverting_token_payout_is_transfer_failed() public {
        uint256 id = locked();
        cash.setBroken(true);
        vm.prank(ana);
        vm.expectRevert(SignOff.TransferFailed.selector);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Locked));
        assertEq(bal(address(s)), AMOUNT);
        cash.setBroken(false);
        vm.prank(ana);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        assertEq(bal(ana), AMOUNT / 2);
    }

    function test_silence_pays() public {
        uint256 id = delivered();
        vm.prank(ana);
        vm.expectRevert(SignOff.TooEarly.selector);
        s.collect(id, SECRET);
        vm.warp(t0 + 5 days - 1);
        vm.prank(ana);
        vm.expectRevert(SignOff.TooEarly.selector);
        s.collect(id, SECRET);
        vm.warp(t0 + 5 days);
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(bal(ana), AMOUNT);
    }

    function test_collect_errors() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.signOff(id);
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.collect(id, SECRET);
        vm.prank(ana);
        vm.expectRevert(SignOff.BadKey.selector);
        s.collect(id, keccak256("wrong"));
        vm.warp(t0 + 12 days + 1);
        vm.prank(ana);
        vm.expectRevert(SignOff.TooLate.selector);
        s.collect(id, SECRET);
        uint256 id2 = locked();
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.collect(id2, SECRET);
    }

    function test_collect_twice_fails() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.collect(id, SECRET);
    }

    function test_sign_off_errors() public {
        uint256 id = locked();
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.signOff(id);
        vm.prank(ana);
        s.deliver(id, "p", "f", SECRET);
        vm.prank(ana);
        vm.expectRevert(SignOff.NotClient.selector);
        s.signOff(id);
    }

    function test_uncollected_after_files_expire_refunds() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.signOff(id);
        vm.warp(t0 + 12 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooEarly.selector);
        s.reclaim(id);
        vm.warp(t0 + 12 days + 1);
        uint256 before = bal(marco);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(bal(marco) - before, AMOUNT / 2);
    }

    // ---- give back and reclaim ----

    function test_give_back_before_delivery_refunds_everything() public {
        uint256 id = locked();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.giveBack(id);
        vm.prank(ana);
        s.giveBack(id);
        uint256 before = bal(marco);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(bal(marco) - before, AMOUNT);
        assertEq(bal(marco), START);
        vm.prank(marco);
        vm.expectRevert(SignOff.NothingToTake.selector);
        s.reclaim(id);
    }

    function test_give_back_after_delivery_keeps_kickoff() public {
        uint256 id = delivered();
        vm.prank(ana);
        s.giveBack(id);
        uint256 before = bal(marco);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(bal(marco) - before, AMOUNT / 2);
    }

    function test_give_back_wrong_phase() public {
        uint256 id = created();
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.giveBack(id);
    }

    function test_missed_first_deadline_refunds_everything() public {
        uint256 id = locked();
        vm.prank(marco);
        vm.expectRevert(SignOff.TooEarly.selector);
        s.reclaim(id);
        vm.warp(t0 + 4 days + 1);
        uint256 before = bal(marco);
        vm.prank(marco);
        s.reclaim(id);
        assertEq(bal(marco) - before, AMOUNT);
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.deliver(id, "p", "f", SECRET);
    }

    function test_reclaim_errors() public {
        uint256 id = created();
        vm.prank(marco);
        vm.expectRevert(SignOff.NotClient.selector);
        s.reclaim(id);
        uint256 id2 = delivered();
        vm.prank(marco);
        s.signOff(id2);
        vm.prank(ana);
        s.collect(id2, SECRET);
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.reclaim(id2);
    }

    /// The client calls reclaim again from inside its own payout. The reentry is refused
    /// (NothingToTake) and the refund is paid exactly once, even though the contract holds
    /// another job's CASH that a second payout could have drained.
    function test_reclaim_reentrancy_gets_one_refund() public {
        locked(); // Marco's job, so the contract holds more than the refund
        Reenterer r = new Reenterer();
        r.setSwallow(true);
        cash.mint(address(r), AMOUNT);
        cash.setHook(address(r), true);
        uint256 id = created();
        r.lock(s, id, INVITE);
        assertEq(bal(address(s)), 2 * uint256(AMOUNT));
        vm.prank(ana);
        s.giveBack(id);
        r.reclaim();
        assertEq(r.hits(), 1);
        assertEq(bytes32(r.reentryError()), bytes32(SignOff.NothingToTake.selector));
        assertEq(bal(address(r)), AMOUNT);
        assertEq(bal(address(s)), AMOUNT);
        vm.expectRevert(SignOff.NothingToTake.selector);
        r.reclaim();
    }

    /// When the reentry's failure bubbles up through the token, the payout fails as a whole:
    /// TransferFailed, and the contract keeps the CASH for a later try.
    function test_reclaim_reentrancy_revert_undoes_payout() public {
        Reenterer r = new Reenterer();
        cash.mint(address(r), AMOUNT);
        cash.setHook(address(r), true);
        uint256 id = created();
        r.lock(s, id, INVITE);
        vm.prank(ana);
        s.giveBack(id);
        vm.expectRevert(SignOff.TransferFailed.selector);
        r.reclaim();
        assertEq(bal(address(s)), AMOUNT);
        assertEq(bal(address(r)), 0);
        assertFalse(s.getJob(id).refundTaken);
    }

    function test_refuser_cannot_block_others() public {
        Refuser r = new Refuser();
        cash.mint(address(r), AMOUNT);
        uint256 id = created();
        r.lock(s, id, INVITE);
        cash.setRefuse(address(r), true);
        vm.prank(ana);
        s.giveBack(id);
        vm.expectRevert(SignOff.TransferFailed.selector);
        r.reclaim(s, id);
        // Ana's other job is untouched by the refusing client.
        uint256 id2 = delivered();
        vm.prank(marco);
        s.signOff(id2);
        vm.prank(ana);
        s.collect(id2, SECRET);
        assertEq(bal(ana), AMOUNT);
        // the refuser's CASH is still held for it
        assertEq(bal(address(s)), AMOUNT);
        assertFalse(s.getJob(id).refundTaken);
    }

    // ---- the trail ----

    function test_trail_records_every_step_in_order() public {
        vm.roll(100);
        uint256 id = delivered();
        vm.warp(t0 + 1 days);
        vm.roll(200);
        vm.prank(marco);
        s.askChanges(id);
        vm.prank(ana);
        s.deliver(id, "bafy-p2", "bafy-f2", keccak256(abi.encodePacked(SECRET)));
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        SignOff.Step[] memory t = s.trailOf(id);
        assertEq(t.length, 7);
        uint8[7] memory kinds = [uint8(1), 2, 3, 4, 3, 6, 7];
        for (uint256 i = 0; i < 7; i++) assertEq(t[i].kind, kinds[i]);
        assertEq(t[3].detail, 1); // round 1
        assertEq(t[0].at, t0);
        assertEq(t[0].blockNumber, 100);
        assertEq(t[3].at, t0 + 1 days);
        assertEq(t[3].blockNumber, 200);
    }

    function test_trail_after_collect_and_refund_paths() public {
        uint256 id = delivered();
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        SignOff.Step[] memory t = s.trailOf(id);
        assertEq(t[t.length - 1].kind, 7);

        uint256 id2 = locked();
        vm.prank(ana);
        s.giveBack(id2);
        vm.prank(marco);
        s.reclaim(id2);
        t = s.trailOf(id2);
        assertEq(t.length, 4);
        assertEq(t[2].kind, 8);
        assertEq(t[2].detail, 2);
        assertEq(t[3].kind, 9);
    }

    function test_trail_not_found() public {
        vm.expectRevert(SignOff.NotFound.selector);
        s.trailOf(0);
    }

    // ---- reshare ----

    function test_reshare() public {
        uint256 id = delivered();
        vm.prank(ana);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.reshare(id, "bafy-new");
        vm.prank(marco);
        s.signOff(id);
        vm.prank(ana);
        s.collect(id, SECRET);
        vm.prank(marco);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.reshare(id, "bafy-new");
        vm.prank(ana);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.reshare(id, "");
        vm.prank(ana);
        s.reshare(id, "bafy-new");
        assertEq(s.getJob(id).filesCid, "bafy-new");
    }

    // ---- many users ----

    function test_many_jobs_are_independent() public {
        for (uint256 i = 0; i < 5; i++) {
            uint256 id = delivered();
            assertEq(id, i);
        }
        vm.prank(marco);
        s.signOff(3);
        vm.prank(ana);
        s.collect(3, SECRET);
        assertEq(uint8(phase(2)), uint8(SignOff.Phase.Delivered));
        assertEq(s.jobsOf(ana).length, 5);
        assertEq(s.jobsOf(marco).length, 5);
        assertEq(s.jobsOf(eve).length, 0);
        // five kickoffs and one rest paid out; four rests still held
        assertEq(bal(ana), 5 * uint256(AMOUNT / 2) + AMOUNT / 2);
        assertEq(bal(address(s)), 4 * uint256(AMOUNT / 2));
    }

    // ---- fuzz ----

    /// Whatever the amount (1 base unit up to one million CASH) and kickoff share, the CASH paid
    /// out never exceeds what was locked, and kickoff plus rest equals the amount exactly.
    function testFuzz_money_adds_up(uint128 amount, uint16 bps, bool signOff_) public {
        amount = uint128(bound(amount, 1, s.MAX_AMOUNT()));
        bps = uint16(bound(bps, 0, 5000));
        SignOff.Terms memory t = terms();
        t.amount = amount;
        t.kickoffBps = bps;
        vm.prank(ana);
        uint256 id = s.create(t);
        cash.mint(marco, amount);
        vm.prank(marco);
        s.lock(id, INVITE, "");
        assertEq(bal(address(s)), amount);
        vm.prank(ana);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        assertEq(bal(ana), s.getJob(id).kickoffAmount);
        if (signOff_) {
            vm.prank(marco);
            s.signOff(id);
        } else {
            vm.warp(block.timestamp + 5 days);
        }
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(bal(ana), amount);
        assertEq(bal(address(s)), 0);
        assertEq(bal(marco), START);
    }

    /// Whichever way a job ends, the two sides together get exactly the locked amount.
    function testFuzz_every_ending_conserves(uint8 path) public {
        path = uint8(bound(path, 0, 4));
        uint256 id = delivered();
        if (path == 0) {
            vm.prank(marco);
            s.signOff(id);
            vm.prank(ana);
            s.collect(id, SECRET);
        } else if (path == 1) {
            vm.prank(ana);
            s.giveBack(id);
            vm.prank(marco);
            s.reclaim(id);
        } else if (path == 2) {
            vm.warp(t0 + 13 days);
            vm.prank(marco);
            s.reclaim(id);
        } else if (path == 3) {
            vm.prank(marco);
            s.askChanges(id);
            vm.warp(t0 + 4 days);
            vm.prank(marco);
            s.reclaim(id);
        } else {
            vm.warp(t0 + 6 days);
            vm.prank(ana);
            s.collect(id, SECRET);
        }
        uint256 marcoSpent = START - bal(marco);
        assertEq(bal(ana), marcoSpent);
        assertEq(bal(address(s)), 0);
    }
}
