// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {OneEach, IPersonhood} from "../OneEach.sol";

contract OneEachTest is Test {
    OneEach private o;
    address private constant GIVER = address(0xA1);
    address private constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    bytes32 private constant CONTEXT = keccak256("context");
    uint64 private constant DAY = 1 days;
    IPersonhood.ProofVerificationRequest private none;

    function setUp() public {
        vm.warp(1_800_000_000);
        vm.roll(1000);
        o = new OneEach(CONTEXT);
    }

    // ------------------------------------------------------------ helpers

    function _offer(uint32 count, OneEach.Who who, uint32 every) private view returns (OneEach.Offer memory) {
        return OneEach.Offer("the bakery", "loaves", "the side door", count, who, uint64(block.timestamp) + DAY, every, 1, 2);
    }

    function _give(uint32 count, uint32 every) private returns (uint256 id) {
        OneEach.Offer memory f = _offer(count, OneEach.Who.Account, every);
        vm.prank(GIVER);
        return o.give(f);
    }

    function _who(uint256 n) private pure returns (address) {
        return address(uint160(0x10000 + n));
    }

    function _join(uint256 id, uint256 round, uint256 from, uint256 to) private {
        for (uint256 n = from; n < to; n++) {
            vm.prank(_who(n));
            o.join(id, round, bytes32(n), none);
        }
    }

    function _draw(uint256 id, uint256 round) private {
        uint256 at = o.roundOf(id, round).closesAt;
        if (block.timestamp < at) vm.warp(at);
        o.seal(id, round);
        if (o.roundOf(id, round).phase == OneEach.Phase.Sealed) {
            vm.roll(block.number + 3);
            o.draw(id, round);
        }
    }

    function _winners(uint256 id, uint256 round, uint256 from, uint256 to) private view returns (uint256 n) {
        for (uint256 i = from; i < to; i++) if (o.mineIn(id, round, _who(i)).got) n++;
    }

    function _proof(bytes32 alias_) private pure returns (IPersonhood.ProofVerificationRequest memory p) {
        p.proof = hex"01";
        p.expectedAlias = alias_;
    }

    /// The precompile says yes to one alias, for one status, from one account, in this site's context.
    function _allow(uint8 status, bytes32 alias_, address who) private {
        IPersonhood.ProofVerificationRequest memory p = _proof(alias_);
        (p.expectedStatus, p.context, p.message) = (status, CONTEXT, abi.encodePacked(who));
        vm.mockCall(PERSONHOOD, abi.encodeCall(IPersonhood.personhoodInfoByProof, (p)), abi.encode(true));
    }

    // ------------------------------------------------------------ the giver sets it up

    function test_the_giver_sets_all_of_it() public {
        OneEach.Offer memory f = OneEach.Offer("a studio", "beta keys", "", 200, OneEach.Who.Person, uint64(block.timestamp) + DAY, 7 days, 3, 4);
        vm.prank(GIVER);
        uint256 id = o.give(f);
        OneEach.Giveaway memory g = o.giveaway(id);
        assertEq(g.giver, GIVER);
        assertEq(g.from, "a studio");
        assertEq(g.what, "beta keys");
        assertEq(g.place, "");
        assertEq(uint8(g.who), 1);
        assertEq(g.count, 200);
        assertEq(g.every, 7 days);
        assertEq(g.shape, 3);
        assertEq(g.color, 4);
        assertEq(g.rounds, 1);
        assertEq(o.roundOf(id, 1).count, 200);
        assertEq(o.giveawaysOf(GIVER, 0, 10)[0], id);
    }

    function test_what_cannot_be_given() public {
        OneEach.Offer memory f = _offer(1, OneEach.Who.Account, 0);
        f.what = "";
        vm.expectRevert(OneEach.BadWords.selector);
        o.give(f);
        f = _offer(1, OneEach.Who.Account, 0);
        f.from = "forty letters are enough for any name at all";
        vm.expectRevert(OneEach.BadWords.selector);
        o.give(f);
        f = _offer(0, OneEach.Who.Account, 0);
        vm.expectRevert(OneEach.BadCount.selector);
        o.give(f);
        f = _offer(100_001, OneEach.Who.Account, 0);
        vm.expectRevert(OneEach.BadCount.selector);
        o.give(f);
        f = _offer(1, OneEach.Who.Account, 59 minutes);
        vm.expectRevert(OneEach.BadTime.selector);
        o.give(f);
        f = _offer(1, OneEach.Who.Account, 0);
        f.closesAt = uint64(block.timestamp);
        vm.expectRevert(OneEach.BadTime.selector);
        o.give(f);
        f.closesAt = uint64(block.timestamp) + 101 days;
        vm.expectRevert(OneEach.BadTime.selector);
        o.give(f);
    }

    function test_only_the_giver_can_run_it() public {
        uint256 id = _give(2, 0);
        vm.startPrank(_who(1));
        vm.expectRevert(OneEach.NotYours.selector);
        o.more(id, 1, 1);
        vm.expectRevert(OneEach.NotYours.selector);
        o.stop(id);
        vm.expectRevert(OneEach.NotYours.selector);
        o.again(id, 1, uint64(block.timestamp) + DAY);
        vm.expectRevert(OneEach.NotYours.selector);
        o.post(id, 1, "x");
        vm.expectRevert(OneEach.NoGiveaway.selector);
        o.giveaway(9);
        vm.stopPrank();
        vm.startPrank(GIVER);
        vm.expectRevert(OneEach.NotDrawn.selector);
        o.again(id, 1, uint64(block.timestamp) + DAY);
        vm.expectRevert(OneEach.NotDrawn.selector);
        o.post(id, 1, "x");
        vm.expectRevert(OneEach.BadCount.selector);
        o.more(id, 1, 0);
        vm.expectRevert(OneEach.NoGiveaway.selector);
        o.more(id, 2, 1);
        vm.stopPrank();
    }

    // ------------------------------------------------------------ one each

    function test_enough_for_everyone_needs_no_draw() public {
        uint256 id = _give(12, 0);
        _join(id, 1, 0, 9);
        _draw(id, 1);
        assertEq(uint8(o.roundOf(id, 1).phase), uint8(OneEach.Phase.Drawn));
        assertEq(_winners(id, 1, 0, 9), 9);
        assertEq(o.left(id, 1), 3);
        // Whoever comes now takes what is left, and then it is gone.
        _join(id, 1, 9, 12);
        assertEq(_winners(id, 1, 0, 12), 12);
        vm.prank(_who(12));
        vm.expectRevert(OneEach.NoneLeft.selector);
        o.join(id, 1, 0, none);
    }

    function test_too_many_is_a_draw_with_exactly_as_many_winners() public {
        uint256 id = _give(12, 0);
        _join(id, 1, 0, 16);
        _draw(id, 1);
        assertEq(_winners(id, 1, 0, 16), 12);
        assertEq(o.left(id, 1), 0);
    }

    function testFuzz_every_place_is_taken_once(bytes32 seed, uint256 n) public view {
        n = bound(n, 1, 300);
        bool[] memory taken = new bool[](n);
        for (uint256 i = 0; i < n; i++) {
            uint256 at = o.placeOf(seed, i, n);
            assertLt(at, n);
            assertFalse(taken[at]);
            taken[at] = true;
        }
    }

    /// 4,000 draws of 4 from 16: each person wins about a quarter of them, first or last to come.
    function test_the_draw_is_even() public view {
        uint256[16] memory won;
        for (uint256 s = 0; s < 4000; s++) {
            for (uint256 i = 0; i < 16; i++) if (o.placeOf(keccak256(abi.encode(s)), i, 16) < 4) won[i]++;
        }
        for (uint256 i = 0; i < 16; i++) assertApproxEqAbs(won[i], 1000, 130);
    }

    function test_nobody_joins_twice() public {
        uint256 id = _give(2, 0);
        _join(id, 1, 0, 1);
        vm.prank(_who(0));
        vm.expectRevert(OneEach.AlreadyIn.selector);
        o.join(id, 1, 0, none);
        _draw(id, 1);
        vm.prank(_who(0));
        vm.expectRevert(OneEach.AlreadyIn.selector);
        o.join(id, 1, 0, none);
    }

    function test_joining_ends_when_the_time_does() public {
        uint256 id = _give(1, 0);
        _join(id, 1, 0, 2);
        vm.warp(block.timestamp + DAY);
        vm.prank(_who(3));
        vm.expectRevert(OneEach.NotOpen.selector);
        o.join(id, 1, 0, none);
        o.seal(id, 1);
        vm.prank(_who(3));
        vm.expectRevert(OneEach.NotOpen.selector);
        o.join(id, 1, 0, none);
    }

    // ------------------------------------------------------------ people

    function test_one_person_with_two_accounts_gets_one() public {
        OneEach.Offer memory f = _offer(5, OneEach.Who.Person, 0);
        vm.prank(GIVER);
        uint256 id = o.give(f);
        _allow(1, "ana", _who(1));
        _allow(1, "ana", _who(2));
        vm.prank(_who(1));
        o.join(id, 1, 0, _proof("ana"));
        vm.prank(_who(2));
        vm.expectRevert(OneEach.AlreadyIn.selector);
        o.join(id, 1, 0, _proof("ana"));
        // The second account sees nothing, and can collect nothing.
        assertEq(uint8(o.mineIn(id, 1, _who(2)).state), 0);
        _draw(id, 1);
        vm.prank(_who(2));
        vm.expectRevert(OneEach.NotIn.selector);
        o.collect(id, 1);
    }

    function test_a_proof_counts_for_its_own_account_and_kind_only() public {
        OneEach.Offer memory f = _offer(5, OneEach.Who.Scanned, 0);
        vm.prank(GIVER);
        uint256 id = o.give(f);
        vm.mockCall(PERSONHOOD, bytes(""), abi.encode(false));
        _allow(1, "ana", _who(1)); // vouched for, not scanned
        vm.prank(_who(1));
        vm.expectRevert(OneEach.NotAPerson.selector);
        o.join(id, 1, 0, _proof("ana"));
        _allow(2, "ana", _who(1));
        vm.prank(_who(2)); // someone else's proof
        vm.expectRevert(OneEach.NotAPerson.selector);
        o.join(id, 1, 0, _proof("ana"));
        vm.prank(_who(1));
        vm.expectRevert(OneEach.NotAPerson.selector);
        o.join(id, 1, 0, _proof(0));
        vm.prank(_who(1));
        o.join(id, 1, 0, _proof("ana"));
        vm.clearMockedCalls();
        vm.mockCallRevert(PERSONHOOD, bytes(""), bytes("down"));
        vm.prank(_who(3));
        vm.expectRevert(OneEach.NotAPerson.selector);
        o.join(id, 1, 0, _proof("bo"));
    }

    // ------------------------------------------------------------ missed out, first next time

    function test_whoever_missed_goes_first_next_time() public {
        uint256 id = _give(12, 7 days);
        _join(id, 1, 0, 16);
        _draw(id, 1);
        assertEq(o.giveaway(id).rounds, 2);
        uint256 firsts;
        for (uint256 i = 0; i < 16; i++) {
            bool missed = !o.mineIn(id, 1, _who(i)).got;
            assertEq(o.mineIn(id, 2, _who(i)).first, missed);
            if (missed) firsts++;
        }
        assertEq(firsts, 4);
        _join(id, 2, 0, 40);
        assertEq(o.roundOf(id, 2).size[0], 4);
        _draw(id, 2);
        for (uint256 i = 0; i < 16; i++) if (!o.mineIn(id, 1, _who(i)).got) assertTrue(o.mineIn(id, 2, _who(i)).got);
        assertEq(_winners(id, 2, 0, 40), 12);
    }

    function test_a_turn_owed_waits_until_it_is_used() public {
        uint256 id = _give(1, 7 days);
        _join(id, 1, 0, 2);
        _draw(id, 1);
        uint256 loser = o.mineIn(id, 1, _who(0)).got ? 1 : 0;
        // Away for a week, then back.
        _join(id, 2, 5, 7);
        _draw(id, 2);
        assertTrue(o.mineIn(id, 3, _who(loser)).first);
        // The round it would have counted in is called off.
        _join(id, 3, loser, loser + 1);
        vm.prank(GIVER);
        o.stop(id);
        vm.prank(GIVER);
        o.again(id, 1, uint64(block.timestamp) + DAY);
        assertTrue(o.mineIn(id, 4, _who(loser)).first);
        _join(id, 4, loser, loser + 1);
        _join(id, 4, 20, 40);
        _draw(id, 4);
        assertTrue(o.mineIn(id, 4, _who(loser)).got);
        vm.prank(GIVER);
        o.again(id, 1, uint64(block.timestamp) + DAY);
        assertFalse(o.mineIn(id, 5, _who(loser)).first);
    }

    // ------------------------------------------------------------ the counter

    function test_collecting_works_once_and_only_for_who_got_one() public {
        uint256 id = _give(1, 0);
        _join(id, 1, 0, 2);
        vm.prank(_who(0));
        vm.expectRevert(OneEach.NotDrawn.selector);
        o.collect(id, 1);
        _draw(id, 1);
        (uint256 won, uint256 lost) = o.mineIn(id, 1, _who(0)).got ? (0, 1) : (1, 0);
        vm.prank(_who(lost));
        vm.expectRevert(OneEach.DidNotGet.selector);
        o.collect(id, 1);
        vm.prank(_who(9));
        vm.expectRevert(OneEach.NotIn.selector);
        o.collect(id, 1);
        vm.startPrank(_who(won));
        o.collect(id, 1);
        vm.expectRevert(OneEach.AlreadyDone.selector);
        o.collect(id, 1);
        vm.expectRevert(OneEach.AlreadyDone.selector);
        o.pass(id, 1);
        vm.stopPrank();
        assertEq(o.roundOf(id, 1).collected, 1);
    }

    function test_passing_gives_it_to_the_next_in_line() public {
        uint256 id = _give(3, 0);
        _join(id, 1, 0, 6);
        _draw(id, 1);
        for (uint256 i = 0; i < 6; i++) {
            if (o.mineIn(id, 1, _who(i)).rank == 2) {
                vm.prank(_who(i));
                o.pass(id, 1);
                assertEq(uint8(o.mineIn(id, 1, _who(i)).state), uint8(OneEach.State.Passed));
            }
        }
        for (uint256 i = 0; i < 6; i++) if (o.mineIn(id, 1, _who(i)).rank == 4) assertTrue(o.mineIn(id, 1, _who(i)).got);
        assertEq(_winners(id, 1, 0, 6), 4); // the one who passed, and three others
    }

    function test_more_moves_the_line_up() public {
        uint256 id = _give(3, 0);
        _join(id, 1, 0, 6);
        _draw(id, 1);
        vm.prank(GIVER);
        o.more(id, 1, 2);
        assertEq(_winners(id, 1, 0, 6), 5);
        vm.prank(GIVER);
        vm.expectRevert(OneEach.BadCount.selector);
        o.more(id, 1, 100_000);
    }

    // ------------------------------------------------------------ the draw

    function test_the_draw_waits_for_a_block_nobody_knows() public {
        uint256 id = _give(1, 0);
        _join(id, 1, 0, 3);
        vm.expectRevert(abi.encodeWithSelector(OneEach.TooEarly.selector, block.timestamp + DAY));
        o.seal(id, 1);
        vm.expectRevert(OneEach.NotOpen.selector);
        o.draw(id, 1);
        vm.warp(block.timestamp + DAY);
        o.seal(id, 1);
        uint256 at = o.roundOf(id, 1).drawBlock;
        assertGt(at, block.number);
        vm.roll(at);
        vm.expectRevert(abi.encodeWithSelector(OneEach.TooEarly.selector, at));
        o.draw(id, 1);
        vm.roll(at + 1);
        o.draw(id, 1);
        vm.expectRevert(OneEach.NotOpen.selector);
        o.draw(id, 1);
        vm.expectRevert(OneEach.NotOpen.selector);
        o.seal(id, 1);
    }

    function test_a_forgotten_draw_gets_a_new_block() public {
        uint256 id = _give(1, 0);
        _join(id, 1, 0, 3);
        vm.warp(block.timestamp + DAY);
        o.seal(id, 1);
        vm.roll(block.number + 1000);
        o.draw(id, 1);
        assertEq(uint8(o.roundOf(id, 1).phase), uint8(OneEach.Phase.Sealed));
        vm.roll(block.number + 3);
        o.draw(id, 1);
        assertEq(_winners(id, 1, 0, 3), 1);
    }

    function test_every_saturday_skips_the_weeks_nobody_drew() public {
        uint256 id = _give(1, 7 days);
        uint256 first = o.roundOf(id, 1).closesAt;
        vm.warp(first + 17 days);
        o.seal(id, 1); // nobody came
        assertEq(o.roundOf(id, 2).closesAt, first + 21 days);
        vm.startPrank(GIVER);
        o.stop(id);
        assertEq(uint8(o.roundOf(id, 2).phase), uint8(OneEach.Phase.Off));
        vm.expectRevert(OneEach.NotOpen.selector);
        o.more(id, 2, 1);
        vm.expectRevert(OneEach.NotOpen.selector);
        o.seal(id, 2);
        o.again(id, 4, uint64(block.timestamp) + DAY);
        assertEq(o.roundOf(id, 3).count, 4);
        vm.stopPrank();
    }

    function test_the_giver_can_read_the_line_and_post_the_codes() public {
        uint256 id = _give(2, 0);
        _join(id, 1, 0, 5);
        (OneEach.Entry[] memory list, uint32[] memory ranks) = o.people(id, 1, 1, 0, 50);
        assertEq(list.length, 5);
        assertEq(ranks[0], 0);
        assertEq(list[3].box, bytes32(uint256(3)));
        _draw(id, 1);
        (, ranks) = o.people(id, 1, 1, 0, 50);
        uint256 sum;
        for (uint256 i = 0; i < 5; i++) sum += ranks[i];
        assertEq(sum, 15);
        (list,) = o.people(id, 1, 1, 3, 1);
        assertEq(list[0].account, _who(3));
        (list,) = o.people(id, 1, 1, 9, 1);
        assertEq(list.length, 0);
        vm.prank(GIVER);
        o.post(id, 1, "codes");
        assertEq(o.roundOf(id, 1).codes, "codes");
        assertEq(o.giveawaysOf(_who(3), 0, 10).length, 1);
    }
}
