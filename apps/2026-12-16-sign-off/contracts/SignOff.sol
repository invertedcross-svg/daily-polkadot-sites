// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The personhood precompile's status read, as listed in Parity's prototypes
/// (`personhoodStatus(address, bytes32 context)` returning a status of 0 none, 1 lite, 2 full,
/// and the account's alias in that context). Called with a low-level staticcall so that a
/// missing or different precompile can never break a job.
interface IPersonhoodStatus {
    function personhoodStatus(address who, bytes32 context) external view returns (uint8 status, bytes32 contextAlias);
}

/// Sign Off: a freelancer is paid by itself when the client goes quiet.
///
/// The freelancer writes the job (amount, kickoff share, delivery date, checklist, rounds of
/// changes, review days) and shares a link. The client locks the whole amount. When the
/// freelancer delivers on time, the kickoff share is hers at once and a review clock starts.
/// The client can sign off, ask for one of the agreed rounds of changes, or, once those are
/// used, say something on the checklist is missing (one fix, then the rest goes back to the
/// client). If the client says nothing, the freelancer can collect the rest when the clock
/// runs out. Collecting publishes the key that opens the delivered files, and the contract
/// checks that key against the fingerprint given at delivery. Every deadline works both ways,
/// so neither side can freeze the money by doing nothing. There is no owner or admin.
contract SignOff {
    address internal constant PERSONHOOD = 0x000000000000000000000000000000000a010000;

    enum Phase {
        Open, // written, waiting for the client to lock
        Locked, // money held, waiting for the first delivery
        Delivered, // review clock running
        Changes, // client asked for a round of changes; waiting for the new delivery
        Flagged, // client said a checklist item is missing; waiting for the one fix
        Released, // client signed off; freelancer can collect
        Paid, // freelancer collected; key published
        Refunded, // the rest belongs to the client
        Cancelled // freelancer withdrew the job before it was locked
    }

    struct Job {
        address freelancer;
        address client;
        uint128 amount; // in the contract's 18-decimal units (planck x 1e8)
        uint128 kickoffAmount;
        uint64 deliverBy; // current delivery deadline (seconds)
        uint64 deliveredAt; // latest delivery
        uint64 reviewEnds; // end of the current review clock
        uint64 createdAt;
        uint16 kickoffBps; // share paid on the first on-time delivery, at most 5000
        uint8 reviewDays;
        uint8 turnaroundDays;
        uint8 rounds;
        uint8 roundsUsed;
        uint8 flaggedItem; // 1-based checklist line, 0 when none
        uint8 freelancerPerson; // personhood status recorded at create (255 = not checked)
        uint8 clientPerson; // recorded at lock
        bool peopleOnly;
        bool isFix; // the current delivery answers a "something's missing"
        bool kickoffPaid;
        bool refundTaken;
        Phase phase;
        bytes32 inviteHash; // keccak256(invite secret from the link)
        bytes32 keyHash; // keccak256(the freelancer's file secret)
        bytes32 key; // published at collect
        string title;
        string checklist; // newline-separated, 1 to 8 lines
        string previewCid;
        string filesCid;
    }

    struct Stats {
        uint32 paidJobs;
        uint32 refundedJobs;
        uint128 paidTotal;
    }

    uint256 public constant MAX_AMOUNT = 1e30;
    uint64 public constant FILES_KEPT = 12 days; // collect within this of the latest delivery
    bytes32 public immutable personhoodContext;

    Job[] internal jobs;
    mapping(address => uint256[]) internal mine;
    mapping(address => Stats) internal stats;

    event Created(uint256 indexed id, address indexed freelancer, uint256 amount, uint64 deliverBy);
    event Cancelled(uint256 indexed id);
    event Locked(uint256 indexed id, address indexed client, uint8 personhood);
    event Delivered(uint256 indexed id, uint64 reviewEnds, uint256 kickoffPaid, bool isFix);
    event ChangesAsked(uint256 indexed id, uint8 roundsUsed, uint64 deliverBy);
    event Flagged(uint256 indexed id, uint8 item, uint64 deliverBy);
    event SignedOff(uint256 indexed id);
    event Collected(uint256 indexed id, uint256 amount, bytes32 key);
    event Refunded(uint256 indexed id, uint256 amount, uint8 reason);
    event RefundTaken(uint256 indexed id, uint256 amount);
    event Reshared(uint256 indexed id, string filesCid);

    error NotFound();
    error NotFreelancer();
    error NotClient();
    error SelfDeal();
    error WrongPhase();
    error WrongAmount();
    error BadTerms();
    error BadInvite();
    error BadKey();
    error TooEarly();
    error TooLate();
    error NoRoundsLeft();
    error ChangesLeft();
    error NotAPerson();
    error NothingToTake();
    error TransferFailed();

    constructor(bytes32 context) {
        personhoodContext = context;
    }

    // ---- writes ----

    struct Terms {
        string title;
        string checklist;
        uint128 amount;
        uint16 kickoffBps;
        uint64 deliverBy;
        uint8 rounds;
        uint8 reviewDays;
        uint8 turnaroundDays;
        bool peopleOnly;
        bytes32 inviteHash;
    }

    function create(Terms calldata t) external returns (uint256 id) {
        uint256 lines = _lines(t.checklist);
        if (
            t.amount == 0 || t.amount > MAX_AMOUNT || t.kickoffBps > 5000 || t.rounds > 5 || t.reviewDays < 3
                || t.reviewDays > 7 || t.turnaroundDays < 1 || t.turnaroundDays > 7 || bytes(t.title).length == 0
                || bytes(t.title).length > 80 || lines == 0 || lines > 8 || bytes(t.checklist).length > 600
                || t.inviteHash == bytes32(0)
        ) revert BadTerms();
        if (t.deliverBy < block.timestamp + 1 hours || t.deliverBy > block.timestamp + 90 days) revert BadTerms();

        id = jobs.length;
        Job storage j = jobs.push();
        j.freelancer = msg.sender;
        j.amount = t.amount;
        j.kickoffBps = t.kickoffBps;
        j.kickoffAmount = uint128((uint256(t.amount) * t.kickoffBps) / 10_000);
        j.deliverBy = t.deliverBy;
        j.createdAt = uint64(block.timestamp);
        j.rounds = t.rounds;
        j.reviewDays = t.reviewDays;
        j.turnaroundDays = t.turnaroundDays;
        j.peopleOnly = t.peopleOnly;
        j.inviteHash = t.inviteHash;
        j.title = t.title;
        j.checklist = t.checklist;
        j.freelancerPerson = _person(msg.sender);
        mine[msg.sender].push(id);
        emit Created(id, msg.sender, t.amount, t.deliverBy);
    }

    function cancel(uint256 id) external {
        Job storage j = _job(id);
        if (msg.sender != j.freelancer) revert NotFreelancer();
        if (j.phase != Phase.Open) revert WrongPhase();
        j.phase = Phase.Cancelled;
        emit Cancelled(id);
    }

    function lock(uint256 id, bytes32 invite) external payable {
        Job storage j = _job(id);
        if (j.phase != Phase.Open) revert WrongPhase();
        if (msg.sender == j.freelancer) revert SelfDeal();
        if (keccak256(abi.encodePacked(invite)) != j.inviteHash) revert BadInvite();
        if (block.timestamp >= j.deliverBy) revert TooLate();
        if (msg.value != j.amount) revert WrongAmount();
        uint8 p = _person(msg.sender);
        if (j.peopleOnly && (p == 0 || p == 255)) revert NotAPerson();
        j.client = msg.sender;
        j.clientPerson = p;
        j.phase = Phase.Locked;
        mine[msg.sender].push(id);
        emit Locked(id, msg.sender, p);
    }

    function deliver(uint256 id, string calldata previewCid, string calldata filesCid, bytes32 keyHash) external {
        Job storage j = _job(id);
        if (msg.sender != j.freelancer) revert NotFreelancer();
        Phase ph = j.phase;
        if (ph != Phase.Locked && ph != Phase.Changes && ph != Phase.Flagged) revert WrongPhase();
        if (block.timestamp > j.deliverBy) revert TooLate();
        if (
            bytes(previewCid).length == 0 || bytes(previewCid).length > 128 || bytes(filesCid).length == 0
                || bytes(filesCid).length > 128 || keyHash == bytes32(0)
        ) revert BadTerms();
        // The key is fixed by the first delivery, so the published key opens every version.
        if (j.keyHash != bytes32(0) && keyHash != j.keyHash) revert BadKey();

        j.previewCid = previewCid;
        j.filesCid = filesCid;
        j.keyHash = keyHash;
        j.isFix = ph == Phase.Flagged;
        j.deliveredAt = uint64(block.timestamp);
        j.reviewEnds = uint64(block.timestamp) + uint64(j.reviewDays) * 1 days;
        j.phase = Phase.Delivered;

        uint256 pay = 0;
        if (!j.kickoffPaid) {
            j.kickoffPaid = true;
            pay = j.kickoffAmount;
        }
        emit Delivered(id, j.reviewEnds, pay, j.isFix);
        if (pay > 0) _send(pay);
    }

    function askChanges(uint256 id) external {
        Job storage j = _job(id);
        if (msg.sender != j.client) revert NotClient();
        if (j.phase != Phase.Delivered) revert WrongPhase();
        if (block.timestamp >= j.reviewEnds) revert TooLate();
        if (j.isFix || j.roundsUsed >= j.rounds) revert NoRoundsLeft();
        j.roundsUsed += 1;
        j.deliverBy = uint64(block.timestamp) + uint64(j.turnaroundDays) * 1 days;
        j.phase = Phase.Changes;
        emit ChangesAsked(id, j.roundsUsed, j.deliverBy);
    }

    function flag(uint256 id, uint8 item) external {
        Job storage j = _job(id);
        if (msg.sender != j.client) revert NotClient();
        if (j.phase != Phase.Delivered) revert WrongPhase();
        if (block.timestamp >= j.reviewEnds) revert TooLate();
        if (j.roundsUsed < j.rounds) revert ChangesLeft();
        if (item == 0 || item > _lines(j.checklist)) revert BadTerms();
        j.flaggedItem = item;
        if (j.isFix) {
            // The one fix didn't satisfy the client: the rest goes back, the files stay locked.
            uint256 back = uint256(j.amount) - j.kickoffAmount;
            j.phase = Phase.Refunded;
            j.refundTaken = true;
            stats[j.freelancer].refundedJobs += 1;
            emit Refunded(id, back, 1);
            emit RefundTaken(id, back);
            if (back > 0) _send(back);
            return;
        }
        j.deliverBy = uint64(block.timestamp) + uint64(j.turnaroundDays) * 1 days;
        j.phase = Phase.Flagged;
        emit Flagged(id, item, j.deliverBy);
    }

    function giveBack(uint256 id) external {
        Job storage j = _job(id);
        if (msg.sender != j.freelancer) revert NotFreelancer();
        Phase ph = j.phase;
        if (ph != Phase.Locked && ph != Phase.Delivered && ph != Phase.Changes && ph != Phase.Flagged) {
            revert WrongPhase();
        }
        j.phase = Phase.Refunded;
        stats[j.freelancer].refundedJobs += 1;
        emit Refunded(id, uint256(j.amount) - (j.kickoffPaid ? j.kickoffAmount : 0), 2);
    }

    function signOff(uint256 id) external {
        Job storage j = _job(id);
        if (msg.sender != j.client) revert NotClient();
        if (j.phase != Phase.Delivered) revert WrongPhase();
        j.phase = Phase.Released;
        emit SignedOff(id);
    }

    function collect(uint256 id, bytes32 secret) external {
        Job storage j = _job(id);
        if (msg.sender != j.freelancer) revert NotFreelancer();
        if (j.phase == Phase.Delivered) {
            if (block.timestamp < j.reviewEnds) revert TooEarly();
        } else if (j.phase != Phase.Released) {
            revert WrongPhase();
        }
        if (block.timestamp > uint256(j.deliveredAt) + FILES_KEPT) revert TooLate();
        if (keccak256(abi.encodePacked(secret)) != j.keyHash) revert BadKey();
        uint256 rest = uint256(j.amount) - j.kickoffAmount;
        j.key = secret;
        j.phase = Phase.Paid;
        Stats storage s = stats[msg.sender];
        s.paidJobs += 1;
        s.paidTotal += j.amount;
        emit Collected(id, rest, secret);
        if (rest > 0) _send(rest);
    }

    function reclaim(uint256 id) external {
        Job storage j = _job(id);
        if (msg.sender != j.client) revert NotClient();
        Phase ph = j.phase;
        if (ph == Phase.Locked || ph == Phase.Changes || ph == Phase.Flagged) {
            // A missed delivery deadline.
            if (block.timestamp <= j.deliverBy) revert TooEarly();
            j.phase = Phase.Refunded;
            stats[j.freelancer].refundedJobs += 1;
            emit Refunded(id, uint256(j.amount) - (j.kickoffPaid ? j.kickoffAmount : 0), 3);
        } else if (ph == Phase.Delivered || ph == Phase.Released) {
            // The freelancer never collected while the files were kept.
            if (block.timestamp <= uint256(j.deliveredAt) + FILES_KEPT) revert TooEarly();
            j.phase = Phase.Refunded;
            stats[j.freelancer].refundedJobs += 1;
            emit Refunded(id, uint256(j.amount) - j.kickoffAmount, 4);
        } else if (ph != Phase.Refunded) {
            revert WrongPhase();
        }
        if (j.refundTaken) revert NothingToTake();
        j.refundTaken = true;
        uint256 back = uint256(j.amount) - (j.kickoffPaid ? j.kickoffAmount : 0);
        emit RefundTaken(id, back);
        if (back > 0) _send(back);
    }

    function reshare(uint256 id, string calldata filesCid) external {
        Job storage j = _job(id);
        if (msg.sender != j.freelancer) revert NotFreelancer();
        if (j.phase != Phase.Paid) revert WrongPhase();
        if (bytes(filesCid).length == 0 || bytes(filesCid).length > 128) revert BadTerms();
        j.filesCid = filesCid;
        emit Reshared(id, filesCid);
    }

    // ---- views ----

    function nextId() external view returns (uint256) {
        return jobs.length;
    }

    function getJob(uint256 id) external view returns (Job memory) {
        if (id >= jobs.length) revert NotFound();
        return jobs[id];
    }

    function jobsOf(address who) external view returns (uint256[] memory) {
        return mine[who];
    }

    function statsOf(address who) external view returns (Stats memory) {
        return stats[who];
    }

    // ---- internals ----

    function _job(uint256 id) internal view returns (Job storage) {
        if (id >= jobs.length) revert NotFound();
        return jobs[id];
    }

    function _send(uint256 value) internal {
        (bool ok,) = payable(msg.sender).call{value: value}("");
        if (!ok) revert TransferFailed();
    }

    /// 0 none, 1 lite, 2 full, 255 when the precompile didn't answer.
    function _person(address who) internal view returns (uint8) {
        (bool ok, bytes memory out) = PERSONHOOD.staticcall(
            abi.encodeWithSelector(IPersonhoodStatus.personhoodStatus.selector, who, personhoodContext)
        );
        if (!ok || out.length < 64) return 255;
        (uint256 status,) = abi.decode(out, (uint256, bytes32));
        return status > 2 ? 255 : uint8(status);
    }

    function _lines(string memory s) internal pure returns (uint256 n) {
        bytes memory b = bytes(s);
        if (b.length == 0) return 0;
        n = 1;
        for (uint256 i = 0; i < b.length; i++) {
            if (b[i] == 0x0a) n++;
        }
    }
}
