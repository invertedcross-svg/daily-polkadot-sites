import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/dm-mono/latin-400.css";
import "@fontsource/dm-mono/latin-500.css";
import "./style.css";
import { SignerManager, HostProvider, DevProvider, type SignerAccount } from "@parity/product-sdk-signer";
import { requestPermission } from "@parity/product-sdk-host";
import { createChainClient } from "@parity/product-sdk-chain-client";
import { paseo_asset_hub } from "@parity/product-sdk-descriptors/paseo-asset-hub";
import { submitAndWatch } from "@parity/product-sdk-tx";
import { ss58ToH160 } from "@parity/product-sdk-address";
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, bytesToHex, hexToBytes, type Abi, type Hex } from "viem";
import site from "../site.json";
import artifact from "../contracts/build/SquareOff.json";
import book from "../contracts/deployments.json";
import {
  type Game, OPEN, PLAYING, OVER, NO_LINE, SIZES, SEATS, TURN_TIMES, INKS, ERROR_WORDS,
  lineCount, seg, boxesOf, has, sideCount, ownerOf, lineName, applyLine, playLine, scores, verdict, isLate, lateBy,
  fmtSpan, turnLabel, checkName, cleanName, gameIdFromHash, shortAddr, houseMove, practiceGame, listNames, leaders,
} from "./game";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ABI = artifact.abi as Abi;
const CONTRACT = book.contracts.SquareOff.address as Hex;
/** Who reads when nobody is signed in: the public dev account, for dry runs only. */
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const PLANCK = 10n ** 10n;
const SITE_URL = `https://${site.name.replace(/\.paseo$/, "")}.paseo.li/`;
const SVGNS = "http://www.w3.org/2000/svg";
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const openChain = () => createChainClient({ chains: { assetHub: paseo_asset_hub } });
type Chain = Awaited<ReturnType<typeof openChain>>;
let chain: Chain | null = null;
let me: SignerAccount | null = null;
let myH160: string | null = null;
let free: bigint | null = null;
let canSubmit = false;
let busy = false;
let hostState: "looking" | "browser" | "no-account" | "ready" | "error" = "looking";

// ── Remembered choices (this device only) ──
const KEY = "square-off:";
const load = (k: string) => { try { return localStorage.getItem(KEY + k) ?? ""; } catch { return ""; } };
const store = (k: string, v: string) => { try { localStorage.setItem(KEY + k, v); } catch { /* storage off */ } };

// ── Contract calls ──
class ContractError extends Error { constructor(m: string, public code?: string) { super(m); } }
function plainRevert(data: Hex): ContractError {
  try {
    const e = decodeErrorResult({ abi: ABI, data });
    return new ContractError(ERROR_WORDS[e.errorName] ?? "Paseo turned the request down.", e.errorName);
  } catch { return new ContractError("Paseo turned the request down."); }
}
interface DryRun { data: Hex; weight: { ref_time: bigint; proof_size: bigint }; deposit: bigint }
async function dryRun(fn: string, args: unknown[], origin = me?.address ?? READER): Promise<DryRun> {
  if (!chain) throw new ContractError("Not connected to Paseo yet.");
  const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const r = await chain.assetHub.apis.ReviveApi.call(origin, CONTRACT, 0n, undefined, undefined, hexToBytes(input) as never, { at: "best" });
  if (!r.result.success) throw new ContractError("Paseo couldn't run the request. Try again in a moment.");
  const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
  const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as Hex;
  if (out.flags & 1) throw plainRevert(data);
  const dep = r.max_storage_deposit as { type: string; value: bigint };
  return { data, weight: r.weight_required, deposit: dep.type === "Charge" ? dep.value : 0n };
}
async function read<T>(fn: string, args: unknown[]): Promise<T> {
  const { data } = await dryRun(fn, args);
  return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
}

type RawGame = [number, number, number, number, number, bigint, number, number, bigint, bigint, readonly string[], readonly string[], bigint];
async function fetchGame(id: number): Promise<Game> {
  const r = await read<RawGame>("getGame", [BigInt(id)]);
  return {
    id, size: r[0], seats: r[1], status: r[2], turn: r[3], turnSeconds: r[4], lastMoveAt: Number(r[5]), moves: r[6],
    lastLine: r[7], lines: r[8], boxes: r[9], players: r[10].map((a, i) => ({ address: a, name: r[11][i] })), now: Number(r[12]),
  };
}
interface Row { id: number; size: number; seats: number; status: number; turn: number; me: number; moves: number; lastMoveAt: number; turnSeconds: number; boxes: bigint; names: string[] }
type RawRow = { id: bigint; size: number; seats: number; status: number; turn: number; me: number; moves: number; lastMoveAt: bigint; turnSeconds: number; boxes: bigint; names: readonly string[] };
async function fetchMine(): Promise<Row[]> {
  if (!myH160) return [];
  const [rows] = await read<[readonly RawRow[], bigint]>("gamesOf", [myH160, 0n, 12n]);
  return rows.map((r) => ({ ...r, id: Number(r.id), lastMoveAt: Number(r.lastMoveAt), names: [...r.names] }));
}

// ── State ──
type View = "home" | "game" | "loading" | "missing";
let view: View = "home";
let current: Game | null = null;
let practice = false;
let readAt = 0;
let pick: number | null = null;
let sending: number | null = null;
type Fresh = { line: number; boxes: [number, number][] } | null;
let fresh: Fresh = null;
let focusLine = 0;
let houseTimer = 0;
let mine: Row[] | null = null;

const chainNow = () => (current ? current.now + Math.floor((Date.now() - readAt) / 1000) : Math.floor(Date.now() / 1000));
const meIndex = (g: Game | null = current) => {
  if (!g) return -1;
  if (practice) return 0;
  if (!myH160) return -1;
  return g.players.findIndex((p) => p.address.toLowerCase() === myH160);
};
const inkOf = (seat: number) => INKS[seat % INKS.length];
const nameOf = (g: Game, seat: number) => (seat === meIndex(g) ? "You" : g.players[seat]?.name ?? "");
const canAct = () => {
  const g = current;
  if (!g || g.status !== PLAYING || busy) return false;
  if (practice) return g.turn === 0 && !houseTimer;
  return meIndex() === g.turn && hostState === "ready" && !!chain;
};

