// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Best Offer: one thing for sale, one shut offer from each person who wants it, all opened together.
// Everyone puts in the same sum, so the money shows nothing. The amount is locked to a public clock's
// number for the closing second, and its fingerprint is kept here, so nobody can read it early and
// nobody can change it late.
//
// Who can call what:
//   list       anyone. Puts one thing up: the lowest price, the sum everyone puts in, when it opens
//              and when it has to be collected. None of it can change afterwards.
//   offer      anyone but the seller, before it opens. The first one puts the sum in. A second one
//              from the same person replaces the first and moves no money.
//   takeBack   whoever made an offer, before it opens. Their sum comes back.
//   callOff    the seller, before it opens. Everyone's sum goes back.
//   open       anyone, after it opens. Shows offers that fit their fingerprints. When the last one is
//              open, the sale settles in the same call.
//   settle     anyone, twelve hours after it opens, when some offer still won't open. It cannot win,
//              and it costs its maker a tenth of the sum, unless no offer opened at all.
//   payBack    anyone. Sends the next sums back when there were too many for one call.
//   gotIt      the buyer. Pays the seller the price.
//   noShow     the seller, once the collecting day has passed. Says the buyer never came.
//   object     the buyer, once the collecting day has passed. Says it was never handed over, and the
//              price comes back.
//   finish     anyone. Two days after noShow with no word from the buyer, a tenth of the sum (never
//              more than the price) is the seller's and the rest goes back. Two days after the
//              collecting day with no word from anyone, all of it goes back.
//   withdraw   anyone, their own money, if a payment to them could not be delivered.
// There is no owner. Nobody can stop it, change it, or take from it any other way.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract BestOffer {
    enum State {
        None,
        Selling,
        Sold,
        Missed,
        Done,
        Unsold,
        CalledOff
    }

    enum Mark {
        None,
        Shut,
        Open
    }

    struct Lot {
        address seller;
        uint64 opensAt;
        State state;
        address buyer;
        uint64 collectBy;
        /// The lowest price, and the sum everyone puts in. An offer is anywhere between the two.
        uint128 floor;
        uint128 hold;
        uint128 price;
        /// What the seller got in the end.
        uint128 paid;
        uint64 listedAt;
        /// When the seller said that the buyer never came.
        uint64 missedAt;
        /// How many offers have opened, and how many have been paid back.
        uint32 shown;
        uint32 paidTo;
        /// The best open offer, counted from 1.
        uint32 best;
        /// The fingerprint of the poster: the words, the place, the photo.
        bytes32 poster;
        string name;
    }

    struct Offer {
        address who;
        uint64 at;
        Mark mark;
        uint128 amount;
        bytes32 commit;
        /// The amount, its salt and a name, locked to the closing second. Only phones read this.
        bytes shut;
    }

    uint256 public constant MOST_OFFERS = 40;
    uint256 public constant SHUT_BYTES = 152;
    uint256 public constant AT_ONCE = 10;
    uint64 public constant LONGEST = 7 days;
    uint64 public constant SOONEST = 1 days;
    uint64 public constant COLLECT = 5 days;
    /// How long a shut offer has to open before the sale goes on without it.
    uint64 public constant WAIT = 12 hours;
    /// How long the other side has to answer at pickup.
    uint64 public constant ANSWER = 2 days;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;
    uint256 public count;
    /// Payments that could not be delivered, waiting for their owner.
    mapping(address => uint256) public owed;
    mapping(uint256 => Lot) private lots;
    mapping(uint256 => Offer[]) private offers;
    /// Where a person's offer is, counted from 1. 0 when they have none.
    mapping(uint256 => mapping(address => uint256)) public placeOf;
    mapping(address => uint256[]) private selling;
    mapping(address => uint256[]) private wanting;
    mapping(uint256 => mapping(address => bool)) private wanted;

    event Listed(uint256 indexed id, address indexed seller, uint64 opensAt);
    event Offered(uint256 indexed id, address indexed who, uint256 standing);
    event TakenBack(uint256 indexed id, address indexed who);
    event CalledOff(uint256 indexed id);
    event Opened(uint256 indexed id, address indexed who, uint256 amount);
    event Sold(uint256 indexed id, address indexed buyer, uint256 price);
    event Unsold(uint256 indexed id);
    event Missed(uint256 indexed id);
    /// `toSeller` of the price went to the seller, the rest back to the buyer.
    event Finished(uint256 indexed id, uint256 toSeller, uint256 toBuyer);
    event Withdrawn(address indexed who, uint256 amount);

    error NoName();
    error BadPrice();
    error BadTime();
    error NoLot();
    error NotYours();
    error OwnThing();
    error TooLate();
    error TooEarly(uint256 opensAt);
    error Full();
    error BadSeal();
    error NoOffer();
    error NothingLeft();
    error StillShut(uint256 until);
    error AlreadyOver();
    error NothingOwed();
    error NoCash();

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ------------------------------------------------------------ before it opens

    function list(string calldata name, bytes32 poster, uint128 floor, uint128 hold, uint64 opensAt, uint64 collectBy) external returns (uint256 id) {
        if (bytes(name).length == 0 || bytes(name).length > 60) revert NoName();
        if (floor == 0 || hold < floor) revert BadPrice();
        if (opensAt <= block.timestamp || opensAt > block.timestamp + LONGEST) revert BadTime();
        if (collectBy < opensAt + SOONEST || collectBy > opensAt + COLLECT) revert BadTime();
        id = ++count;
        Lot storage l = lots[id];
        l.seller = msg.sender;
        l.name = name;
        l.poster = poster;
        l.floor = floor;
        l.hold = hold;
        l.opensAt = opensAt;
        l.collectBy = collectBy;
        l.listedAt = uint64(block.timestamp);
        l.state = State.Selling;
        selling[msg.sender].push(id);
        emit Listed(id, msg.sender, opensAt);
    }

    /// `commit` is keccak256(abi.encode(id, who, amount, salt)).
    function offer(uint256 id, bytes32 commit, bytes calldata shut) external {
        Lot storage l = _selling(id);
        if (msg.sender == l.seller) revert OwnThing();
        if (commit == 0 || shut.length != SHUT_BYTES) revert BadSeal();
        uint256 place = placeOf[id][msg.sender];
        bool first = place == 0;
        if (first) {
            if (offers[id].length == MOST_OFFERS) revert Full();
            offers[id].push();
            place = offers[id].length;
            placeOf[id][msg.sender] = place;
            if (!wanted[id][msg.sender]) {
                wanted[id][msg.sender] = true;
                wanting[msg.sender].push(id);
            }
        }
        Offer storage o = offers[id][place - 1];
        o.who = msg.sender;
        o.at = uint64(block.timestamp);
        o.mark = Mark.Shut;
        o.commit = commit;
        o.shut = shut;
        if (first) _pull(l.hold);
        emit Offered(id, msg.sender, offers[id].length);
    }

    function takeBack(uint256 id) external {
        Lot storage l = _selling(id);
        uint256 place = placeOf[id][msg.sender];
        if (place == 0) revert NoOffer();
        // The last offer moves into the gap, so taking back never uses up a place.
        Offer[] storage all = offers[id];
        if (place != all.length) {
            all[place - 1] = all[all.length - 1];
            placeOf[id][all[place - 1].who] = place;
        }
        all.pop();
        placeOf[id][msg.sender] = 0;
        emit TakenBack(id, msg.sender);
        _give(msg.sender, l.hold);
    }

    function callOff(uint256 id) external {
        Lot storage l = _selling(id);
        if (msg.sender != l.seller) revert NotYours();
        l.state = State.CalledOff;
        emit CalledOff(id);
        _payBack(id, l);
    }

    // ------------------------------------------------------------ opening

    /// Offers that don't fit their fingerprint, or are out of bounds, stay shut. Nothing else fails,
    /// so one bad offer can't hold up the others.
    function open(uint256 id, uint256[] calldata places, uint128[] calldata amounts, bytes32[] calldata salts) external {
        Lot storage l = lots[id];
        if (l.state == State.None) revert NoLot();
        if (l.state != State.Selling) revert AlreadyOver();
        if (block.timestamp < l.opensAt) revert TooEarly(l.opensAt);
        for (uint256 i = 0; i < places.length; i++) _show(id, l, places[i], amounts[i], salts[i]);
        if (l.shown > 0 && l.shown == offers[id].length) _settle(id, l);
    }

    function settle(uint256 id) external {
        Lot storage l = lots[id];
        if (l.state == State.None) revert NoLot();
        if (l.state != State.Selling) revert AlreadyOver();
        if (block.timestamp < l.opensAt) revert TooEarly(l.opensAt);
        if (offers[id].length > 0 && block.timestamp < l.opensAt + WAIT) revert StillShut(l.opensAt + WAIT);
        _settle(id, l);
    }

    function payBack(uint256 id) external {
        Lot storage l = lots[id];
        if (l.state == State.None) revert NoLot();
        if (l.state == State.Selling || l.paidTo == offers[id].length) revert NothingLeft();
        _payBack(id, l);
    }

    // ------------------------------------------------------------ pickup

    function gotIt(uint256 id) external {
        Lot storage l = _waiting(id);
        if (msg.sender != l.buyer) revert NotYours();
        _finish(id, l, l.price);
    }

    function noShow(uint256 id) external {
        Lot storage l = _waiting(id);
        if (msg.sender != l.seller) revert NotYours();
        if (l.state == State.Missed) revert AlreadyOver();
        if (block.timestamp < l.collectBy) revert TooEarly(l.collectBy);
        if (block.timestamp >= l.collectBy + ANSWER) revert TooLate();
        l.state = State.Missed;
        l.missedAt = uint64(block.timestamp);
        emit Missed(id);
    }

    function object(uint256 id) external {
        Lot storage l = _waiting(id);
        if (msg.sender != l.buyer) revert NotYours();
        if (block.timestamp < l.collectBy) revert TooEarly(l.collectBy);
        if (l.state == State.Missed && block.timestamp >= l.missedAt + ANSWER) revert TooLate();
        _finish(id, l, 0);
    }

    function finish(uint256 id) external {
        Lot storage l = _waiting(id);
        bool missed = l.state == State.Missed;
        uint256 due = (missed ? l.missedAt : l.collectBy) + ANSWER;
        if (block.timestamp < due) revert TooEarly(due);
        uint128 tenth = l.hold / 10;
        _finish(id, l, missed ? (tenth < l.price ? tenth : l.price) : 0);
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert NoCash();
        emit Withdrawn(msg.sender, amount);
    }

    // ------------------------------------------------------------ views

    function lot(uint256 id) external view returns (Lot memory) {
        if (lots[id].state == State.None) revert NoLot();
        return lots[id];
    }

    /// Every offer standing for one thing.
    function offersFor(uint256 id) external view returns (Offer[] memory) {
        return offers[id];
    }

    /// What a person has put up, newest first, `skip` of them passed over.
    function lotsOf(address who, uint256 skip, uint256 most) external view returns (uint256[] memory ids, Lot[] memory list_) {
        return _page(selling[who], skip, most);
    }

    /// What a person has made an offer for, newest first.
    function offersOf(address who, uint256 skip, uint256 most) external view returns (uint256[] memory ids, Lot[] memory list_) {
        return _page(wanting[who], skip, most);
    }

    // ------------------------------------------------------------ inside

    function _page(uint256[] storage all, uint256 skip, uint256 most) private view returns (uint256[] memory ids, Lot[] memory list_) {
        uint256 n = skip >= all.length ? 0 : all.length - skip;
        if (n > most) n = most;
        ids = new uint256[](n);
        list_ = new Lot[](n);
        for (uint256 i = 0; i < n; i++) {
            ids[i] = all[all.length - 1 - skip - i];
            list_[i] = lots[ids[i]];
        }
    }

    function _selling(uint256 id) private view returns (Lot storage l) {
        l = lots[id];
        if (l.state == State.None) revert NoLot();
        if (l.state != State.Selling) revert AlreadyOver();
        if (block.timestamp >= l.opensAt) revert TooLate();
    }

    function _waiting(uint256 id) private view returns (Lot storage l) {
        l = lots[id];
        if (l.state == State.None) revert NoLot();
        if (l.state != State.Sold && l.state != State.Missed) revert AlreadyOver();
    }

    function _show(uint256 id, Lot storage l, uint256 place, uint128 amount, bytes32 salt) private {
        if (place == 0 || place > offers[id].length || amount < l.floor || amount > l.hold) return;
        Offer storage o = offers[id][place - 1];
        if (o.mark != Mark.Shut || keccak256(abi.encode(id, o.who, amount, salt)) != o.commit) return;
        o.mark = Mark.Open;
        o.amount = amount;
        l.shown++;
        emit Opened(id, o.who, amount);
        if (l.best != 0) {
            Offer storage b = offers[id][l.best - 1];
            // The same sum twice: whoever came first.
            if (amount < b.amount || (amount == b.amount && (o.at > b.at || (o.at == b.at && place > l.best)))) return;
        }
        l.best = uint32(place);
    }

    /// The outcome is written before any CASH moves.
    function _settle(uint256 id, Lot storage l) private {
        if (l.best == 0) {
            l.state = State.Unsold;
            emit Unsold(id);
        } else {
            Offer storage b = offers[id][l.best - 1];
            l.state = State.Sold;
            l.buyer = b.who;
            l.price = b.amount;
            emit Sold(id, b.who, b.amount);
        }
        _payBack(id, l);
    }

    /// Sends the next sums back, AT_ONCE of them: the whole sum to most, what is over the price to the
    /// buyer, and nine tenths to the maker of an offer that would not open when others did.
    function _payBack(uint256 id, Lot storage l) private {
        uint256 from = l.paidTo;
        uint256 to = from;
        uint256 n = offers[id].length;
        uint256 paid = 0;
        uint256 kept = 0;
        address[] memory who = new address[](AT_ONCE);
        uint256[] memory sum = new uint256[](AT_ONCE);
        while (to < n && paid < AT_ONCE) {
            Offer storage o = offers[id][to++];
            uint256 back = l.hold;
            if (l.best != 0 && to == l.best) back -= l.price;
            else if (l.best != 0 && o.mark == Mark.Shut) {
                back -= l.hold / 10;
                kept += l.hold / 10;
            }
            who[paid] = o.who;
            sum[paid++] = back;
        }
        l.paidTo = uint32(to);
        for (uint256 i = 0; i < paid; i++) _give(who[i], sum[i]);
        _give(l.seller, kept);
    }

    function _finish(uint256 id, Lot storage l, uint128 toSeller) private {
        l.state = State.Done;
        l.paid = toSeller;
        uint128 toBuyer = l.price - toSeller;
        emit Finished(id, toSeller, toBuyer);
        _give(l.seller, toSeller);
        _give(l.buyer, toBuyer);
    }

    function _pull(uint256 amount) private {
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
    }

    /// An account that cannot be paid must not hold up the others, so its money waits for it.
    function _give(address to, uint256 amount) private {
        if (amount == 0) return;
        if (!_call(abi.encodeCall(ICash.transfer, (to, amount)))) owed[to] += amount;
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory out) = address(cash).call(data);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
