// Reads another daily site, Arrivals (arrivals-board-dec12.paseo.li): a trip board where a group
// posts when and how each person arrives. Room Draw can start from one, so the rooms, the title and
// the deadline come from the trip. Only the two views needed are in this ABI.
import { encodeFunctionData, decodeFunctionResult, bytesToHex, hexToBytes, type Abi } from "viem";

export const ARRIVALS = "0xd9e863f952a868c050b5750dac34999df4d9d0d6";
export const ARRIVALS_LABEL = "arrivals-board-dec12";
export const ARRIVALS_SITE = `https://${ARRIVALS_LABEL}.paseo.li/`;
const READER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const ABI = [{"inputs": [{"internalType": "uint256", "name": "board", "type": "uint256"}, {"internalType": "address", "name": "you", "type": "address"}], "name": "getBoard", "outputs": [{"components": [{"internalType": "string", "name": "title", "type": "string"}, {"internalType": "string", "name": "place", "type": "string"}, {"internalType": "string", "name": "tz", "type": "string"}, {"internalType": "address", "name": "starter", "type": "address"}, {"internalType": "uint64", "name": "startedAt", "type": "uint64"}, {"internalType": "uint32", "name": "listed", "type": "uint32"}, {"internalType": "uint32", "name": "here", "type": "uint32"}, {"internalType": "uint64", "name": "nowTs", "type": "uint64"}, {"internalType": "string", "name": "yourName", "type": "string"}], "internalType": "struct Arrivals.BoardView", "name": "v", "type": "tuple"}], "stateMutability": "view", "type": "function"}, {"inputs": [{"internalType": "uint256", "name": "board", "type": "uint256"}, {"internalType": "uint32", "name": "from", "type": "uint32"}, {"internalType": "uint32", "name": "count", "type": "uint32"}], "name": "getEntries", "outputs": [{"components": [{"internalType": "address", "name": "who", "type": "address"}, {"internalType": "string", "name": "name", "type": "string"}, {"components": [{"internalType": "uint64", "name": "at", "type": "uint64"}, {"internalType": "uint8", "name": "mode", "type": "uint8"}, {"internalType": "string", "name": "by", "type": "string"}, {"internalType": "string", "name": "point", "type": "string"}], "internalType": "struct Arrivals.Leg", "name": "arrive", "type": "tuple"}, {"components": [{"internalType": "uint64", "name": "at", "type": "uint64"}, {"internalType": "uint8", "name": "mode", "type": "uint8"}, {"internalType": "string", "name": "by", "type": "string"}, {"internalType": "string", "name": "point", "type": "string"}], "internalType": "struct Arrivals.Leg", "name": "leave", "type": "tuple"}, {"internalType": "uint8", "name": "flags", "type": "uint8"}, {"internalType": "uint64", "name": "postedAt", "type": "uint64"}, {"internalType": "uint64", "name": "updatedAt", "type": "uint64"}, {"internalType": "bool", "name": "here", "type": "bool"}], "internalType": "struct Arrivals.EntryView[]", "name": "out", "type": "tuple[]"}], "stateMutability": "view", "type": "function"}] as Abi;

type AnyChain = { assetHub: { apis: { ReviveApi: { call: (...a: any[]) => Promise<any> } } } };

async function read<T>(chain: AnyChain, fn: string, args: unknown[]): Promise<T> {
  const input = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const r = await chain.assetHub.apis.ReviveApi.call(READER, ARRIVALS, 0n, undefined, undefined, hexToBytes(input), { at: "best" });
  if (!r.result.success) throw new Error("dry run failed");
  const out = r.result.value as { flags: number; data: Uint8Array | { asHex(): string } };
  const data = (out.data instanceof Uint8Array ? bytesToHex(out.data) : out.data.asHex()) as `0x${string}`;
  if (out.flags & 1) throw new Error("reverted");
  return decodeFunctionResult({ abi: ABI, functionName: fn, data }) as T;
}

export interface TripBoard { title: string; place: string; people: string[]; firstArrival: number | null }

export async function readArrivals(chain: AnyChain, id: number): Promise<TripBoard | null> {
  try {
    const b = await read<{ title: string; place: string; listed: number }>(chain, "getBoard", [BigInt(id), "0x0000000000000000000000000000000000000000"]);
    const rows = await read<readonly { name: string; arrive: { at: bigint }; here: boolean }[]>(chain, "getEntries", [BigInt(id), 1, 40]);
    const here = rows.filter((r) => r.here);
    const times = here.map((r) => Number(r.arrive.at)).filter((t) => t > 0);
    return { title: b.title, place: b.place, people: here.map((r) => r.name), firstArrival: times.length ? Math.min(...times) : null };
  } catch {
    return null;
  }
}

/** "#b=12", "arrivals-board-dec12.paseo.li/#b=12" or "12" -> 12. */
export function parseBoardRef(text: string): number | null {
  const m = text.trim().match(/(?:#b=|^)(\d{1,9})$/) ?? text.match(/[#&]b=(\d{1,9})/);
  const n = m ? Number(m[1]) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