// ── Start form ──
let size: number = Number(load("size")) || 4;
let seats: number = Number(load("seats")) || 2;
let turnSeconds: number = Number(load("turn")) || 86400;
if (!SIZES.includes(size as never)) size = 4;
if (!SEATS.includes(seats as never)) seats = 2;
if (!TURN_TIMES.some((t) => t.seconds === turnSeconds)) turnSeconds = 86400;
let showErrors = false;

function chips(id: string, name: string, items: { value: number; label: string; sub?: string }[], selected: number) {
  $(id).innerHTML = items.map((it) =>
    `<label><input type="radio" name="${name}" value="${it.value}" ${it.value === selected ? "checked" : ""}/><span><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span></label>`).join("");
}
function renderChips() {
  chips("sizes", "size", SIZES.map((n) => ({ value: n, label: `${n}×${n}`, sub: `${n * n} boxes` })), size);
  chips("seats", "seats", SEATS.map((n) => ({ value: n, label: String(n) })), seats);
  chips("times", "turn", TURN_TIMES.map((t) => ({ value: t.seconds, label: t.label.split(" ")[0], sub: t.label.split(" ")[1] })), turnSeconds);
}
$("sizes").addEventListener("change", (e) => { size = Number((e.target as HTMLInputElement).value); store("size", String(size)); });
$("seats").addEventListener("change", (e) => { seats = Number((e.target as HTMLInputElement).value); store("seats", String(seats)); });
$("times").addEventListener("change", (e) => { turnSeconds = Number((e.target as HTMLInputElement).value); store("turn", String(turnSeconds)); });
$("me-name").addEventListener("input", renderStartState);

function renderStartState() {
  const input = $<HTMLInputElement>("me-name");
  const err = showErrors || new TextEncoder().encode(input.value.trim()).length > 20 ? checkName(input.value) : undefined;
  const note = $("name-note");
  note.textContent = err ?? "Friends see this next to your score.";
  note.classList.toggle("err", !!err);
  input.setAttribute("aria-invalid", err ? "true" : "false");
  if (busy) return;
  const st = $("start-status");
  $<HTMLButtonElement>("start-btn").disabled = !me || !chain;
  st.className = "note";
  if (hostState === "looking") st.textContent = "";
  else if (hostState === "browser") st.textContent = "Starting a game needs the Polkadot app. Open this page there, or practise against the house here.";
  else if (hostState === "no-account") st.textContent = "Use Sign in with Polkadot in the Polkadot bar to start a game.";
  else if (hostState === "error") st.textContent = "Couldn't reach Paseo right now. Try again in a moment.";
  else if (free === 0n) st.textContent = "Your account has no PAS for the network fee yet. Add some test PAS, then start.";
  else st.textContent = "You move first once every seat is taken.";
}
$("start").addEventListener("submit", (e) => {
  e.preventDefault();
  showErrors = true;
  renderStartState();
  if (checkName($<HTMLInputElement>("me-name").value)) { $("me-name").focus(); return; }
  if (!me || !chain) return;
  void reviewCreate();
});

// ── Review sheet ──
type Pending =
  | { kind: "create"; size: number; seats: number; turnSeconds: number; name: string; dry: DryRun }
  | { kind: "join"; game: Game; name: string; dry: DryRun }
  | { kind: "move"; game: Game; line: number; dry: DryRun }
  | { kind: "pass"; game: Game; dry: DryRun };
let pendingTx: Pending | null = null;

const fmtPas = (v: bigint, digits = 4) => {
  const whole = v / PLANCK;
  const frac = (v % PLANCK).toString().padStart(10, "0").slice(0, digits).replace(/0+$/, "");
  return `${whole}${frac ? "." + frac : ""} PAS`;
};
const row = (k: string, v: string, sub = "") => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
const feeRow = (dry: DryRun) => row("Fees", "A small network fee in PAS, shown when you approve",
  dry.deposit > 0n ? `Plus a storage deposit of up to ${esc(fmtPas((dry.deposit * 13n) / 10n))} for keeping this on Paseo` : "");
const contractRow = () => row("Contract", `Square Off contract ${esc(shortAddr(CONTRACT))}`);
const fromRow = () => row("From", `Your account ${esc(shortAddr(me!.address, 6))}`, "product account");
const gameRow = (g: Game) => row("Game", `#${g.id} · ${esc(g.size + "×" + g.size)} board`, esc(listNames(g.players.map((p) => p.name))));

function buildTx(fn: string, args: unknown[], dry: DryRun) {
  const pad = (n: bigint) => (n * 13n) / 10n + 1n;
  return chain!.assetHub.tx.Revive.call({
    dest: CONTRACT as never,
    value: 0n,
    data: hexToBytes(encodeFunctionData({ abi: ABI, functionName: fn, args })) as never,
    weight_limit: { ref_time: pad(dry.weight.ref_time), proof_size: pad(dry.weight.proof_size) },
    storage_deposit_limit: pad(dry.deposit),
  });
}
const txArgs = (p: Pending): [string, unknown[]] =>
  p.kind === "create" ? ["createGame", [p.size, p.seats, p.turnSeconds, p.name]]
    : p.kind === "join" ? ["join", [BigInt(p.game.id), p.name]]
      : p.kind === "move" ? ["move", [BigInt(p.game.id), p.line]]
        : ["passTurn", [BigInt(p.game.id)]];

