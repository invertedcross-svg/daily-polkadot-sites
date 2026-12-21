/** Where a screen can send her. "restart" opens the sample from the top. */
export type Place = "home" | "late" | "payday" | "more" | "restart";
/** `note` is what the first screen says when she lands there. */
export type Go = (to: Place, note?: string) => void;
/** The record or the question a link opens. */
export type GoLink = (hash: string) => void;
