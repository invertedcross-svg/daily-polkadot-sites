// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {SignOff, IPersonhoodStatus} from "../SignOff.sol";

/// A client or freelancer that refuses payment, so a payout to it fails.
contract Refuser {
    function lock(SignOff s, uint256 id, bytes32 invite) external payable {
        s.lock{value: msg.value}(id, invite, "");
    }

    function reclaim(SignOff s, uint256 id) external {
        s.reclaim(id);
    }
}

/// Tries to take its refund twice by calling back in while being paid.
contract Reenterer {
    SignOff public s;
    uint256 public id;
    uint256 public hits;

    function lock(SignOff s_, uint256 id_, bytes32 invite) external payable {
        s = s_;
        id = id_;
        s_.lock{value: msg.value}(id_, invite, "");
    }

    function reclaim() external {
        s.reclaim(id);
    }

    receive() external payable {
        hits++;
        if (hits < 3) s.reclaim(id);
    }
}

contract SignOffTest is Test {
    address constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    bytes32 constant CONTEXT = keccak256("sign-off-dec16");
    uint128 constant AMOUNT = 600 ether; // 600 PAS in 18-decimal units
    bytes32 constant INVITE = keccak256("invite from Ana's link");
    bytes32 constant SECRET = keccak256("Ana's file secret");

    SignOff s;
    address ana = makeAddr("ana");
    address marco = makeAddr("marco");
    address eve = makeAddr("eve");
    uint64 t0 = 1_800_000_000;

    function setUp() public {
        vm.warp(t0);
        s = new SignOff(CONTEXT);
        vm.deal(marco, 10_000 ether);
        vm.deal(eve, 10_000 ether);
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
        s.lock{value: AMOUNT}(id, INVITE, "");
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
        vm.prank(ana);
        uint256 id = s.create(t);
        assertEq(s.getJob(id).kickoffAmount, 0);
    }

    // ---- cancel ----

    function test_cancel() public {
        uint256 id = created();
        vm.prank(ana);
        s.cancel(id);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Cancelled));
        vm.prank(marco);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");
    }

    function test_cancel_only_freelancer_and_only_open() public {
        uint256 id = created();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.cancel(id);
        vm.prank(marco);
        s.lock{value: AMOUNT}(id, INVITE, "");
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
        assertEq(address(s).balance, AMOUNT);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Locked));
        assertEq(s.jobsOf(marco)[0], id);
    }

    function test_lock_errors() public {
        uint256 id = created();
        vm.deal(ana, AMOUNT);
        vm.prank(ana);
        vm.expectRevert(SignOff.SelfDeal.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");

        vm.prank(marco);
        vm.expectRevert(SignOff.BadInvite.selector);
        s.lock{value: AMOUNT}(id, keccak256("guess"), "");

        vm.prank(marco);
        vm.expectRevert(SignOff.WrongAmount.selector);
        s.lock{value: AMOUNT - 1}(id, INVITE, "");

        vm.prank(marco);
        vm.expectRevert(SignOff.WrongAmount.selector);
        s.lock{value: 1}(id, INVITE, "");

        vm.warp(t0 + 4 days);
        vm.prank(marco);
        vm.expectRevert(SignOff.TooLate.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");
    }

    function test_lock_keeps_the_client_note() public {
        uint256 id = created();
        vm.prank(marco);
        s.lock{value: AMOUNT}(id, INVITE, hex"0102");
        assertEq(s.getJob(id).clientNote, hex"0102");
        uint256 id2 = created();
        vm.prank(marco);
        vm.expectRevert(SignOff.BadTerms.selector);
        s.lock{value: AMOUNT}(id2, INVITE, new bytes(257));
    }

    function test_lock_twice_fails() public {
        uint256 id = locked();
        vm.prank(eve);
        vm.expectRevert(SignOff.WrongPhase.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");
    }

    function test_people_only() public {
        SignOff.Terms memory t = terms();
        t.peopleOnly = true;
        vm.prank(ana);
        uint256 id = s.create(t);
        // no precompile answer: refused
        vm.prank(marco);
        vm.expectRevert(SignOff.NotAPerson.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");
        // answered "not a person": refused
        mockPerson(marco, 0);
        vm.prank(marco);
        vm.expectRevert(SignOff.NotAPerson.selector);
        s.lock{value: AMOUNT}(id, INVITE, "");
        // a lite person: accepted and recorded
        mockPerson(marco, 1);
        vm.prank(marco);
        s.lock{value: AMOUNT}(id, INVITE, "");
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
        assertEq(ana.balance, AMOUNT / 2);
        assertEq(address(s).balance, AMOUNT / 2);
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
        s.lock{value: AMOUNT}(id, INVITE, "");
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
        assertEq(ana.balance, AMOUNT / 2); // not paid twice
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
        uint256 before = marco.balance;
        vm.prank(marco);
        s.reclaim(id);
        assertEq(marco.balance - before, AMOUNT / 2);
        assertEq(uint8(phase(id)), uint8(SignOff.Phase.Refunded));
    }

    // ---- something's missing ----

    function flaggable() internal returns (uint256 id) {
        SignOff.Terms memory t = terms();
        t.rounds = 0;
        vm.prank(ana);
        id = s.create(t);
        vm.prank(marco);
        s.lock{value: AMOUNT}(id, INVITE, "");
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
        assertEq(ana.balance, AMOUNT);
    }

    function test_flag_on_fix_refunds_and_keeps_files_locked() public {
        uint256 id = flaggable();
        vm.prank(marco);
        s.flag(id, 1);
        vm.prank(ana);
        s.deliver(id, "p2", "f2", keccak256(abi.encodePacked(SECRET)));
        uint256 before = marco.balance;
        vm.prank(marco);
        s.flag(id, 1);
        SignOff.Job memory j = s.getJob(id);
        assertEq(uint8(j.phase), uint8(SignOff.Phase.Refunded));
        assertEq(marco.balance - before, AMOUNT / 2);
        assertEq(ana.balance, AMOUNT / 2); // kickoff stays with Ana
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
        assertEq(ana.balance, AMOUNT);
        assertEq(address(s).balance, 0);
        assertEq(s.statsOf(ana).paidJobs, 1);
        assertEq(s.statsOf(ana).paidTotal, AMOUNT);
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
        assertEq(ana.balance, AMOUNT);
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
        uint256 before = marco.balance;
        vm.prank(marco);
        s.reclaim(id);
        assertEq(marco.balance - before, AMOUNT / 2);
    }

    // ---- give back and reclaim ----

    function test_give_back_before_delivery_refunds_everything() public {
        uint256 id = locked();
        vm.prank(eve);
        vm.expectRevert(SignOff.NotFreelancer.selector);
        s.giveBack(id);
        vm.prank(ana);
        s.giveBack(id);
        uint256 before = marco.balance;
        vm.prank(marco);
        s.reclaim(id);
        assertEq(marco.balance - before, AMOUNT);
        vm.prank(marco);
        vm.expectRevert(SignOff.NothingToTake.selector);
        s.reclaim(id);
    }

    function test_give_back_after_delivery_keeps_kickoff() public {
        uint256 id = delivered();
        vm.prank(ana);
        s.giveBack(id);
        uint256 before = marco.balance;
        vm.prank(marco);
        s.reclaim(id);
        assertEq(marco.balance - before, AMOUNT / 2);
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
        uint256 before = marco.balance;
        vm.prank(marco);
        s.reclaim(id);
        assertEq(marco.balance - before, AMOUNT);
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

    function test_reclaim_reentrancy_gets_one_refund() public {
        Reenterer r = new Reenterer();
        vm.deal(address(r), 0);
        uint256 id = created();
        r.lock{value: AMOUNT}(s, id, INVITE);
        vm.prank(ana);
        s.giveBack(id);
        vm.expectRevert(SignOff.TransferFailed.selector);
        r.reclaim();
        assertEq(address(s).balance, AMOUNT);
        assertEq(address(r).balance, 0);
    }

    function test_refuser_cannot_block_others() public {
        Refuser r = new Refuser();
        uint256 id = created();
        r.lock{value: AMOUNT}(s, id, INVITE);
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
        assertEq(ana.balance, AMOUNT);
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
    }

    // ---- fuzz ----

    /// Whatever the amount and kickoff share, the money paid out never exceeds what was locked,
    /// and kickoff plus rest equals the amount exactly.
    function testFuzz_money_adds_up(uint128 amount, uint16 bps, bool signOff_) public {
        amount = uint128(bound(amount, 1, 1e24));
        bps = uint16(bound(bps, 0, 5000));
        SignOff.Terms memory t = terms();
        t.amount = amount;
        t.kickoffBps = bps;
        vm.prank(ana);
        uint256 id = s.create(t);
        vm.deal(marco, amount);
        vm.prank(marco);
        s.lock{value: amount}(id, INVITE, "");
        vm.prank(ana);
        s.deliver(id, "p", "f", keccak256(abi.encodePacked(SECRET)));
        if (signOff_) {
            vm.prank(marco);
            s.signOff(id);
        } else {
            vm.warp(block.timestamp + 5 days);
        }
        vm.prank(ana);
        s.collect(id, SECRET);
        assertEq(ana.balance, amount);
        assertEq(address(s).balance, 0);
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
        uint256 marcoSpent = 10_000 ether - marco.balance;
        assertEq(ana.balance, marcoSpent);
        assertEq(address(s).balance, 0);
    }
}