function openReview(intent: string, title: string, rows: string, note: string, go: string, icon: string) {
  $("review-intent").textContent = intent;
  $("review-h").textContent = title;
  $("review-list").innerHTML = rows;
  $("review-note").textContent = note;
  $("review-go").innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(go)}`;
  $<HTMLDialogElement>("review").showModal();
}

async function reviewCreate() {
  const name = cleanName($<HTMLInputElement>("me-name").value);
  const st = $("start-status");
  st.className = "note"; st.textContent = "Checking the game with Paseo…";
  try {
    const dry = await dryRun("createGame", [size, seats, turnSeconds, name]);
    pendingTx = { kind: "create", size, seats, turnSeconds, name, dry };
    openReview("Review new game · Paseo Asset Hub", `A ${size}×${size} game for ${seats}`,
      fromRow() + contractRow() +
      row("Does", `Starts a game and takes the first seat as “${esc(name)}”`, `${seats - 1} more ${seats === 2 ? "seat" : "seats"} to fill, ${esc(turnLabel(turnSeconds))} per turn`) +
      row("PAS sent", "None") + feeRow(dry),
      "Games are public on Paseo. The board, seats and turn time can't be changed once it starts.",
      "Start the game", "plus");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `The game can't start yet: ${(e as Error).message}`;
  }
}
async function reviewJoin(name: string) {
  const g = current;
  if (!g || !me || !chain) return;
  const st = $("turn-status");
  st.className = "note"; st.textContent = "Checking with Paseo…";
  try {
    const dry = await dryRun("join", [BigInt(g.id), name]);
    pendingTx = { kind: "join", game: g, name, dry };
    const last = g.players.length + 1 === g.seats;
    openReview("Review taking a seat · Paseo Asset Hub", `Join game #${g.id}`,
      gameRow(g) + fromRow() + contractRow() +
      row("Does", `Seats you as “${esc(name)}”`, last ? `That fills the last seat, so the game begins and ${esc(g.players[0].name)} moves first` : `${g.seats - g.players.length - 1} seats will still be open`) +
      row("PAS sent", "None") + feeRow(dry),
      "Your name and moves are public on Paseo. You can't leave a game or rename yourself later.",
      "Take the seat", "join");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `You can't join: ${(e as Error).message}`;
  }
}
async function reviewMove(line: number) {
  const g = current;
  if (!g || !me || !chain) return;
  const st = $("turn-status");
  st.className = "note"; st.textContent = "Checking the move with Paseo…";
  try {
    const dry = await dryRun("move", [BigInt(g.id), line]);
    pendingTx = { kind: "move", game: g, line, dry };
    const r = applyLine(g.size, g.lines, g.boxes, line, g.turn);
    const after = r.over ? "That's the last line, so the game ends" : r.claimed ? `Closes ${r.claimed === 1 ? "a box" : "two boxes"} for you, so you draw again` : `Ends your turn. ${esc(g.players[(g.turn + 1) % g.players.length].name)} moves next`;
    openReview("Review your move · Paseo Asset Hub", `Draw ${lineName(g.size, line)}`,
      gameRow(g) + fromRow() + contractRow() +
      row("Does", `Draws the line from ${esc(lineName(g.size, line))}`, after) +
      row("PAS sent", "None") + feeRow(dry),
      "Moves are public on Paseo and can't be taken back.",
      "Draw the line", "pen");
    st.textContent = "";
  } catch (e) {
    const err = e as ContractError;
    st.className = "note err";
    st.textContent = `That line can't be drawn: ${err.message}`;
    if (err.code === "LineTaken" || err.code === "NotYourTurn") { pick = null; await reloadGame(g.id); }
  }
}
async function reviewPass() {
  const g = current;
  if (!g || !me || !chain) return;
  const st = $("turn-status");
  st.className = "note"; st.textContent = "Checking with Paseo…";
  try {
    const dry = await dryRun("passTurn", [BigInt(g.id)]);
    pendingTx = { kind: "pass", game: g, dry };
    const late = g.players[g.turn].name;
    const next = g.players[(g.turn + 1) % g.players.length];
    openReview("Review passing the turn · Paseo Asset Hub", `Pass ${late}'s turn on`,
      gameRow(g) + fromRow() + contractRow() +
      row("Does", `Skips ${esc(late)}'s turn`, `${esc(late)} has been quiet for ${esc(fmtSpan(chainNow() - g.lastMoveAt))}, past the ${esc(turnLabel(g.turnSeconds))} turn time. ${next.address.toLowerCase() === myH160 ? "You" : esc(next.name)} move${next.address.toLowerCase() === myH160 ? "" : "s"} next`) +
      row("PAS sent", "None") + feeRow(dry),
      "Passing is public on Paseo and can't be undone. Their boxes stay theirs.",
      "Pass the turn on", "skip");
    st.textContent = "";
  } catch (e) {
    st.className = "note err";
    st.textContent = `The turn can't be passed: ${(e as Error).message}`;
  }
}

$("review").addEventListener("close", () => {
  const d = $<HTMLDialogElement>("review");
  const go = d.returnValue === "go";
  d.returnValue = "";
  const p = pendingTx;
  pendingTx = null;
  if (go && p) void send(p);
  else $(p?.kind === "create" ? "start-btn" : p?.kind === "join" ? "join-btn" : p?.kind === "pass" ? "pass" : "draw").focus();
});

