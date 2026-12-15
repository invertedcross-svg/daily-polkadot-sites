// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {FairShake, IPersonhood} from "../FairShake.sol";

/// Refuses payment, so a withdrawal to it fails.
contract Refuser {
    function enter(FairShake fs, uint256 sid) external payable {
        fs.enter{value: msg.value}(sid, "refuser", 3);
    }

    function leave(FairShake fs, uint256 sid) external {
        fs.leave(sid);
    }

    function pull(FairShake fs) external {
        fs.withdraw();
    }
}

/// Tries to withdraw twice by calling back in while being paid.
contract Reenterer {
    FairShake public fs;
    uint256 public hits;

    function enter(FairShake f, uint256 sid) external payable {
        fs = f;
        f.enter{value: msg.value}(sid, "sneaky", 3);
    }

    function leave(uint256 sid) external {
        fs.leave(sid);
    }

    function pull() external {
        fs.withdraw();
    }

    receive() external payable {
        hits++;
        if (hits < 3) fs.withdraw();
    }
}

contract FairShakeTest is Test {
    address constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    bytes32 constant CONTEXT = 0x2825ca58d0c33bfbc5659e3a2224165ccfc563e87423d5708ae30a7e4195eec2;
    uint128 constant FEE = 6 ether; // 6 PAS in the contract's 18-decimal units

    FairShake fs;
    address org = makeAddr("org");
    address[] players;

    function setUp() public {
        vm.warp(1_800_000_000);
        vm.roll(1000);
        fs = new FairShake(CONTEXT);
        vm.etch(PERSONHOOD, hex"00");
        for (uint256 i = 0; i < 60; i++) {
            address p = makeAddr(string(abi.encodePacked("player", vm.toString(i))));
            vm.deal(p, 1000 ether);
            players.push(p);
        }
        vm.deal(org, 1000 ether);
    }

    // ------------------------------------------------------------- helpers

    function _game(uint8 cap, bool personOnly) internal returns (uint256 gid) {
        vm.prank(org);
        gid = fs.createGame("Tuesday volleyball", "Marsa sports hall", cap, 2, FEE, personOnly);
    }

    function _session(uint256 gid) internal returns (uint256 sid) {
        vm.prank(org);
        sid = fs.openSession(gid, uint64(block.timestamp + 1 days), uint64(block.timestamp + 2 days), uint64(block.timestamp + 3 days));
    }

    function _enter(uint256 sid, uint256 who) internal {
        vm.prank(players[who]);
        fs.enter{value: FEE}(sid, "player", 3);
    }

    function _closeAndDraw(uint256 sid) internal {
        FairShake.Session memory s = fs.getSession(sid);
        vm.warp(s.closesAt);
        fs.close(sid);
        s = fs.getSession(sid);
        if (s.phase == FairShake.Phase.Sealed) {
            vm.roll(s.drawBlock + 1);
            fs.draw(sid);
        }
    }

    function _req(bytes32 alias_, address who) internal pure returns (IPersonhood.ProofVerificationRequest memory r) {
        r = IPersonhood.ProofVerificationRequest({
            expectedStatus: 1,
            proof: hex"0102",
            expectedAlias: alias_,
            ringIndex: 3,
            context: CONTEXT,
            revision: 7,
            message: abi.encodePacked(who)
        });
    }

    function _status(uint256 sid, uint256 who) internal view returns (FairShake.Status) {
        uint256 slot = fs.slotOf(sid, players[who]);
        if (slot == 0) return FairShake.Status.None;
        return fs.getEntries(sid)[slot - 1].status;
    }

    /// The contract always holds exactly what it owes: unpaid credits plus fees still held.
    function _solvent(uint256[] memory sids, address[] memory creditors) internal view {
        uint256 owed = 0;
        for (uint256 i = 0; i < sids.length; i++) {
            FairShake.Entry[] memory es = fs.getEntries(sids[i]);
            for (uint256 j = 0; j < es.length; j++) owed += es[j].paid;
        }
        for (uint256 i = 0; i < creditors.length; i++) owed += fs.credit(creditors[i]);
        assertEq(address(fs).balance, owed, "balance != fees held + credits");
    }

    function _everyone() internal view returns (address[] memory all) {
        all = new address[](players.length + 1);
        for (uint256 i = 0; i < players.length; i++) all[i] = players[i];
        all[players.length] = org;
    }

    function _one(uint256 sid) internal pure returns (uint256[] memory a) {
        a = new uint256[](1);
        a[0] = sid;
    }

    // ------------------------------------------------------------- createGame

    function test_createGame_storesEverything() public {
        uint256 gid = _game(12, true);
        FairShake.Game memory g = fs.getGame(gid);
        assertEq(g.organiser, org);
        assertEq(g.fee, FEE);
        assertEq(g.capacity, 12);
        assertEq(g.teams, 2);
        assertTrue(g.personOnly);
        assertEq(g.title, "Tuesday volleyball");
        assertEq(g.place, "Marsa sports hall");
        assertEq(fs.gamesOf(org).length, 1);
        assertEq(fs.nextGameId(), 2);
        assertEq(fs.personContext(), CONTEXT);
    }

    function test_createGame_rejectsBadInput() public {
        vm.startPrank(org);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("", "x", 12, 2, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame(string(new bytes(65)), "x", 12, 2, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", string(new bytes(65)), 12, 2, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", "x", 1, 1, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", "x", 33, 2, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", "x", 12, 0, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", "x", 12, 5, FEE, false);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.createGame("ok", "x", 2, 3, FEE, false);
        vm.stopPrank();
    }

    function test_freeGame_needsNoMoney() public {
        vm.prank(org);
        uint256 gid = fs.createGame("Park run football", "", 10, 2, 0, false);
        uint256 sid = _session(gid);
        vm.prank(players[0]);
        fs.enter(sid, "Ana", 2);
        assertEq(uint256(_status(sid, 0)), uint256(FairShake.Status.Entered));
    }

    // ------------------------------------------------------------- openSession

    function test_openSession_onlyOrganiserAndSaneTimes() public {
        uint256 gid = _game(12, false);
        uint64 t = uint64(block.timestamp);
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NotOrganiser.selector);
        fs.openSession(gid, t + 1 days, t + 2 days, t + 3 days);
        vm.startPrank(org);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.openSession(gid, t, t + 2 days, t + 3 days); // closes now
        vm.expectRevert(FairShake.BadInput.selector);
        fs.openSession(gid, t + 2 days, t + 1 days, t + 3 days); // cutoff before close
        vm.expectRevert(FairShake.BadInput.selector);
        fs.openSession(gid, t + 1 days, t + 3 days, t + 2 days); // starts before cutoff
        vm.expectRevert(FairShake.BadInput.selector);
        fs.openSession(gid, t + 1 days, t + 2 days, t + 61 days); // too far ahead
        vm.expectRevert(FairShake.NoGame.selector);
        fs.openSession(99, t + 1 days, t + 2 days, t + 3 days);
        uint256 sid = fs.openSession(gid, t + 1 days, t + 2 days, t + 3 days);
        assertEq(sid, 1);
        vm.expectRevert(FairShake.WrongState.selector); // one week at a time
        fs.openSession(gid, t + 1 days, t + 2 days, t + 3 days);
        vm.stopPrank();
        assertEq(fs.sessionsOf(gid).length, 1);
        assertEq(fs.getGame(gid).live, sid);
    }

    function test_views_revertOnUnknownIds() public {
        vm.expectRevert(FairShake.NoGame.selector);
        fs.getGame(5);
        vm.expectRevert(FairShake.NoSession.selector);
        fs.getSession(5);
        vm.expectRevert(FairShake.NoSession.selector);
        fs.enter{value: FEE}(5, "x", 3);
        vm.expectRevert(FairShake.NoSession.selector);
        fs.close(5);
    }

    // ------------------------------------------------------------- enter

    function test_enter_checksFeeNickLevelAndDuplicates() public {
        uint256 sid = _session(_game(12, false));
        vm.startPrank(players[0]);
        vm.expectRevert(FairShake.WrongFee.selector);
        fs.enter{value: FEE - 1}(sid, "Ana", 3);
        vm.expectRevert(FairShake.WrongFee.selector);
        fs.enter{value: FEE + 1}(sid, "Ana", 3);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enter{value: FEE}(sid, "", 3);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enter{value: FEE}(sid, "a name that is far too long", 3);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enter{value: FEE}(sid, "Ana", 0);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enter{value: FEE}(sid, "Ana", 6);
        fs.enter{value: FEE}(sid, "Ana", 3);
        vm.expectRevert(FairShake.AlreadyEntered.selector);
        fs.enter{value: FEE}(sid, "Ana again", 3);
        vm.stopPrank();
        assertEq(address(fs).balance, FEE);
        FairShake.Entry memory e = fs.getEntries(sid)[0];
        assertEq(e.nick, "Ana");
        assertEq(e.paid, FEE);
        assertEq(e.key, bytes32(uint256(uint160(players[0]))));
    }

    function test_enter_closedAfterDeadlineAndDuringDraw() public {
        uint256 sid = _session(_game(2, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        vm.warp(block.timestamp + 1 days);
        vm.prank(players[5]);
        vm.expectRevert(FairShake.TooLate.selector);
        fs.enter{value: FEE}(sid, "late", 3);
        fs.close(sid);
        vm.prank(players[5]);
        vm.expectRevert(FairShake.TooLate.selector); // sealed: the draw is running
        fs.enter{value: FEE}(sid, "late", 3);
    }

    function test_enter_fullAt48() public {
        vm.prank(org);
        uint256 gid = fs.createGame("Big game", "", 32, 4, FEE, false);
        uint256 sid = _session(gid);
        for (uint256 i = 0; i < 48; i++) _enter(sid, i);
        vm.prank(players[48]);
        vm.expectRevert(FairShake.Full.selector);
        fs.enter{value: FEE}(sid, "one more", 3);
    }

    function test_enter_backAfterLeavingBeforeTheDraw() public {
        uint256 sid = _session(_game(12, false));
        _enter(sid, 0);
        vm.prank(players[0]);
        fs.leave(sid);
        assertEq(players[0].balance, 1000 ether - FEE);
        vm.prank(players[0]);
        fs.withdraw();
        _enter(sid, 0);
        assertEq(uint256(_status(sid, 0)), uint256(FairShake.Status.Entered));
        assertEq(fs.getEntries(sid).length, 1);
    }

    function test_enter_personOnlyGameRefusesPlainEntry() public {
        uint256 sid = _session(_game(12, true));
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NotAPerson.selector);
        fs.enter{value: FEE}(sid, "Ana", 3);
    }

    // ------------------------------------------------------------- enterAsPerson

    function test_enterAsPerson_checksTheProofBoundToTheCaller() public {
        uint256 sid = _session(_game(12, true));
        bytes32 alias_ = keccak256("ana");
        IPersonhood.ProofVerificationRequest memory r = _req(alias_, players[0]);
        // the precompile answers true only for a proof whose message is Ana's own address
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhood.personhoodInfoByProof.selector), abi.encode(false));
        vm.mockCall(PERSONHOOD, abi.encodeCall(IPersonhood.personhoodInfoByProof, (r)), abi.encode(true));
        vm.expectCall(PERSONHOOD, abi.encodeCall(IPersonhood.personhoodInfoByProof, (r)));
        r.message = hex"deadbeef"; // whatever the client sends, the contract binds it to msg.sender
        vm.prank(players[0]);
        fs.enterAsPerson{value: FEE}(sid, "Ana", 4, r);
        assertEq(fs.getEntries(sid)[0].key, alias_);
    }

    function test_enterAsPerson_copiedProofIsUseless() public {
        uint256 sid = _session(_game(12, true));
        IPersonhood.ProofVerificationRequest memory r = _req(keccak256("ana"), players[0]);
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhood.personhoodInfoByProof.selector), abi.encode(false));
        vm.mockCall(PERSONHOOD, abi.encodeCall(IPersonhood.personhoodInfoByProof, (r)), abi.encode(true));
        vm.prank(players[1]); // Ben replays Ana's proof from his own account
        vm.expectRevert(FairShake.NotAPerson.selector);
        fs.enterAsPerson{value: FEE}(sid, "Ben", 4, r);
    }

    function test_enterAsPerson_onePlacePerPersonAcrossAccounts() public {
        uint256 sid = _session(_game(12, true));
        bytes32 alias_ = keccak256("ana");
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhood.personhoodInfoByProof.selector), abi.encode(true));
        vm.prank(players[0]);
        fs.enterAsPerson{value: FEE}(sid, "Ana", 4, _req(alias_, players[0]));
        vm.prank(players[1]); // same person, second account: same alias
        vm.expectRevert(FairShake.AlreadyEntered.selector);
        fs.enterAsPerson{value: FEE}(sid, "Ana 2", 4, _req(alias_, players[1]));
    }

    function test_enterAsPerson_rejectsWrongContextStatusAndGame() public {
        uint256 sid = _session(_game(12, true));
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhood.personhoodInfoByProof.selector), abi.encode(true));
        IPersonhood.ProofVerificationRequest memory r = _req(keccak256("ana"), players[0]);
        r.context = keccak256("another product");
        vm.prank(players[0]);
        vm.expectRevert(FairShake.WrongContext.selector);
        fs.enterAsPerson{value: FEE}(sid, "Ana", 4, r);
        r.context = CONTEXT;
        r.expectedStatus = 0;
        vm.prank(players[0]);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enterAsPerson{value: FEE}(sid, "Ana", 4, r);
        uint256 open = _session(_game(12, false));
        r.expectedStatus = 2;
        vm.prank(players[0]);
        vm.expectRevert(FairShake.BadInput.selector);
        fs.enterAsPerson{value: FEE}(open, "Ana", 4, r);
    }

    function test_enterAsPerson_failedProof() public {
        uint256 sid = _session(_game(12, true));
        vm.mockCall(PERSONHOOD, abi.encodeWithSelector(IPersonhood.personhoodInfoByProof.selector), abi.encode(false));
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NotAPerson.selector);
        fs.enterAsPerson{value: FEE}(sid, "Ana", 4, _req(keccak256("ana"), players[0]));
    }

    // ------------------------------------------------------------- close and draw

    function test_close_everyoneFitsGoesStraightIn() public {
        uint256 sid = _session(_game(12, false));
        for (uint256 i = 0; i < 5; i++) _enter(sid, i);
        vm.expectRevert(FairShake.TooEarly.selector);
        fs.close(sid);
        vm.warp(block.timestamp + 1 days);
        fs.close(sid);
        FairShake.Session memory s = fs.getSession(sid);
        assertEq(uint256(s.phase), uint256(FairShake.Phase.Drawn));
        assertEq(s.inCount, 5);
        for (uint256 i = 0; i < 5; i++) assertEq(uint256(_status(sid, i)), uint256(FairShake.Status.In));
        assertEq(fs.getOrder(sid).length, 5);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.close(sid);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.draw(sid);
    }

    function test_draw_sealedToAFutureBlockHash() public {
        uint256 sid = _session(_game(4, false));
        for (uint256 i = 0; i < 9; i++) _enter(sid, i);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.draw(sid);
        vm.warp(block.timestamp + 1 days);
        fs.close(sid);
        FairShake.Session memory s = fs.getSession(sid);
        assertEq(uint256(s.phase), uint256(FairShake.Phase.Sealed));
        assertEq(s.drawBlock, block.number + 2);
        vm.expectRevert(FairShake.TooEarly.selector);
        fs.draw(sid);
        vm.roll(s.drawBlock);
        vm.expectRevert(FairShake.TooEarly.selector); // the sealed block's hash isn't known yet
        fs.draw(sid);
        bytes32 bh = keccak256("block hash");
        vm.setBlockhash(s.drawBlock, bh);
        vm.roll(s.drawBlock + 1);
        fs.draw(sid);
        s = fs.getSession(sid);
        assertTrue(s.fromBlockhash);
        assertEq(s.seed, keccak256(abi.encodePacked(bh, s.acc, sid)));
        assertEq(s.inCount, 4);
        _checkOrder(sid, 4);
    }

    function test_draw_fallsBackWhenNoBlockHash() public {
        uint256 sid = _session(_game(2, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        vm.warp(block.timestamp + 1 days);
        fs.close(sid);
        vm.roll(block.number + 400); // the sealed block's hash is gone
        fs.draw(sid);
        FairShake.Session memory s = fs.getSession(sid);
        assertFalse(s.fromBlockhash);
        assertEq(uint256(s.phase), uint256(FairShake.Phase.Drawn));
        _checkOrder(sid, 2);
    }

    /// The order on chain is exactly: misses descending, then ticket ascending, and the first
    /// `cap` are in.
    function _checkOrder(uint256 sid, uint256 cap) internal view {
        FairShake.Entry[] memory es = fs.getEntries(sid);
        uint8[] memory ord = fs.getOrder(sid);
        bytes32 seed = fs.getSession(sid).seed;
        for (uint256 r = 0; r < ord.length; r++) {
            FairShake.Entry memory e = es[ord[r]];
            assertEq(e.rank, r + 1);
            assertEq(e.ticket, keccak256(abi.encodePacked(seed, e.key)));
            assertEq(uint256(e.status), uint256(r < cap ? FairShake.Status.In : FairShake.Status.Waiting));
            if (r > 0) {
                FairShake.Entry memory p = es[ord[r - 1]];
                assertTrue(p.missesBefore > e.missesBefore || (p.missesBefore == e.missesBefore && uint256(p.ticket) < uint256(e.ticket)));
            }
        }
    }

    function test_draw_whoeverMissedGoesFirstNextWeek() public {
        uint256 gid = _game(2, false);
        uint256 sid = _session(gid);
        for (uint256 i = 0; i < 4; i++) _enter(sid, i);
        _closeAndDraw(sid);
        vm.warp(fs.getSession(sid).startsAt);
        fs.settle(sid);
        // the two who missed now have one miss each and go first
        uint256[] memory missed = new uint256[](2);
        uint256 k = 0;
        for (uint256 i = 0; i < 4; i++) {
            bytes32 key = bytes32(uint256(uint160(players[i])));
            if (_status(sid, i) == FairShake.Status.Waiting) {
                assertEq(fs.misses(gid, key), 1);
                missed[k++] = i;
            } else {
                assertEq(fs.misses(gid, key), 0);
            }
        }
        assertEq(k, 2);
        uint256 sid2 = _session(gid);
        for (uint256 i = 0; i < 4; i++) _enter(sid2, i);
        _closeAndDraw(sid2);
        assertEq(uint256(_status(sid2, missed[0])), uint256(FairShake.Status.In));
        assertEq(uint256(_status(sid2, missed[1])), uint256(FairShake.Status.In));
    }

    /// The promise to regulars: in a fixed group of E players who enter every week for C places,
    /// nobody misses more than ceil(E/C) - 1 weeks in a row.
    /// forge-config: default.fuzz.runs = 24
    function testFuzz_regularsNeverWaitTooLong(uint8 e, uint8 c, uint256 salt) public {
        uint256 E = bound(e, 3, 14);
        uint256 C = bound(c, 2, E - 1);
        vm.prank(org);
        uint256 gid = fs.createGame("Fuzz", "", uint8(C), 1, 0, false);
        uint256[] memory run = new uint256[](E);
        uint256 bound_ = (E + C - 1) / C - 1;
        for (uint256 week = 0; week < 2 * E; week++) {
            uint256 sid = _session(gid);
            for (uint256 i = 0; i < E; i++) {
                vm.prank(players[i]);
                fs.enter(sid, "p", 3);
            }
            FairShake.Session memory s = fs.getSession(sid);
            vm.warp(s.closesAt);
            fs.close(sid);
            s = fs.getSession(sid);
            vm.setBlockhash(s.drawBlock, keccak256(abi.encode(salt, week)));
            vm.roll(s.drawBlock + 1);
            fs.draw(sid);
            for (uint256 i = 0; i < E; i++) {
                if (_status(sid, i) == FairShake.Status.In) run[i] = 0;
                else run[i]++;
                assertLe(run[i], bound_, "a regular waited too long");
            }
            vm.warp(s.startsAt);
            fs.settle(sid);
        }
    }

    // ------------------------------------------------------------- leave

    function test_leave_beforeDrawRefundsAndDuringDrawIsRefused() public {
        uint256 sid = _session(_game(2, false));
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NotEntered.selector);
        fs.leave(sid);
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        vm.prank(players[2]);
        fs.leave(sid);
        assertEq(fs.credit(players[2]), FEE);
        vm.prank(players[2]);
        vm.expectRevert(FairShake.NotEntered.selector);
        fs.leave(sid);
        _enter(sid, 3);
        vm.warp(block.timestamp + 1 days);
        fs.close(sid);
        vm.prank(players[0]);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.leave(sid);
        _solvent(_one(sid), _everyone());
    }

    function test_leave_placeGoesToFirstWaiting() public {
        uint256 sid = _session(_game(2, false));
        for (uint256 i = 0; i < 4; i++) _enter(sid, i);
        _closeAndDraw(sid);
        FairShake.Entry[] memory es = fs.getEntries(sid);
        uint8[] memory ord = fs.getOrder(sid);
        address inPlayer = es[ord[0]].account;
        address firstWaiting = es[ord[2]].account;
        vm.warp(fs.getSession(sid).cutoff + 1); // even after the cutoff, a replacement means a refund
        vm.prank(inPlayer);
        fs.leave(sid);
        assertEq(fs.credit(inPlayer), FEE);
        es = fs.getEntries(sid);
        assertEq(uint256(es[ord[2]].status), uint256(FairShake.Status.In));
        assertEq(uint256(es[ord[0]].status), uint256(FairShake.Status.Left));
        assertEq(fs.misses(1, bytes32(uint256(uint160(firstWaiting)))), 0);
        assertEq(fs.getSession(sid).inCount, 2);
        _solvent(_one(sid), _everyone());
    }

    function test_leave_noOneWaiting_refundBeforeCutoffForfeitAfter() public {
        uint256 sid = _session(_game(4, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        _closeAndDraw(sid);
        vm.prank(players[0]);
        fs.leave(sid);
        assertEq(fs.credit(players[0]), FEE);
        assertEq(fs.getSession(sid).inCount, 2);
        vm.warp(fs.getSession(sid).cutoff);
        vm.prank(players[1]);
        fs.leave(sid);
        assertEq(fs.credit(players[1]), 0);
        assertEq(uint256(_status(sid, 1)), uint256(FairShake.Status.Forfeited));
        vm.warp(fs.getSession(sid).startsAt);
        vm.prank(players[2]);
        vm.expectRevert(FairShake.TooLate.selector);
        fs.leave(sid);
        fs.settle(sid);
        assertEq(fs.credit(org), 2 * uint256(FEE)); // the player and the late dropout
        _solvent(_one(sid), _everyone());
    }

    function test_leave_fromWaitingList() public {
        uint256 sid = _session(_game(2, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        _closeAndDraw(sid);
        FairShake.Entry[] memory es = fs.getEntries(sid);
        address waiting = es[fs.getOrder(sid)[2]].account;
        vm.prank(waiting);
        fs.leave(sid);
        assertEq(fs.credit(waiting), FEE);
    }

    function test_lateEntry_takesFreePlaceOrJoinsTheQueue() public {
        uint256 sid = _session(_game(3, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        _closeAndDraw(sid);
        vm.prank(players[0]);
        fs.leave(sid); // a place opens up, nobody waiting
        _enter(sid, 10);
        assertEq(uint256(_status(sid, 10)), uint256(FairShake.Status.In));
        _enter(sid, 11);
        assertEq(uint256(_status(sid, 11)), uint256(FairShake.Status.Waiting));
        assertEq(fs.getEntries(sid)[fs.slotOf(sid, players[11]) - 1].rank, 5);
        vm.warp(fs.getSession(sid).startsAt);
        vm.prank(players[12]);
        vm.expectRevert(FairShake.TooLate.selector);
        fs.enter{value: FEE}(sid, "too late", 3);
    }

    // ------------------------------------------------------------- settle and cancel

    function test_settle_paysOrganiserRefundsWaiting() public {
        uint256 gid = _game(2, false);
        uint256 sid = _session(gid);
        for (uint256 i = 0; i < 5; i++) _enter(sid, i);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.settle(sid);
        _closeAndDraw(sid);
        vm.expectRevert(FairShake.TooEarly.selector);
        fs.settle(sid);
        vm.warp(fs.getSession(sid).startsAt);
        fs.settle(sid);
        assertEq(fs.credit(org), 2 * uint256(FEE));
        uint256 refunded = 0;
        for (uint256 i = 0; i < 5; i++) refunded += fs.credit(players[i]);
        assertEq(refunded, 3 * uint256(FEE));
        assertEq(fs.getGame(gid).live, 0);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.settle(sid);
        _solvent(_one(sid), _everyone());
        vm.prank(org);
        fs.withdraw();
        assertEq(org.balance, 1000 ether + 2 * uint256(FEE));
    }

    function test_cancel_refundsEveryoneAndRestoresMisses() public {
        uint256 gid = _game(2, false);
        uint256 sid = _session(gid);
        for (uint256 i = 0; i < 4; i++) _enter(sid, i);
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NotOrganiser.selector);
        fs.cancel(sid);
        _closeAndDraw(sid);
        FairShake.Entry[] memory es = fs.getEntries(sid);
        address inPlayer = es[fs.getOrder(sid)[0]].account;
        vm.warp(fs.getSession(sid).cutoff);
        vm.prank(inPlayer);
        fs.leave(sid); // promotes someone
        vm.prank(org);
        fs.cancel(sid);
        for (uint256 i = 0; i < 4; i++) {
            assertEq(fs.credit(players[i]), FEE);
            assertEq(fs.misses(gid, bytes32(uint256(uint160(players[i])))), 0);
        }
        assertEq(uint256(fs.getSession(sid).phase), uint256(FairShake.Phase.Cancelled));
        vm.prank(org);
        vm.expectRevert(FairShake.WrongState.selector);
        fs.cancel(sid);
        _solvent(_one(sid), _everyone());
        vm.prank(org);
        fs.openSession(gid, uint64(block.timestamp + 1 days), uint64(block.timestamp + 2 days), uint64(block.timestamp + 3 days));
    }

    function test_cancel_refundsForfeitsAndIsRefusedOnceStarted() public {
        uint256 sid = _session(_game(4, false));
        for (uint256 i = 0; i < 2; i++) _enter(sid, i);
        _closeAndDraw(sid);
        vm.warp(fs.getSession(sid).cutoff);
        vm.prank(players[0]);
        fs.leave(sid); // forfeits
        vm.prank(org);
        fs.cancel(sid);
        assertEq(fs.credit(players[0]), FEE);
        uint256 sid2 = _session(1);
        vm.warp(fs.getSession(sid2).startsAt);
        vm.prank(org);
        vm.expectRevert(FairShake.TooLate.selector);
        fs.cancel(sid2);
    }

    // ------------------------------------------------------------- withdraw and attacks

    function test_withdraw_nothingAndFailedTransfer() public {
        vm.prank(players[0]);
        vm.expectRevert(FairShake.NothingToWithdraw.selector);
        fs.withdraw();
        uint256 sid = _session(_game(12, false));
        Refuser r = new Refuser();
        r.enter{value: FEE}(fs, sid);
        r.leave(fs, sid);
        vm.expectRevert(FairShake.TransferFailed.selector);
        r.pull(fs);
        assertEq(fs.credit(address(r)), FEE); // still owed, nothing lost
    }

    function test_withdraw_reentrancyGetsNothingExtra() public {
        uint256 sid = _session(_game(12, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        Reenterer r = new Reenterer();
        vm.deal(address(this), 100 ether);
        r.enter{value: FEE}(fs, sid);
        r.leave(sid);
        uint256 before = address(fs).balance;
        vm.expectRevert(FairShake.TransferFailed.selector); // the nested withdraw reverts the payment
        r.pull();
        assertEq(address(fs).balance, before);
        assertEq(address(r).balance, 0);
    }

    function test_organiserCannotChooseWhoPlays() public {
        // no function lets the organiser touch the order: the only organiser powers are
        // openSession and cancel, and cancel refunds everyone and undoes the misses
        uint256 sid = _session(_game(2, false));
        for (uint256 i = 0; i < 3; i++) _enter(sid, i);
        vm.warp(block.timestamp + 1 days);
        vm.prank(org);
        fs.close(sid); // anyone, the organiser included, can only seal
        vm.prank(org);
        vm.expectRevert(FairShake.TooEarly.selector);
        fs.draw(sid);
    }
}
