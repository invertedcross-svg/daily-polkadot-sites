// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// One falling price for the last bunches on a market stall, and one last price for everybody.
//
// Who can call what, and what it changes:
// - open: anyone. Starts a sale of their own. Its terms never change after that.
// - yes: anyone but the grower, once per sale, while it runs. Pays the price of this moment, takes a bunch.
// - soldByHand: the grower, while it runs. Takes bunches sold for coins off the count.
// - collect: a buyer, once the price has stopped. Pays the grower the last price, returns the rest.
// - nobodyThere: a buyer, between the stop and the end of collecting. Full refund; that account can
//   never say yes at that grower's stall again. Refused while others are collecting: somebody who got
//   their flowers in the last 15 minutes is the sign that the stall is there.
// - callOff: the grower, until the first bunch is collected. Everybody gets everything back.
// - settle: anyone. After a call-off it pays refunds. After collecting has ended it pays what is left:
//   the last price to the grower, the difference to each buyer. A few claims at a time.
// - withdraw: anyone, for CASH that could not be delivered to them.
//
// The price is not stored: it is worked out from the clock, so nobody has to press anything to make
// it fall, and nobody can hold it up. No owner, no fee.

interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract LastBunch {
    enum Claim { Waiting, Collected, Returned }

    struct Terms {
        string stall;
        string place;
        string what;
        uint16 count;
        uint64 from;
        uint64 floor;
        uint64 step;
        uint32 every;
        uint40 closesAt;
        uint40 collectBy;
    }

    struct Sale {
        address grower;
        uint40 openedAt;
        uint40 stoppedAt;
        uint40 handedAt;
        uint16 byHand;
        uint16 settled;
        uint16 collected;
        bool off;
        uint64 lastPrice;
        Terms terms;
    }

    struct Yes {
        address who;
        uint64 paid;
        uint40 at;
        Claim state;
        string name;
    }

    uint256 public constant MOST_BUNCHES = 60;
    uint256 public constant LONGEST = 12 hours;
    /// How long one hand-over counts as the sign that the grower is at the stall.
    uint256 public constant THERE = 15 minutes;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;

    uint256 public saleCount;
    mapping(uint256 => Sale) private _sales;
    mapping(uint256 => Yes[]) private _yeses;
    /// Position in the list plus one, so 0 means "has not said yes".
    mapping(uint256 => mapping(address => uint256)) private _place;
    mapping(address => uint256[]) private _opened;
    mapping(address => uint256[]) private _said;
    /// grower => buyer => took the money back because nobody was at the stall.
    mapping(address => mapping(address => bool)) public parted;
    /// How often that happened to a grower.
    mapping(address => uint256) public nobodyCount;
    /// CASH that could not be delivered, waiting for its owner.
    mapping(address => uint256) public owed;

    event Opened(uint256 indexed id, address indexed grower, uint16 count, uint64 from, uint64 floor);
    event SaidYes(uint256 indexed id, address indexed who, uint64 price, uint16 left);
    event SoldByHand(uint256 indexed id, uint16 bunches, uint16 left);
    event Stopped(uint256 indexed id, uint64 lastPrice);
    event Collected(uint256 indexed id, address indexed who, uint64 lastPrice, uint64 back);
    event NobodyThere(uint256 indexed id, address indexed who, uint64 back);
    event CalledOff(uint256 indexed id);
    event Settled(uint256 indexed id, uint16 upTo);

    error BadWords();
    error BadCount();
    error BadPrice();
    error BadTimes();
    error NoSale();
    error NotYours();
    error OwnStall();
    error NotRunning();
    error StillFalling();
    error OneEach();
    error Parted();
    error PriceMoved(uint64 price);
    error NotThatMany();
    error NoYes();
    error AlreadyDone();
    error TooLate();
    error TooEarly();
    error SomebodyThere(uint40 handedAt);
    error NothingToSettle();
    error NoCash();
    error NothingOwed();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ------------------------------------------------------------ the grower

    function open(Terms calldata t) external returns (uint256 id) {
        if (!_fits(t.stall, 40) || !_fits(t.place, 48) || !_fits(t.what, 60)) revert BadWords();
        if (t.count == 0 || t.count > MOST_BUNCHES) revert BadCount();
        if (t.floor == 0 || t.from < t.floor || t.step == 0) revert BadPrice();
        if (t.every < 60 || t.closesAt <= block.timestamp || t.closesAt > block.timestamp + LONGEST) revert BadTimes();
        if (t.collectBy < t.closesAt || t.collectBy > uint256(t.closesAt) + LONGEST) revert BadTimes();
        id = ++saleCount;
        Sale storage s = _sales[id];
        s.grower = msg.sender;
        s.openedAt = uint40(block.timestamp);
        s.terms = t;
        _opened[msg.sender].push(id);
        emit Opened(id, msg.sender, t.count, t.from, t.floor);
    }

    function soldByHand(uint256 id, uint16 bunches) external {
        Sale storage s = _mine(id);
        if (!_running(s)) revert NotRunning();
        uint16 left = _left(id, s);
        if (bunches == 0 || bunches > left) revert NotThatMany();
        s.byHand += bunches;
        left -= bunches;
        emit SoldByHand(id, bunches, left);
        if (left == 0) _stop(id, s);
    }

    function callOff(uint256 id) external {
        Sale storage s = _mine(id);
        if (s.off || s.collected > 0) revert AlreadyDone();
        if (block.timestamp > s.terms.collectBy) revert TooLate();
        s.off = true;
        emit CalledOff(id);
    }

    // ------------------------------------------------------------ a buyer

    /// Takes a bunch at the price of this moment, which must not be more than `most`.
    function yes(uint256 id, uint64 most, string calldata name) external {
        Sale storage s = _known(id);
        if (!_running(s)) revert NotRunning();
        if (msg.sender == s.grower) revert OwnStall();
        if (_place[id][msg.sender] != 0) revert OneEach();
        if (parted[s.grower][msg.sender]) revert Parted();
        if (!_fits(name, 24)) revert BadWords();
        uint64 price = _priceAt(s, block.timestamp);
        if (price > most) revert PriceMoved(price);
        _yeses[id].push(Yes(msg.sender, price, uint40(block.timestamp), Claim.Waiting, name));
        _place[id][msg.sender] = _yeses[id].length;
        _said[msg.sender].push(id);
        uint16 left = _left(id, s);
        emit SaidYes(id, msg.sender, price, left);
        if (left == 0) _stop(id, s);
        _pull(price);
    }

    function collect(uint256 id) external {
        (Sale storage s, Yes storage y) = _waiting(id);
        uint64 last = _lastPrice(s);
        y.state = Claim.Collected;
        s.collected += 1;
        s.handedAt = uint40(block.timestamp);
        emit Collected(id, msg.sender, last, y.paid - last);
        _pay(s.grower, last);
        _pay(msg.sender, y.paid - last);
    }

    function nobodyThere(uint256 id) external {
        (Sale storage s, Yes storage y) = _waiting(id);
        if (block.timestamp > s.terms.collectBy) revert TooLate();
        if (block.timestamp < s.handedAt + THERE) revert SomebodyThere(s.handedAt);
        y.state = Claim.Returned;
        parted[s.grower][msg.sender] = true;
        nobodyCount[s.grower] += 1;
        emit NobodyThere(id, msg.sender, y.paid);
        _pay(msg.sender, y.paid);
    }

    // ------------------------------------------------------------ anyone

    /// Works through up to `most` claims, oldest first.
    function settle(uint256 id, uint16 most) external {
        Sale storage s = _known(id);
        Yes[] storage list = _yeses[id];
        if (!s.off && block.timestamp <= s.terms.collectBy) revert TooEarly();
        uint256 i = s.settled;
        uint256 end = i + most > list.length ? list.length : i + most;
        if (i >= end) revert NothingToSettle();
        s.settled = uint16(end);
        uint64 last = s.off ? 0 : _lastPrice(s);
        uint256 forGrower = 0;
        for (; i < end; i++) {
            Yes storage y = list[i];
            if (y.state != Claim.Waiting) continue;
            y.state = s.off ? Claim.Returned : Claim.Collected;
            forGrower += last;
            _pay(y.who, y.paid - last);
        }
        _pay(s.grower, forGrower);
        emit Settled(id, uint16(end));
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert TransferFailed();
    }

    // ------------------------------------------------------------ views

    struct SaleView {
        uint256 id;
        address grower;
        string stall;
        string place;
        string what;
        uint16 count;
        uint16 left;
        uint16 yeses;
        uint16 byHand;
        uint16 collected;
        uint16 settled;
        uint64 from;
        uint64 floor;
        uint64 step;
        uint32 every;
        uint40 openedAt;
        uint40 closesAt;
        uint40 collectBy;
        uint40 stoppedAt;
        uint40 handedAt;
        uint64 lastPrice;
        bool off;
    }

    function sale(uint256 id) public view returns (SaleView memory v) {
        Sale storage s = _known(id);
        Terms storage t = s.terms;
        v.id = id;
        v.grower = s.grower;
        v.stall = t.stall;
        v.place = t.place;
        v.what = t.what;
        v.count = t.count;
        v.left = _left(id, s);
        v.yeses = uint16(_yeses[id].length);
        v.byHand = s.byHand;
        v.collected = s.collected;
        v.settled = s.settled;
        v.from = t.from;
        v.floor = t.floor;
        v.step = t.step;
        v.every = t.every;
        v.openedAt = s.openedAt;
        v.closesAt = t.closesAt;
        v.collectBy = t.collectBy;
        v.stoppedAt = s.stoppedAt;
        v.handedAt = s.handedAt;
        v.lastPrice = s.lastPrice;
        v.off = s.off;
    }

    /// The price a yes would pay now, and whether the sale still runs.
    function priceNow(uint256 id) external view returns (uint64 price, bool running) {
        Sale storage s = _known(id);
        running = _running(s);
        price = running ? _priceAt(s, block.timestamp) : _lastPrice(s);
    }

    /// Everyone who said yes, oldest first.
    function yeses(uint256 id, uint256 from, uint256 max) external view returns (Yes[] memory out) {
        Yes[] storage list = _yeses[id];
        uint256 n = from >= list.length ? 0 : list.length - from;
        if (n > max) n = max;
        out = new Yes[](n);
        for (uint256 i = 0; i < n; i++) out[i] = list[from + i];
    }

    /// One buyer's place in the list, from 1. 0 when they have not said yes.
    function placeOf(uint256 id, address who) external view returns (uint256) {
        return _place[id][who];
    }

    /// Sales a grower opened, newest first.
    function openedBy(address grower, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_opened[grower], skip, max);
    }

    /// Sales an account said yes in, newest first.
    function saidYesIn(address who, uint256 skip, uint256 max) external view returns (uint256[] memory) {
        return _newest(_said[who], skip, max);
    }

    // ------------------------------------------------------------ inside

    function _known(uint256 id) private view returns (Sale storage s) {
        s = _sales[id];
        if (s.grower == address(0)) revert NoSale();
    }

    function _mine(uint256 id) private view returns (Sale storage s) {
        s = _known(id);
        if (s.grower != msg.sender) revert NotYours();
    }

    /// The caller's own claim, once the price has stopped and while nothing has been done with it.
    function _waiting(uint256 id) private view returns (Sale storage s, Yes storage y) {
        s = _known(id);
        uint256 place = _place[id][msg.sender];
        if (place == 0) revert NoYes();
        y = _yeses[id][place - 1];
        if (s.off || y.state != Claim.Waiting) revert AlreadyDone();
        if (_running(s)) revert StillFalling();
    }

    function _running(Sale storage s) private view returns (bool) {
        return !s.off && s.stoppedAt == 0 && block.timestamp < s.terms.closesAt;
    }

    function _left(uint256 id, Sale storage s) private view returns (uint16) {
        return s.terms.count - s.byHand - uint16(_yeses[id].length);
    }

    /// Starts at `from`, loses `step` every `every` seconds, and never goes under `floor`.
    function _priceAt(Sale storage s, uint256 at) private view returns (uint64) {
        Terms storage t = s.terms;
        uint256 drop = ((at - s.openedAt) / t.every) * t.step;
        return drop >= t.from - t.floor ? t.floor : t.from - uint64(drop);
    }

    /// What everybody pays: where the last bunch stopped it, or where the clock was when it closed.
    function _lastPrice(Sale storage s) private view returns (uint64) {
        return s.stoppedAt != 0 ? s.lastPrice : _priceAt(s, s.terms.closesAt - 1);
    }

    function _stop(uint256 id, Sale storage s) private {
        s.stoppedAt = uint40(block.timestamp);
        s.lastPrice = _priceAt(s, block.timestamp);
        emit Stopped(id, s.lastPrice);
    }

    function _fits(string calldata text, uint256 max) private pure returns (bool) {
        return bytes(text).length > 0 && bytes(text).length <= max;
    }

    function _newest(uint256[] storage list, uint256 skip, uint256 max) private view returns (uint256[] memory out) {
        uint256 n = skip >= list.length ? 0 : list.length - skip;
        if (n > max) n = max;
        out = new uint256[](n);
        for (uint256 i = 0; i < n; i++) out[i] = list[list.length - 1 - skip - i];
    }

    function _pull(uint256 amount) private {
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
    }

    /// One account that can't receive must not hold up the others, so its CASH waits here instead.
    function _pay(address to, uint256 amount) private {
        if (amount == 0) return;
        if (!_call(abi.encodeCall(ICash.transfer, (to, amount)))) owed[to] += amount;
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory out) = address(cash).call(data);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
