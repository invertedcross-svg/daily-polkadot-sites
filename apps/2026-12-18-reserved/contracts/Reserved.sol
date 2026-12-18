// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The personhood precompile's status read (Parity's prototypes; answers on Paseo Next): a status
/// of 0 none, 1 lite, 2 full, and the account's alias in a context. One human has one alias per
/// context, whichever account asks. Called with a low-level staticcall so a missing precompile
/// can't stop a booking.
interface IPersonhoodStatus {
    function personhoodStatus(address who, bytes32 context) external view returns (uint8 status, bytes32 contextAlias);
}

/// The ERC20 face of CASH (pUSD, asset 50000413) on Asset Hub. Its allowance is the asset's own
/// approval, so a guest can allow the deposit with Assets.approve_transfer.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// Reserved: a booking book that any restaurant can add itself to, for free.
///
/// What the book promises, whoever writes to it:
/// - no table is ever given to two parties at overlapping times, and no party is seated at a
///   table smaller than it (the guest's phone picks the best-fitting table; this contract checks it);
/// - a guest can change the time or the party size, say they're running late (which holds the table
///   longer before a no-show can be marked), confirm they're coming, or cancel;
/// - an optional deposit (from a party size up) comes back when the restaurant marks the party
///   arrived, when the restaurant cancels, or when the guest cancels before the cut-off; it goes to
///   the restaurant only on a late cancel or a marked no-show; if the restaurant marks nothing
///   within a day of the booking's end, the guest can take it back;
/// - messages between a guest and the restaurant are kept with the booking, sealed by the two apps
///   (this contract only stores the bytes).
/// The restaurant adds its own phone and walk-in bookings, several in one call. There is no owner
/// or admin of the contract.
contract Reserved {
    address internal constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    uint64 public constant BOOK_AHEAD = 90 days;
    uint64 public constant GRACE = 15 minutes; // how late a party may be before a no-show can be marked
    uint64 public constant ARRIVE_EARLY = 1 hours;
    uint64 public constant CLAIM_AFTER = 1 days;
    uint8 public constant MAX_LATE = 45;
    uint256 public constant MAX_TABLES = 40;
    uint256 public constant MAX_PER_TABLE_DAY = 16;
    uint256 public constant MAX_NOTES = 40;
    uint256 public constant MAX_NOTE = 600; // bytes, sealed
    uint256 public constant MAX_DETAILS = 300; // bytes, sealed
    uint256 public constant MAX_ENTRIES = 12; // restaurant entries saved in one call
    uint256 public constant MAX_HELD = 4; // upcoming bookings per guest per restaurant
    uint256 public constant MAX_HELD_PEOPLE = 2; // ... when the restaurant takes verified people only
    uint64 public constant MAX_DEPOSIT = 100e6; // CASH per guest

    enum State {
        Booked,
        Arrived,
        Cancelled, // by the guest before the cut-off: deposit returned
        LateCancelled, // by the guest after the cut-off: deposit to the restaurant
        RestaurantCancelled, // deposit returned
        NoShow, // marked by the restaurant: deposit to the restaurant
        Claimed // nothing marked a day after the end: the guest took the deposit back
    }

    struct Rules {
        uint16 slotMins; // 15 or 30, fixed when the restaurant opens
        uint16 tableMins; // how long a table is kept, 60 to 300
        uint16 cutoffMins; // free cancel until this long before, up to 2 days
        uint8 maxParty; // largest party that can book online
        uint8 depositFrom; // a deposit from this party size up (0: never)
        uint64 depositPerGuest; // CASH base units
        bool peopleOnly; // verified people only, two upcoming bookings each
        bool paused; // no new online bookings
    }

    struct Restaurant {
        address owner;
        bytes32 sealKey; // the restaurant's public key for sealed messages (X25519)
        string name;
        string place;
        string timeZone; // IANA name; the page and the bot draw hours in it
        uint256 week; // 7 days x (open minute, close minute) local time, 16 bits each, Monday first
        Rules rules;
        uint8[] tables; // seats at each table, in the restaurant's own numbering (table 1 is index 0)
        uint64 createdAt;
    }

    struct Booking {
        uint32 restaurant;
        address guest; // zero for the restaurant's own entries
        uint64 start;
        uint8 party;
        uint8 table;
        State state;
        uint8 late; // minutes the guest said they'd be late
        bool coming; // the guest confirmed
        uint16 tableMins;
        uint16 cutoffMins;
        uint64 deposit;
        uint64 bookedAt;
        uint64 settledAt;
        bytes32 alias_;
        bytes32 guestKey; // the guest's public key for sealed messages (zero for entries)
        bytes details; // sealed: the guest's name and request
    }

    struct Note {
        bool fromRestaurant;
        uint64 at;
        bytes body; // sealed
    }

    struct Entry {
        uint64 start;
        uint8 party;
        uint8 table;
        bytes details;
    }

    struct Tally {
        uint32 bookings;
        uint32 arrived;
        uint32 cancelled;
        uint32 lateCancelled;
        uint32 restaurantCancelled;
        uint32 noShows;
    }

    ICash public immutable cash;
    bytes32 public immutable personhoodContext;

    Restaurant[] internal restaurants;
    Booking[] internal bookingList; // index 0 is a placeholder, so 0 means "none"
    mapping(uint256 => Note[]) internal notesOf;
    mapping(uint256 => mapping(uint256 => mapping(uint256 => uint32[]))) internal seated; // restaurant => table => UTC day => live bookings
    mapping(uint256 => uint32[]) internal restaurantBookings;
    mapping(address => uint32[]) internal guestBookings;
    mapping(uint256 => mapping(bytes32 => uint256)) public held; // upcoming bookings per guest key
    mapping(uint256 => mapping(bytes32 => bool)) public blocked;
    mapping(uint256 => Tally) public tallies;
    mapping(uint256 => mapping(address => Tally)) public guestTallies;
    mapping(address => uint256) public owed; // CASH a transfer couldn't deliver, to withdraw

    event RestaurantOpened(uint256 indexed restaurant, address indexed owner, string name);
    event RestaurantChanged(uint256 indexed restaurant);
    event Booked(uint256 indexed restaurant, uint256 indexed booking, address indexed guest, uint64 start, uint8 party, uint8 table);
    event Changed(uint256 indexed restaurant, uint256 indexed booking, uint64 start, uint8 party, uint8 table);
    event Late(uint256 indexed restaurant, uint256 indexed booking, uint8 lateMins);
    event Coming(uint256 indexed restaurant, uint256 indexed booking);
    event Noted(uint256 indexed restaurant, uint256 indexed booking, uint256 index, bool fromRestaurant);
    event Closed(uint256 indexed restaurant, uint256 indexed booking, State state, uint64 returned, uint64 kept);
    event Blocked(uint256 indexed restaurant, bytes32 indexed who, bool on);
    event Owed(address indexed who, uint256 amount);

    error BadRestaurant();
    error NotFound();
    error NotOwner();
    error NotGuest();
    error Paused();
    error BadTime();
    error BadParty();
    error BadTable();
    error TableTaken();
    error TableFull();
    error TooMany();
    error IsBlocked();
    error NotAPerson();
    error NotBooked();
    error TooEarly();
    error TooLate();
    error TooLong();
    error NoCash();
    error TransferFailed();
    error NothingOwed();

    constructor(ICash cash_, bytes32 context) {
        if (address(cash_) == address(0)) revert BadRestaurant();
        cash = cash_;
        personhoodContext = context;
        bookingList.push(); // placeholder
    }

    // ------------------------------------------------------------------ restaurants

    function openRestaurant(
        string memory name_,
        string memory place,
        string memory timeZone,
        uint256 week,
        Rules calldata r,
        uint8[] calldata tables_,
        bytes32 sealKey
    ) external returns (uint256 id) {
        if (bytes(name_).length == 0 || bytes(name_).length > 48 || bytes(place).length > 80) revert BadRestaurant();
        if (bytes(timeZone).length == 0 || bytes(timeZone).length > 40) revert BadRestaurant();
        if (r.slotMins != 15 && r.slotMins != 30) revert BadRestaurant();
        _checkRules(r);
        _checkWeek(week);
        if (tables_.length == 0) revert BadTable();
        id = restaurants.length;
        Restaurant storage x = restaurants.push();
        x.owner = msg.sender;
        x.sealKey = sealKey;
        x.name = name_;
        x.place = place;
        x.timeZone = timeZone;
        x.week = week;
        x.rules = r;
        x.createdAt = uint64(block.timestamp);
        _addTables(x, tables_);
        emit RestaurantOpened(id, msg.sender, name_);
    }

    /// New rules apply to new bookings and changes: a booking keeps the cut-off and table time it
    /// was made with. The time grid stays as the restaurant opened with it.
    function setRules(uint256 id, Rules calldata r) external {
        Restaurant storage x = _owned(id);
        _checkRules(r);
        uint16 slot = x.rules.slotMins;
        x.rules = r;
        x.rules.slotMins = slot;
        emit RestaurantChanged(id);
    }

    function setDetails(uint256 id, string memory name_, string memory place, uint256 week, bytes32 sealKey) external {
        Restaurant storage x = _owned(id);
        if (bytes(name_).length == 0 || bytes(name_).length > 48 || bytes(place).length > 80) revert BadRestaurant();
        _checkWeek(week);
        x.name = name_;
        x.place = place;
        x.week = week;
        x.sealKey = sealKey;
        emit RestaurantChanged(id);
    }

    /// Tables can be added, never taken away, so no booking ever loses its table.
    function addTables(uint256 id, uint8[] calldata tables_) external {
        _addTables(_owned(id), tables_);
        emit RestaurantChanged(id);
    }

    function _addTables(Restaurant storage x, uint8[] calldata tables_) internal {
        if (x.tables.length + tables_.length > MAX_TABLES) revert BadTable();
        for (uint256 i; i < tables_.length; i++) {
            if (tables_[i] == 0 || tables_[i] > 20) revert BadTable();
            x.tables.push(tables_[i]);
        }
    }

    function _checkRules(Rules calldata r) internal pure {
        if (r.tableMins < 30 || r.tableMins > 300) revert BadRestaurant();
        if (r.cutoffMins > 2880 || r.maxParty == 0 || r.maxParty > 20) revert BadRestaurant();
        if (r.depositPerGuest > MAX_DEPOSIT) revert BadRestaurant();
        if (r.depositFrom != 0 && r.depositPerGuest == 0) revert BadRestaurant();
    }

    function _checkWeek(uint256 week) internal pure {
        for (uint256 d; d < 7; d++) {
            uint256 open = (week >> (d * 32)) & 0xffff;
            uint256 close = (week >> (d * 32 + 16)) & 0xffff;
            if (close > 1440 || open > close) revert BadRestaurant();
        }
    }

    // ------------------------------------------------------------------ booking

    /// A guest books a table. Approve the contract for the deposit first when one is due.
    function book(uint256 id, uint64 start, uint8 party, uint8 table, bytes32 guestKey, bytes calldata details)
        external
        returns (uint256 b)
    {
        Restaurant storage x = _restaurant(id);
        if (x.rules.paused) revert Paused();
        if (party == 0 || party > x.rules.maxParty) revert BadParty();
        if (details.length > MAX_DETAILS) revert TooLong();
        _checkTime(x, start);
        _checkTable(id, x, start, x.rules.tableMins, party, table, 0);
        b = _record(id, x, msg.sender, start, party, table, details);
        Booking storage k = bookingList[b];
        k.alias_ = _admit(id, x);
        k.guestKey = guestKey;
        uint64 deposit = _depositFor(x, party);
        if (deposit > 0) {
            k.deposit = deposit;
            _pull(deposit);
        }
    }

    /// The restaurant saves its own phone and walk-in bookings, several at once. They move no money.
    function addBookings(uint256 id, Entry[] calldata entries) external returns (uint256 first) {
        Restaurant storage x = _owned(id);
        if (entries.length == 0 || entries.length > MAX_ENTRIES) revert TooMany();
        first = bookingList.length;
        for (uint256 i; i < entries.length; i++) {
            Entry calldata e = entries[i];
            if (e.party == 0 || e.party > 40) revert BadParty();
            if (e.details.length > MAX_DETAILS) revert TooLong();
            if (e.start % (uint64(x.rules.slotMins) * 60) != 0 || e.start + x.rules.tableMins * 60 <= block.timestamp) {
                revert BadTime();
            }
            if (e.start > block.timestamp + BOOK_AHEAD) revert BadTime();
            _checkTable(id, x, e.start, x.rules.tableMins, e.party, e.table, 0);
            _record(id, x, address(0), e.start, e.party, e.table, e.details);
        }
    }

    /// The guest changes the time or the party size, or the restaurant moves a booking to another
    /// time or table. A guest's deposit follows the new party size at today's rate.
    function change(uint256 b, uint64 start, uint8 party, uint8 table) external {
        Booking storage k = _live(b);
        Restaurant storage x = restaurants[k.restaurant];
        // A restaurant owner who booked their own place as a guest changes it as that guest.
        bool owner = x.owner == msg.sender && k.guest != msg.sender;
        if (!owner && (k.guest != msg.sender || k.guest == address(0))) revert NotGuest();
        if (block.timestamp >= k.start) revert TooLate();
        if (party == 0 || party > (owner ? 40 : x.rules.maxParty)) revert BadParty();
        if (owner && k.guest != address(0) && party != k.party) revert BadParty(); // the guest's own call
        if (start != k.start) _checkTime(x, start);
        _checkTable(k.restaurant, x, start, k.tableMins, party, table, b);
        _unseat(k, b);
        uint64 was = k.deposit;
        if (k.guest != address(0) && !owner) {
            uint64 due = _depositFor(x, party);
            if (due > was) _pull(due - was);
            k.deposit = due;
            if (due < was) _pay(k.guest, was - due);
        }
        k.start = start;
        k.party = party;
        k.table = table;
        k.late = 0;
        _seat(k, b);
        emit Changed(k.restaurant, b, start, party, table);
    }

    /// The guest says they'll be late (up to 45 minutes): the table is held that much longer before
    /// a no-show can be marked.
    function late(uint256 b, uint8 minutes_) external {
        Booking storage k = _live(b);
        if (k.guest != msg.sender || k.guest == address(0)) revert NotGuest();
        if (minutes_ == 0 || minutes_ > MAX_LATE) revert TooLong();
        if (block.timestamp + 3 hours < k.start) revert TooEarly();
        if (block.timestamp > k.start + GRACE + uint64(k.late) * 60) revert TooLate();
        k.late = minutes_;
        emit Late(k.restaurant, b, minutes_);
    }

    function coming(uint256 b) external {
        Booking storage k = _live(b);
        if (k.guest != msg.sender || k.guest == address(0)) revert NotGuest();
        k.coming = true;
        emit Coming(k.restaurant, b);
    }

    /// A sealed message on a booking, from its guest or its restaurant.
    /// `fromRestaurant` says which side is writing, so an owner who booked their own place as a
    /// guest can write as either.
    function note(uint256 b, bool fromRestaurant, bytes calldata body) external {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        Booking storage k = bookingList[b];
        if (fromRestaurant ? restaurants[k.restaurant].owner != msg.sender : (k.guest != msg.sender || k.guest == address(0))) revert NotGuest();
        if (body.length == 0 || body.length > MAX_NOTE) revert TooLong();
        if (block.timestamp > k.start + CLAIM_AFTER) revert TooLate();
        Note[] storage list = notesOf[b];
        if (list.length >= MAX_NOTES) revert TooMany();
        list.push(Note({fromRestaurant: fromRestaurant, at: uint64(block.timestamp), body: body}));
        emit Noted(k.restaurant, b, list.length - 1, fromRestaurant);
    }

    // ------------------------------------------------------------------ closing a booking

    /// The guest cancels: before the cut-off the deposit comes straight back; after it, it goes to
    /// the restaurant.
    function cancel(uint256 b) external {
        Booking storage k = _live(b);
        if (k.guest != msg.sender || k.guest == address(0)) revert NotGuest();
        if (block.timestamp >= k.start) revert TooLate();
        if (block.timestamp + uint64(k.cutoffMins) * 60 <= k.start) {
            tallies[k.restaurant].cancelled += 1;
            _close(k, b, State.Cancelled, true);
        } else {
            tallies[k.restaurant].lateCancelled += 1;
            guestTallies[k.restaurant][k.guest].lateCancelled += 1;
            _close(k, b, State.LateCancelled, false);
        }
    }

    function restaurantCancel(uint256 b) external {
        Booking storage k = _ownedBooking(b);
        if (block.timestamp >= uint256(k.start) + uint256(k.tableMins) * 60) revert TooLate();
        if (k.guest != address(0)) tallies[k.restaurant].restaurantCancelled += 1;
        _close(k, b, State.RestaurantCancelled, true);
    }

    /// The restaurant marks the party arrived (from an hour before): the deposit comes back.
    function arrived(uint256 b) external {
        Booking storage k = _ownedBooking(b);
        if (block.timestamp + ARRIVE_EARLY < k.start) revert TooEarly();
        if (block.timestamp >= uint256(k.start) + uint256(k.tableMins) * 60 + CLAIM_AFTER) revert TooLate();
        if (k.guest != address(0)) {
            tallies[k.restaurant].arrived += 1;
            guestTallies[k.restaurant][k.guest].arrived += 1;
        }
        _close(k, b, State.Arrived, true);
    }

    /// The restaurant marks a no-show, once the grace and any "late" the guest sent have passed.
    function noShow(uint256 b) external {
        Booking storage k = _ownedBooking(b);
        if (block.timestamp < k.start + GRACE + uint64(k.late) * 60) revert TooEarly();
        if (block.timestamp >= uint256(k.start) + uint256(k.tableMins) * 60 + CLAIM_AFTER) revert TooLate();
        if (k.guest != address(0)) {
            tallies[k.restaurant].noShows += 1;
            guestTallies[k.restaurant][k.guest].noShows += 1;
        }
        _close(k, b, State.NoShow, false);
    }

    /// A day after the booking's end with nothing marked, the guest takes the deposit back.
    function claim(uint256 b) external {
        Booking storage k = _live(b);
        if (k.guest != msg.sender || k.guest == address(0)) revert NotGuest();
        if (block.timestamp < uint256(k.start) + uint256(k.tableMins) * 60 + CLAIM_AFTER) revert TooEarly();
        _close(k, b, State.Claimed, true);
    }

    /// The restaurant stops taking online bookings from the guest of booking `b` (and from any
    /// account the People chain says is the same person).
    function setBlocked(uint256 b, bool on) external {
        Booking storage k = _anyOwnedBooking(b);
        if (k.guest == address(0)) revert NotGuest();
        bytes32 key = _keyOf(k.guest, k.alias_);
        blocked[k.restaurant][key] = on;
        blocked[k.restaurant][bytes32(uint256(uint160(k.guest)))] = on;
        emit Blocked(k.restaurant, key, on);
    }

    function _close(Booking storage k, uint256 b, State s, bool toGuest) internal {
        uint256 id = k.restaurant;
        k.state = s;
        k.settledAt = uint64(block.timestamp);
        if (s != State.Arrived) _unseat(k, b);
        if (k.guest != address(0)) {
            bytes32 key = _keyOf(k.guest, k.alias_);
            if (held[id][key] > 0) held[id][key] -= 1;
        }
        uint64 d = k.deposit;
        emit Closed(id, b, s, toGuest ? d : 0, toGuest ? 0 : d);
        if (d > 0) _pay(toGuest ? k.guest : restaurants[id].owner, d);
    }

    // ------------------------------------------------------------------ tables

    function _checkTime(Restaurant storage x, uint64 start) internal view {
        uint64 step = uint64(x.rules.slotMins) * 60;
        if (start % step != 0 || start <= block.timestamp || start > block.timestamp + BOOK_AHEAD) revert BadTime();
    }

    /// The table exists, seats the party, and has no other live booking overlapping
    /// [start, start + mins). `self` is ignored (a booking being changed).
    function _checkTable(uint256 id, Restaurant storage x, uint64 start, uint16 mins, uint8 party, uint8 table, uint256 self)
        internal
        view
    {
        if (table >= x.tables.length) revert BadTable();
        if (x.tables[table] < party) revert BadTable();
        uint256 end = uint256(start) + uint256(mins) * 60;
        uint256 day = start / 1 days;
        for (uint256 d = day == 0 ? 0 : day - 1; d <= day + 1; d++) {
            uint32[] storage list = seated[id][table][d];
            for (uint256 j; j < list.length; j++) {
                if (list[j] == self) continue;
                Booking storage o = bookingList[list[j]];
                if (o.start < end && start < uint256(o.start) + uint256(o.tableMins) * 60) revert TableTaken();
            }
        }
    }

    function _seat(Booking storage k, uint256 b) internal {
        uint32[] storage list = seated[k.restaurant][k.table][k.start / 1 days];
        if (list.length >= MAX_PER_TABLE_DAY) revert TableFull();
        list.push(uint32(b));
    }

    function _unseat(Booking storage k, uint256 b) internal {
        uint32[] storage list = seated[k.restaurant][k.table][k.start / 1 days];
        for (uint256 j; j < list.length; j++) {
            if (list[j] == b) {
                list[j] = list[list.length - 1];
                list.pop();
                return;
            }
        }
    }

    function _record(
        uint256 id,
        Restaurant storage x,
        address guest,
        uint64 start,
        uint8 party,
        uint8 table,
        bytes calldata details
    ) internal returns (uint256 b) {
        b = bookingList.length;
        Booking storage k = bookingList.push();
        k.restaurant = uint32(id);
        k.guest = guest;
        k.start = start;
        k.party = party;
        k.table = table;
        k.tableMins = x.rules.tableMins;
        k.cutoffMins = x.rules.cutoffMins;
        k.bookedAt = uint64(block.timestamp);
        k.details = details;
        _seat(k, b);
        restaurantBookings[id].push(uint32(b));
        if (guest != address(0)) {
            guestBookings[guest].push(uint32(b));
            tallies[id].bookings += 1;
            guestTallies[id][guest].bookings += 1;
        }
        emit Booked(id, b, guest, start, party, table);
    }

    // ------------------------------------------------------------------ who may book

    /// Checks the guest may book here and counts the booking against their limit. Returns the
    /// guest's alias in this site's personhood context (zero when the People chain doesn't know them).
    function _admit(uint256 id, Restaurant storage x) internal returns (bytes32 a) {
        uint8 status;
        (status, a) = _person(msg.sender);
        if (x.rules.peopleOnly && (status == 0 || status == 255)) revert NotAPerson();
        bytes32 key = _keyOf(msg.sender, a);
        if (blocked[id][key] || blocked[id][bytes32(uint256(uint160(msg.sender)))]) revert IsBlocked();
        if (held[id][key] >= (x.rules.peopleOnly ? MAX_HELD_PEOPLE : MAX_HELD)) revert TooMany();
        held[id][key] += 1;
    }

    /// One counter per person when the People chain knows them, else per account.
    function _keyOf(address who, bytes32 a) internal pure returns (bytes32) {
        return a != bytes32(0) ? a : bytes32(uint256(uint160(who)));
    }

    function _depositFor(Restaurant storage x, uint8 party) internal view returns (uint64) {
        if (x.rules.depositFrom == 0 || party < x.rules.depositFrom) return 0;
        return uint64(party) * x.rules.depositPerGuest;
    }

    // ------------------------------------------------------------------ money

    function _pull(uint64 amount) internal {
        uint256 before = cash.balanceOf(address(this));
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transferFrom.selector, msg.sender, address(this), amount));
        if (!ok || (out.length > 0 && !abi.decode(out, (bool)))) revert NoCash();
        if (cash.balanceOf(address(this)) < before + amount) revert NoCash();
    }

    /// Pays at once; if CASH refuses the transfer, the amount waits in `owed` for its owner to withdraw.
    function _pay(address to, uint64 amount) internal {
        (bool ok, bytes memory out) = address(cash).call(abi.encodeWithSelector(ICash.transfer.selector, to, amount));
        if (!ok || (out.length > 0 && !abi.decode(out, (bool)))) {
            owed[to] += amount;
            emit Owed(to, amount);
        }
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transfer.selector, msg.sender, amount));
        if (!ok || (out.length > 0 && !abi.decode(out, (bool)))) revert TransferFailed();
    }

    // ------------------------------------------------------------------ reads (for this site and any other)

    function restaurantCount() external view returns (uint256) {
        return restaurants.length;
    }

    function restaurant(uint256 id) external view returns (Restaurant memory) {
        return _restaurant(id);
    }

    function booking(uint256 b) external view returns (Booking memory) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        return bookingList[b];
    }

    function notes(uint256 b) external view returns (Note[] memory) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        return notesOf[b];
    }

    function noteCount(uint256 b) external view returns (uint256) {
        return notesOf[b].length;
    }

    /// Every live or arrived booking of a restaurant that starts in [from, from + span), span up
    /// to two days: what tonight's plan draws.
    function bookingsBetween(uint256 id, uint64 from, uint64 span)
        external
        view
        returns (uint32[] memory ids, Booking[] memory list)
    {
        Restaurant storage x = _restaurant(id);
        if (span > 2 days) span = 2 days;
        uint256 n;
        uint32[] memory found = new uint32[](x.tables.length * MAX_PER_TABLE_DAY * 4);
        for (uint256 t; t < x.tables.length; t++) {
            for (uint256 d = from / 1 days; d <= (uint256(from) + span) / 1 days; d++) {
                uint32[] storage s = seated[id][t][d];
                for (uint256 j; j < s.length; j++) {
                    uint64 st = bookingList[s[j]].start;
                    if (st >= from && st < uint256(from) + span) found[n++] = s[j];
                }
            }
        }
        ids = new uint32[](n);
        list = new Booking[](n);
        for (uint256 j; j < n; j++) {
            ids[j] = found[j];
            list[j] = bookingList[found[j]];
        }
    }

    /// The newest `n` bookings of a restaurant (newest last), any state.
    function restaurantBookingsTail(uint256 id, uint256 n) external view returns (uint32[] memory ids, Booking[] memory list) {
        return _tail(restaurantBookings[id], n);
    }

    /// The newest `n` bookings a guest made anywhere (newest last).
    function guestBookingsTail(address who, uint256 n) external view returns (uint32[] memory ids, Booking[] memory list) {
        return _tail(guestBookings[who], n);
    }

    function _tail(uint32[] storage all, uint256 n) internal view returns (uint32[] memory ids, Booking[] memory list) {
        uint256 len = all.length;
        if (n > len) n = len;
        if (n > 100) n = 100;
        ids = new uint32[](n);
        list = new Booking[](n);
        for (uint256 j; j < n; j++) {
            ids[j] = all[len - n + j];
            list[j] = bookingList[ids[j]];
        }
    }

    /// (status, alias): status 0 none, 1 lite, 2 full, 255 when the precompile didn't answer.
    function personOf(address who) external view returns (uint8, bytes32) {
        return _person(who);
    }

    // ------------------------------------------------------------------ helpers

    function _restaurant(uint256 id) internal view returns (Restaurant storage) {
        if (id >= restaurants.length) revert NotFound();
        return restaurants[id];
    }

    function _owned(uint256 id) internal view returns (Restaurant storage x) {
        x = _restaurant(id);
        if (x.owner != msg.sender) revert NotOwner();
    }

    function _live(uint256 b) internal view returns (Booking storage k) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        k = bookingList[b];
        if (k.state != State.Booked) revert NotBooked();
    }

    function _ownedBooking(uint256 b) internal view returns (Booking storage k) {
        k = _live(b);
        if (restaurants[k.restaurant].owner != msg.sender) revert NotOwner();
    }

    function _anyOwnedBooking(uint256 b) internal view returns (Booking storage k) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        k = bookingList[b];
        if (restaurants[k.restaurant].owner != msg.sender) revert NotOwner();
    }

    function _person(address who) internal view returns (uint8, bytes32) {
        (bool ok, bytes memory out) = PERSONHOOD.staticcall(
            abi.encodeWithSelector(IPersonhoodStatus.personhoodStatus.selector, who, personhoodContext)
        );
        if (!ok || out.length < 64) return (255, bytes32(0));
        (uint256 status, bytes32 alias_) = abi.decode(out, (uint256, bytes32));
        if (status == 0) return (0, bytes32(0));
        return (status > 2 ? 255 : uint8(status), status > 2 ? bytes32(0) : alias_);
    }
}
