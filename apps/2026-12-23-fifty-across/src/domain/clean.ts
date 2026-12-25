// Names and titles come from strangers. This takes out what can disturb the words around them:
// control characters, and the marks that turn text right to left.

const BAD = new RegExp("[\\u0000-\\u001f\\u007f-\\u009f\\u061c\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff]", "g");
/** A stranger's words on one line. Never empty. */
export const clean = (s: string): string => s.replace(BAD, " ").replace(/\s+/g, " ").trim() || "Untitled";