async function send(p: Pending) {
  if (!me || !chain || busy) return;
  const st = $(p.kind === "create" ? "start-status" : "turn-status");
  busy = true; st.className = "note";
  if (p.kind === "move") { sending = p.line; pick = null; renderGame(); } else renderBusy();
  try {
    if (!canSubmit) {
      st.textContent = "Allow Square Off to send transactions in the Polkadot app.";
      const perm = await requestPermission({ tag: "ChainSubmit", value: undefined });
      if (!perm.ok || !perm.value) throw Object.assign(new Error("sending wasn't allowed in the Polkadot app"), { nothingSent: true });
      canSubmit = true;
    }
    st.textContent = "Approve in the Polkadot app.";
    const [fn, args] = txArgs(p);
    const res = await submitAndWatch(buildTx(fn, args, p.dry), me.getSigner(), {
      waitFor: "best-block",
      onStatus: (s) => {
        if (s === "broadcasting") st.textContent = "Sending to Paseo…";
        if (s === "in-block") st.textContent = "Included in a block…";
      },
    });
    if (!res.ok) throw Object.assign(new Error(res.error.message), { nothingSent: true });
    if (!res.value.ok) throw new Error("Paseo rejected it, so nothing changed");
    const block = res.value.block.number;
    busy = false;
    void refreshBalance();
    if (p.kind === "create") {
      store("name", p.name);
      let id: number | null = null;
      try { mine = await fetchMine(); id = mine[0]?.id ?? null; } catch { /* below */ }
      showErrors = false;
      if (id) { toast(`Game #${id} started in block #${block}. Send the invite link.`); location.hash = `#g=${id}`; }
      else { st.className = "note ok"; st.textContent = `Game started in block #${block}. It's under Your games.`; renderStartState(); void loadMine(); }
    } else if (p.kind === "join") {
      store("name", p.name);
      await reloadGame(p.game.id);
      st.className = "note ok";
      st.textContent = current?.status === PLAYING ? `You're in, as ${p.name}. The game has begun.` : `You're in, as ${p.name}. The game begins when every seat is taken.`;
      void loadMine();
    } else if (p.kind === "move") {
      const r = applyLine(p.game.size, p.game.lines, p.game.boxes, p.line, p.game.turn);
      sending = null;
      fresh = { line: p.line, boxes: r.claimed ? boxesOf(p.game.size, p.line).filter(([y, x]) => sideCount(p.game.size, r.lines, y, x) === 4) : [] };
      await reloadGame(p.game.id);
      st.className = "note ok";
      st.textContent = r.over ? `Last line drawn in block #${block}.` : r.claimed ? `You closed ${r.claimed === 1 ? "a box" : "two boxes"} in block #${block}. Draw again.` : `Drawn in block #${block}.`;
      void loadMine();
    } else {
      await reloadGame(p.game.id);
      st.className = "note ok";
      st.textContent = `Turn passed on in block #${block}.`;
    }
  } catch (e) {
    busy = false;
    sending = null;
    const err = e as Error & { nothingSent?: boolean };
    st.className = "note err";
    const what = p.kind === "create" ? "The game didn't start" : p.kind === "join" ? "You weren't seated" : p.kind === "move" ? "The line wasn't drawn" : "The turn wasn't passed";
    st.textContent = `${what}: ${err.message}. ${err.nothingSent ? "Nothing was sent. " : ""}You can try again.`;
    if (p.kind === "create") renderStartState(); else renderGame();
  }
}
function renderBusy() {
  for (const id of ["start-btn", "join-btn", "draw", "pass"]) $<HTMLButtonElement>(id).disabled = busy || $<HTMLButtonElement>(id).disabled;
}
async function reloadGame(id: number) {
  try { current = await fetchGame(id); readAt = Date.now(); } catch { /* keep the last copy */ }
  renderGame();
}

// ── Board ──
const CELL = 100, PAD = 44;
const pt = (r: number, c: number) => [PAD + c * CELL, PAD + r * CELL] as const;
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}
function ends(n: number, line: number) {
  const s = seg(n, line);
  const [x1, y1] = pt(s.r, s.c);
  const [x2, y2] = s.horizontal ? pt(s.r, s.c + 1) : pt(s.r + 1, s.c);
  return { x1, y1, x2, y2, s };
}
function hitPoints(n: number, line: number) {
  const { x1, y1, x2, y2, s } = ends(n, line);
  const h = CELL / 2;
  return s.horizontal
    ? `${x1},${y1} ${x1 + h},${y1 - h} ${x2},${y2} ${x1 + h},${y1 + h}`
    : `${x1},${y1} ${x1 - h},${y1 + h} ${x2},${y2} ${x1 + h},${y1 + h}`;
}
function initial(name: string) { return (Array.from(name.trim())[0] ?? "?").toLocaleUpperCase(); }

