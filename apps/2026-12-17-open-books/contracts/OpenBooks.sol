// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The personhood precompile's status read (Parity's prototypes; answers on Paseo Next, probe of
/// 17 Dec 2026): a status of 0 none, 1 lite, 2 full, and the account's alias in a context. One
/// human has one alias per context, whichever account asks, so two accounts with the same alias
/// are the same person. Called with a low-level staticcall so a missing precompile can't break a fund.
interface IPersonhoodStatus {
    function personhoodStatus(address who, bytes32 context) external view returns (uint8 status, bytes32 contextAlias);
}

/// The ERC20 face of CASH (pUSD, asset 50000413) on Asset Hub, at 0x02faf21d00000000000000000000000001200000.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// Open Books: one public fund, spent the way the voters who approved it were promised.
///
/// The fund's budget lines and curators are fixed when it is created, before the referendum
/// that funds it is submitted; no function can change them. The referendum's treasury spend pays
/// CASH to this contract's address, and the page checks that on Asset Hub. Anyone may ask to be
/// paid from a line, up to what is left on it (open requests hold their amount). Curators sign;
/// the signature that reaches the number needed pays the payee at once.
///
/// The rules the contract keeps:
/// - a payout never exceeds what is left on its line;
/// - a payee never signs their own payout, and no two signatures on a payout may come from the
///   same human (the same personhood alias), nor from the payee's human;
/// - a payee the personhood precompile doesn't vouch for needs every curator's signature, so no
///   single curator can slip money to a second account of their own;
/// - a curator, or anyone who is the same human as a curator, is paid only from the curators' line;
/// - when the fund is for verified people only, a curator the precompile doesn't vouch for can't sign;
/// - requests expire after 30 days and their hold is released.
/// There is no owner or admin.
contract OpenBooks {
    address internal constant PERSONHOOD = 0x000000000000000000000000000000000a010000;
    uint256 public constant REQUEST_DAYS = 30;
    uint32 public constant NO_LINE = type(uint32).max;

    enum State {
        Open,
        Paid,
        Refused,
        Withdrawn,
        Expired
    }

    struct Line {
        string name;
        uint256 approved; // CASH base units (6 decimals)
        uint256 spent;
        uint256 held; // by open requests
    }

    struct Request {
        uint32 line;
        address payee;
        uint256 amount;
        string purpose;
        string link;
        uint64 askedAt;
        uint64 expiresAt;
        uint64 settledAt;
        uint8 payeePerson; // 0 none, 1 lite, 2 full, 255 not answered
        bytes32 payeeAlias;
        bool payeeIsCurator;
        uint8 needed;
        uint8 signatures;
        uint8 refusals;
        uint32 signedMask; // bit i: curators[i] signed
        uint32 refusedMask;
        State state;
    }

    struct Info {
        string name;
        string purpose;
        uint8 threshold;
        uint8 curatorCount;
        uint32 curatorLine;
        bool peopleOnly;
        uint64 createdAt;
        uint64 createdBlock;
        uint32 referendum; // noted by a curator, 0 when none (the page checks it on Asset Hub)
        bool referendumNoted;
        uint256 approvedTotal;
        uint256 spentTotal;
        uint256 heldTotal;
        uint256 toppedUp; // CASH that came in through topUp (labelled as such, not a treasury spend)
        uint256 balance;
        uint256 requestCount;
    }

    ICash public immutable cash;
    bytes32 public immutable personhoodContext;
    string public name;
    string public purpose;
    uint8 public immutable threshold;
    uint32 public immutable curatorLine;
    bool public immutable peopleOnly;
    uint64 public immutable createdAt;
    uint64 public immutable createdBlock;

    address[] internal curatorList;
    mapping(address => uint256) internal curatorSlot; // index + 1
    Line[] internal lineList;
    Request[] internal requests;
    mapping(uint256 => mapping(uint256 => bytes32)) internal signerAlias; // request => curator index => alias
    mapping(uint256 => mapping(uint256 => uint8)) internal signerPerson;
    uint32 public referendum;
    bool public referendumNoted;
    uint256 public toppedUp;
    uint256 public spentTotal;
    uint256 public heldTotal;
    uint256 public approvedTotal;

    event Created(string name, uint256 approvedTotal, uint8 threshold, uint8 curators);
    event ToppedUp(address indexed from, uint256 amount);
    event Asked(uint256 indexed id, uint32 indexed line, address indexed payee, uint256 amount, uint8 needed);
    event Signed(uint256 indexed id, address indexed curator, uint8 signatures, uint8 needed, uint8 person);
    event Paid(uint256 indexed id, uint32 indexed line, address indexed payee, uint256 amount);
    event Refused(uint256 indexed id, address indexed curator, bool closed);
    event Withdrawn(uint256 indexed id);
    event Expired(uint256 indexed id);
    event ReferendumNoted(uint32 indexed index, address indexed curator);

    error BadFund();
    error BadRequest();
    error NotFound();
    error NotCurator();
    error NotPayee();
    error OverLine();
    error CuratorPayWrongLine();
    error NotOpen();
    error TooLate();
    error NotYet();
    error AlreadyVoted();
    error SelfSign();
    error SameHuman();
    error NotAPerson();
    error NotFunded();
    error NoCash();
    error TransferFailed();
    error AlreadyNoted();

    constructor(
        ICash cash_,
        bytes32 context,
        string memory name_,
        string memory purpose_,
        string[] memory lineNames,
        uint256[] memory lineAmounts,
        uint32 curatorLine_,
        address[] memory curators_,
        uint8 threshold_,
        bool peopleOnly_
    ) {
        if (address(cash_) == address(0) || bytes(name_).length == 0 || bytes(name_).length > 80) revert BadFund();
        if (bytes(purpose_).length > 280) revert BadFund();
        if (curatorLine_ != NO_LINE && curatorLine_ >= lineNames.length) revert BadFund();
        if (curators_.length < 2 || curators_.length > 7 || threshold_ < 2 || threshold_ > curators_.length) revert BadFund();
        approvedTotal = _setLines(lineNames, lineAmounts);
        _setCurators(curators_);
        cash = cash_;
        personhoodContext = context;
        name = name_;
        purpose = purpose_;
        threshold = threshold_;
        curatorLine = curatorLine_;
        peopleOnly = peopleOnly_;
        createdAt = uint64(block.timestamp);
        createdBlock = uint64(block.number);
        emit Created(name_, approvedTotal, threshold_, uint8(curators_.length));
    }

    function _setLines(string[] memory lineNames, uint256[] memory lineAmounts) internal returns (uint256 total) {
        uint256 nl = lineNames.length;
        if (nl == 0 || nl > 12 || lineAmounts.length != nl) revert BadFund();
        for (uint256 i; i < nl; i++) {
            if (lineAmounts[i] == 0 || bytes(lineNames[i]).length == 0 || bytes(lineNames[i]).length > 40) revert BadFund();
            lineList.push(Line(lineNames[i], lineAmounts[i], 0, 0));
            total += lineAmounts[i];
        }
    }

    function _setCurators(address[] memory curators_) internal {
        for (uint256 i; i < curators_.length; i++) {
            address c = curators_[i];
            if (c == address(0) || curatorSlot[c] != 0) revert BadFund();
            curatorList.push(c);
            curatorSlot[c] = i + 1;
        }
    }

    // ------------------------------------------------------------------ money in

    /// Adds CASH the caller has approved. Treasury spends arrive as plain transfers instead;
    /// the page tells the two apart by this running total.
    function topUp(uint256 amount) external {
        if (amount == 0) revert BadRequest();
        uint256 before = cash.balanceOf(address(this));
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transferFrom.selector, msg.sender, address(this), amount));
        if (!ok || (out.length > 0 && !abi.decode(out, (bool)))) revert NoCash();
        if (cash.balanceOf(address(this)) < before + amount) revert NoCash();
        toppedUp += amount;
        emit ToppedUp(msg.sender, amount);
    }

    // ------------------------------------------------------------------ requests

    /// Ask to be paid `amount` from line `line`, to the caller's own account.
    function ask(uint32 line, uint256 amount, string calldata purpose_, string calldata link) external returns (uint256 id) {
        if (line >= lineList.length) revert BadRequest();
        if (amount == 0 || bytes(purpose_).length == 0 || bytes(purpose_).length > 160 || bytes(link).length > 200) {
            revert BadRequest();
        }
        id = _newRequest(line, amount);
        Request storage r = requests[id];
        r.purpose = purpose_;
        r.link = link;
        emit Asked(id, line, msg.sender, amount, r.needed);
    }

    /// Holds `amount` on `line` for the caller and records who asked and how many signatures it needs.
    /// Split out of `ask` to keep the compiler's stack small.
    function _newRequest(uint32 line, uint256 amount) internal returns (uint256 id) {
        Line storage l = lineList[line];
        if (amount > l.approved - l.spent - l.held) revert OverLine();
        (uint8 person, bytes32 alias_) = _person(msg.sender);
        bool isCurator = curatorSlot[msg.sender] != 0 || (alias_ != bytes32(0) && _curatorAliasMatches(alias_));
        if (isCurator && line != curatorLine) revert CuratorPayWrongLine();
        uint256 nc = curatorList.length;
        uint8 needed;
        if (isCurator) {
            // The payee's own seat can't sign, so the others carry it.
            needed = threshold <= nc - 1 ? threshold : uint8(nc - 1);
        } else if (person == 1 || person == 2) {
            needed = threshold;
        } else {
            needed = uint8(nc); // nobody vouches the payee is a different human: every curator signs
        }
        l.held += amount;
        heldTotal += amount;
        id = requests.length;
        Request storage r = requests.push();
        r.line = line;
        r.payee = msg.sender;
        r.amount = amount;
        r.askedAt = uint64(block.timestamp);
        r.expiresAt = uint64(block.timestamp + REQUEST_DAYS * 1 days);
        r.payeePerson = person;
        r.payeeAlias = alias_;
        r.payeeIsCurator = isCurator;
        r.needed = needed;
    }

    /// A curator signs. The signature that reaches the number needed pays the payee.
    function sign(uint256 id) external {
        Request storage r = _open(id);
        uint256 i = _curatorIndex(msg.sender);
        uint32 bit = uint32(1) << uint32(i);
        if ((r.signedMask | r.refusedMask) & bit != 0) revert AlreadyVoted();
        if (msg.sender == r.payee) revert SelfSign();
        (uint8 person, bytes32 alias_) = _checkSigner(id, r);
        if (r.signatures + 1 >= r.needed && cash.balanceOf(address(this)) < r.amount) revert NotFunded();
        signerAlias[id][i] = alias_;
        signerPerson[id][i] = person;
        r.signedMask |= bit;
        r.signatures += 1;
        emit Signed(id, msg.sender, r.signatures, r.needed, person);
        if (r.signatures >= r.needed) _payOut(id, r);
    }

    /// The signer's personhood: verified when the fund needs it, and never the payee's or another
    /// signer's alias.
    function _checkSigner(uint256 id, Request storage r) internal view returns (uint8 person, bytes32 alias_) {
        (person, alias_) = _person(msg.sender);
        if (peopleOnly && !(person == 1 || person == 2)) revert NotAPerson();
        if (alias_ == bytes32(0)) return (person, alias_);
        if (alias_ == r.payeeAlias) revert SelfSign();
        uint256 nc = curatorList.length;
        for (uint256 j; j < nc; j++) {
            if (r.signedMask & (uint32(1) << uint32(j)) != 0 && signerAlias[id][j] == alias_) revert SameHuman();
        }
    }

    function _payOut(uint256 id, Request storage r) internal {
        Line storage l = lineList[r.line];
        l.held -= r.amount;
        l.spent += r.amount;
        heldTotal -= r.amount;
        spentTotal += r.amount;
        r.state = State.Paid;
        r.settledAt = uint64(block.timestamp);
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transfer.selector, r.payee, r.amount));
        if (!ok || (out.length > 0 && !abi.decode(out, (bool)))) revert TransferFailed();
        emit Paid(id, r.line, r.payee, r.amount);
    }

    /// A curator says no. Once too few curators are left to reach the number needed, it closes.
    function refuse(uint256 id) external {
        Request storage r = _open(id);
        uint256 i = _curatorIndex(msg.sender);
        uint32 bit = uint32(1) << uint32(i);
        if ((r.signedMask | r.refusedMask) & bit != 0) revert AlreadyVoted();
        r.refusedMask |= bit;
        r.refusals += 1;
        bool closed = curatorList.length - r.refusals < r.needed;
        if (closed) _release(r, State.Refused);
        emit Refused(id, msg.sender, closed);
    }

    /// The payee takes their request back.
    function withdraw(uint256 id) external {
        Request storage r = _open(id);
        if (msg.sender != r.payee) revert NotPayee();
        _release(r, State.Withdrawn);
        emit Withdrawn(id);
    }

    /// Anyone can close a request whose 30 days have run out, freeing its hold on the line.
    function expire(uint256 id) external {
        if (id >= requests.length) revert NotFound();
        Request storage r = requests[id];
        if (r.state != State.Open) revert NotOpen();
        if (block.timestamp <= r.expiresAt) revert NotYet();
        _release(r, State.Expired);
        emit Expired(id);
    }

    /// A curator notes which referendum funds this fund, once. The page checks the claim on Asset Hub.
    function noteReferendum(uint32 index) external {
        _curatorIndex(msg.sender);
        if (referendumNoted) revert AlreadyNoted();
        referendumNoted = true;
        referendum = index;
        emit ReferendumNoted(index, msg.sender);
    }

    // ------------------------------------------------------------------ reads

    function info() external view returns (Info memory o) {
        // Field by field: a 16-field struct literal is too deep for the compiler's stack.
        o.name = name;
        o.purpose = purpose;
        o.threshold = threshold;
        o.curatorCount = uint8(curatorList.length);
        o.curatorLine = curatorLine;
        o.peopleOnly = peopleOnly;
        o.createdAt = createdAt;
        o.createdBlock = createdBlock;
        o.referendum = referendum;
        o.referendumNoted = referendumNoted;
        o.approvedTotal = approvedTotal;
        o.spentTotal = spentTotal;
        o.heldTotal = heldTotal;
        o.toppedUp = toppedUp;
        o.balance = cash.balanceOf(address(this));
        o.requestCount = requests.length;
    }

    function lines() external view returns (Line[] memory) {
        return lineList;
    }

    function curators() external view returns (address[] memory) {
        return curatorList;
    }

    function getRequest(uint256 id) external view returns (Request memory) {
        if (id >= requests.length) revert NotFound();
        return requests[id];
    }

    /// Requests from `from`, at most `count`, newest last.
    function requestsFrom(uint256 from, uint256 count) external view returns (Request[] memory out) {
        uint256 n = requests.length;
        if (from >= n) return new Request[](0);
        uint256 end = from + count > n ? n : from + count;
        out = new Request[](end - from);
        for (uint256 i = from; i < end; i++) out[i - from] = requests[i];
    }

    /// For request `id`, each curator's personhood status when they signed (255 when not signed or not answered).
    function signerPersons(uint256 id) external view returns (uint8[] memory out) {
        if (id >= requests.length) revert NotFound();
        uint256 nc = curatorList.length;
        out = new uint8[](nc);
        for (uint256 j; j < nc; j++) {
            out[j] = requests[id].signedMask & (uint32(1) << uint32(j)) != 0 ? signerPerson[id][j] : 255;
        }
    }

    // ------------------------------------------------------------------ internals

    function _open(uint256 id) internal view returns (Request storage r) {
        if (id >= requests.length) revert NotFound();
        r = requests[id];
        if (r.state != State.Open) revert NotOpen();
        if (block.timestamp > r.expiresAt) revert TooLate();
    }

    function _curatorIndex(address who) internal view returns (uint256) {
        uint256 slot = curatorSlot[who];
        if (slot == 0) revert NotCurator();
        return slot - 1;
    }

    function _release(Request storage r, State to) internal {
        lineList[r.line].held -= r.amount;
        heldTotal -= r.amount;
        r.state = to;
        r.settledAt = uint64(block.timestamp);
    }

    function _curatorAliasMatches(bytes32 alias_) internal view returns (bool) {
        uint256 nc = curatorList.length;
        for (uint256 j; j < nc; j++) {
            (, bytes32 a) = _person(curatorList[j]);
            if (a == alias_) return true;
        }
        return false;
    }

    /// (status, alias): status 0 none, 1 lite, 2 full, 255 when the precompile didn't answer.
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
