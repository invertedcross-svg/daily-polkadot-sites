// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The ERC20 face of CASH (pUSD, asset 50000413) on Asset Hub.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
}

/// The Usual: a bread club where each regular's standing order buys their usual every week.
///
/// A baker writes a bakery: a menu of up to six things with prices, how many spares of each she
/// sells a week, and a weekly schedule (the first pickup, how long pickup lasts, and how long
/// before pickup the week's orders close). Weeks open by themselves from that schedule.
///
/// A regular holds a usual: a standing order (what, every week or every other week, and a weekly
/// cap). Their allowance is a CASH approval to this contract, made in the same signature as
/// joining. At each week's cutoff `buyUsuals` runs the standing orders for that week: each one
/// that is due and not skipped buys its things with the regular's CASH, inside its cap, and leaves
/// a receipt (an event and a stored result). Anyone may run it: the baker, or any regular's own app.
///
/// What the club promises, whoever writes to it:
/// - a usual never pays more than its weekly cap, never twice for one week, never for a week it
///   skipped, never before that week's cutoff, and never after its holder leaves;
/// - only the holder can change, skip or leave their usual; only the baker can change the menu,
///   the spares, mark a week baked or call it off;
/// - spares can't be oversold;
/// - the week's money is held here until the baker marks the bake out of the oven and the pickup
///   window ends; if she calls the week off, or never marks it baked before pickup ends, every
///   payer takes their own money back (pull payments).
/// There is no owner or admin of the contract.
contract TheUsual {
    uint8 public constant MAX_ITEMS = 6;
    uint8 public constant MAX_QTY = 12; // of one thing in one order
    uint8 public constant MAX_RUN = 60; // standing orders run in one call
    uint64 public constant WEEK = 7 days;
    uint32 public constant MIN_CUTOFF = 5 minutes;
    uint8 public constant MAX_USUALS_EACH = 20; // standing orders one account can start
    uint16 public constant MAX_BUYERS = 200; // people buying spares in one week
    uint32 public constant MAX_CUTOFF = 6 days;
    uint32 public constant MAX_PICKUP = 12 hours;

    enum Result {
        None,
        Bought,
        OverCap,
        CouldNotPay
    }

    struct Bakery {
        address baker;
        bytes32 name;
        uint64 firstPickup; // unix seconds: week 0's pickup starts
        uint32 pickupLength; // seconds
        uint32 cutoffBefore; // seconds before pickup that a week's orders close
        uint8 itemCount;
        uint32 usualCount; // usuals ever started here
    }

    struct Item {
        bytes32 name;
        uint64 price; // CASH base units (6 decimals)
        uint16 spares; // sold to anyone each week, on top of the usuals
    }

    struct Week {
        bool cancelled;
        bool baked;
        bool paidOut;
        bool sparesSet; // the baker changed this week's spares
        uint16 bought; // usuals that bought this week
        uint256 held; // CASH held for this week
        uint256 refunded;
        uint16[6] spares;
        uint16[6] sparesSold;
    }

    /// One standing order as it stands for one week (the bake list's row).
    struct Line {
        uint32 id;
        address regular;
        uint8[6] qty;
        uint8 every;
        uint32 startWeek;
        uint64 weeklyCap;
        bool active;
        bool skipped;
        Result result;
        uint256 paid;
        bool handedOver;
    }

    /// One buyer's spares for one week.
    struct SpareLine {
        address buyer;
        uint8[6] qty;
        uint256 paid;
        bool handedOver;
    }

    struct Usual {
        address regular;
        uint32 bakery;
        uint8[6] qty;
        uint8 every; // 1 = every week, 2 = every other week
        uint32 startWeek; // the first week it's due
        uint64 weeklyCap; // CASH base units
        bool active;
    }

    ICash public immutable cash;
    uint32 public bakeryCount; // ids run 1..bakeryCount
    uint32 public usualCount; // ids run 1..usualCount

    mapping(uint32 => Bakery) internal bakeries;
    mapping(uint32 => Item[6]) internal menus;
    mapping(uint32 => mapping(uint32 => Week)) internal weeks; // bakery => week index
    mapping(uint32 => uint32[]) internal usualsAt; // bakery => usual ids
    mapping(address => uint32[]) internal usualsBy; // regular => usual ids
    mapping(uint32 => Usual) internal usuals;
    mapping(uint32 => mapping(uint32 => bool)) public skipped; // usual => week
    mapping(uint32 => mapping(uint32 => Result)) public results; // usual => week
    mapping(uint32 => mapping(uint32 => uint256)) public paidBy; // usual => week => CASH
    mapping(uint32 => mapping(uint32 => mapping(address => uint8[6]))) internal sparesBought; // bakery => week => buyer
    mapping(uint32 => mapping(uint32 => mapping(address => uint256))) public sparesPaid; // bakery => week => buyer
    mapping(uint32 => mapping(uint32 => mapping(address => bool))) public handedOver; // bakery => week => regular or buyer
    mapping(uint32 => mapping(uint32 => mapping(address => bool))) public refunded; // bakery => week => payer
    mapping(uint32 => mapping(uint32 => address[])) internal spareBuyers; // bakery => week, first purchase order

    event BakeryOpened(uint32 indexed bakery, address indexed baker, bytes32 name);
    event MenuChanged(uint32 indexed bakery, uint8 item, bytes32 name, uint64 price, uint16 spares);
    event SparesChanged(uint32 indexed bakery, uint32 indexed week);
    event UsualStarted(uint32 indexed usual, uint32 indexed bakery, address indexed regular, uint64 weeklyCap);
    event UsualChanged(uint32 indexed usual, uint64 weeklyCap);
    event UsualEnded(uint32 indexed usual);
    event Skipped(uint32 indexed usual, uint32 indexed week, bool skip);
    /// The receipt: a standing order acted for its holder.
    event Bought(uint32 indexed usual, uint32 indexed week, address indexed regular, uint256 amount);
    event NotBought(uint32 indexed usual, uint32 indexed week, address indexed regular, Result why);
    event SparesBought(uint32 indexed bakery, uint32 indexed week, address indexed buyer, uint256 amount);
    event Baked(uint32 indexed bakery, uint32 indexed week);
    event WeekCancelled(uint32 indexed bakery, uint32 indexed week);
    event HandedOver(uint32 indexed bakery, uint32 indexed week, address indexed who);
    event PaidOut(uint32 indexed bakery, uint32 indexed week, uint256 amount);
    event Refunded(uint32 indexed bakery, uint32 indexed week, address indexed who, uint256 amount);

    error NoBakery(); // no bakery with that number
    error NotBaker(); // only the bakery's baker can do that
    error BadMenu(); // one to six things, each with a name and a price, spares under 1000
    error BadTimes(); // orders must close 5 minutes to 6 days before pickup, pickup last up to 12 hours, and the first pickup be within five weeks
    error BadOrder(); // pick at least one thing, at most 12 of each, from the menu, every week or every other week
    error OverCap(); // that costs more than the weekly limit
    error NoUsual(); // no standing order with that number
    error NotYours(); // only the standing order's holder can do that
    error Ended(); // the standing order has ended
    error NotDue(); // the standing order isn't due that week
    error TooLate(); // that week's orders have closed
    error TooEarly(); // that week's orders haven't closed yet
    error NotYet(); // the pickup window hasn't ended
    error PastWeek(); // that week has passed
    error SoldOut(); // not enough spares left this week
    error WeekOff(); // the baker called that week off
    error AlreadyBaked(); // the week is already marked out of the oven
    error NotBaked(); // the week wasn't marked out of the oven
    error NothingToRefund(); // nothing of yours is held for that week, or it was already paid back
    error AlreadyPaidOut(); // the week's money was already collected
    error NoCash(); // the payment didn't arrive (allow CASH first)
    error TransferFailed(); // the CASH transfer failed

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ---------------------------------------------------------------- the bakery

    function openBakery(
        bytes32 name,
        bytes32[] calldata itemNames,
        uint64[] calldata prices,
        uint16[] calldata spares,
        uint64 firstPickup,
        uint32 pickupLength,
        uint32 cutoffBefore
    ) external returns (uint32 id) {
        uint256 n = itemNames.length;
        if (name == bytes32(0) || n == 0 || n > MAX_ITEMS || prices.length != n || spares.length != n) revert BadMenu();
        _checkTimes(firstPickup, pickupLength, cutoffBefore);
        id = ++bakeryCount;
        bakeries[id] = Bakery(msg.sender, name, firstPickup, pickupLength, cutoffBefore, uint8(n), 0);
        for (uint8 i = 0; i < n; i++) {
            _setItem(id, i, itemNames[i], prices[i], spares[i]);
        }
        emit BakeryOpened(id, msg.sender, name);
    }

    /// Changes a thing on the menu, or adds one at the end (item == itemCount). A new price takes
    /// effect at the next run of the standing orders; a usual whose cap it passes stops buying and
    /// says so.
    function setItem(uint32 bakery, uint8 item, bytes32 name, uint64 price, uint16 spares) external {
        Bakery storage b = _baker(bakery);
        if (item > b.itemCount || item >= MAX_ITEMS) revert BadMenu();
        if (item == b.itemCount) b.itemCount++;
        _setItem(bakery, item, name, price, spares);
    }

    /// This week's spares, instead of the menu's (before the week's pickup ends).
    function setSpares(uint32 bakery, uint32 week, uint16[] calldata spares) external {
        Bakery storage b = _baker(bakery);
        if (block.timestamp >= pickupEnd(bakery, week)) revert PastWeek();
        if (spares.length != b.itemCount) revert BadMenu();
        Week storage w = weeks[bakery][week];
        for (uint8 i = 0; i < spares.length; i++) {
            if (spares[i] > 999 || spares[i] < w.sparesSold[i]) revert BadMenu();
            w.spares[i] = spares[i];
        }
        w.sparesSet = true;
        emit SparesChanged(bakery, week);
    }

    // ---------------------------------------------------------------- the usual (standing order)

    /// Starts a standing order. The allowance itself is a CASH approval to this contract, sent in
    /// the same signature by the site; this call only records what to buy and the weekly cap.
    function join(uint32 bakery, uint8[] calldata qty, uint8 every, uint64 weeklyCap) external returns (uint32 id) {
        Bakery storage b = _bakery(bakery);
        uint8[6] memory q = _order(b, qty, every);
        if (_cost(bakery, q) > weeklyCap) revert OverCap();
        if (usualsBy[msg.sender].length >= MAX_USUALS_EACH) revert BadOrder();
        id = ++usualCount;
        b.usualCount++;
        usuals[id] = Usual(msg.sender, bakery, q, every, openWeek(bakery), weeklyCap, true);
        usualsAt[bakery].push(id);
        usualsBy[msg.sender].push(id);
        emit UsualStarted(id, bakery, msg.sender, weeklyCap);
    }

    /// Changes what a standing order buys, how often, or its cap. Takes effect from the week whose
    /// orders are open now.
    function change(uint32 id, uint8[] calldata qty, uint8 every, uint64 weeklyCap) external {
        Usual storage u = _mine(id);
        uint8[6] memory q = _order(bakeries[u.bakery], qty, every);
        if (_cost(u.bakery, q) > weeklyCap) revert OverCap();
        u.qty = q;
        if (u.every != every) u.startWeek = openWeek(u.bakery);
        u.every = every;
        u.weeklyCap = weeklyCap;
        emit UsualChanged(id, weeklyCap);
    }

    function leave(uint32 id) external {
        Usual storage u = _mine(id);
        u.active = false;
        emit UsualEnded(id);
    }

    function skip(uint32 id, uint32 week, bool on) external {
        Usual storage u = _mine(id);
        if (block.timestamp >= cutoff(u.bakery, week)) revert TooLate();
        if (!isDue(id, week)) revert NotDue();
        skipped[id][week] = on;
        emit Skipped(id, week, on);
    }

    // ---------------------------------------------------------------- the week

    /// Runs the given standing orders for a week, after its cutoff and before its pickup ends.
    /// Each due, unskipped one that hasn't run buys its things with its holder's CASH, inside its
    /// cap. One that is over its cap, or whose CASH or allowance falls short, buys nothing and
    /// leaves a result saying why; the others still run. Anyone may call it.
    function buyUsuals(uint32 bakery, uint32 week, uint32[] calldata ids) external {
        _bakery(bakery);
        if (block.timestamp < cutoff(bakery, week)) revert TooEarly();
        if (block.timestamp >= pickupEnd(bakery, week)) revert PastWeek();
        Week storage w = weeks[bakery][week];
        if (w.cancelled) revert WeekOff();
        if (ids.length > MAX_RUN) revert BadOrder();
        for (uint256 i = 0; i < ids.length; i++) {
            _buyOne(bakery, week, w, ids[i]);
        }
    }

    /// Buys spares for a week, paid now, until the week's pickup ends.
    function buySpares(uint32 bakery, uint32 week, uint8[] calldata qty) external {
        Bakery storage b = _bakery(bakery);
        if (block.timestamp >= pickupEnd(bakery, week)) revert PastWeek();
        Week storage w = weeks[bakery][week];
        if (w.cancelled) revert WeekOff();
        uint8[6] memory q = _order(b, qty, 1);
        uint256 cost = _cost(bakery, q);
        if (sparesPaid[bakery][week][msg.sender] == 0) {
            if (spareBuyers[bakery][week].length >= MAX_BUYERS) revert SoldOut();
            spareBuyers[bakery][week].push(msg.sender);
        }
        uint8[6] storage mine = sparesBought[bakery][week][msg.sender];
        for (uint8 i = 0; i < b.itemCount; i++) {
            if (q[i] == 0) continue;
            if (uint256(w.sparesSold[i]) + q[i] > sparesOf(bakery, week, i)) revert SoldOut();
            w.sparesSold[i] += q[i];
            mine[i] += q[i];
        }
        _pullFrom(msg.sender, cost);
        w.held += cost;
        sparesPaid[bakery][week][msg.sender] += cost;
        emit SparesBought(bakery, week, msg.sender, cost);
    }

    function markBaked(uint32 bakery, uint32 week) external {
        _baker(bakery);
        Week storage w = weeks[bakery][week];
        if (w.cancelled) revert WeekOff();
        if (w.baked) revert AlreadyBaked();
        if (block.timestamp < cutoff(bakery, week)) revert TooEarly();
        if (block.timestamp >= pickupEnd(bakery, week)) revert PastWeek();
        w.baked = true;
        emit Baked(bakery, week);
    }

    /// Calls a week off, before it's marked baked. Everything paid for it can be taken back.
    function cancelWeek(uint32 bakery, uint32 week) external {
        _baker(bakery);
        Week storage w = weeks[bakery][week];
        if (w.baked) revert AlreadyBaked();
        if (w.cancelled) revert WeekOff();
        if (block.timestamp >= pickupEnd(bakery, week)) revert PastWeek();
        w.cancelled = true;
        emit WeekCancelled(bakery, week);
    }

    /// Ticks people off the pickup list (a record; money doesn't depend on it).
    function handOver(uint32 bakery, uint32 week, address[] calldata who) external {
        _baker(bakery);
        if (who.length > MAX_RUN) revert BadOrder();
        for (uint256 i = 0; i < who.length; i++) {
            if (handedOver[bakery][week][who[i]]) continue;
            handedOver[bakery][week][who[i]] = true;
            emit HandedOver(bakery, week, who[i]);
        }
    }

    /// The baker collects a baked week's money once its pickup window has ended.
    function collect(uint32 bakery, uint32 week) external {
        Bakery storage b = _baker(bakery);
        Week storage w = weeks[bakery][week];
        if (!w.baked) revert NotBaked();
        if (block.timestamp < pickupEnd(bakery, week)) revert NotYet();
        if (w.paidOut) revert AlreadyPaidOut();
        w.paidOut = true;
        uint256 amount = w.held;
        emit PaidOut(bakery, week, amount);
        _send(b.baker, amount);
    }

    /// A payer takes back everything they paid for a week that was called off, or that the baker
    /// never marked baked before its pickup ended: their standing orders' payments and their spares.
    function refund(uint32 bakery, uint32 week) external {
        _bakery(bakery);
        Week storage w = weeks[bakery][week];
        bool off = w.cancelled || (!w.baked && block.timestamp >= pickupEnd(bakery, week));
        if (!off) revert NotYet();
        if (refunded[bakery][week][msg.sender]) revert NothingToRefund();
        uint256 amount = sparesPaid[bakery][week][msg.sender];
        uint32[] storage mine = usualsBy[msg.sender];
        for (uint256 i = 0; i < mine.length; i++) {
            if (usuals[mine[i]].bakery == bakery) amount += paidBy[mine[i]][week];
        }
        if (amount == 0) revert NothingToRefund();
        refunded[bakery][week][msg.sender] = true;
        w.refunded += amount;
        emit Refunded(bakery, week, msg.sender, amount);
        _send(msg.sender, amount);
    }

    // ---------------------------------------------------------------- views

    function pickupStart(uint32 bakery, uint32 week) public view returns (uint64) {
        return bakeries[bakery].firstPickup + uint64(week) * WEEK;
    }

    function pickupEnd(uint32 bakery, uint32 week) public view returns (uint64) {
        return pickupStart(bakery, week) + bakeries[bakery].pickupLength;
    }

    function cutoff(uint32 bakery, uint32 week) public view returns (uint64) {
        return pickupStart(bakery, week) - bakeries[bakery].cutoffBefore;
    }

    /// The first week whose orders are still open.
    function openWeek(uint32 bakery) public view returns (uint32) {
        Bakery storage b = bakeries[bakery];
        uint64 first = b.firstPickup - b.cutoffBefore;
        if (block.timestamp < first) return 0;
        return uint32((block.timestamp - first) / WEEK) + 1;
    }

    function isDue(uint32 id, uint32 week) public view returns (bool) {
        Usual storage u = usuals[id];
        if (u.regular == address(0) || week < u.startWeek) return false;
        return (week - u.startWeek) % u.every == 0;
    }

    function sparesOf(uint32 bakery, uint32 week, uint8 item) public view returns (uint16) {
        Week storage w = weeks[bakery][week];
        return w.sparesSet ? w.spares[item] : menus[bakery][item].spares;
    }

    function getBakery(uint32 id) external view returns (Bakery memory) {
        return bakeries[id];
    }

    function getMenu(uint32 id) external view returns (Item[] memory items) {
        uint8 n = bakeries[id].itemCount;
        items = new Item[](n);
        for (uint8 i = 0; i < n; i++) items[i] = menus[id][i];
    }

    function getWeek(uint32 bakery, uint32 week) external view returns (Week memory w) {
        w = weeks[bakery][week];
        for (uint8 i = 0; i < MAX_ITEMS; i++) w.spares[i] = sparesOf(bakery, week, i);
    }

    function getUsual(uint32 id) external view returns (Usual memory) {
        return usuals[id];
    }

    function getSparesBought(uint32 bakery, uint32 week, address who) external view returns (uint8[6] memory) {
        return sparesBought[bakery][week][who];
    }

    function usualsOf(address regular) external view returns (uint32[] memory) {
        return usualsBy[regular];
    }

    /// A page of a bakery's standing orders, for its bake list.
    function usualsAtBakery(uint32 bakery, uint256 start, uint256 count) external view returns (uint32[] memory ids) {
        uint32[] storage all = usualsAt[bakery];
        if (start >= all.length) return new uint32[](0);
        uint256 end = start + count > all.length ? all.length : start + count;
        ids = new uint32[](end - start);
        for (uint256 i = start; i < end; i++) ids[i - start] = all[i];
    }

    /// A page of a bakery's standing orders as they stand for one week: the bake list's rows.
    function weekLines(uint32 bakery, uint32 week, uint256 start, uint256 count) external view returns (Line[] memory lines) {
        uint32[] storage all = usualsAt[bakery];
        if (start >= all.length) return new Line[](0);
        uint256 end = start + count > all.length ? all.length : start + count;
        lines = new Line[](end - start);
        for (uint256 i = start; i < end; i++) lines[i - start] = _line(bakery, week, all[i]);
    }

    /// Everyone who bought spares for a week, with what they bought.
    function spareLines(uint32 bakery, uint32 week) external view returns (SpareLine[] memory lines) {
        address[] storage buyers = spareBuyers[bakery][week];
        lines = new SpareLine[](buyers.length);
        for (uint256 i = 0; i < buyers.length; i++) {
            address b = buyers[i];
            lines[i] = SpareLine(b, sparesBought[bakery][week][b], sparesPaid[bakery][week][b], handedOver[bakery][week][b]);
        }
    }

    /// What a standing order costs now, at today's prices.
    function costOf(uint32 id) external view returns (uint256) {
        return _cost(usuals[id].bakery, usuals[id].qty);
    }

    // ---------------------------------------------------------------- internals

    function _line(uint32 bakery, uint32 week, uint32 id) internal view returns (Line memory l) {
        Usual storage u = usuals[id];
        l.id = id;
        l.regular = u.regular;
        l.qty = u.qty;
        l.every = u.every;
        l.startWeek = u.startWeek;
        l.weeklyCap = u.weeklyCap;
        l.active = u.active;
        l.skipped = skipped[id][week];
        l.result = results[id][week];
        l.paid = paidBy[id][week];
        l.handedOver = handedOver[bakery][week][u.regular];
    }

    function _buyOne(uint32 bakery, uint32 week, Week storage w, uint32 id) internal {
        Usual storage u = usuals[id];
        if (u.bakery != bakery || !u.active || !isDue(id, week) || skipped[id][week]) return;
        if (results[id][week] == Result.Bought) return;
        uint256 cost = _cost(bakery, u.qty);
        if (cost > u.weeklyCap) {
            results[id][week] = Result.OverCap;
            emit NotBought(id, week, u.regular, Result.OverCap);
            return;
        }
        if (!_tryPull(u.regular, cost)) {
            results[id][week] = Result.CouldNotPay;
            emit NotBought(id, week, u.regular, Result.CouldNotPay);
            return;
        }
        results[id][week] = Result.Bought;
        paidBy[id][week] = cost;
        w.held += cost;
        w.bought++;
        emit Bought(id, week, u.regular, cost);
    }

    function _setItem(uint32 bakery, uint8 i, bytes32 name, uint64 price, uint16 spares) internal {
        if (name == bytes32(0) || price == 0 || spares > 999) revert BadMenu();
        menus[bakery][i] = Item(name, price, spares);
        emit MenuChanged(bakery, i, name, price, spares);
    }

    function _checkTimes(uint64 firstPickup, uint32 pickupLength, uint32 cutoffBefore) internal view {
        if (pickupLength == 0 || pickupLength > MAX_PICKUP) revert BadTimes();
        if (cutoffBefore < MIN_CUTOFF || cutoffBefore > MAX_CUTOFF) revert BadTimes();
        if (firstPickup <= block.timestamp + cutoffBefore || firstPickup > block.timestamp + 5 * WEEK) revert BadTimes();
    }

    function _order(Bakery storage b, uint8[] calldata qty, uint8 every) internal view returns (uint8[6] memory q) {
        if (qty.length == 0 || qty.length > b.itemCount || (every != 1 && every != 2)) revert BadOrder();
        uint256 total;
        for (uint8 i = 0; i < qty.length; i++) {
            if (qty[i] > MAX_QTY) revert BadOrder();
            q[i] = qty[i];
            total += qty[i];
        }
        if (total == 0) revert BadOrder();
    }

    function _cost(uint32 bakery, uint8[6] memory q) internal view returns (uint256 total) {
        for (uint8 i = 0; i < MAX_ITEMS; i++) {
            if (q[i] > 0) total += uint256(q[i]) * menus[bakery][i].price;
        }
    }

    function _bakery(uint32 id) internal view returns (Bakery storage b) {
        b = bakeries[id];
        if (b.baker == address(0)) revert NoBakery();
    }

    function _baker(uint32 id) internal view returns (Bakery storage b) {
        b = _bakery(id);
        if (b.baker != msg.sender) revert NotBaker();
    }

    function _mine(uint32 id) internal view returns (Usual storage u) {
        u = usuals[id];
        if (u.regular == address(0)) revert NoUsual();
        if (u.regular != msg.sender) revert NotYours();
        if (!u.active) revert Ended();
    }

    /// Pulls `value` from `from`; reverts if it didn't arrive.
    function _pullFrom(address from, uint256 value) internal {
        if (!_tryPull(from, value)) revert NoCash();
    }

    /// Pulls `value` from `from`, answering whether it arrived in full. A token that reverts,
    /// answers false or moves less than it says counts as not paid; the balance decides.
    function _tryPull(address from, uint256 value) internal returns (bool) {
        if (value == 0) return true;
        uint256 before = cash.balanceOf(address(this));
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transferFrom.selector, from, address(this), value));
        if (!ok || (out.length >= 32 && !abi.decode(out, (bool)))) return false;
        return cash.balanceOf(address(this)) == before + value;
    }

    function _send(address to, uint256 value) internal {
        (bool ok, bytes memory out) = address(cash).call(abi.encodeWithSelector(ICash.transfer.selector, to, value));
        if (!ok || out.length < 32 || !abi.decode(out, (bool))) revert TransferFailed();
    }
}