interface BoardOpts { interactive: boolean; meSeat: number; pick: number | null; sending: number | null; fresh: Fresh; focus: number }
function drawBoard(svg: SVGSVGElement, g: Pick<Game, "size" | "lines" | "boxes" | "lastLine" | "players">, o: BoardOpts) {
  const n = g.size;
  const W = 2 * PAD + n * CELL;
  svg.setAttribute("viewBox", `0 0 ${W} ${W}`);
  svg.replaceChildren();
  const defs = el("defs", {}, svg);
  for (const ink of INKS) {
    const p = el("pattern", { id: `hatch-${ink}`, width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 9, class: `hatch ink-${ink}` }, p);
  }
  // Coordinates, like a chart.
  const coords = el("g", { class: "coords", "aria-hidden": "true" }, svg);
  for (let c = 0; c <= n; c++) { const t = el("text", { x: PAD + c * CELL, y: PAD - 24, "text-anchor": "middle" }, coords); t.textContent = String.fromCharCode(65 + c); }
  for (let r = 0; r <= n; r++) { const t = el("text", { x: PAD - 26, y: PAD + r * CELL + 5, "text-anchor": "middle" }, coords); t.textContent = String(r + 1); }
  // Claimed boxes.
  const boxes = el("g", { class: "boxes", "aria-hidden": "true" }, svg);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const o2 = ownerOf(g.boxes, n, r, c);
    if (o2 < 0) continue;
    const ink = INKS[o2 % INKS.length];
    const [x, y] = pt(r, c);
    const isFresh = !!o.fresh?.boxes.some(([fr, fc]) => fr === r && fc === c);
    const box = el("g", { class: `box ink-${ink}${isFresh ? " fresh" : ""}` }, boxes);
    el("rect", { x: x + 9, y: y + 9, width: CELL - 18, height: CELL - 18, class: "box-fill" }, box);
    el("rect", { x: x + 9, y: y + 9, width: CELL - 18, height: CELL - 18, fill: `url(#hatch-${ink})`, class: "box-hatch" }, box);
    const t = el("text", { x: x + CELL / 2, y: y + CELL / 2 + 13, "text-anchor": "middle", class: "box-letter" }, box);
    t.textContent = initial(g.players[o2]?.name ?? "?");
  }
  // Free slots, faintly, then drawn lines.
  const slots = el("g", { class: "slots", "aria-hidden": "true" }, svg);
  const halo = el("g", { class: "halos", "aria-hidden": "true" }, svg);
  const inked = el("g", { class: "lines", "aria-hidden": "true" }, svg);
  for (let l = 0; l < lineCount(n); l++) {
    const e = ends(n, l);
    if (has(g.lines, l)) {
      const isLast = l === g.lastLine;
      const isFresh = o.fresh?.line === l;
      if (isLast) el("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: "halo" }, halo);
      el("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: `drawn${isLast ? " last" : ""}${isFresh ? " fresh" : ""}`, ...(isFresh ? { pathLength: 1 } : {}) }, inked);
    } else if (o.interactive) {
      el("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: "slot" }, slots);
    }
  }
  const myInk = INKS[Math.max(0, o.meSeat) % INKS.length];
  if (o.pick !== null) { const e = ends(n, o.pick); el("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: `picked ink-${myInk}` }, svg); }
  if (o.sending !== null) { const e = ends(n, o.sending); el("line", { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, class: `sending ink-${myInk}` }, svg); }
  // Dots.
  const dots = el("g", { class: "dots", "aria-hidden": "true" }, svg);
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) { const [x, y] = pt(r, c); el("circle", { cx: x, cy: y, r: 7 }, dots); }
  // Hit areas: one focusable diamond per line.
  if (o.interactive) {
    const hits = el("g", { class: "hits" }, svg);
    for (let l = 0; l < lineCount(n); l++) {
      const drawn = has(g.lines, l);
      const label = `Line ${lineName(n, l)}${drawn ? ", drawn" : l === o.pick ? ", chosen" : ", free"}`;
      el("polygon", {
        points: hitPoints(n, l), class: `hit${drawn ? " is-drawn" : ""}`, "data-line": l,
        role: "button", tabindex: l === o.focus ? 0 : -1, "aria-label": label, "aria-disabled": drawn ? "true" : "false",
        ...(l === o.pick ? { "aria-pressed": "true" } : {}),
      }, hits);
    }
  }
}

function boardOpts(): BoardOpts {
  return { interactive: canAct() || (!!current && current.status === PLAYING), meSeat: meIndex(), pick, sending, fresh, focus: focusLine };
}
function paintBoard() {
  if (!current) return;
  const svg = $("board") as unknown as SVGSVGElement;
  const hadFocus = document.activeElement instanceof SVGElement && svg.contains(document.activeElement);
  drawBoard(svg, current, boardOpts());
  svg.classList.toggle("can-act", canAct());
  if (hadFocus) (svg.querySelector(`[data-line="${focusLine}"]`) as SVGElement | null)?.focus();
}

function choose(line: number) {
  const g = current;
  if (!g) return;
  focusLine = line;
  if (has(g.lines, line)) return;
  if (!canAct()) {
    const st = $("turn-status");
    if (g.status === PLAYING && !busy) {
      st.className = "note";
      st.textContent = practice ? "The house is thinking." : meIndex() < 0 ? "Only players in this game can draw." : hostState !== "ready" ? "Drawing needs the Polkadot app and a signed-in account." : `It's ${g.players[g.turn].name}'s move. The board updates by itself.`;
    }
    return;
  }
  if (pick === line) { void drawPicked(); return; }
  pick = line;
  renderGame();
}
async function drawPicked() {
  const g = current;
  if (!g || pick === null || !canAct()) return;
  if (practice) { playPractice(pick); return; }
  await reviewMove(pick);
}
$("board").addEventListener("click", (e) => {
  const t = (e.target as Element).closest("[data-line]");
  if (t) choose(Number(t.getAttribute("data-line")));
});
$("board").addEventListener("keydown", (e) => {
  const g = current;
  const t = (e.target as Element).closest("[data-line]");
  if (!g || !t) return;
  const from = Number(t.getAttribute("data-line"));
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(from); return; }
  if (e.key === "Escape" && pick !== null) { e.preventDefault(); pick = null; renderGame(); return; }
  const dir = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>)[e.key];
  if (!dir) return;
  e.preventDefault();
  const mid = (l: number) => { const q = ends(g.size, l); return [(q.x1 + q.x2) / 2, (q.y1 + q.y2) / 2]; };
  const [fx, fy] = mid(from);
  let best = -1, bestScore = Infinity;
  for (let l = 0; l < lineCount(g.size); l++) {
    if (l === from) continue;
    const [x, y] = mid(l);
    const along = (x - fx) * dir[0] + (y - fy) * dir[1];
    if (along <= 1) continue;
    const across = Math.abs((x - fx) * dir[1]) + Math.abs((y - fy) * dir[0]);
    const score = along + 2.2 * across;
    if (score < bestScore) { bestScore = score; best = l; }
  }
  if (best < 0) return;
  focusLine = best;
  const svg = $("board");
  svg.querySelectorAll<SVGElement>("[data-line]").forEach((h) => h.setAttribute("tabindex", h.getAttribute("data-line") === String(best) ? "0" : "-1"));
  (svg.querySelector(`[data-line="${best}"]`) as SVGElement | null)?.focus();
});
$("pick-clear").addEventListener("click", () => { pick = null; renderGame(); (document.querySelector(`#board [data-line="${focusLine}"]`) as SVGElement | null)?.focus(); });
$("draw").addEventListener("click", () => void drawPicked());

// ── Practice against the house ──
let houseNote = "";
function playPractice(line: number) {
  if (!current) return;
  const before = current;
  current = playLine(current, line, Math.floor(Date.now() / 1000));
  const r = applyLine(before.size, before.lines, before.boxes, line, before.turn);
  fresh = { line, boxes: r.claimed ? boxesOf(before.size, line).filter(([y, x]) => sideCount(before.size, r.lines, y, x) === 4) : [] };
  pick = null;
  const st = $("turn-status");
  st.className = "note";
  houseNote = before.turn === 0 ? (r.claimed ? `You closed ${r.claimed === 1 ? "a box" : "two boxes"}. Draw again.` : "") : `The house drew ${lineName(before.size, line)}${r.claimed ? ` and closed ${r.claimed === 1 ? "a box" : "two boxes"}` : ""}.`;
  st.textContent = houseNote;
  renderGame();
  if (current.status === PLAYING && current.turn === 1) scheduleHouse();
}
function scheduleHouse() {
  clearTimeout(houseTimer);
  houseTimer = window.setTimeout(() => {
    houseTimer = 0;
    if (!practice || !current || current.status !== PLAYING || current.turn !== 1) return;
    playPractice(houseMove(current.size, current.lines));
  }, reduceMotion() ? 250 : 700);
  renderGame();
}

// ── Game view ──
function hintFor(g: Game, line: number) {
  const r = applyLine(g.size, g.lines, g.boxes, line, g.turn);
  if (r.over) return { text: "This is the last line on the board.", tone: "" };
  if (r.claimed) return { text: `Closes ${r.claimed === 1 ? "a box" : "two boxes"} for you, and you draw again.`, tone: "good" };
  const next = g.players[(g.turn + 1) % g.players.length].name;
  const opens = boxesOf(g.size, line).filter(([y, x]) => sideCount(g.size, r.lines, y, x) === 3).length;
  if (opens) return { text: `Careful: this leaves ${opens === 1 ? "a box" : "two boxes"} for ${next} to close.`, tone: "warn" };
  return { text: "Safe: it leaves no box open. Then it's " + next + "'s move.", tone: "" };
}

function renderTurn() {
  const g = current!;
  const idx = meIndex();
  const now = chainNow();
  const who = $("turn-who"), h = $("turn-h"), body = $("turn-body");
  const join = $("join"), pass = $<HTMLButtonElement>("pass"), again = $("again"), pk = $("pick");
  const st = $("turn-status");
  join.hidden = true; pass.hidden = true; again.hidden = true; pk.hidden = true;
  document.body.classList.remove("has-pick");
  const keep = st.classList.contains("ok") || st.classList.contains("err");
  const say = (s: string) => { if (!keep && !busy) { st.className = "note"; st.textContent = s; } };
  who.className = "turn-who";

  if (g.status === OPEN) {
    const freeSeats = g.seats - g.players.length;
    who.textContent = `${g.players.length} of ${g.seats} seats taken`;
    if (idx >= 0) {
      h.textContent = "Waiting for players";
      body.innerHTML = `<p class="turn-line">Send the invite link. The game begins when ${freeSeats === 1 ? "the last seat is" : `${freeSeats} more seats are`} taken, and ${idx === 0 ? "you move" : `${esc(g.players[0].name)} moves`} first.</p>
        <button class="btn primary wide" type="button" data-share><svg class="ic" aria-hidden="true"><use href="#i-link"/></svg>Copy invite link</button>`;
      say("");
      return;
    }
    h.textContent = "Take a seat";
    body.innerHTML = `<p class="turn-line">${esc(listNames(g.players.map((p) => p.name)))} ${g.players.length === 1 ? "is" : "are"} waiting for ${freeSeats === 1 ? "one more player" : `${freeSeats} more players`}.</p>`;
    if (hostState === "browser") { say("Joining needs the Polkadot app. Open this link there."); return; }
    if (hostState === "no-account") { say("Use Sign in with Polkadot in the Polkadot bar to join."); return; }
    if (hostState === "error") { say("Couldn't reach Paseo right now. Try again in a moment."); return; }
    join.hidden = false;
    const input = $<HTMLInputElement>("join-name");
    if (!input.value) input.value = load("name");
    $<HTMLButtonElement>("join-btn").disabled = busy || !me || !chain;
    say(free === 0n ? "Your account has no PAS for the network fee yet. Add some test PAS first." : "");
    return;
  }

  if (g.status === OVER) {
    const lead = leaders(g);
    who.textContent = "Game over";
    if (lead.length === 1) who.classList.add(`ink-${inkOf(lead[0])}`);
    h.textContent = lead.length > 1 ? "A tie" : lead[0] === idx ? "You won" : `${g.players[lead[0]].name} won`;
    const s = scores(g);
    body.innerHTML = `<p class="turn-line">${esc(verdict(g, idx))} ${idx >= 0 && !lead.includes(idx) ? `You closed ${s[idx]}.` : ""}</p>`;
    if (practice) again.hidden = false;
    else body.innerHTML += `<a class="btn ghost wide" href="#"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>Start another game</a>`;
    say("");
    return;
  }

  // Playing.
  const mover = g.turn;
  const mine = mover === idx;
  who.textContent = mine ? "Your move" : practice ? "The house to move" : `${g.players[mover].name} to move`;
  who.classList.add(`ink-${inkOf(mover)}`);
  if (practice && !mine) {
    h.textContent = "The house is thinking";
    body.innerHTML = `<p class="turn-line">It takes any box you leave open, so watch for third sides.</p>`;
    return;
  }
  if (mine) {
    h.textContent = pick === null ? "Pick a line" : "Draw it?";
    const left = g.lastMoveAt + g.turnSeconds - now;
    body.innerHTML = pick === null
      ? `<p class="turn-line">Tap the space between two dots, then draw. ${practice ? "" : left > 0 ? `You have ${esc(fmtSpan(left))} for this turn.` : "Your turn time has run out, so another player may pass it on."}</p>`
      : "";
    if (pick !== null) {
      pk.hidden = false;
      document.body.classList.add("has-pick");
      $("pick-name").textContent = `Line ${lineName(g.size, pick)}`;
      $("pick-swatch").className = `pick-swatch ink-${inkOf(idx)}`;
      const hint = hintFor(g, pick);
      const ph = $("pick-hint");
      ph.textContent = hint.text;
      ph.className = `pick-hint ${hint.tone}`;
      $<HTMLButtonElement>("draw").disabled = busy;
      $("draw-text").textContent = practice ? "Draw this line" : "Review and draw";
    }
    if (!practice && hostState === "ready" && free === 0n) say("Your account has no PAS for the network fee yet. Add some test PAS first.");
    else say(sending !== null ? "" : pick === null ? (practice ? houseNote : "") : practice ? "Or tap the same line again to draw it." : "Or tap the same line again.");
    return;
  }
  // Someone else's move in a live game.
  const name = g.players[mover].name;
  h.textContent = `${name}'s move`;
  if (isLate(g, now)) {
    body.innerHTML = `<p class="turn-line">${esc(name)}'s turn ran past ${esc(turnLabel(g.turnSeconds))} ${esc(fmtSpan(lateBy(g, now)))} ago.${idx >= 0 ? " Any other player can pass it on so the game keeps going." : ""}</p>`;
    if (idx >= 0) {
      pass.hidden = false;
      pass.disabled = busy || hostState !== "ready";
      $("pass-text").textContent = `Pass ${name}'s turn on`;
    }
  } else {
    const left = g.lastMoveAt + g.turnSeconds - now;
    body.innerHTML = `<p class="turn-line">${esc(name)} has ${esc(fmtSpan(left))} left for this turn. ${idx >= 0 ? "The board updates by itself when they draw." : "You're watching this game."}</p>`;
  }
  if (idx >= 0 && hostState === "no-account") say("Use Sign in with Polkadot in the Polkadot bar to play your turns.");
  else say("");
}

function renderPlayers() {
  const g = current!;
  const idx = meIndex();
  const s = scores(g);
  const items = g.players.map((p, i) => {
    const toMove = g.status === PLAYING && g.turn === i;
    return `<li class="${toMove ? "to-move" : ""}">
      <span class="swatch ink-${inkOf(i)}" aria-hidden="true">${esc(initial(p.name))}</span>
      <span class="who"><span class="who-name">${esc(p.name)}${i === idx && !practice ? ` <em>you</em>` : ""}</span>
      <span class="who-meta">${toMove ? "To move" : g.status === OVER && leaders(g).includes(i) ? (leaders(g).length > 1 ? "Tied first" : "Winner") : practice ? "" : shortAddr(p.address)}</span></span>
      <span class="score" aria-label="${s[i]} ${s[i] === 1 ? "box" : "boxes"}">${s[i]}</span>
    </li>`;
  });
  for (let i = g.players.length; i < g.seats; i++) {
    items.push(`<li class="open-seat"><span class="swatch empty" aria-hidden="true"></span><span class="who"><span class="who-name">Open seat</span><span class="who-meta">Waiting for a friend</span></span><span class="score" aria-hidden="true">–</span></li>`);
  }
  $("player-list").innerHTML = items.join("");
  $("share").hidden = practice || g.status === OVER;
}
function renderFacts() {
  const g = current!;
  $("f-board").textContent = `${g.size}×${g.size}, ${g.size * g.size} boxes, ${lineCount(g.size)} lines`;
  $("f-turn").textContent = practice ? "No limit" : `Up to ${turnLabel(g.turnSeconds)}`;
  $("f-contract").textContent = practice ? "Nothing, it's practice" : `Square Off contract ${shortAddr(CONTRACT)}`;
}
function renderGame() {
  const g = current;
  if (!g) return;
  const idx = meIndex();
  $("g-kicker").textContent = practice ? `Practice · ${g.size}×${g.size}` : `Game #${g.id} · ${g.size}×${g.size}`;
  $("g-title").textContent = practice ? `${g.players[0].name} vs the house` : g.players.map((p) => p.name).join(" vs ") + (g.players.length < g.seats ? " vs …" : "");
  const v = verdict(g, idx);
  $("verdict").textContent = g.status === PLAYING && g.moves === 0 ? `${g.size * g.size} boxes to claim. ${idx === g.turn ? "You draw" : `${nameOf(g, g.turn)} draws`} first.` : v;
  renderTurn();
  renderPlayers();
  renderFacts();
  paintBoard();
  fresh = null;
}
document.addEventListener("click", (e) => { if ((e.target as Element).closest("[data-share]")) void shareLink(); });
$("share").addEventListener("click", () => void shareLink());
async function shareLink() {
  if (!current || practice) return;
  const link = `${SITE_URL}#g=${current.id}`;
  try { await navigator.clipboard.writeText(link); toast("Invite link copied. Send it to your friends."); }
  catch { toast(`Copy this link: ${link}`, 8000); }
}
$("join").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>("join-name");
  const err = checkName(input.value);
  const box = $("join-err");
  box.hidden = !err; box.textContent = err ?? "";
  input.setAttribute("aria-invalid", err ? "true" : "false");
  if (err) { input.focus(); return; }
  void reviewJoin(cleanName(input.value));
});
$("pass").addEventListener("click", () => void reviewPass());

