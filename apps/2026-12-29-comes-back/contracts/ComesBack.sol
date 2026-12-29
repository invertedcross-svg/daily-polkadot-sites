// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Comes Back: a deposit that neither side holds. The borrower puts it here, and it is the borrower's
// again on the agreed day. It pays for damage only when the borrower agrees, or when the person both
// of them picked beforehand says so. Silence always sends it back.
//
// Who can call what:
//   lock      the borrower. Puts the deposit in, on the terms of one lender's link. Names the lender,
//             the day, and who decides (nobody is allowed too). None of these can change afterwards.
//   fine      the lender. Sends everything back at once, before the day.
//   claim     the lender, before the day, once. Says how much of it pays for damage. The rest goes
//             back in the same call.
//   answer    the borrower, while there is a claim. The full sum pays and ends it. Less is an offer.
//   accept    the lender. Takes the borrower's offer and ends it.
//   decide    the person both picked, once the borrower has answered or two days have passed, and
//             within seven days of the claim. Any sum from nothing up to the claim.
//   back      anyone, when the day has passed with no claim, or a claim is seven days old. It can
//             only pay the borrower.
//   withdraw  anyone, their own money, if a payment to them could not be delivered.
// There is no owner. Nobody can stop it, change it, or take from it any other way.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract ComesBack {
    enum State {
        None,
        Held,
        Claimed,
        Done
    }

    struct Loan {
        address borrower;
        uint64 backAt;
        State state;
        bool answered;
        address lender;
        uint64 claimedAt;
        address decider;
        uint64 lockedAt;
        uint128 amount;
        /// What the lender asks for.
        uint128 claim;
        /// What the borrower offers.
        uint128 offer;
        /// What the lender got in the end.
        uint128 paid;
        /// The fingerprint of the link both sides read: the thing, the names, the photo.
        bytes32 terms;
        /// The fingerprint of the lender's words and photo for a claim.
        bytes32 note;
    }

    /// How long the borrower has before the decider may go ahead without an answer.
    uint64 public constant ANSWER = 2 days;
    /// How long a claim lives. Unsettled, it goes back.
    uint64 public constant SETTLE = 7 days;
    uint64 public constant LONGEST = 400 days;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;
    uint256 public count;
    /// Payments that could not be delivered, waiting for their owner.
    mapping(address => uint256) public owed;
    /// The loan a lender's link was used for. A link works once.
    mapping(address => mapping(bytes32 => uint256)) public used;
    mapping(uint256 => Loan) private loans;
    mapping(address => uint256[]) private mine;

    event Locked(uint256 indexed id, address indexed lender, address indexed borrower, uint256 amount);
    event Claim(uint256 indexed id, uint256 sum, bytes32 note);
    event Answer(uint256 indexed id, uint256 sum);
    /// `paid` went to the lender and `returned` to the borrower.
    event Settled(uint256 indexed id, uint256 paid, uint256 returned, address by);
    event Withdrawn(address indexed who, uint256 amount);

    error NoAmount();
    error BadDay();
    error SamePerson();
    error LinkUsed(uint256 id);
    error NoLoan();
    error NotYours();
    error AlreadyOver();
    error AlreadyClaimed();
    error NoClaim();
    error TooMuch();
    error TooLate();
    error TooEarly(uint256 opensAt);
    error OfferChanged(uint256 offer);
    error NothingOwed();
    error NoCash();

    constructor(ICash cash_) {
        cash = cash_;
    }

    function lock(address lender, address decider, uint128 amount, uint64 backAt, bytes32 terms) external returns (uint256 id) {
        if (amount == 0) revert NoAmount();
        if (backAt <= block.timestamp || backAt > block.timestamp + LONGEST) revert BadDay();
        if (lender == address(0) || lender == msg.sender || decider == msg.sender || decider == lender) revert SamePerson();
        if (used[lender][terms] != 0) revert LinkUsed(used[lender][terms]);
        id = ++count;
        used[lender][terms] = id;
        Loan storage l = loans[id];
        l.borrower = msg.sender;
        l.lender = lender;
        l.decider = decider;
        l.amount = amount;
        l.backAt = backAt;
        l.lockedAt = uint64(block.timestamp);
        l.terms = terms;
        l.state = State.Held;
        mine[lender].push(id);
        mine[msg.sender].push(id);
        if (decider != address(0)) mine[decider].push(id);
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
        emit Locked(id, lender, msg.sender, amount);
    }

    function fine(uint256 id) external {
        Loan storage l = _open(id);
        if (msg.sender != l.lender) revert NotYours();
        _end(id, l, l.state == State.Claimed ? l.claim : l.amount, 0);
    }

    function claim(uint256 id, uint128 sum, bytes32 note) external {
        Loan storage l = _open(id);
        if (msg.sender != l.lender) revert NotYours();
        if (l.state == State.Claimed) revert AlreadyClaimed();
        if (sum == 0) revert NoAmount();
        if (sum > l.amount) revert TooMuch();
        if (block.timestamp >= l.backAt) revert TooLate();
        l.state = State.Claimed;
        l.claim = sum;
        l.note = note;
        l.claimedAt = uint64(block.timestamp);
        emit Claim(id, sum, note);
        _give(l.borrower, l.amount - sum);
    }

    function answer(uint256 id, uint128 sum) external {
        Loan storage l = _claimed(id);
        if (msg.sender != l.borrower) revert NotYours();
        if (sum > l.claim) revert TooMuch();
        l.answered = true;
        l.offer = sum;
        emit Answer(id, sum);
        if (sum == l.claim) _end(id, l, l.claim, sum);
    }

    /// `offer` is the sum the lender saw, so a changed offer cannot slip in front of the yes.
    function accept(uint256 id, uint128 offer) external {
        Loan storage l = _claimed(id);
        if (msg.sender != l.lender) revert NotYours();
        if (!l.answered || offer != l.offer) revert OfferChanged(l.offer);
        _end(id, l, l.claim, offer);
    }

    function decide(uint256 id, uint128 sum) external {
        Loan storage l = _claimed(id);
        if (msg.sender != l.decider) revert NotYours();
        if (sum > l.claim) revert TooMuch();
        if (!l.answered && block.timestamp < l.claimedAt + ANSWER) revert TooEarly(l.claimedAt + ANSWER);
        if (block.timestamp >= l.claimedAt + SETTLE) revert TooLate();
        _end(id, l, l.claim, sum);
    }

    function back(uint256 id) external {
        Loan storage l = _open(id);
        bool claimed = l.state == State.Claimed;
        uint256 due = claimed ? l.claimedAt + SETTLE : l.backAt;
        if (block.timestamp < due) revert TooEarly(due);
        _end(id, l, claimed ? l.claim : l.amount, 0);
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert NoCash();
        emit Withdrawn(msg.sender, amount);
    }

    // ------------------------------------------------------------ views

    function loan(uint256 id) external view returns (Loan memory) {
        if (loans[id].state == State.None) revert NoLoan();
        return loans[id];
    }

    /// A person's loans in any role, newest first, `skip` of them passed over.
    function loansOf(address who, uint256 skip, uint256 most) external view returns (uint256[] memory ids, Loan[] memory list) {
        uint256 all = mine[who].length;
        uint256 n = skip >= all ? 0 : all - skip;
        if (n > most) n = most;
        ids = new uint256[](n);
        list = new Loan[](n);
        for (uint256 i = 0; i < n; i++) {
            ids[i] = mine[who][all - 1 - skip - i];
            list[i] = loans[ids[i]];
        }
    }

    function howMany(address who) external view returns (uint256) {
        return mine[who].length;
    }

    // ------------------------------------------------------------ inside

    function _open(uint256 id) private view returns (Loan storage l) {
        l = loans[id];
        if (l.state == State.None) revert NoLoan();
        if (l.state == State.Done) revert AlreadyOver();
    }

    function _claimed(uint256 id) private view returns (Loan storage l) {
        l = _open(id);
        if (l.state != State.Claimed) revert NoClaim();
    }

    /// `held` is what is still in here for this loan. The loan is over before any CASH moves.
    function _end(uint256 id, Loan storage l, uint128 held, uint128 toLender) private {
        l.state = State.Done;
        l.paid = toLender;
        emit Settled(id, toLender, held - toLender, msg.sender);
        _give(l.lender, toLender);
        _give(l.borrower, held - toLender);
    }

    /// An account that cannot be paid must not hold up the other side, so its money waits for it.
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
