// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {stdError} from "forge-std/StdError.sol";
import {BestOffer, ICash} from "../BestOffer.sol";

/// CASH with switches for the ways a token can misbehave.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public blocked; // cannot be paid
    bool public silent; // answers nothing: transferFrom moves the money, transfer does not
    bool public lazy; // transferFrom answers true and moves nothing
    address public reenter; // called back when it is paid

    function set(bool silent_, bool lazy_, address reenter_) external {
        (silent, lazy, reenter) = (silent_, lazy_, reenter_);
    }

    function block_(address who, bool yes) external {
        blocked[who] = yes;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (blocked[to]) return false;
        if (silent) {
            assembly {
                return(0, 0)
            }
        }
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        if (to == reenter) Thief(to).onCash();
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (lazy) return true;
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        if (silent) {
            assembly {
                return(0, 0)
            }
        }
        return true;
    }
}

/// Someone who, each time they are paid, tries everything that could pay them again.
contract Thief {
    BestOffer private place;
    uint256 private id;
    uint256 public calls; // how often it was paid
    uint256 public again; // how many of its tries got through

    constructor(BestOffer place_, MockCash cash) {
        place = place_;
        cash.approve(address(place_), type(uint256).max);
    }

    function offer(uint256 id_, bytes32 commit, bytes calldata shut) external {
        id = id_;
        place.offer(id_, commit, shut);
    }

    function takeBack() external {
        place.takeBack(id);
    }

    function drop() external {
        place.drop(id);
    }

    function withdraw() external {
        place.withdraw();
    }

    function onCash() external {
        calls++;
        try place.takeBack(id) { again++; } catch {}
        try place.payBack(id) { again++; } catch {}
        try place.settle(id) { again++; } catch {}
        try place.object(id) { again++; } catch {}
        // The first payment can come while the sale is still on: giving it up then is their right.
        if (calls > 1) try place.drop(id) { again++; } catch {}
        try place.finish(id) { again++; } catch {}
        try place.withdraw() { again++; } catch {}
    }
}

abstract contract Shop is Test {
    MockCash cash;
    BestOffer place;
    address sal = address(0x5A1); // sells
    address ann = address(0xA11);
    address ben = address(0xBE1);
    address cat = address(0xCA1);
    address dee = address(0xDE1);
    address stranger = address(0x99);

    uint128 constant D = 1_000_000;
    uint128 constant FLOOR = 10 * D;
    uint128 constant HOLD = 100 * D;
    uint64 constant START = 1_798_000_000;
    uint64 constant OPENS = START + 1 days;
    uint64 constant COLLECT = OPENS + 1 days;
    uint64 constant WAIT = 12 hours;
    uint64 constant ANSWER = 2 days;

    /// What each person offered last, so that it can be opened later.
    mapping(uint256 => mapping(address => uint128)) said;

    function _begin() internal {
        vm.warp(START);
        cash = new MockCash();
        place = new BestOffer(ICash(address(cash)));
    }

    function _rich(address who, uint256 dollars) internal {
        cash.mint(who, dollars * D);
        vm.prank(who);
        cash.approve(address(place), type(uint256).max);
    }

    function _person(uint256 n) internal pure returns (address) {
        return address(uint160(0x1000 + n));
    }

    function _list() internal returns (uint256) {
        return _list(FLOOR, HOLD, OPENS, COLLECT);
    }

    function _list(uint128 floor, uint128 hold, uint64 opensAt, uint64 collectBy) internal returns (uint256 id) {
        vm.prank(sal);
        id = place.list("Green armchair", "poster", floor, hold, opensAt, collectBy);
    }

    function _salt(address who) internal pure returns (bytes32) {
        return keccak256(abi.encode("salt", who));
    }

    function _commit(uint256 id, address who, uint128 amount) internal pure returns (bytes32) {
        return keccak256(abi.encode(id, who, amount, _salt(who)));
    }

    function _shut() internal pure returns (bytes memory shut) {
        shut = new bytes(152);
        shut[0] = 0x01;
        shut[151] = 0xff;
    }

    function _offer(uint256 id, address who, uint128 amount) internal {
        said[id][who] = amount;
        vm.prank(who);
        place.offer(id, _commit(id, who, amount), _shut());
    }

    /// What a phone passes to open() once it has read these people's offers.
    function _papers(uint256 id, address[] memory who) internal view returns (uint256[] memory p, uint128[] memory a, bytes32[] memory s) {
        p = new uint256[](who.length);
        a = new uint128[](who.length);
        s = new bytes32[](who.length);
        for (uint256 i = 0; i < who.length; i++) (p[i], a[i], s[i]) = (place.placeOf(id, who[i]), said[id][who[i]], _salt(who[i]));
    }

    function _open(uint256 id, address[] memory who) internal {
        (uint256[] memory p, uint128[] memory a, bytes32[] memory s) = _papers(id, who);
        place.open(id, p, a, s);
    }

    function _who(address a) internal pure returns (address[] memory w) {
        w = new address[](1);
        w[0] = a;
    }

    function _who(address a, address b) internal pure returns (address[] memory w) {
        w = new address[](2);
        (w[0], w[1]) = (a, b);
    }

    function _who(address a, address b, address c) internal pure returns (address[] memory w) {
        w = new address[](3);
        (w[0], w[1], w[2]) = (a, b, c);
    }

    function _who(address a, address b, address c, address d) internal pure returns (address[] memory w) {
        w = new address[](4);
        (w[0], w[1], w[2], w[3]) = (a, b, c, d);
    }

    function _has(address who, uint256 dollars) internal view {
        assertEq(cash.balanceOf(who), dollars * D);
    }

    function _holds(uint256 dollars) internal view {
        assertEq(cash.balanceOf(address(place)), dollars * D);
    }

    function _is(uint256 id, BestOffer.State state) internal view {
        assertEq(uint8(place.lot(id).state), uint8(state));
    }

    function _markOf(uint256 id, address who) internal view returns (BestOffer.Mark) {
        return place.offersFor(id)[place.placeOf(id, who) - 1].mark;
    }

    function _expectEvent() internal {
        vm.expectEmit(true, true, true, true, address(place));
    }
}