// ── Home ──
function rowTag(r: Row) {
  if (r.status === OPEN) return `<span class="tag">Waiting for ${r.seats - r.names.length}</span>`;
  const g = { size: r.size, boxes: r.boxes, players: r.names.map((n) => ({ address: "", name: n })) };
  if (r.status === OVER) {
    const lead = leaders(g);
    return `<span class="tag">${lead.length > 1 ? "Tie" : lead[0] === r.me ? "You won" : `${esc(r.names[lead[0]])} won`}</span>`;
  }
  return r.turn === r.me ? `<span class="tag due">Your move</span>` : `<span class="tag">${esc(r.names[r.turn])} to move</span>`;
}
function renderMine() {
  const box = $("mine");
  if (!mine || !mine.length) { box.hidden = true; return; }
  box.hidden = false;
  $("mine-list").innerHTML = mine.map((r) => {
    const others = r.names.filter((_, i) => i !== r.me);
    const s = scores({ size: r.size, boxes: r.boxes, players: r.names.map((n) => ({ address: "", name: n })) });
    return `<li><a href="#g=${r.id}"><span class="mine-who">${others.length ? `vs ${esc(listNames(others))}` : "Waiting for players"}</span>
      <span class="mine-meta">#${r.id} · ${r.size}×${r.size} · ${s.join("–")}</span>${rowTag(r)}</a></li>`;
  }).join("");
}
async function loadMine() {
  if (!chain || !myH160) { renderMine(); return; }
  try { mine = await fetchMine(); } catch { mine = mine ?? []; }
  renderMine();
}
function renderHero() {
  // A game in progress: Mira (jade) 3, Theo (plum) 2, a few lines still free.
  const n = 3;
  const sample = practiceGame(n, "Mira", 0);
  sample.players[1].name = "Theo";
  let g = sample;
  const seq = [14, 1, 5, 15, 9, 4, 23, 20, 7, 18, 13, 17, 0, 19, 2, 6, 8, 21];
  for (const l of seq) { try { g = playLine(g, l, 0); } catch { /* skip */ } }
  drawBoard($("hero-svg") as unknown as SVGSVGElement, g, { interactive: false, meSeat: 0, pick: null, sending: null, fresh: null, focus: 0 });
  const s = scores(g);
  $("hero-svg").parentElement!.querySelector(".hero-cap")!.innerHTML =
    `<span class="ink-jade"><i class="swatch-dot"></i>Mira ${s[0]}</span><span class="ink-plum"><i class="swatch-dot"></i>Theo ${s[1]}</span><span>${g.status === OVER ? "Game over" : `${g.players[g.turn].name} to move`}</span>`;
}

