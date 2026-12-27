// Every place in the product. Each one is a step in the browser's history.
export type Place =
  | { at: "price" | "about" | "torn" }
  /** A page's owner, or someone who can answer it. */
  | { at: "desk" | "people" | "change"; id: number }
  /** A caller, on somebody's page. */
  | { at: "page" | "reach"; id: number }
  /** One call, for either side. */
  | { at: "call"; id: number }
  /** Someone asked to answer a page, and the owner letting them. */
  | { at: "join"; id: number }
  | { at: "add"; id: number; who: string; key: string; name: string };
