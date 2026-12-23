// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {FiftyAcross, ICash} from "../FiftyAcross.sol";

/// CASH with switches for the ways a token can misbehave.
contract MockCash {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    bool public silent; // transferFrom answers nothing
    bool public lazy; // transferFrom answers true and moves nothing
    address public reenter; // called back when it receives CASH

    function set(bool silent_, bool lazy_, address reenter_) external {
        (silent, lazy, reenter) = (silent_, lazy_, reenter_);
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (lazy) return true;
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        if (to == reenter) Echo(to).onCash();
        if (silent) {
            assembly {
                return(0, 0)
            }
        }
        return true;
    }
}

/// A maker's contract that tries to buy the same puzzle again from inside its own payout.
contract Echo {
    FiftyAcross shop;
    uint256 id;
    bool public blocked;

    function make(FiftyAcross shop_, FiftyAcross.Draft calldata d) external returns (uint256) {
        shop = shop_;
        id = shop_.publish(d);
        return id;
    }

    function onCash() external {
        try shop.buy(id) {} catch {
            blocked = true;
        }
    }
}

contract FiftyAcrossTest is Test {
    MockCash cash;
    FiftyAcross shop;
    address dev = makeAddr("dev");
    address june = makeAddr("june");
    address ruth = makeAddr("ruth");
    address sam = makeAddr("sam");
    uint256 constant GRID = 0xA11CE; // the key a finished grid gives
    uint64 constant FIFTY = 500_000;

    function setUp() public {
        vm.warp(1_798_000_000);
        cash = new MockCash();
        shop = new FiftyAcross(ICash(address(cash)));
        address[2] memory buyers = [ruth, sam];
        for (uint256 i = 0; i < 2; i++) {
            cash.mint(buyers[i], 10e6);
            vm.prank(buyers[i]);
            cash.approve(address(shop), type(uint256).max);
        }
    }

    function draft() internal view returns (FiftyAcross.Draft memory) {
        return FiftyAcross.Draft("Short Days", "Dev Malhotra", keccak256("file"), keccak256("key"), vm.addr(GRID), FIFTY, june, 50_000);
    }

    function up() internal returns (uint256 id) {
        vm.prank(dev);
        return shop.publish(draft());
    }

    function buy(address who, uint256 id) internal {
        vm.prank(who);
        shop.buy(id);
    }

    function signature(uint256 key, uint256 id, address who) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        return vm.sign(key, shop.toSign(id, who));
    }

    function test_publish_keeps_what_was_put_up() public {
        vm.expectEmit(address(shop));
        emit FiftyAcross.Published(1, dev, "Short Days", FIFTY);
        uint256 id = up();
        FiftyAcross.Puzzle memory p = shop.puzzle(id);
        assertEq(p.maker, dev);
        assertEq(p.price, FIFTY);
        assertEq(p.helper, june);
        assertEq(p.share, 50_000);
        assertEq(p.file, keccak256("file"));
        assertEq(p.title, "Short Days");
        assertEq(p.published, block.timestamp);
        (, uint256[] memory made) = shop.shelfOf(dev);
        assertEq(made.length, 1);
    }

    function test_the_whole_price_lands_and_nothing_stays() public {
        uint256 id = up();
        vm.expectEmit(address(shop));
        emit FiftyAcross.Opened(id, ruth, FIFTY);
        buy(ruth, id);
        assertEq(cash.balanceOf(dev), 450_000);
        assertEq(cash.balanceOf(june), 50_000);
        assertEq(cash.balanceOf(ruth), 10e6 - FIFTY);
        assertEq(cash.balanceOf(address(shop)), 0);
        assertEq(shop.puzzle(id).sold, 1);
        assertEq(shop.openedAt(id, ruth), block.timestamp);
        assertEq(shop.keyOf(id, ruth), keccak256("key"));
    }

    function test_the_key_is_for_people_who_may_have_it() public {
        uint256 id = up();
        assertEq(shop.keyOf(id, dev), keccak256("key"));
        assertEq(shop.keyOf(id, june), keccak256("key"));
        vm.expectRevert(FiftyAcross.NotOpened.selector);
        shop.keyOf(id, ruth);
    }

    function test_nobody_pays_twice_or_for_their_own() public {
        uint256 id = up();
        buy(ruth, id);
        address[3] memory whos = [ruth, dev, june];
        for (uint256 i = 0; i < 3; i++) {
            vm.expectRevert(FiftyAcross.YoursAlready.selector);
            buy(whos[i], id);
        }
    }

    function test_no_cash_opens_nothing() public {
        uint256 id = up();
        address poor = makeAddr("poor");
        vm.expectRevert(FiftyAcross.NoCash.selector);
        buy(poor, id);
        cash.set(false, true, address(0)); // says yes, moves nothing
        vm.expectRevert(FiftyAcross.NoCash.selector);
        buy(ruth, id);
        cash.set(true, false, address(0)); // moves it, says nothing
        vm.expectRevert(FiftyAcross.NoCash.selector);
        buy(ruth, id);
        assertEq(shop.openedAt(id, ruth), 0);
        assertEq(cash.balanceOf(ruth), 10e6);
    }

    function test_the_finished_grid_signs_a_name() public {
        uint256 id = up();
        buy(ruth, id);
        vm.warp(block.timestamp + 24 minutes);
        (uint8 v, bytes32 r, bytes32 s) = signature(GRID, id, ruth);
        vm.expectEmit(address(shop));
        emit FiftyAcross.Signed(id, ruth, "Ruth O.", 1);
        vm.prank(ruth);
        shop.sign(id, "Ruth O.", 2, v, r, s);
        FiftyAcross.Finisher[] memory list = shop.finishers(id, 0, 10);
        assertEq(list.length, 1);
        assertEq(list[0].finished - list[0].opened, 24 minutes);
        assertEq(list[0].shown, 2);
        assertEq(shop.puzzle(id).finished, 1);
        vm.expectRevert(FiftyAcross.SignedAlready.selector);
        vm.prank(ruth);
        shop.sign(id, "Ruth O.", 2, v, r, s);
    }

    /// Sam sees Ruth's signature on its way and sends it first, as himself.
    function test_a_copied_signature_signs_nobody_else() public {
        uint256 id = up();
        buy(ruth, id);
        buy(sam, id);
        (uint8 v, bytes32 r, bytes32 s) = signature(GRID, id, ruth);
        vm.expectRevert(FiftyAcross.GridNotFinished.selector);
        vm.prank(sam);
        shop.sign(id, "Sam", 0, v, r, s);
    }

    function test_an_unfinished_grid_signs_nothing() public {
        uint256 id = up();
        buy(ruth, id);
        (uint8 v, bytes32 r, bytes32 s) = signature(GRID + 1, id, ruth);
        vm.expectRevert(FiftyAcross.GridNotFinished.selector);
        vm.prank(ruth);
        shop.sign(id, "Ruth", 0, v, r, s);
        // ecrecover answers zero for nonsense, and no grid is the zero address
        vm.expectRevert(FiftyAcross.GridNotFinished.selector);
        vm.prank(ruth);
        shop.sign(id, "Ruth", 0, 0, 0, 0);
    }

    function test_the_same_grid_elsewhere_needs_its_own_signature() public {
        uint256 one = up();
        uint256 two = up();
        buy(ruth, one);
        buy(ruth, two);
        (uint8 v, bytes32 r, bytes32 s) = signature(GRID, one, ruth);
        vm.expectRevert(FiftyAcross.GridNotFinished.selector);
        vm.prank(ruth);
        shop.sign(two, "Ruth", 0, v, r, s);
    }

    function test_signing_needs_opening_and_a_name() public {
        uint256 id = up();
        (uint8 v, bytes32 r, bytes32 s) = signature(GRID, id, ruth);
        vm.expectRevert(FiftyAcross.NotOpened.selector);
        vm.prank(ruth);
        shop.sign(id, "Ruth", 0, v, r, s);
        buy(ruth, id);
        vm.expectRevert(FiftyAcross.BadName.selector);
        vm.prank(ruth);
        shop.sign(id, "", 0, v, r, s);
        vm.expectRevert(FiftyAcross.BadName.selector);
        vm.prank(ruth);
        shop.sign(id, "a name that is longer than thirty-two bytes", 0, v, r, s);
    }

    function test_off_the_shelf_stops_sales_and_keeps_buyers() public {
        uint256 id = up();
        buy(ruth, id);
        vm.expectRevert(FiftyAcross.NotYours.selector);
        vm.prank(ruth);
        shop.shelve(id, true);
        vm.expectEmit(address(shop));
        emit FiftyAcross.Shelved(id, true);
        vm.prank(dev);
        shop.shelve(id, true);
        vm.expectRevert(FiftyAcross.OffTheShelf.selector);
        buy(sam, id);
        assertEq(shop.keyOf(id, ruth), keccak256("key"));
        vm.prank(dev);
        shop.shelve(id, false);
        buy(sam, id);
    }

    function test_what_cannot_be_put_up() public {
        FiftyAcross.Draft memory d = draft();
        d.title = "";
        refused(d, FiftyAcross.BadTitle.selector);
        d = draft();
        d.by = "a maker whose name runs past thirty-two bytes";
        refused(d, FiftyAcross.BadTitle.selector);
        d = draft();
        d.price = 9_999;
        refused(d, FiftyAcross.BadPrice.selector);
        d.price = 20_000_001;
        refused(d, FiftyAcross.BadPrice.selector);
        d = draft();
        d.share = FIFTY; // a helper cannot take it all
        refused(d, FiftyAcross.BadShare.selector);
        d.share = 0; // a helper with nothing
        refused(d, FiftyAcross.BadShare.selector);
        d = draft();
        d.helper = address(0); // a share for nobody
        refused(d, FiftyAcross.BadShare.selector);
        d = draft();
        d.helper = dev; // yourself
        refused(d, FiftyAcross.BadShare.selector);
        d = draft();
        d.file = 0;
        refused(d, FiftyAcross.BadFile.selector);
        d = draft();
        d.grid = address(0);
        refused(d, FiftyAcross.BadFile.selector);
    }

    function refused(FiftyAcross.Draft memory d, bytes4 why) internal {
        vm.expectRevert(why);
        vm.prank(dev);
        shop.publish(d);
    }

    function test_no_such_puzzle() public {
        vm.expectRevert(FiftyAcross.NoSuchPuzzle.selector);
        shop.puzzle(1);
        vm.expectRevert(FiftyAcross.NoSuchPuzzle.selector);
        buy(ruth, 7);
    }

    function test_newest_first_and_paged() public {
        for (uint256 i = 0; i < 5; i++) up();
        (uint256[] memory ids,) = shop.newest(0, 3);
        assertEq(ids.length, 3);
        assertEq(ids[0], 5);
        assertEq(ids[2], 3);
        (ids,) = shop.newest(3, 10);
        assertEq(ids.length, 2);
        assertEq(ids[1], 1);
        (ids,) = shop.newest(9, 10);
        assertEq(ids.length, 0);
        assertEq(shop.finishers(1, 4, 10).length, 0);
    }

    function test_buying_again_from_inside_the_payout() public {
        Echo echo = new Echo();
        FiftyAcross.Draft memory d = draft();
        (d.helper, d.share) = (address(0), 0);
        uint256 id = echo.make(shop, d);
        cash.set(false, false, address(echo));
        buy(ruth, id);
        assertTrue(echo.blocked());
        assertEq(shop.puzzle(id).sold, 1);
        assertEq(cash.balanceOf(address(echo)), FIFTY);
    }

    function testFuzz_every_unit_is_shared_out(uint64 price, uint64 share, bool helped) public {
        FiftyAcross.Draft memory d = draft();
        d.price = uint64(bound(price, shop.MIN_PRICE(), 10e6));
        d.share = helped ? uint64(bound(share, 1, d.price - 1)) : 0;
        d.helper = helped ? june : address(0);
        vm.prank(dev);
        uint256 id = shop.publish(d);
        buy(ruth, id);
        assertEq(cash.balanceOf(dev) + cash.balanceOf(june), d.price);
        assertEq(cash.balanceOf(june), d.share);
        assertEq(cash.balanceOf(address(shop)), 0);
    }

    function testFuzz_only_the_right_grid_signs(uint256 key) public {
        key = bound(key, 1, 2 ** 200);
        vm.assume(key != GRID);
        uint256 id = up();
        buy(ruth, id);
        (uint8 v, bytes32 r, bytes32 s) = signature(key, id, ruth);
        vm.expectRevert(FiftyAcross.GridNotFinished.selector);
        vm.prank(ruth);
        shop.sign(id, "Ruth", 0, v, r, s);
    }
}