// ── Routing ──
function show(v: View) {
  view = v;
  if (v !== "game") document.body.classList.remove("has-pick");
  $("home").hidden = v !== "home";
  $("game").hidden = v !== "game";
  $("state").hidden = v !== "loading" && v !== "missing";
  $("skeleton").hidden = v !== "loading";
  $("state-body").hidden = v !== "missing";
}
function missing(h: string, p: string) {
  $("state-h").textContent = h;
  $("state-p").textContent = p;
  show("missing");
}
let loadJob = 0;
async function loadGame(id: number, quiet = false) {
  const job = ++loadJob;
  if (!chain) {
    if (hostState === "looking") { show("loading"); return; }
    missing(`Game #${id}`, hostState === "error" ? "Couldn't reach Paseo right now. Try again in a moment." : "This game is kept on Paseo. Open this link in the Polkadot app to see the board and take your turn.");
    return;
  }
  if (!quiet) show("loading");
  try {
    const g = await fetchGame(id);
    if (job !== loadJob) return;
    const first = !current || current.id !== g.id || practice;
    const changed = !current || current.moves !== g.moves || current.players.length !== g.players.length || current.status !== g.status || current.turn !== g.turn;
    if (!first && quiet && !changed && current) { current.now = g.now; readAt = Date.now(); renderTurn(); return; }
    if (!first && g.lastLine !== NO_LINE && current && g.moves > current.moves) {
      const newBoxes: [number, number][] = [];
      for (let r = 0; r < g.size; r++) for (let c = 0; c < g.size; c++) if (ownerOf(g.boxes, g.size, r, c) >= 0 && ownerOf(current.boxes, g.size, r, c) < 0) newBoxes.push([r, c]);
      fresh = { line: g.lastLine, boxes: newBoxes };
      if (pick !== null && has(g.lines, pick)) pick = null;
    }
    if (first) { pick = null; focusLine = 0; }
    current = g; readAt = Date.now(); practice = false;
    show("game");
    renderGame();
    if (first && !quiet) $("game").classList.add("arrive");
  } catch (e) {
    if (job !== loadJob) return;
    if (quiet && view === "game") return;
    missing(`Game #${id}`, (e as Error).message);
  }
}
function startPractice() {
  clearTimeout(houseTimer); houseTimer = 0;
  practice = true; houseNote = "";
  pick = null; fresh = null; focusLine = 0;
  current = practiceGame(size, cleanName(load("name") || $<HTMLInputElement>("me-name").value) || "You", Math.floor(Date.now() / 1000));
  readAt = Date.now();
  show("game");
  const st = $("turn-status"); st.className = "note"; st.textContent = "";
  renderGame();
  $("game").classList.add("arrive");
}
function route() {
  const hash = location.hash;
  $("game").classList.remove("arrive");
  const st = $("turn-status"); st.className = "note"; st.textContent = "";
  if (hash === "#practice") { startPractice(); return; }
  clearTimeout(houseTimer); houseTimer = 0;
  practice = false;
  const id = gameIdFromHash(hash);
  if (id !== null) { if (current?.id !== id) current = null; void loadGame(id); return; }
  if (hash && hash !== "#") { missing("No game here", "This link doesn't point to a game. Check that the whole link was copied."); return; }
  current = null;
  show("home");
  renderChips();
  renderStartState();
  renderMine();
}
window.addEventListener("hashchange", () => { route(); $("stage").focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }); });
$("again").addEventListener("click", (e) => { if (location.hash === "#practice") { e.preventDefault(); startPractice(); } });

