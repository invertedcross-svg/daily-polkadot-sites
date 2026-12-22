// Nobody can watch a worker run, so it keeps its last few problems and tells them in its own room.

import { detailOf } from "../chain/errors.ts";

export class Log {
  private lines: string[] = [];
  private clock: () => Date;
  constructor(clock: () => Date = () => new Date()) { this.clock = clock; }
  /** Notes a problem the worker got past. */
  note(where: string, e: unknown): void {
    this.lines = [...this.lines, `${this.clock().toISOString().slice(11, 16)} UTC ${where}: ${detailOf(e)}`].slice(-5);
  }
  last(): string | null { return this.lines.at(-1) ?? null; }
  clear(): void { this.lines = []; }
}