/// Everyone starts with 1000. The lowest price is 10 and everyone puts in 100.
contract BestOfferTest is Shop {
    function setUp() public {
        _begin();
        _rich(sal, 1000);
        _rich(ann, 1000);
        _rich(ben, 1000);
        _rich(cat, 1000);
        _rich(dee, 1000);
    }

    /// Ann offered 40 and Ben 70, so it is Ben's for 70, and the contract holds his 70.
    function _sold() internal returns (uint256 id) {
        id = _list();
        _offer(id, ann, 40 * D);
        _offer(id, ben, 70 * D);
        vm.warp(OPENS);
        _open(id, _who(ann, ben));
    }

    /// `n` people with 100 each, who offer 10, 11, 12 and so on.
    function _crowd(uint256 id, uint256 n) internal returns (address[] memory who) {
        who = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            who[i] = _person(i);
            _rich(who[i], 100);
            _offer(id, who[i], uint128(10 + i) * D);
        }
    }

    // ------------------------------------------------ putting something up

    function test_listReadsBack() public {
        _expectEvent();
        emit BestOffer.Listed(1, sal, OPENS);
        uint256 id = _list();
        assertEq(id, 1);
        assertEq(place.count(), 1);
        assertEq(address(place.cash()), address(cash));
        BestOffer.Lot memory l = place.lot(id);
        assertEq(l.seller, sal);
        assertEq(l.name, "Green armchair");
        assertEq(l.poster, bytes32("poster"));
        assertEq(l.floor, FLOOR);
        assertEq(l.hold, HOLD);
        assertEq(l.opensAt, OPENS);
        assertEq(l.collectBy, COLLECT);
        assertEq(l.listedAt, START);
        assertEq(l.buyer, address(0));
        _is(id, BestOffer.State.Selling);
        assertEq(place.offersFor(id).length, 0);
        _has(sal, 1000); // listing is free
    }

    function test_aNameOf1To60Bytes() public {
        vm.expectRevert(BestOffer.NoName.selector);
        place.list("", 0, 1, 1, OPENS, COLLECT);
        vm.expectRevert(BestOffer.NoName.selector);
        place.list(string(new bytes(61)), 0, 1, 1, OPENS, COLLECT);
        place.list(string(new bytes(60)), 0, 1, 1, OPENS, COLLECT);
        place.list("a", 0, 1, 1, OPENS, COLLECT);
        assertEq(place.count(), 2);
    }

    function test_theLowestPriceFitsInTheSum() public {
        vm.expectRevert(BestOffer.BadPrice.selector);
        place.list("a", 0, 0, 1, OPENS, COLLECT);
        vm.expectRevert(BestOffer.BadPrice.selector);
        place.list("a", 0, 2, 1, OPENS, COLLECT);
        place.list("a", 0, 2, 2, OPENS, COLLECT);
    }

    /// Attack: a sale that opens in the past or never, or that holds money for months.
    function test_theTimesHaveLimits() public {
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, START, COLLECT);
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, OPENS, OPENS + 1 days - 1); // no whole day to collect it
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, START + 7 days + 1, START + 8 days);
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, type(uint64).max, type(uint64).max);
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, OPENS, OPENS);
        vm.expectRevert(BestOffer.BadTime.selector);
        place.list("a", 0, 1, 1, OPENS, OPENS + 5 days + 1);
        place.list("a", 0, 1, 1, START + 1, START + 1 + 1 days);
        place.list("a", 0, 1, 1, START + 7 days, START + 12 days);
        assertEq(place.count(), 2);
    }

    // ------------------------------------------------ making an offer

    function test_anOfferPutsTheSumIn() public {
        uint256 id = _list();
        _expectEvent();
        emit BestOffer.Offered(id, ann, 1);
        _offer(id, ann, 40 * D);
        _has(ann, 900); // 100 goes in whatever the offer is, so the money shows nothing
        _holds(100);
        _expectEvent();
        emit BestOffer.Offered(id, ben, 2);
        _offer(id, ben, 99 * D);
        _has(ben, 900);
        _holds(200);
        BestOffer.Offer[] memory all = place.offersFor(id);
        assertEq(all.length, 2);
        assertEq(all[0].who, ann);
        assertEq(all[0].at, START);
        assertEq(all[0].amount, 0); // not known until it is opened
        assertEq(all[0].commit, _commit(id, ann, 40 * D));
        assertEq(all[0].shut, _shut());
        assertEq(uint8(all[0].mark), uint8(BestOffer.Mark.Shut));
        assertEq(place.placeOf(id, ben), 2);
        assertEq(place.offersFor(id).length, 2);
    }

    /// Attack: a seller who pushes the price up from their own account.
    function test_theSellerCannotBid() public {
        uint256 id = _list();
        vm.expectRevert(BestOffer.OwnThing.selector);
        vm.prank(sal);
        place.offer(id, "x", _shut());
    }

    function test_theSealHasItsShape() public {
        uint256 id = _list();
        vm.startPrank(ann);
        vm.expectRevert(BestOffer.BadSeal.selector);
        place.offer(id, 0, _shut());
        vm.expectRevert(BestOffer.BadSeal.selector);
        place.offer(id, "x", new bytes(151));
        vm.expectRevert(BestOffer.BadSeal.selector);
        place.offer(id, "x", new bytes(153));
        vm.expectRevert(BestOffer.BadSeal.selector);
        place.offer(id, "x", "");
        vm.stopPrank();
        _holds(0);
    }

    /// Attack: an offer with no money behind it, through an empty account or a token that says yes and
    /// moves nothing, or that says nothing at all.
    function test_noMoneyNoOffer() public {
        uint256 id = _list();
        vm.expectRevert(BestOffer.NoCash.selector);
        vm.prank(stranger);
        place.offer(id, "x", _shut());
        cash.set(false, true, address(0));
        vm.expectRevert(BestOffer.NoCash.selector);
        vm.prank(ann);
        place.offer(id, "x", _shut());
        cash.set(true, false, address(0));
        vm.expectRevert(BestOffer.NoCash.selector);
        vm.prank(ann);
        place.offer(id, "x", _shut());
        assertEq(place.offersFor(id).length, 0);
        assertEq(place.offersFor(id).length, 0);
        _has(ann, 1000);
    }

    /// CASH sent straight here belongs to no sale and breaks none.
    function test_dustChangesNothing() public {
        cash.mint(address(place), 1);
        uint256 id = _sold();
        vm.prank(ben);
        place.gotIt(id);
        _has(sal, 1070);
        assertEq(place.lot(id).paid, 70 * D);
        assertEq(cash.balanceOf(address(place)), 1);
    }

    function test_aSecondOfferReplacesTheFirst() public {
        uint256 id = _list();
        _offer(id, ann, 90 * D);
        vm.warp(START + 60);
        _expectEvent();
        emit BestOffer.Offered(id, ann, 1);
        _offer(id, ann, 30 * D);
        _has(ann, 900); // the money went in once
        assertEq(place.offersFor(id).length, 1);
        assertEq(place.offersFor(id)[0].at, START + 60);
        assertEq(place.offersFor(id).length, 1);
        vm.warp(OPENS);
        said[id][ann] = 90 * D;
        _open(id, _who(ann)); // the first one is gone for good
        _is(id, BestOffer.State.Selling);
        said[id][ann] = 30 * D;
        _open(id, _who(ann));
        assertEq(place.lot(id).price, 30 * D);
        _has(ann, 970);
    }

    function test_takenBackAndOfferedAgain() public {
        uint256 id = _list();
        vm.expectRevert(BestOffer.NoOffer.selector);
        vm.prank(ann);
        place.takeBack(id);
        _offer(id, ann, 40 * D);
        _offer(id, ben, 20 * D);
        _expectEvent();
        emit BestOffer.TakenBack(id, ann);
        vm.prank(ann);
        place.takeBack(id);
        _has(ann, 1000);
        _holds(100);
        assertEq(place.offersFor(id).length, 1);
        assertEq(place.placeOf(id, ann), 0);
        assertEq(place.placeOf(id, ben), 1); // moved into the gap

        _expectEvent();
        emit BestOffer.Offered(id, ann, 2);
        _offer(id, ann, 50 * D); // the money goes in again
        _has(ann, 900);
        _holds(200);
        assertEq(place.placeOf(id, ann), 2);
        assertEq(place.offersFor(id).length, 2);
        (uint256[] memory ids,) = place.offersOf(ann, 0, 10);
        assertEq(ids.length, 1); // listed once
        vm.warp(OPENS);
        _open(id, _who(ann, ben));
        assertEq(place.lot(id).buyer, ann);
        _has(ann, 950);
        _has(ben, 1000);
    }

    /// Attack: taking the same sum back twice, out of other people's money.
    function test_notTakenBackTwice() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        _offer(id, ben, 40 * D);
        vm.prank(ann);
        place.takeBack(id);
        vm.expectRevert(BestOffer.NoOffer.selector);
        vm.prank(ann);
        place.takeBack(id);
        _holds(100);
    }

    /// Attack: winning with an offer whose money is already back.
    function test_anOfferTakenBackCannotWin() public {
        uint256 id = _list();
        _offer(id, ann, 90 * D);
        _offer(id, ben, 50 * D);
        vm.prank(ann);
        place.takeBack(id);
        vm.warp(OPENS);
        _open(id, _who(ann, ben));
        assertEq(place.lot(id).buyer, ben);
        assertEq(place.lot(id).price, 50 * D);
        _has(ann, 1000);
        _has(ben, 950);
        _holds(50);
    }

    /// Attack: changing or dropping an offer once the others can be read.
    function test_nothingChangesOnceItOpens() public {
        uint256 id = _list();
        vm.warp(OPENS - 1);
        _offer(id, ann, 40 * D);
        _offer(id, ben, 40 * D);
        vm.prank(ben);
        place.takeBack(id);
        vm.warp(OPENS);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(ann);
        place.offer(id, "x", _shut());
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(cat);
        place.offer(id, "x", _shut());
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(ann);
        place.takeBack(id);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(sal);
        place.callOff(id);
    }

    // ------------------------------------------------ calling it off

    function test_callOffSendsEverythingBack() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        _offer(id, ben, 70 * D);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(ann);
        place.callOff(id);
        vm.warp(OPENS - 1);
        _expectEvent();
        emit BestOffer.CalledOff(id);
        vm.prank(sal);
        place.callOff(id);
        _is(id, BestOffer.State.CalledOff);
        _has(ann, 1000);
        _has(ben, 1000);
        _holds(0);

        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(sal);
        place.callOff(id);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ann);
        place.offer(id, "x", _shut());
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ann);
        place.takeBack(id);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        place.payBack(id);
        vm.warp(OPENS + WAIT);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        place.settle(id);
        (uint256[] memory p, uint128[] memory a, bytes32[] memory s) = _papers(id, _who(ann));
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        place.open(id, p, a, s);
    }

    function test_callOffWithNoOffers() public {
        uint256 id = _list();
        vm.prank(sal);
        place.callOff(id);
        _is(id, BestOffer.State.CalledOff);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        place.payBack(id);
    }

    // ------------------------------------------------ opening

    function test_theBestOfferWins() public {
        uint256 id = _list();
        _offer(id, ann, 30 * D);
        _offer(id, ben, 70 * D);
        _offer(id, cat, 50 * D);
        (uint256[] memory p, uint128[] memory a, bytes32[] memory s) = _papers(id, _who(ann, ben, cat));
        vm.warp(OPENS - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(OPENS)));
        place.open(id, p, a, s);
        vm.warp(OPENS);
        _expectEvent();
        emit BestOffer.Opened(id, ann, 30 * D);
        _expectEvent();
        emit BestOffer.Opened(id, ben, 70 * D);
        _expectEvent();
        emit BestOffer.Opened(id, cat, 50 * D);
        _expectEvent();
        emit BestOffer.Sold(id, ben, 70 * D);
        vm.prank(stranger); // anyone's phone can do this
        place.open(id, p, a, s);
        _is(id, BestOffer.State.Sold);
        BestOffer.Lot memory l = place.lot(id);
        assertEq(l.buyer, ben);
        assertEq(l.price, 70 * D);
        assertEq(l.best, 2);
        assertEq(l.shown, 3);
        assertEq(l.paidTo, 3);
        assertEq(place.offersFor(id)[2].amount, 50 * D);
        _has(ann, 1000);
        _has(ben, 930);
        _has(cat, 1000);
        _has(sal, 1000);
        _holds(70);
    }

    function test_openedInParts() public {
        uint256 id = _list();
        _offer(id, ann, 30 * D);
        _offer(id, ben, 70 * D);
        _offer(id, cat, 50 * D);
        vm.warp(OPENS);
        _open(id, _who(ben));
        _is(id, BestOffer.State.Selling);
        assertEq(place.lot(id).shown, 1);
        _holds(300);
        _open(id, _who(cat, ann));
        assertEq(place.lot(id).buyer, ben);
        _holds(70);
    }

    function test_oneOfferIsEnough() public {
        uint256 id = _list();
        _offer(id, ann, FLOOR); // exactly the lowest price
        vm.warp(OPENS);
        _open(id, _who(ann));
        assertEq(place.lot(id).price, FLOOR);
        _has(ann, 990);
        _holds(10);
    }

    function test_theWholeSumLeavesNoChange() public {
        uint256 id = _list();
        _offer(id, ann, HOLD);
        vm.warp(OPENS);
        _open(id, _who(ann));
        assertEq(place.lot(id).price, HOLD);
        assertEq(place.owed(ann), 0);
        _has(ann, 900);
        _holds(100);
    }

    function test_aTieGoesToWhoeverCameFirst() public {
        uint256 id = _list();
        _offer(id, ann, 60 * D);
        vm.warp(START + 1);
        _offer(id, ben, 60 * D);
        vm.warp(OPENS);
        _open(id, _who(ben, ann)); // the order of opening does not matter
        assertEq(place.lot(id).buyer, ann);
    }

    function test_aTieInTheSameSecondGoesByPlace() public {
        uint256 id = _list();
        _offer(id, ann, 60 * D);
        _offer(id, ben, 60 * D);
        _offer(id, cat, 60 * D);
        vm.warp(OPENS);
        _open(id, _who(cat, ben, ann));
        assertEq(place.lot(id).buyer, ann);
    }

    /// Attack: taking an early place with any old offer, and filling in the real one at the end.
    function test_aNewOfferGoesToTheBackOfATie() public {
        uint256 id = _list();
        _offer(id, ann, 20 * D);
        vm.warp(START + 1);
        _offer(id, ben, 60 * D);
        vm.warp(START + 2);
        _offer(id, ann, 60 * D);
        vm.warp(OPENS);
        _open(id, _who(ann, ben));
        assertEq(place.lot(id).buyer, ben);
        _has(ann, 1000);
        _has(ben, 940);
    }

    /// Attack: one offer made so that it can't open (below the lowest price, over the sum, or with a
    /// fingerprint of nothing) to hold up everyone else. It stays shut, and after twelve hours the sale
    /// goes on without it at a tenth of the sum each.
    function test_aBadOfferHoldsNobodyUp() public {
        uint256 id = _list();
        _offer(id, ann, FLOOR - 1);
        _offer(id, ben, HOLD + 1);
        _offer(id, cat, 50 * D);
        vm.prank(dee);
        place.offer(id, "nothing fits this", _shut());
        said[id][dee] = 60 * D;
        vm.warp(OPENS);
        _open(id, _who(ann, ben, cat, dee));
        assertEq(place.lot(id).shown, 1);
        assertEq(uint8(_markOf(id, ann)), uint8(BestOffer.Mark.Shut));
        assertEq(uint8(_markOf(id, ben)), uint8(BestOffer.Mark.Shut));
        assertEq(uint8(_markOf(id, cat)), uint8(BestOffer.Mark.Open));
        assertEq(uint8(_markOf(id, dee)), uint8(BestOffer.Mark.Shut));
        _holds(400);

        vm.warp(OPENS + WAIT - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.StillShut.selector, uint256(OPENS + WAIT)));
        place.settle(id);
        vm.warp(OPENS + WAIT);
        _expectEvent();
        emit BestOffer.Sold(id, cat, 50 * D);
        place.settle(id);
        _has(ann, 990);
        _has(ben, 990);
        _has(cat, 950);
        _has(dee, 990);
        _has(sal, 1030);
        _holds(50);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        place.settle(id);
    }

    /// Attack: a high bidder who sees the other offers and then hides their own. It costs them a tenth,
    /// which the seller gets, and the next offer wins.
    function test_hidingAnOfferCostsATenth() public {
        uint256 id = _list();
        _offer(id, ann, 90 * D);
        _offer(id, ben, 40 * D);
        vm.warp(OPENS);
        _open(id, _who(ben));
        vm.warp(OPENS + WAIT);
        place.settle(id);
        assertEq(place.lot(id).buyer, ben);
        _has(ann, 990);
        _has(ben, 960);
        _has(sal, 1010);
        _holds(40);
    }

    /// Until somebody settles, a late phone can still open the last offer, and nobody pays a tenth.
    function test_aLateOpeningStillCounts() public {
        uint256 id = _list();
        _offer(id, ann, 90 * D);
        _offer(id, ben, 40 * D);
        vm.warp(OPENS + WAIT + 1 hours);
        _open(id, _who(ann, ben));
        assertEq(place.lot(id).buyer, ann);
        _has(ann, 910);
        _has(ben, 1000);
        _has(sal, 1000);
    }

    /// Attack: copying someone's fingerprint and sealed bytes, to match an offer you can't read.
    function test_aCopiedOfferNeverOpens() public {
        uint256 id = _list();
        _offer(id, ann, 60 * D);
        vm.prank(ben);
        place.offer(id, _commit(id, ann, 60 * D), _shut());
        vm.warp(OPENS);
        uint256[] memory p = new uint256[](1);
        uint128[] memory a = new uint128[](1);
        bytes32[] memory s = new bytes32[](1);
        (p[0], a[0], s[0]) = (2, 60 * D, _salt(ann));
        place.open(id, p, a, s);
        assertEq(place.lot(id).shown, 0);
        assertEq(uint8(_markOf(id, ben)), uint8(BestOffer.Mark.Shut));
    }

    /// Attack: using an offer again in another sale.
    function test_anOfferBelongsToOneSale() public {
        uint256 id = _list();
        uint256 other = _list();
        vm.prank(ann);
        place.offer(other, _commit(id, ann, 60 * D), _shut());
        said[other][ann] = 60 * D;
        vm.warp(OPENS);
        _open(other, _who(ann));
        assertEq(place.lot(other).shown, 0);
    }

    /// Attack: opening one offer twice, or places that don't exist, so that the sale settles while
    /// someone is still shut.
    function test_openingTwiceCountsOnce() public {
        uint256 id = _list();
        _offer(id, ann, 30 * D);
        _offer(id, ben, 70 * D);
        vm.warp(OPENS);
        _open(id, _who(ann, ann, stranger)); // a stranger's place is 0
        _open(id, _who(ann));
        uint256[] memory p = new uint256[](1);
        uint128[] memory a = new uint128[](1);
        bytes32[] memory s = new bytes32[](1);
        (p[0], a[0]) = (3, 30 * D);
        place.open(id, p, a, s);
        assertEq(place.lot(id).shown, 1);
        _is(id, BestOffer.State.Selling);
        _holds(200);
    }

    function test_listsOfDifferentLengthsAreRefused() public {
        uint256 id = _list();
        _offer(id, ann, 30 * D);
        vm.warp(OPENS);
        uint256[] memory p = new uint256[](1);
        p[0] = 1;
        vm.expectRevert(stdError.indexOOBError);
        place.open(id, p, new uint128[](0), new bytes32[](1));
    }

    function test_nobodyOffered() public {
        uint256 id = _list();
        vm.warp(OPENS - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(OPENS)));
        place.settle(id);
        vm.warp(OPENS);
        _open(id, new address[](0));
        _is(id, BestOffer.State.Selling);
        _expectEvent();
        emit BestOffer.Unsold(id);
        place.settle(id); // nobody to wait for
        _is(id, BestOffer.State.Unsold);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        place.payBack(id);
    }

    /// Attack: a seller who gains when nothing can be opened, as when the public clock is down. With no
    /// offer open, everyone gets the whole sum and the seller gets nothing.
    function test_nothingOpenedEveryoneIsWhole() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        _offer(id, ben, 70 * D);
        vm.warp(OPENS + WAIT - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.StillShut.selector, uint256(OPENS + WAIT)));
        place.settle(id);
        vm.warp(OPENS + WAIT);
        _expectEvent();
        emit BestOffer.Unsold(id);
        place.settle(id);
        _is(id, BestOffer.State.Unsold);
        _has(ann, 1000);
        _has(ben, 1000);
        _has(sal, 1000);
        _holds(0);
        (uint256[] memory p, uint128[] memory a, bytes32[] memory s) = _papers(id, _who(ann, ben));
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        place.open(id, p, a, s);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ben);
        place.gotIt(id);
    }

    // ------------------------------------------------ many offers

    /// Attack: filling all forty places with one hundred dollars, by offering and taking back from one
    /// account after another. A place that is given up is free again.
    function test_takingBackNeverFillsIt() public {
        uint256 id = _list();
        for (uint256 i = 0; i < 45; i++) {
            address who = _person(100 + i);
            _rich(who, 100);
            _offer(id, who, 20 * D);
            vm.prank(who);
            place.takeBack(id);
        }
        assertEq(place.offersFor(id).length, 0);
        _offer(id, ann, 40 * D);
        assertEq(place.offersFor(id).length, 1);
    }

    /// Attack: so many offers that settling no longer fits in a block. There are 40 places, and ten are
    /// paid back in each call.
    function test_fortyOffersPaidInPages() public {
        uint256 id = _list();
        address[] memory all = _crowd(id, 40); // 10 to 49 dollars
        vm.expectRevert(BestOffer.Full.selector);
        vm.prank(ann);
        place.offer(id, "x", _shut());
        _offer(id, all[39], 49 * D); // replacing still works when it is full
        vm.prank(all[39]);
        place.takeBack(id);
        _offer(id, all[39], 49 * D); // and so does coming back
        _holds(4000);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        place.payBack(id);

        vm.warp(OPENS);
        _open(id, all);
        assertEq(place.lot(id).buyer, all[39]);
        assertEq(place.lot(id).price, 49 * D);
        assertEq(place.lot(id).paidTo, 10);
        _has(all[9], 100);
        _has(all[10], 0);
        _holds(3000);
        place.payBack(id);
        assertEq(place.lot(id).paidTo, 20);
        _holds(2000);
        vm.prank(all[39]);
        place.gotIt(id); // the pickup does not wait for the pages
        _has(sal, 1049);
        _holds(1951);
        place.payBack(id);
        _holds(951);
        place.payBack(id);
        _holds(0);
        for (uint256 i = 0; i < 39; i++) _has(all[i], 100);
        _has(all[39], 51);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        place.payBack(id);
    }

    function test_callOffInPages() public {
        uint256 id = _list();
        address[] memory all = _crowd(id, 12);
        vm.prank(sal);
        place.callOff(id);
        assertEq(place.lot(id).paidTo, 10);
        _holds(200);
        place.payBack(id);
        _holds(0);
        for (uint256 i = 0; i < 12; i++) _has(all[i], 100);
    }

    function test_aPageSkipsOffersTakenBack() public {
        uint256 id = _list();
        address[] memory all = _crowd(id, 13);
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(all[i]);
            place.takeBack(id);
        }
        vm.prank(sal);
        place.callOff(id);
        assertEq(place.lot(id).paidTo, 10); // three gone and ten paid
        _holds(0);
        for (uint256 i = 0; i < 13; i++) _has(all[i], 100);
    }

    function test_theTenthsComeWithEachPage() public {
        uint256 id = _list();
        address[] memory all = _crowd(id, 12); // the last one offers 21
        vm.warp(OPENS);
        _open(id, _who(all[11]));
        vm.warp(OPENS + WAIT);
        place.settle(id);
        _has(sal, 1100); // ten shut
        _has(all[0], 90);
        _has(all[10], 0);
        _holds(200);
        place.payBack(id);
        _has(sal, 1110);
        _has(all[10], 90);
        _has(all[11], 79);
        _holds(21);
    }

    // ------------------------------------------------ pickup

    function test_gotItPaysTheSeller() public {
        uint256 id = _sold();
        _holds(70);
        _expectEvent();
        emit BestOffer.Finished(id, 70 * D, 0);
        vm.prank(ben);
        place.gotIt(id);
        _is(id, BestOffer.State.Done);
        _has(sal, 1070);
        _has(ben, 930);
        _holds(0);
    }

    /// Attack: taking someone else's part at pickup.
    function test_everyoneKeepsToTheirPart() public {
        uint256 id = _sold();
        vm.warp(COLLECT);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(sal);
        place.gotIt(id);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(ann);
        place.gotIt(id);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(ben);
        place.noShow(id);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(sal);
        place.object(id);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(ann);
        place.object(id);
        _holds(70);
    }

    /// Attack: a seller who says "never came" before the day is over, or long after it.
    function test_noShowHasItsTwoDays() public {
        uint256 id = _sold();
        vm.warp(COLLECT - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(COLLECT)));
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + ANSWER);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + ANSWER - 1);
        _expectEvent();
        emit BestOffer.Missed(id);
        vm.prank(sal);
        place.noShow(id);
        _is(id, BestOffer.State.Missed);
        assertEq(place.lot(id).missedAt, COLLECT + ANSWER - 1);
        vm.expectRevert(BestOffer.AlreadyOver.selector); // saying it again can't start the two days over
        vm.prank(sal);
        place.noShow(id);
    }

    function test_noShowAndNoWordCostsATenth() public {
        uint256 id = _sold();
        vm.warp(COLLECT);
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + ANSWER - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(COLLECT + ANSWER)));
        place.finish(id);
        vm.warp(COLLECT + ANSWER);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(ben);
        place.object(id);
        _expectEvent();
        emit BestOffer.Finished(id, 10 * D, 60 * D);
        vm.prank(stranger);
        place.finish(id);
        _has(sal, 1010);
        _has(ben, 990);
        _holds(0);
    }

    function test_noShowNeverCostsMoreThanThePrice() public {
        uint256 id = _list(1 * D, HOLD, OPENS, COLLECT);
        _offer(id, ben, 4 * D);
        vm.warp(OPENS);
        _open(id, _who(ben));
        vm.warp(COLLECT);
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + ANSWER);
        place.finish(id);
        _has(sal, 1004);
        _has(ben, 996);
        _holds(0);
    }

    /// Attack: a seller who keeps the thing and says the buyer never came, or a buyer who never came
    /// and says it was never handed over. Neither gains by it.
    function test_whenTheyDisagreeNeitherGains() public {
        uint256 id = _sold();
        vm.warp(COLLECT + 1 hours);
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + 1 hours + ANSWER - 1);
        _expectEvent();
        emit BestOffer.Finished(id, 0, 60 * D);
        vm.prank(ben);
        place.object(id);
        _has(ben, 990);
        _has(sal, 1000);
        _holds(10);
        assertEq(place.lost(), 10 * D);
    }

    function test_noShowThenTheyCameAfterAll() public {
        uint256 id = _sold();
        vm.warp(COLLECT);
        vm.prank(sal);
        place.noShow(id);
        vm.prank(ben);
        place.gotIt(id);
        _has(sal, 1070);
        _holds(0);
    }

    /// Attack: a buyer who never came, and says so first so that it costs nothing.
    function test_noObjectingBeforeTheSellerSpeaks() public {
        uint256 id = _sold();
        vm.warp(COLLECT + 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(COLLECT)));
        vm.prank(ben);
        place.object(id);
        _is(id, BestOffer.State.Sold);
    }

    // ------------------------------------------------------------ giving it up, and who comes next

    function test_dropPaysTheSellerATenthAtOnce() public {
        uint256 id = _sold();
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(sal);
        place.drop(id);
        _expectEvent();
        emit BestOffer.Finished(id, 10 * D, 60 * D);
        vm.prank(ben);
        place.drop(id);
        _is(id, BestOffer.State.Done);
        _has(sal, 1010);
        _has(ben, 990);
        _holds(0);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ben);
        place.drop(id);
    }

    function test_dropAfterANoShowCostsTheSame() public {
        uint256 id = _sold();
        vm.warp(COLLECT);
        vm.prank(sal);
        place.noShow(id);
        vm.prank(ben);
        place.drop(id);
        _has(sal, 1010);
        _has(ben, 990);
        _holds(0);
    }

    function test_theBuyerSaysWhenTheyCome() public {
        uint256 id = _sold();
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(sal);
        place.coming(id, COLLECT - 1 hours);
        vm.expectRevert(BestOffer.BadTime.selector);
        vm.prank(ben);
        place.coming(id, COLLECT + 1);
        vm.expectRevert(BestOffer.BadTime.selector);
        vm.prank(ben);
        place.coming(id, uint64(block.timestamp) - 1);
        _expectEvent();
        emit BestOffer.Coming(id, COLLECT - 1 hours);
        vm.prank(ben);
        place.coming(id, COLLECT - 1 hours);
        assertEq(place.lot(id).comesAt, COLLECT - 1 hours);
        vm.warp(COLLECT);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(ben);
        place.coming(id, COLLECT);
    }

    /// Ann 30, Cat 50, Dee 50 a second later, and Ben who wins with 70 and gives it up.
    function _fell() internal returns (uint256 id) {
        id = _list();
        _offer(id, ann, 30 * D);
        _offer(id, cat, 50 * D);
        vm.warp(START + 1);
        _offer(id, dee, 50 * D);
        _offer(id, ben, 70 * D);
        vm.warp(OPENS);
        _open(id, _who(ann, ben, cat, dee));
        vm.prank(ben);
        place.drop(id);
    }

    function test_theNextBestIsAskedInTurn() public {
        uint256 id = _fell();
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(stranger);
        place.askNext(id);
        _expectEvent();
        emit BestOffer.Asked(id, cat, 50 * D);
        vm.prank(sal);
        place.askNext(id);
        _is(id, BestOffer.State.Asked);
        _holds(0);
        // Cat says no, which costs nothing. Dee offered the same a second later.
        vm.prank(cat);
        place.drop(id);
        _has(cat, 1000);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(cat);
        place.stepIn(id);
        vm.prank(sal);
        place.askNext(id);
        assertEq(place.lot(id).buyer, dee);
        // Dee says nothing for two days, and then it is too late.
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(sal);
        place.askNext(id);
        vm.warp(OPENS + ANSWER);
        vm.expectRevert(BestOffer.TooLate.selector);
        vm.prank(dee);
        place.stepIn(id);
        vm.prank(sal);
        place.askNext(id);
        assertEq(place.lot(id).buyer, ann);
        vm.prank(ann);
        place.stepIn(id);
        _is(id, BestOffer.State.Sold);
        assertEq(place.lot(id).collectBy, OPENS + ANSWER + 3 days);
        _has(ann, 970);
        _holds(30);
        vm.prank(ann);
        place.gotIt(id);
        _has(sal, 1040);
        _holds(0);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(sal);
        place.askNext(id);
    }

    function test_nobodyLeftToAsk() public {
        uint256 id = _list();
        _offer(id, ben, 70 * D);
        vm.warp(OPENS);
        _open(id, _who(ben));
        vm.prank(ben);
        place.drop(id);
        vm.expectRevert(BestOffer.NothingLeft.selector);
        vm.prank(sal);
        place.askNext(id);
    }

    /// Attack: stepping in for someone else, twice, or before being asked.
    function test_onlyWhoeverWasAskedStepsIn() public {
        uint256 id = _fell();
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(cat);
        place.stepIn(id);
        vm.prank(sal);
        place.askNext(id);
        vm.expectRevert(BestOffer.NotYours.selector);
        vm.prank(dee);
        place.stepIn(id);
        vm.prank(cat);
        place.stepIn(id);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(cat);
        place.stepIn(id);
        // Whoever steps in and backs out pays the same as anyone.
        vm.prank(cat);
        place.drop(id);
        _has(cat, 990);
        _has(sal, 1020);
        _holds(0);
    }

    /// Attack: changing who is best while sums are still on their way back.
    function test_everyoneIsPaidBackBeforeTheNextIsAsked() public {
        uint256 id = _list();
        address[] memory who = _crowd(id, 12);
        vm.warp(OPENS);
        _open(id, who);
        address buyer = place.lot(id).buyer;
        vm.prank(buyer);
        place.drop(id);
        vm.expectRevert(BestOffer.StillPaying.selector);
        vm.prank(sal);
        place.askNext(id);
        place.payBack(id);
        vm.prank(sal);
        place.askNext(id);
        _is(id, BestOffer.State.Asked);
    }

    function test_noAskingWhileItIsGoing() public {
        uint256 id = _sold();
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(sal);
        place.askNext(id);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.askNext(9);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.stepIn(9);
    }

    /// Attack: a seller who sells something that doesn't exist and waits. Silence pays them nothing.
    function test_silenceSendsItBack() public {
        uint256 id = _sold();
        vm.warp(COLLECT + ANSWER - 1);
        vm.expectRevert(abi.encodeWithSelector(BestOffer.TooEarly.selector, uint256(COLLECT + ANSWER)));
        place.finish(id);
        vm.warp(COLLECT + ANSWER);
        _expectEvent();
        emit BestOffer.Finished(id, 0, 70 * D);
        place.finish(id);
        _has(ben, 1000);
        _has(sal, 1000);
        _holds(0);
    }

    /// Attack: ending the same pickup twice, out of other people's money.
    function test_aPickupEndsOnce() public {
        uint256 id = _sold();
        uint256 other = _list(FLOOR, HOLD, OPENS + 1 days, OPENS + 2 days);
        _offer(other, cat, 50 * D);
        vm.prank(ben);
        place.gotIt(id);
        vm.warp(COLLECT + ANSWER);
        _alreadyOver(id);
        _holds(100);
    }

    /// Attack: a pickup step while it is still for sale.
    function test_noPickupBeforeASale() public {
        uint256 id = _list();
        _offer(id, ben, 50 * D);
        vm.warp(COLLECT + ANSWER);
        _alreadyOver(id);
        _holds(100);
    }

    function _alreadyOver(uint256 id) internal {
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ben);
        place.gotIt(id);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(ben);
        place.object(id);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        vm.prank(sal);
        place.noShow(id);
        vm.expectRevert(BestOffer.AlreadyOver.selector);
        place.finish(id);
    }

    /// Attack: a shut offer that keeps the sale from settling until the collecting hour has passed, so
    /// that "never came" takes a tenth from a buyer who had no time to come. They still have two days.
    function test_aLateSaleLeavesTheBuyerTwoDays() public {
        uint256 id = _list(FLOOR, HOLD, OPENS, COLLECT);
        _offer(id, ben, 70 * D);
        vm.prank(cat);
        place.offer(id, "never opens", _shut());
        vm.warp(OPENS);
        _open(id, _who(ben));
        vm.warp(OPENS + WAIT);
        place.settle(id);
        vm.warp(COLLECT + ANSWER - 1);
        vm.prank(sal);
        place.noShow(id);
        vm.warp(COLLECT + 2 * ANSWER - 2);
        vm.prank(ben);
        place.object(id);
        _has(ben, 990);
        _has(cat, 990);
        _has(sal, 1010);
        _holds(10);
    }

    // ------------------------------------------------ paying out

    /// Attack: an account that refuses money, so that nobody else can be paid. Its money waits for it.
    function test_aBlockedAccountStopsNobody() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        _offer(id, ben, 70 * D);
        _offer(id, cat, 20 * D);
        cash.block_(ann, true);
        vm.warp(OPENS);
        _open(id, _who(ann, ben, cat));
        _is(id, BestOffer.State.Sold);
        assertEq(place.owed(ann), HOLD);
        _has(ann, 900);
        _has(cat, 1000);
        _holds(170);
        vm.expectRevert(BestOffer.NoCash.selector);
        vm.prank(ann);
        place.withdraw();
        assertEq(place.owed(ann), HOLD); // still theirs after a try that failed
        cash.block_(ann, false);
        _expectEvent();
        emit BestOffer.Withdrawn(ann, HOLD);
        vm.prank(ann);
        place.withdraw();
        _has(ann, 1000);
        _holds(70);
        vm.expectRevert(BestOffer.NothingOwed.selector);
        vm.prank(ann);
        place.withdraw();
    }

    function test_aBlockedSellerIsOwedThePrice() public {
        uint256 first = _sold();
        cash.block_(sal, true);
        vm.prank(ben);
        place.gotIt(first);
        assertEq(place.owed(sal), 70 * D);
        _has(ben, 930);
        vm.warp(OPENS + 1);
        // What they are owed from a second sale is added to it.
        uint256 second = _list(FLOOR, HOLD, OPENS + 2, COLLECT + 2);
        _offer(second, cat, 30 * D);
        vm.warp(OPENS + 2);
        _open(second, _who(cat));
        vm.prank(cat);
        place.gotIt(second);
        assertEq(place.owed(sal), 100 * D);
        cash.block_(sal, false);
        vm.prank(sal);
        place.withdraw();
        _has(sal, 1100);
        _holds(0);
    }

    /// Attack: a token that answers nothing. No answer counts as not paid, both times.
    function test_noAnswerIsNotAPayment() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        cash.set(true, false, address(0));
        vm.prank(ann);
        place.takeBack(id);
        assertEq(place.owed(ann), HOLD);
        _holds(100);
        vm.expectRevert(BestOffer.NoCash.selector);
        vm.prank(ann);
        place.withdraw();
        cash.set(false, false, address(0));
        vm.prank(ann);
        place.withdraw();
        _has(ann, 1000);
        _holds(0);
    }

    // ------------------------------------------------ calling back in while being paid

    function _thief(uint256 id, uint128 amount) internal returns (Thief thief) {
        thief = new Thief(place, cash);
        cash.mint(address(thief), HOLD);
        cash.set(false, false, address(thief));
        said[id][address(thief)] = amount;
        thief.offer(id, _commit(id, address(thief), amount), _shut());
    }

    /// Attack: taking an offer back, and asking again while the money is on its way.
    function test_noSecondHelpingFromTakeBack() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D); // someone else's 100 is in there too
        Thief thief = _thief(id, 40 * D);
        thief.takeBack();
        assertEq(thief.calls(), 1);
        assertEq(thief.again(), 0);
        _has(address(thief), 100);
        _holds(100);
    }

    /// Attack: a buyer who objects, and asks again while the price is on its way back.
    function test_noSecondHelpingAtPickup() public {
        uint256 id = _list();
        uint256 other = _list(FLOOR, HOLD, OPENS + 3 days, OPENS + 4 days);
        _offer(other, ann, 40 * D); // someone else's 100
        Thief thief = _thief(id, 70 * D);
        vm.warp(OPENS);
        _open(id, _who(address(thief)));
        assertEq(thief.calls(), 1); // the 30 over the price
        vm.warp(COLLECT);
        thief.drop();
        assertEq(thief.calls(), 2);
        assertEq(thief.again(), 0);
        _has(address(thief), 90);
        _holds(100);
    }

    /// Attack: withdrawing, and withdrawing again while the money is on its way.
    function test_noSecondHelpingFromWithdraw() public {
        uint256 id = _list();
        _offer(id, ann, 40 * D);
        Thief thief = _thief(id, 40 * D);
        cash.block_(address(thief), true);
        thief.takeBack();
        cash.block_(address(thief), false);
        thief.withdraw();
        assertEq(thief.calls(), 1);
        assertEq(thief.again(), 0);
        _has(address(thief), 100);
        _holds(100);
    }

    /// Attack: asking for the next page from inside the first. The next page is paid, and nobody twice.
    function test_aPageInsideAPagePaysNobodyTwice() public {
        uint256 id = _list();
        uint256 other = _list(FLOOR, HOLD, OPENS + 1, COLLECT + 1);
        _offer(other, ann, 40 * D); // someone else's 100
        Thief thief = _thief(id, 40 * D);
        address[] memory all = _crowd(id, 12);
        vm.prank(sal);
        place.callOff(id);
        assertEq(thief.calls(), 1);
        assertEq(thief.again(), 1); // the next page, which anyone may ask for
        assertEq(place.lot(id).paidTo, 13);
        _has(address(thief), 100);
        for (uint256 i = 0; i < 12; i++) _has(all[i], 100);
        _holds(100);
    }

    // ------------------------------------------------ reading

    function test_nothingThere() public {
        vm.startPrank(ann);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.lot(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.offer(1, "x", _shut());
        vm.expectRevert(BestOffer.NoLot.selector);
        place.takeBack(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.callOff(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.open(1, new uint256[](0), new uint128[](0), new bytes32[](0));
        vm.expectRevert(BestOffer.NoLot.selector);
        place.settle(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.payBack(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.gotIt(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.noShow(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.object(1);
        vm.expectRevert(BestOffer.NoLot.selector);
        place.finish(1);
        vm.stopPrank();
        assertEq(place.offersFor(1).length, 0);
        assertEq(place.placeOf(1, ann), 0);
    }

    function test_listsNewestFirst() public {
        for (uint256 i = 0; i < 5; i++) {
            uint256 id = _list(uint128(i + 1), HOLD, OPENS, COLLECT);
            if (i != 2) _offer(id, ann, HOLD); // not the third
        }
        (uint256[] memory ids, BestOffer.Lot[] memory lots) = place.lotsOf(sal, 0, 2);
        assertEq(ids.length, 2);
        assertEq(ids[0], 5);
        assertEq(ids[1], 4);
        assertEq(lots[1].floor, 4);
        (ids,) = place.lotsOf(sal, 4, 10);
        assertEq(ids.length, 1);
        assertEq(ids[0], 1);
        (ids, lots) = place.lotsOf(sal, 5, 10);
        assertEq(ids.length, 0);
        assertEq(lots.length, 0);
        (ids,) = place.lotsOf(sal, type(uint256).max, type(uint256).max);
        assertEq(ids.length, 0);
        (ids,) = place.lotsOf(ann, 0, 10);
        assertEq(ids.length, 0);

        (ids, lots) = place.offersOf(ann, 1, 2);
        assertEq(ids.length, 2);
        assertEq(ids[0], 4);
        assertEq(ids[1], 2);
        assertEq(lots[0].seller, sal);
        (ids,) = place.offersOf(ann, 0, type(uint256).max);
        assertEq(ids.length, 4);
        (ids,) = place.offersOf(ann, 0, 0);
        assertEq(ids.length, 0);
    }

    function test_theLimitsReadBack() public view {
        assertEq(place.MOST_OFFERS(), 40);
        assertEq(place.SHUT_BYTES(), 152);
        assertEq(place.AT_ONCE(), 10);
        assertEq(place.LONGEST(), 7 days);
        assertEq(place.COLLECT(), 5 days);
        assertEq(place.WAIT(), 12 hours);
        assertEq(place.ANSWER(), 2 days);
    }
}

/// Twelve people and two sales by the same seller, with everyone doing things at random.
/// After each step the contract must hold exactly what it owes, and nothing at all at the end.
contract BestOfferMoneyTest is Shop {
    uint256 constant PEOPLE = 12;
    uint256 constant RICH = 10_000;
    uint256 time;
    /// What the seller got of the price of each sale.
    mapping(uint256 => mapping(address => uint256)) out; // what backing out or buying cost each person
    mapping(uint256 => bool) asked;

    function setUp() public {
        _begin();
        time = START;
        _rich(sal, RICH);
        for (uint256 i = 0; i < PEOPLE; i++) _rich(_person(i), RICH);
    }

    /// Someone of the twelve, or the seller.
    function _someone(uint256 r) internal view returns (address) {
        uint256 n = (r >> 8) % (PEOPLE + 1);
        return n == PEOPLE ? sal : _person(n);
    }

    function _later(uint256 when) internal {
        if (when > time) time = when;
        vm.warp(time);
    }

    /// Any step may be refused, so these go out as plain calls and the answer says if it went through.
    function _try(address who, bytes memory data) internal returns (bool ok) {
        vm.prank(who);
        (ok,) = address(place).call(data);
    }

    /// Mostly good offers, and some that can never open.
    function _bid(uint256 id, address who, uint256 r) internal {
        BestOffer.Lot memory l = place.lot(id);
        uint128 amount = l.floor + uint128((r >> 64) % (uint256(l.hold) - l.floor + 1));
        uint256 kind = (r >> 24) % 8;
        if (kind == 0) amount = l.hold + 1;
        if (kind == 1) amount = l.floor - 1;
        bytes32 commit = kind == 2 ? bytes32(r | 1) : _commit(id, who, amount);
        if (_try(who, abi.encodeCall(BestOffer.offer, (id, commit, _shut())))) said[id][who] = amount;
    }

    function _openOne(uint256 id, address who) internal {
        (uint256[] memory p, uint128[] memory a, bytes32[] memory s) = _papers(id, _who(who));
        _try(stranger, abi.encodeCall(BestOffer.open, (id, p, a, s)));
    }

    function _gotIt(uint256 id) internal {
        BestOffer.Lot memory l = place.lot(id);
        if (_try(l.buyer, abi.encodeCall(BestOffer.gotIt, (id)))) out[id][l.buyer] += l.price;
    }

    function _finish(uint256 id) internal {
        BestOffer.Lot memory l = place.lot(id);
        uint256 tenth = l.hold / 10 < l.price ? l.hold / 10 : l.price;
        if (_try(stranger, abi.encodeCall(BestOffer.finish, (id))) && l.state == BestOffer.State.Missed) out[id][l.buyer] += tenth;
    }

    function _backOut(uint256 id, bool objects) internal {
        BestOffer.Lot memory l = place.lot(id);
        uint256 tenth = l.hold / 10 < l.price ? l.hold / 10 : l.price;
        if (_try(l.buyer, objects ? abi.encodeCall(BestOffer.object, (id)) : abi.encodeCall(BestOffer.drop, (id))) && l.state != BestOffer.State.Asked) out[id][l.buyer] += tenth;
    }

    function _step(uint256 r) internal {
        uint256 id = 1 + (r >> 16) % 2;
        address who = _someone(r);
        uint256 what = r % 20;
        if (what < 3) _bid(id, who, r);
        else if (what == 3) _try(who, abi.encodeCall(BestOffer.takeBack, (id)));
        else if (what < 6) _later(time + (r >> 32) % 36 hours);
        else if (what < 9) _openOne(id, who);
        else if (what == 9) _try(who, abi.encodeCall(BestOffer.settle, (id)));
        else if (what == 10) _try(who, abi.encodeCall(BestOffer.payBack, (id)));
        else if (what == 11) _gotIt(id);
        else if (what == 12) _try(sal, abi.encodeCall(BestOffer.noShow, (id)));
        else if (what == 13) _finish(id);
        else if (what == 14) cash.block_(who, (r >> 40) % 2 == 0);
        else if (what == 15) _backOut(id, (r >> 40) % 2 == 0);
        else if (what == 16) _try(place.lot(id).buyer, abi.encodeCall(BestOffer.coming, (id, uint64(time))));
        else if (what == 17) {
            if (_try(sal, abi.encodeCall(BestOffer.askNext, (id)))) asked[id] = true;
        } else if (what == 18) _try(place.lot(id).buyer, abi.encodeCall(BestOffer.stepIn, (id)));
        else if ((r >> 40) % 6 == 0) _try(sal, abi.encodeCall(BestOffer.callOff, (id)));
        else _try(who, abi.encodeCall(BestOffer.withdraw, ()));
    }

    /// Worked out from what anyone can read: whole sums until they are sent back, the price until the
    /// pickup is over, and payments that could not be delivered.
    function _owes(uint256 id) internal view returns (uint256 sum) {
        BestOffer.Lot memory l = place.lot(id);
        BestOffer.Offer[] memory all = place.offersFor(id);
        for (uint256 i = l.paidTo; i < all.length; i++) {
            sum += l.hold;
            if (l.state != BestOffer.State.Selling && i + 1 == l.best) sum -= l.price;
        }
        if (l.state == BestOffer.State.Sold || l.state == BestOffer.State.Missed) sum += l.price;
    }

    function _check() internal view {
        uint256 sum = _owes(1) + _owes(2) + place.owed(sal) + place.lost();
        for (uint256 i = 0; i < PEOPLE; i++) sum += place.owed(_person(i));
        assertEq(cash.balanceOf(address(place)), sum);
    }

    /// Takes a sale from wherever it is to its end: collected, never came, or silence.
    function _end(uint256 id, uint256 how) internal {
        BestOffer.Lot memory l = place.lot(id);
        if (l.state == BestOffer.State.Selling) {
            _later(l.opensAt);
            for (uint256 i = 0; i < PEOPLE; i++) if (place.lot(id).state == BestOffer.State.Selling) _openOne(id, _person(i));
            if (place.lot(id).state == BestOffer.State.Selling) {
                _later(l.opensAt + WAIT);
                place.settle(id);
            }
        }
        _check();
        while (place.lot(id).paidTo < place.offersFor(id).length) place.payBack(id);
        _check();
        l = place.lot(id);
        if (l.state == BestOffer.State.Sold && how == 1) {
            _later(l.collectBy);
            _try(sal, abi.encodeCall(BestOffer.noShow, (id)));
            l = place.lot(id);
        }
        if (l.state == BestOffer.State.Sold && how == 0) _gotIt(id);
        else if (l.state == BestOffer.State.Sold || l.state == BestOffer.State.Missed) {
            _later(uint256(l.state == BestOffer.State.Missed ? l.missedAt : l.collectBy) + ANSWER);
            _finish(id);
        }
        _check();
    }

    /// The best open offer, worked out the plain way, is the one that won.
    function _rightWinner(uint256 id) internal view {
        BestOffer.Lot memory l = place.lot(id);
        BestOffer.Offer[] memory all = place.offersFor(id);
        uint256 best = 0;
        for (uint256 i = 0; i < all.length; i++) {
            if (all[i].mark != BestOffer.Mark.Open) continue;
            if (best == 0 || all[i].amount > all[best - 1].amount || (all[i].amount == all[best - 1].amount && all[i].at < all[best - 1].at)) best = i + 1;
        }
        if (asked[id]) return; // then whoever came next stands there
        assertEq(l.best, best);
        if (best == 0) return;
        assertEq(l.buyer, all[best - 1].who);
        assertEq(l.price, all[best - 1].amount);
        assertEq(uint8(l.state), uint8(BestOffer.State.Done));
    }

    /// What one person is down after a sale, and what the seller made from them.
    function _cost(uint256 id, address who) internal view returns (uint256) {
        BestOffer.Lot memory l = place.lot(id);
        uint256 spot = place.placeOf(id, who);
        if (spot == 0 || l.best == 0) return 0;
        return out[id][who] + (_markOf(id, who) == BestOffer.Mark.Shut ? l.hold / 10 : 0);
    }

    function testFuzz_itHoldsWhatItOwes(uint256 seed, uint128 hold, uint128 floor) public {
        hold = uint128(bound(hold, 1, 1000 * D));
        floor = uint128(bound(floor, 1, hold));
        _list(floor, hold, OPENS, COLLECT);
        _list(1, hold / 2 + 1, OPENS + 1 days, COLLECT + 1 days);
        uint256 r = seed;
        uint256 crowd = seed % (PEOPLE + 1);
        for (uint256 i = 0; i < crowd; i++) {
            r = uint256(keccak256(abi.encode(r)));
            _bid(1, _person(i), r);
            _bid(2, _person(i), r >> 8);
        }
        _check();
        for (uint256 i = 0; i < 40; i++) {
            r = uint256(keccak256(abi.encode(r)));
            _step(r);
            _check();
        }

        cash.block_(sal, false);
        for (uint256 i = 0; i < PEOPLE; i++) cash.block_(_person(i), false);
        _end(1, r % 3);
        _end(2, (r >> 8) % 3);
        _rightWinner(1);
        _rightWinner(2);
        if (place.owed(sal) > 0) _try(sal, abi.encodeCall(BestOffer.withdraw, ()));
        uint256 made = 0;
        for (uint256 i = 0; i < PEOPLE; i++) {
            address who = _person(i);
            if (place.owed(who) > 0) _try(who, abi.encodeCall(BestOffer.withdraw, ()));
            uint256 cost = _cost(1, who) + _cost(2, who);
            made += cost;
            assertEq(cash.balanceOf(who), RICH * D - cost);
        }
        assertEq(cash.balanceOf(sal), RICH * D + made - place.lost());
        assertEq(cash.balanceOf(address(place)), place.lost());
    }
}