// Keep the board fresh: often while waiting on someone else, rarely otherwise.
let tick = 0;
setInterval(() => {
  tick++;
  if (document.hidden || busy || !chain || $<HTMLDialogElement>("review").open) return;
  if (view === "game" && current && !practice) {
    const waiting = current.status === OPEN || (current.status === PLAYING && current.turn !== meIndex());
    if (waiting || tick % 5 === 0) void loadGame(current.id, true);
  }
  if (view === "home" && tick % 10 === 0) void loadMine();
}, 6000);

// ── Toast ──
let toastTimer = 0;
function toast(msg: string, ms = 2800) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove("show"), ms);
}

// ── Polkadot app ──
function setChip(state: "on" | "off" | "err", text: string) {
  const c = $("host");
  c.classList.toggle("on", state === "on"); c.classList.toggle("err", state === "err");
  c.querySelector(".chip-text")!.textContent = text;
}
async function refreshBalance() {
  if (!me || !chain) return;
  try {
    const info = await chain.assetHub.query.System.Account.getValue(me.address);
    free = info.data.free;
    setChip("on", `Connected · ${fmtPas(free, 2)}`);
  } catch { /* keep the chip as is */ }
  rerender();
}
function rerender() {
  if (view === "home") { renderStartState(); renderMine(); }
  if (view === "game") renderGame();
}
async function connectHost() {
  // Ask for the transaction permission only when someone starts, joins or draws, not on load.
  const manager = new SignerManager({
    ss58Prefix: 0, dappName: "square-off", hostTimeout: 6000, maxRetries: 1,
    createProvider: (type) => type === "host"
      ? new HostProvider({ ss58Prefix: 0, maxRetries: 1, retryDelay: 500, dappName: "square-off", requestChainSubmitPermission: false })
      : new DevProvider({ ss58Prefix: 0 }),
  });
  const res = await manager.connect();
  if (!res.ok) {
    hostState = "browser";
    setChip("off", "In a browser · open in the Polkadot app to play friends");
    if (view !== "game" || !practice) route();
    return;
  }
  hostState = "no-account";
  setChip("off", "Polkadot app · sign in to play");
  try { chain = await openChain(); }
  catch { hostState = "error"; setChip("err", "Couldn't reach Paseo"); if (!practice) route(); return; }
  const acct = await manager.getProductAccount(site.name, 0);
  if (acct.ok) {
    me = acct.value;
    try { myH160 = ss58ToH160(me.address).toLowerCase(); } catch { myH160 = null; }
    hostState = "ready";
    setChip("on", "Connected to the Polkadot app");
  }
  if (!practice) route(); else renderGame();
  void loadMine();
  void refreshBalance();
}

// ── Start ──
renderChips();
renderHero();
$<HTMLInputElement>("me-name").value = load("name");
route();
connectHost().catch((e) => {
  hostState = "error";
  setChip("err", `Polkadot app connection failed: ${(e as Error).message}`);
  if (!practice) route();
});
