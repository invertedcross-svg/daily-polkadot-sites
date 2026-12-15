// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {RoomDraw} from "../RoomDraw.sol";

contract RoomDrawTest is Test {
    RoomDraw rd;
    uint256 gateKey = 0xA11CE5EC2E7;
    address gate;
    address host = address(0x1001);
    address bea = address(0x1002);
    address cal = address(0x1003);
    address dee = address(0x1004);
    address eve = address(0xE0E); // an attacker without the link

    bytes meta = hex"0102030405";

    function setUp() public {
        vm.warp(1_800_000_000);
        rd = new RoomDraw();
        gate = vm.addr(gateKey);
    }

    // ------------------------------------------------------------ helpers

    function _sig(uint256 key, uint256 id, address who) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", rd.inviteHash(id, who)));
        (v, r, s) = vm.sign(key, digest);
    }

    function _create(uint8 rooms) internal returns (uint256 id) {
        vm.prank(host);
        id = rd.create(gate, rooms, uint64(block.timestamp + 1 days), 1 days, meta, "host");
    }

    function _join(uint256 id, address who) internal {
        (uint8 v, bytes32 r, bytes32 s) = _sig(gateKey, id, who);
        vm.prank(who);
        rd.join(id, "name", v, r, s);
    }

    function _bid(address who, uint16 round) internal pure returns (bytes memory) {
        return abi.encodePacked("ciphertext:", who, round);
    }

    function _seal(uint256 id, address who) internal {
        vm.prank(who);
        rd.seal(id, keccak256(_bid(who, 0)));
    }

    function _reveal(uint256 id, address who) internal {
        vm.prank(who);
        rd.reveal(id, _bid(who, 0));
    }

    function _three() internal returns (uint256 id) {
        id = _create(3);
        _join(id, bea);
        _join(id, cal);
    }

    function _sealedThree() internal returns (uint256 id) {
        id = _three();
        _seal(id, host);
        _seal(id, bea);
        _seal(id, cal);
    }

    function _revealedThree() internal returns (uint256 id) {
        id = _sealedThree();
        _reveal(id, host);
        _reveal(id, bea);
        _reveal(id, cal);
    }

    // ------------------------------------------------------------ happy path

    function test_fullDraw() public {
        uint256 id = _revealedThree();
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Agreeing));
        bytes32 h = keccak256("room-draw/v1|rent=1000|rooms=0,1,2|prices=400,300,300");
        vm.prank(host); rd.agree(id, h);
        vm.prank(bea); rd.agree(id, h);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Agreeing));
        vm.prank(cal); rd.agree(id, h);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Signed));
        RoomDraw.DrawView memory d = rd.getDraw(id);
        assertEq(d.resultHash, h);
        assertEq(d.agreedCount, 3);
        RoomDraw.MemberView[] memory ms = rd.getMembers(id);
        assertEq(ms.length, 3);
        assertEq(ms[1].who, bea);
        assertEq(ms[1].bid, _bid(bea, 0));
        assertTrue(ms[2].revealed);
        assertEq(ms[0].agreed, h);
    }

    function test_createRecordsEverything() public {
        uint256 id = _create(4);
        RoomDraw.DrawView memory d = rd.getDraw(id);
        assertEq(d.id, 1);
        assertEq(d.host, host);
        assertEq(d.gate, gate);
        assertEq(d.rooms, 4);
        assertEq(d.count, 1);
        assertEq(d.meta, meta);
        assertEq(uint8(d.phase), uint8(RoomDraw.Phase.Sealing));
        assertTrue(rd.isMember(id, host));
        assertEq(rd.drawsOf(host).length, 1);
        assertEq(rd.nextId(), 2);
    }

    function test_revealOpensOnlyWhenFullAndAllSealed() public {
        uint256 id = _create(3);
        _join(id, bea);
        _seal(id, host);
        _seal(id, bea);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Sealing)); // one seat still empty
        _join(id, cal);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Sealing));
        _seal(id, cal);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Revealing));
        assertEq(rd.getDraw(id).revealBy, block.timestamp + 1 days);
    }

    function test_resealBeforeEveryoneHasSealed() public {
        uint256 id = _three();
        _seal(id, host);
        vm.prank(host);
        rd.seal(id, keccak256("second thoughts"));
        assertEq(rd.getDraw(id).sealedCount, 1);
    }

    // ------------------------------------------------------------ invite gate

    function test_joinWithoutInviteFails() public {
        uint256 id = _create(3);
        (uint8 v, bytes32 r, bytes32 s) = _sig(0xBAD, id, eve);
        vm.prank(eve);
        vm.expectRevert(RoomDraw.BadInvite.selector);
        rd.join(id, "eve", v, r, s);
    }

    function test_copiedInviteOnlyWorksForItsOwner() public {
        uint256 id = _create(3);
        (uint8 v, bytes32 r, bytes32 s) = _sig(gateKey, id, bea);
        vm.prank(eve);
        vm.expectRevert(RoomDraw.BadInvite.selector);
        rd.join(id, "eve", v, r, s);
    }

    function test_inviteForOneDrawDoesNotOpenAnother() public {
        uint256 a = _create(3);
        uint256 b = _create(3);
        (uint8 v, bytes32 r, bytes32 s) = _sig(gateKey, a, bea);
        assertTrue(rd.checkInvite(a, bea, v, r, s));
        assertFalse(rd.checkInvite(b, bea, v, r, s));
    }

    function test_garbageSignatureIsRefused() public {
        uint256 id = _create(3);
        assertFalse(rd.checkInvite(id, bea, 0, bytes32(0), bytes32(0)));
        assertFalse(rd.checkInvite(999, bea, 27, bytes32(uint256(1)), bytes32(uint256(1))));
    }

    function test_cannotJoinTwiceOrWhenFull() public {
        uint256 id = _create(2);
        _join(id, bea);
        (uint8 v, bytes32 r, bytes32 s) = _sig(gateKey, id, bea);
        vm.prank(bea);
        vm.expectRevert(RoomDraw.AlreadyMember.selector);
        rd.join(id, "again", v, r, s);
        (v, r, s) = _sig(gateKey, id, cal);
        vm.prank(cal);
        vm.expectRevert(RoomDraw.Full.selector);
        rd.join(id, "cal", v, r, s);
    }

    // ------------------------------------------------------------ sealed bids

    function test_copiedSealIsRefused() public {
        uint256 id = _three();
        _seal(id, host);
        vm.prank(eve);
        vm.expectRevert(RoomDraw.NotMember.selector);
        rd.seal(id, keccak256(_bid(host, 0)));
        vm.prank(bea);
        vm.expectRevert(RoomDraw.SealTaken.selector);
        rd.seal(id, keccak256(_bid(host, 0)));
    }

    function test_revealMustMatchSeal() public {
        uint256 id = _sealedThree();
        vm.prank(bea);
        vm.expectRevert(RoomDraw.SealMismatch.selector);
        rd.reveal(id, "different bids");
        _reveal(id, bea);
        vm.prank(bea);
        vm.expectRevert(RoomDraw.AlreadyDone.selector);
        rd.reveal(id, _bid(bea, 0));
    }

    function test_cannotRevealEarlyOrSealLate() public {
        uint256 id = _three();
        _seal(id, host);
        vm.prank(host);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Sealing));
        rd.reveal(id, _bid(host, 0));
        _seal(id, bea);
        _seal(id, cal);
        vm.prank(cal);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Revealing));
        rd.seal(id, keccak256("late change"));
    }

    function test_bidsAreHiddenUntilRevealed() public {
        uint256 id = _sealedThree();
        _reveal(id, host);
        RoomDraw.MemberView[] memory ms = rd.getMembers(id);
        assertEq(ms[0].bid.length, _bid(host, 0).length);
        assertEq(ms[1].bid.length, 0);
        assertTrue(ms[1].hasSealed);
    }

    // ------------------------------------------------------------ sign-off and disputes

    function test_mismatchedResultIsDisputed() public {
        uint256 id = _revealedThree();
        vm.prank(host); rd.agree(id, keccak256("a"));
        vm.prank(bea); rd.agree(id, keccak256("b"));
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Disputed));
        vm.prank(cal);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Disputed));
        rd.agree(id, keccak256("a"));
    }

    function test_objectMarksDisputed() public {
        uint256 id = _revealedThree();
        vm.prank(host); rd.agree(id, keccak256("a"));
        vm.prank(cal); rd.object(id);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Disputed));
    }

    function test_cannotAgreeTwiceOrAsStranger() public {
        uint256 id = _revealedThree();
        vm.prank(host); rd.agree(id, keccak256("a"));
        vm.prank(host);
        vm.expectRevert(RoomDraw.AlreadyDone.selector);
        rd.agree(id, keccak256("a"));
        vm.prank(eve);
        vm.expectRevert(RoomDraw.NotMember.selector);
        rd.agree(id, keccak256("a"));
        vm.prank(eve);
        vm.expectRevert(RoomDraw.NotMember.selector);
        rd.object(id);
    }

    function test_signedIsFinal() public {
        uint256 id = _revealedThree();
        bytes32 h = keccak256("a");
        vm.prank(host); rd.agree(id, h);
        vm.prank(bea); rd.agree(id, h);
        vm.prank(cal); rd.agree(id, h);
        vm.prank(cal);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Signed));
        rd.object(id);
        vm.prank(host);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Signed));
        rd.reopen(id, uint64(block.timestamp + 1 days));
    }

    // ------------------------------------------------------------ deadlines and new rounds

    function test_sealingLapses() public {
        uint256 id = _three();
        vm.warp(block.timestamp + 1 days + 1);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Lapsed));
        vm.prank(host);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Lapsed));
        rd.seal(id, keccak256("x"));
        vm.prank(host);
        rd.extend(id, uint64(block.timestamp + 2 days));
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Sealing));
    }

    function test_revealLapsesAndReopenClearsTheRound() public {
        uint256 id = _sealedThree();
        _reveal(id, host);
        vm.warp(block.timestamp + 1 days + 1);
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Lapsed));
        vm.prank(host);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Lapsed));
        rd.extend(id, uint64(block.timestamp + 1 days)); // extend is only for sealing
        vm.prank(bea);
        vm.expectRevert(RoomDraw.NotHost.selector);
        rd.reopen(id, uint64(block.timestamp + 1 days));
        vm.prank(host);
        rd.reopen(id, uint64(block.timestamp + 1 days));
        RoomDraw.DrawView memory d = rd.getDraw(id);
        assertEq(d.round, 1);
        assertEq(d.sealedCount, 0);
        assertEq(d.revealedCount, 0);
        assertEq(d.revealBy, 0);
        assertEq(d.count, 3);
        RoomDraw.MemberView[] memory ms = rd.getMembers(id);
        assertEq(ms[0].bid.length, 0);
        assertFalse(ms[0].hasSealed);
        // the old seal can be used again in the new round
        _seal(id, host);
    }

    function test_reopenAfterDispute() public {
        uint256 id = _revealedThree();
        vm.prank(bea); rd.object(id);
        vm.prank(host);
        rd.reopen(id, uint64(block.timestamp + 1 days));
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Sealing));
        assertEq(rd.getDraw(id).resultHash, bytes32(0));
    }

    function test_cannotReopenARunningDraw() public {
        uint256 id = _three();
        vm.prank(host);
        vm.expectRevert(abi.encodeWithSelector(RoomDraw.WrongPhase.selector, RoomDraw.Phase.Sealing));
        rd.reopen(id, uint64(block.timestamp + 1 days));
    }

    // ------------------------------------------------------------ members


    function test_leaveAndRemove() public {
        uint256 id = _create(4);
        _join(id, bea);
        _join(id, cal);
        _join(id, dee);
        _seal(id, bea);
        vm.prank(bea);
        rd.leave(id);
        assertEq(rd.getDraw(id).sealedCount, 0);
        assertFalse(rd.isMember(id, bea));
        assertEq(rd.drawsOf(bea).length, 0);
        RoomDraw.MemberView[] memory ms = rd.getMembers(id);
        assertEq(ms.length, 3);
        assertEq(ms[1].who, dee); // the last member took the empty place
        vm.prank(bea);
        vm.expectRevert(RoomDraw.NotHost.selector);
        rd.remove(id, cal);
        vm.prank(host);
        rd.remove(id, cal);
        assertEq(rd.getMembers(id).length, 2);
        assertTrue(rd.isMember(id, dee));
        vm.prank(host);
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.leave(id);
        // a removed person can come back with the link
        _join(id, cal);
        assertEq(rd.getDraw(id).count, 3);
    }

    function test_metaLocksOnceAnyoneSeals() public {
        uint256 id = _three();
        vm.prank(host);
        rd.updateMeta(id, 4, hex"99");
        assertEq(rd.getDraw(id).rooms, 4);
        vm.prank(host);
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.updateMeta(id, 2, hex"99"); // fewer rooms than members
        _seal(id, bea);
        vm.prank(host);
        vm.expectRevert(RoomDraw.AlreadyDone.selector);
        rd.updateMeta(id, 3, hex"98");
        vm.prank(bea);
        vm.expectRevert(RoomDraw.NotHost.selector);
        rd.updateMeta(id, 3, hex"98");
    }

    function test_rename() public {
        uint256 id = _three();
        vm.prank(bea);
        rd.rename(id, "bea-new");
        assertEq(rd.getMembers(id)[1].name, bytes("bea-new"));
        vm.prank(eve);
        vm.expectRevert(RoomDraw.NotMember.selector);
        rd.rename(id, "eve");
    }

    // ------------------------------------------------------------ input checks

    function test_createChecksInput() public {
        uint64 by = uint64(block.timestamp + 1 days);
        vm.startPrank(host);
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.create(address(0), 3, by, 1 days, meta, "");
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.create(gate, 1, by, 1 days, meta, "");
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.create(gate, 9, by, 1 days, meta, "");
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.create(gate, 3, uint64(block.timestamp + 60), 1 days, meta, "");
        vm.expectRevert(RoomDraw.BadInput.selector);
        rd.create(gate, 3, by, 60, meta, "");
        vm.expectRevert(RoomDraw.TooBig.selector);
        rd.create(gate, 3, by, 1 days, "", "");
        vm.expectRevert(RoomDraw.TooBig.selector);
        rd.create(gate, 3, by, 1 days, new bytes(1201), "");
        vm.expectRevert(RoomDraw.TooBig.selector);
        rd.create(gate, 3, by, 1 days, meta, new bytes(121));
        vm.stopPrank();
    }

    function test_unknownDraw() public {
        vm.expectRevert(RoomDraw.NoDraw.selector);
        rd.getDraw(42);
        assertEq(uint8(rd.phaseOf(42)), uint8(RoomDraw.Phase.None));
    }

    function test_perPersonListIsCapped() public {
        vm.startPrank(host);
        for (uint256 i = 0; i < 40; i++) rd.create(gate, 2, uint64(block.timestamp + 1 days), 1 days, meta, "");
        vm.expectRevert(RoomDraw.TooManyDraws.selector);
        rd.create(gate, 2, uint64(block.timestamp + 1 days), 1 days, meta, "");
        vm.stopPrank();
    }

    // ------------------------------------------------------------ fuzz

    /// Any key other than the gate key, signing for anyone, can never let them in.
    function testFuzz_onlyTheGateKeyOpensTheDoor(uint256 key, address who) public {
        key = bound(key, 1, 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364140);
        vm.assume(key != gateKey && who != address(0));
        uint256 id = _create(3);
        (uint8 v, bytes32 r, bytes32 s) = _sig(key, id, who);
        assertFalse(rd.checkInvite(id, who, v, r, s));
        (v, r, s) = _sig(gateKey, id, who);
        assertTrue(rd.checkInvite(id, who, v, r, s));
    }

    /// Any order of seals ends in the reveal phase exactly when the last one lands.
    function testFuzz_sealOrder(uint8 rooms, uint256 seed) public {
        rooms = uint8(bound(rooms, 2, 8));
        uint256 id = _create(rooms);
        address[] memory ppl = new address[](rooms);
        ppl[0] = host;
        for (uint256 i = 1; i < rooms; i++) {
            ppl[i] = address(uint160(0x5000 + i));
            _join(id, ppl[i]);
        }
        for (uint256 i = rooms - 1; i > 0; i--) {
            uint256 j = uint256(keccak256(abi.encode(seed, i))) % (i + 1);
            (ppl[i], ppl[j]) = (ppl[j], ppl[i]);
        }
        for (uint256 i = 0; i < rooms; i++) {
            assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Sealing));
            _seal(id, ppl[i]);
        }
        assertEq(uint8(rd.phaseOf(id)), uint8(RoomDraw.Phase.Revealing));
    }
}
