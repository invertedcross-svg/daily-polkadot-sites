// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The personhood precompile's status read (Parity's prototypes; answers on Paseo Next, probe of
/// 17 Dec 2026): a status of 0 none, 1 lite, 2 full, and the account's alias in a context. One
/// human has one alias per context, whichever account asks. Called with a low-level staticcall
/// so a missing precompile can't break a chair.
interface IPersonhoodStatus {
    function personhoodStatus(address who, bytes32 context) external view returns (uint8 status, bytes32 contextAlias);
}

/// The ERC20 face of CASH (pUSD, asset 50000413) on Asset Hub, at 0x02faf21d00000000000000000000000001200000.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// Open Chair: one barber's chair, booked with a show-up deposit in CASH.
///
/// The deposit rule, which no one can bend, not even the barber:
/// - a client who cancels before the chair's cut-off gets the deposit back at once;
/// - a client who checks in during their slot gets it back at once;
/// - the barber cancelling gives it back at once;
/// - only when none of those happened by the end of the slot does it go to the barber
///   (a late cancel or a no-show), and anyone may settle that.
/// When a client frees a future slot, the chair's waitlist gets it first, in the order people
/// joined: the first eligible person has 15 minutes, then the next, counted from the moment it
/// was freed. Only after every window has passed can anyone book it. A waiter who already holds
/// a later booking moves to the earlier slot with the same deposit, and their old slot passes on.
/// The barber can mark a checked-in client "wasn't here"; it is counted against the client and
/// shown, but moves no money. There is no owner or admin.
contract OpenChair {
    address internal constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    uint64 public constant WINDOW = 15 minutes;
    uint64 public constant CHECK_IN_EARLY = 15 minutes;
    uint64 public constant DISPUTE_FOR = 2 days;
    uint64 public constant BOOK_AHEAD = 60 days;
    uint256 public constant MAX_WAITING = 24; // active waiters per chair
    uint256 public constant MAX_OFFER = 8; // people offered one freed slot
    uint256 public constant MAX_HELD = 4; // live bookings per client per chair
    uint256 public constant MAX_DEPOSIT = 500e6; // 500 CASH

    enum State {
        Booked,
        CheckedIn,
        Cancelled, // by the client before the cut-off: deposit returned
        LateCancelled, // by the client after the cut-off: deposit to the barber
        BarberCancelled, // deposit returned
        NoShow, // no check-in by the end of the slot: deposit to the barber
        Moved // the client took an earlier slot from the waitlist; the deposit moved with them
    }

    struct Terms {
        uint256 week; // 7 days x (open minute, close minute) in local time, 16 bits each, Monday first
        uint64 deposit; // CASH base units (6 decimals)
        uint64 price; // what a cut costs, shown on the page; paid at the chair, not to this contract
        uint32 slotMins; // fixed when the chair opens
        uint32 cutoffMins;
        bool peopleOnly;
        bool paused;
    }

    struct Chair {
        address barber;
        bytes32 barberAccount; // the barber's Asset Hub account (AccountId32), where "pay at the chair" goes
        string name;
        string place;
        string timeZone; // IANA name; the page draws the hours in it
        Terms terms;
        uint64 createdAt;
    }

    struct Record {
        uint32 bookings;
        uint32 kept; // checked in
        uint32 onTime; // cancelled before the cut-off
        uint32 late; // cancelled after the cut-off
        uint32 noShows;
        uint32 barberCancels;
        uint32 disputes; // "wasn't here"
        uint32 fromWaitlist;
        uint64 cashReturned; // CASH handed back to clients
        uint64 cashKept; // CASH kept by the barber (late cancels and no-shows)
    }

    struct ClientRecord {
        uint32 kept;
        uint32 late;
        uint32 noShows;
        uint32 disputes;
    }

    struct Booking {
        uint32 chair;
        address client;
        uint64 start;
        uint64 deposit;
        uint32 slotMins;
        uint32 cutoffMins;
        State state;
        bool viaWaitlist;
        bool disputed;
        uint64 bookedAt;
        uint64 settledAt;
        bytes32 alias_;
    }

    struct Waiter {
        address who;
        uint64 from; // earliest slot start they'd take
        uint64 until; // latest slot start they'd take
        uint32 moveFrom; // their later booking to move from (0: none)
        uint64 joinedAt;
        bool active;
    }

    struct Offer {
        uint64 freedAt;
        uint8 count;
        uint32[8] waiters; // waiter indexes, in turn order
    }

    ICash public immutable cash;
    bytes32 public immutable personhoodContext;

    Chair[] internal chairs;
    mapping(uint256 => Record) public records;
    mapping(uint256 => mapping(address => ClientRecord)) public clientRecords;
    Booking[] internal bookingList; // index 0 is a placeholder, so 0 means "none"
    mapping(uint256 => mapping(uint64 => uint32)) public slotBooking; // chair => start => live booking
    mapping(uint256 => mapping(uint64 => bool)) public slotClosed; // the barber cancelled it
    mapping(uint256 => uint32[]) internal chairBookings;
    mapping(address => uint32[]) internal clientBookings;
    mapping(uint256 => mapping(address => uint256)) public held; // live bookings per chair per client
    mapping(uint256 => Waiter[]) internal waiters;
    mapping(uint256 => uint32[]) internal waiting; // active waiter indexes, at most MAX_WAITING
    mapping(uint256 => mapping(address => uint32)) public waitingAt; // index + 1, 0 when not waiting
    mapping(uint256 => mapping(uint64 => Offer)) internal offers;
    mapping(uint256 => mapping(address => bool)) public blocked;
    mapping(uint256 => mapping(bytes32 => bool)) public blockedAlias;
    mapping(address => uint256) public owed; // CASH a transfer couldn't deliver, to withdraw

    event ChairOpened(uint256 indexed chair, address indexed barber, string name);
    event ChairChanged(uint256 indexed chair);
    event Booked(uint256 indexed chair, uint256 indexed booking, address indexed client, uint64 start, bool viaWaitlist);
    event Cancelled(uint256 indexed chair, uint256 indexed booking, State state, uint64 returned);
    event CheckedIn(uint256 indexed chair, uint256 indexed booking, uint64 returned);
    event Settled(uint256 indexed chair, uint256 indexed booking, State state, uint64 kept);
    event Disputed(uint256 indexed chair, uint256 indexed booking, address indexed client);
    event Freed(uint256 indexed chair, uint64 indexed start, uint8 offered);
    event Waiting(uint256 indexed chair, address indexed who, uint64 from, uint64 until);
    event LeftWaitlist(uint256 indexed chair, address indexed who);
    event Blocked(uint256 indexed chair, address indexed who, bool on);
    event Owed(address indexed who, uint256 amount);

    error BadChair();
    error BadAccount();
    error NotFound();
    error NotBarber();
    error NotClient();
    error Paused();
    error BadSlot();
    error SlotTaken();
    error OffersOpen();
    error NotYourTurn();
    error TooMany();
    error IsBlocked();
    error NotAPerson();
    error NotBooked();
    error TooEarly();
    error TooLate();
    error NotCheckedIn();
    error AlreadyWaiting();
    error NotWaiting();
    error WaitlistFull();
    error NoCash();
    error TransferFailed();
    error NothingOwed();

    constructor(ICash cash_, bytes32 context) {
        if (address(cash_) == address(0)) revert BadChair();
        cash = cash_;
        personhoodContext = context;
        bookingList.push(); // placeholder
    }

    // ------------------------------------------------------------------ chairs

    /// Opens a chair. `barberAccount` must be the caller's own Asset Hub account, checked through
    /// pallet-revive's address mapping, so a client's payment can never be pointed elsewhere.
    function openChair(
        bytes32 barberAccount,
        string memory name_,
        string memory place,
        string memory timeZone,
        Terms calldata t
    ) external returns (uint256 id) {
        if (addressOf(barberAccount) != msg.sender) revert BadAccount();
        if (bytes(name_).length == 0 || bytes(name_).length > 40 || bytes(place).length > 60) revert BadChair();
        if (bytes(timeZone).length == 0 || bytes(timeZone).length > 40) revert BadChair();
        _checkTerms(t, t.slotMins);
        id = chairs.length;
        Chair storage c = chairs.push();
        c.barber = msg.sender;
        c.barberAccount = barberAccount;
        c.name = name_;
        c.place = place;
        c.timeZone = timeZone;
        c.terms = t;
        c.terms.paused = false;
        c.createdAt = uint64(block.timestamp);
        emit ChairOpened(id, msg.sender, name_);
    }

    /// New terms apply to new bookings only: a booking keeps the deposit and cut-off it was made
    /// with. The slot length stays as the chair opened with it.
    function setTerms(uint256 id, Terms calldata t) external {
        Chair storage c = _barberChair(id);
        uint32 slotMins = c.terms.slotMins;
        _checkTerms(t, slotMins);
        c.terms = t;
        c.terms.slotMins = slotMins;
        emit ChairChanged(id);
    }

    function _checkTerms(Terms calldata t, uint32 slotMins) internal pure {
        if (t.deposit == 0 || t.deposit > MAX_DEPOSIT || t.price > 10_000e6) revert BadChair();
        if (slotMins != 15 && slotMins != 20 && slotMins != 30 && slotMins != 60) revert BadChair();
        if (t.cutoffMins > 2 days / 1 minutes) revert BadChair();
        for (uint256 d; d < 7; d++) {
            uint256 open = (t.week >> (d * 32)) & 0xffff;
            uint256 close = (t.week >> (d * 32 + 16)) & 0xffff;
            if (close > 1440 || open > close) revert BadChair();
        }
    }

    // ------------------------------------------------------------------ booking

    /// Books a free slot and pulls the chair's deposit (approve the chair contract for it first).
    function book(uint256 id, uint64 start) external returns (uint256 b) {
        Chair storage c = _chair(id);
        Offer storage o = offers[id][start];
        if (o.freedAt != 0 && block.timestamp < o.freedAt + WINDOW * o.count) revert OffersOpen();
        _checkSlot(id, c, start);
        bytes32 a = _admit(id, c, false);
        _pull(c.terms.deposit);
        b = _record(id, c, start, c.terms.deposit, a, false);
    }

    /// Takes a freed slot during the caller's own 15 minutes on the waitlist. A caller who asked to
    /// move from a later booking keeps that booking's deposit, and the later slot is freed in turn.
    function take(uint256 id, uint64 start) external returns (uint256 b) {
        Chair storage c = _chair(id);
        uint32 wi = _turn(id, start);
        _checkSlot(id, c, start);
        uint32 from = waiters[id][wi].moveFrom;
        bool moving = from != 0 && bookingList[from].client == msg.sender && bookingList[from].state == State.Booked
            && bookingList[from].start > start;
        bytes32 a = _admit(id, c, moving);
        _leave(id, wi);
        uint64 deposit = moving ? _moveOut(id, from) : c.terms.deposit;
        if (!moving) _pull(deposit);
        b = _record(id, c, start, deposit, a, true);
        records[id].fromWaitlist += 1;
    }

    /// The caller's waiter index, if this is their 15 minutes on the freed slot.
    function _turn(uint256 id, uint64 start) internal view returns (uint32) {
        Offer storage o = offers[id][start];
        for (uint256 k; k < o.count; k++) {
            uint32 wi = o.waiters[k];
            Waiter storage w = waiters[id][wi];
            if (w.who != msg.sender || !w.active) continue;
            uint64 opens = o.freedAt + WINDOW * uint64(k);
            if (block.timestamp < opens || block.timestamp >= opens + WINDOW) revert NotYourTurn();
            return wi;
        }
        revert NotYourTurn();
    }

    /// The caller's later booking gives up its slot (which passes on) and its deposit (which moves with them).
    function _moveOut(uint256 id, uint32 from) internal returns (uint64) {
        Booking storage old = bookingList[from];
        old.state = State.Moved;
        old.settledAt = uint64(block.timestamp);
        held[id][msg.sender] -= 1;
        slotBooking[id][old.start] = 0;
        emit Cancelled(id, from, State.Moved, 0);
        _free(id, old.start, msg.sender);
        return old.deposit;
    }

    function _checkSlot(uint256 id, Chair storage c, uint64 start) internal view {
        if (c.terms.paused) revert Paused();
        uint64 step = uint64(c.terms.slotMins) * 60;
        if (start % step != 0 || start <= block.timestamp || start > block.timestamp + BOOK_AHEAD) revert BadSlot();
        if (slotClosed[id][start]) revert BadSlot();
        if (slotBooking[id][start] != 0) revert SlotTaken();
    }

    /// Who may book: not blocked, not over the limit, and a verified person when the chair asks for one.
    function _admit(uint256 id, Chair storage c, bool moving) internal view returns (bytes32 a) {
        if (blocked[id][msg.sender]) revert IsBlocked();
        if (!moving && held[id][msg.sender] >= MAX_HELD) revert TooMany(); // a move keeps the count
        uint8 status;
        (status, a) = _person(msg.sender);
        if (c.terms.peopleOnly && (status == 0 || status == 255)) revert NotAPerson();
        if (a != bytes32(0) && blockedAlias[id][a]) revert IsBlocked();
    }

    function _record(uint256 id, Chair storage c, uint64 start, uint64 deposit, bytes32 a, bool viaWaitlist)
        internal
        returns (uint256 b)
    {
        b = bookingList.length;
        bookingList.push(
            Booking({
                chair: uint32(id),
                client: msg.sender,
                start: start,
                deposit: deposit,
                slotMins: c.terms.slotMins,
                cutoffMins: c.terms.cutoffMins,
                state: State.Booked,
                viaWaitlist: viaWaitlist,
                disputed: false,
                bookedAt: uint64(block.timestamp),
                settledAt: 0,
                alias_: a
            })
        );
        slotBooking[id][start] = uint32(b);
        held[id][msg.sender] += 1;
        chairBookings[id].push(uint32(b));
        clientBookings[msg.sender].push(uint32(b));
        records[id].bookings += 1;
        emit Booked(id, b, msg.sender, start, viaWaitlist);
    }

    /// The client cancels. Before the cut-off the deposit comes straight back; after it, the
    /// deposit goes to the barber. Either way a future slot passes down the waitlist.
    function cancel(uint256 b) external {
        Booking storage k = _live(b);
        if (k.client != msg.sender) revert NotClient();
        if (block.timestamp >= k.start) revert TooLate();
        uint256 id = k.chair;
        _close(id, k);
        if (block.timestamp + uint64(k.cutoffMins) * 60 <= k.start) {
            k.state = State.Cancelled;
            records[id].onTime += 1;
            records[id].cashReturned += k.deposit;
            emit Cancelled(id, b, State.Cancelled, k.deposit);
            _pay(k.client, k.deposit);
        } else {
            k.state = State.LateCancelled;
            records[id].late += 1;
            records[id].cashKept += k.deposit;
            clientRecords[id][k.client].late += 1;
            emit Cancelled(id, b, State.LateCancelled, 0);
            _pay(chairs[id].barber, k.deposit);
        }
        _free(id, k.start, msg.sender);
    }

    /// The barber cancels: the deposit goes back and the slot stays closed.
    function barberCancel(uint256 b) external {
        Booking storage k = _live(b);
        uint256 id = k.chair;
        if (chairs[id].barber != msg.sender) revert NotBarber();
        if (block.timestamp >= uint256(k.start) + uint256(k.slotMins) * 60) revert TooLate();
        _close(id, k);
        k.state = State.BarberCancelled;
        slotClosed[id][k.start] = true;
        records[id].barberCancels += 1;
        records[id].cashReturned += k.deposit;
        emit Cancelled(id, b, State.BarberCancelled, k.deposit);
        _pay(k.client, k.deposit);
    }

    /// The client checks in at the chair, from 15 minutes before the slot to its end, and gets the deposit back.
    function checkIn(uint256 b) external {
        Booking storage k = _live(b);
        if (k.client != msg.sender) revert NotClient();
        if (block.timestamp + CHECK_IN_EARLY < k.start) revert TooEarly();
        if (block.timestamp >= uint256(k.start) + uint256(k.slotMins) * 60) revert TooLate();
        uint256 id = k.chair;
        k.state = State.CheckedIn;
        k.settledAt = uint64(block.timestamp);
        held[id][k.client] -= 1;
        records[id].kept += 1;
        records[id].cashReturned += k.deposit;
        clientRecords[id][k.client].kept += 1;
        emit CheckedIn(id, b, k.deposit);
        _pay(k.client, k.deposit);
    }

    /// After a slot ends with no check-in, anyone may settle it: the deposit goes to the barber.
    function settleNoShow(uint256 b) external {
        Booking storage k = _live(b);
        if (block.timestamp < uint256(k.start) + uint256(k.slotMins) * 60) revert TooEarly();
        uint256 id = k.chair;
        k.state = State.NoShow;
        k.settledAt = uint64(block.timestamp);
        held[id][k.client] -= 1;
        records[id].noShows += 1;
        records[id].cashKept += k.deposit;
        clientRecords[id][k.client].noShows += 1;
        emit Settled(id, b, State.NoShow, k.deposit);
        _pay(chairs[id].barber, k.deposit);
    }

    /// The barber says a checked-in client wasn't in the chair. Counted and shown; no money moves.
    function wasntHere(uint256 b) external {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        Booking storage k = bookingList[b];
        uint256 id = k.chair;
        if (chairs[id].barber != msg.sender) revert NotBarber();
        if (k.state != State.CheckedIn || k.disputed) revert NotCheckedIn();
        if (block.timestamp > uint256(k.start) + uint256(k.slotMins) * 60 + DISPUTE_FOR) revert TooLate();
        k.disputed = true;
        records[id].disputes += 1;
        clientRecords[id][k.client].disputes += 1;
        emit Disputed(id, b, k.client);
    }

    /// The barber stops taking bookings from a client (and from anyone the precompile says is the same person).
    function setBlocked(uint256 id, address who, bool on) external {
        _barberChair(id);
        blocked[id][who] = on;
        uint32 at = waitingAt[id][who];
        if (on && at != 0) _leave(id, at - 1);
        uint32[] storage mine = clientBookings[who];
        if (mine.length > 0) {
            bytes32 a = bookingList[mine[mine.length - 1]].alias_;
            if (a != bytes32(0)) blockedAlias[id][a] = on;
        }
        emit Blocked(id, who, on);
    }

    function _close(uint256 id, Booking storage k) internal {
        k.settledAt = uint64(block.timestamp);
        held[id][k.client] -= 1;
        slotBooking[id][k.start] = 0;
    }

    // ------------------------------------------------------------------ the waitlist

    /// Joins a chair's waitlist for any slot starting between `from` and `until`. With `moveFrom`,
    /// only slots earlier than that booking of yours count, and taking one moves you there.
    function joinWaitlist(uint256 id, uint64 from, uint64 until, uint32 moveFrom) external {
        _chair(id);
        if (waitingAt[id][msg.sender] != 0) revert AlreadyWaiting();
        if (blocked[id][msg.sender]) revert IsBlocked();
        if (until < from || until > block.timestamp + BOOK_AHEAD || until - from > 14 days || until <= block.timestamp) {
            revert BadSlot();
        }
        if (moveFrom != 0) {
            if (moveFrom >= bookingList.length) revert NotFound();
            Booking storage k = bookingList[moveFrom];
            if (k.client != msg.sender || k.state != State.Booked || k.chair != id) revert NotClient();
        }
        if (waiting[id].length >= MAX_WAITING) revert WaitlistFull();
        uint32 wi = uint32(waiters[id].length);
        waiters[id].push(Waiter(msg.sender, from, until, moveFrom, uint64(block.timestamp), true));
        waiting[id].push(wi);
        waitingAt[id][msg.sender] = wi + 1;
        emit Waiting(id, msg.sender, from, until);
    }

    function leaveWaitlist(uint256 id) external {
        uint32 at = waitingAt[id][msg.sender];
        if (at == 0) revert NotWaiting();
        _leave(id, at - 1);
        emit LeftWaitlist(id, msg.sender);
    }

    function _leave(uint256 id, uint32 wi) internal {
        Waiter storage w = waiters[id][wi];
        w.active = false;
        waitingAt[id][w.who] = 0;
        uint32[] storage list = waiting[id];
        uint256 n = list.length;
        for (uint256 j; j < n; j++) {
            if (list[j] == wi) {
                // keep join order: shift the rest down (at most MAX_WAITING)
                for (uint256 m = j; m + 1 < n; m++) list[m] = list[m + 1];
                list.pop();
                return;
            }
        }
    }

    /// A future slot was freed by a client: snapshot who gets it first, in join order.
    function _free(uint256 id, uint64 start, address freedBy) internal {
        Offer storage o = offers[id][start];
        o.freedAt = uint64(block.timestamp);
        uint8 n;
        uint32[] storage list = waiting[id];
        uint256 len = list.length;
        for (uint256 j; j < len && n < MAX_OFFER; j++) {
            Waiter storage w = waiters[id][list[j]];
            if (w.who == freedBy || start < w.from || start > w.until || blocked[id][w.who]) continue;
            if (w.moveFrom != 0) {
                Booking storage k = bookingList[w.moveFrom];
                if (k.state != State.Booked || k.start <= start) continue;
            }
            o.waiters[n] = list[j];
            n++;
        }
        o.count = n;
        emit Freed(id, start, n);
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

    // ------------------------------------------------------------------ reads

    function chairCount() external view returns (uint256) {
        return chairs.length;
    }

    function chair(uint256 id) external view returns (Chair memory) {
        if (id >= chairs.length) revert NotFound();
        return chairs[id];
    }

    function booking(uint256 b) external view returns (Booking memory) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        return bookingList[b];
    }

    /// Booking ids for `count` consecutive slots of a chair from `start` (0: free).
    function slots(uint256 id, uint64 start, uint256 count) external view returns (uint32[] memory out) {
        Chair storage c = _chair(id);
        if (count > 200) count = 200;
        out = new uint32[](count);
        uint64 step = uint64(c.terms.slotMins) * 60;
        for (uint256 j; j < count; j++) out[j] = slotBooking[id][start + uint64(j) * step];
    }

    /// The newest `n` bookings of a chair (newest last).
    function chairBookingsTail(uint256 id, uint256 n) external view returns (uint32[] memory ids, Booking[] memory list) {
        return _tail(chairBookings[id], n);
    }

    /// The newest `n` bookings a client made at any chair (newest last).
    function clientBookingsTail(address who, uint256 n) external view returns (uint32[] memory ids, Booking[] memory list) {
        return _tail(clientBookings[who], n);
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

    /// The active waitlist of a chair, in turn order.
    function waitlist(uint256 id) external view returns (Waiter[] memory out) {
        uint32[] storage list = waiting[id];
        out = new Waiter[](list.length);
        for (uint256 j; j < list.length; j++) out[j] = waiters[id][list[j]];
    }

    /// Who is offered a freed slot, in turn order, and when it was freed (0: never).
    function offer(uint256 id, uint64 start) external view returns (uint64 freedAt, address[] memory who) {
        Offer storage o = offers[id][start];
        who = new address[](o.count);
        for (uint256 k; k < o.count; k++) who[k] = waiters[id][o.waiters[k]].who;
        return (o.freedAt, who);
    }

    /// pallet-revive's address for an Asset Hub account: an Ethereum-derived account (ending in
    /// twelve 0xEE bytes) is its first 20 bytes; any other is the last 20 bytes of its keccak hash.
    function addressOf(bytes32 account) public pure returns (address) {
        if (uint96(uint256(account)) == type(uint96).max / 255 * 0xEE) return address(bytes20(account));
        return address(uint160(uint256(keccak256(abi.encodePacked(account)))));
    }

    /// (status, alias): status 0 none, 1 lite, 2 full, 255 when the precompile didn't answer.
    function personOf(address who) external view returns (uint8, bytes32) {
        return _person(who);
    }

    // ------------------------------------------------------------------ helpers

    function _chair(uint256 id) internal view returns (Chair storage) {
        if (id >= chairs.length) revert NotFound();
        return chairs[id];
    }

    function _barberChair(uint256 id) internal view returns (Chair storage c) {
        c = _chair(id);
        if (c.barber != msg.sender) revert NotBarber();
    }

    function _live(uint256 b) internal view returns (Booking storage k) {
        if (b == 0 || b >= bookingList.length) revert NotFound();
        k = bookingList[b];
        if (k.state != State.Booked) revert NotBooked();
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
