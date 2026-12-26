// How long a set's files stay. The network keeps a file for two weeks after it was last stored.
// Whoever joins stores it again, so a set that people still want never runs out.

const DAY = 86_400;
export const KEPT_FOR = 14 * DAY;
/** When the files go if they are stored again now. */
export const keptTill = (now: number): number => now + KEPT_FOR;
/** Whether a person who joins has to store them again. Not when somebody did within the last day. */
export const isDue = (until: number, now: number): boolean => until - now < KEPT_FOR - DAY;
/** The last three days, when the people in a set are told. */
export const isSoon = (until: number, now: number): boolean => until > now && until - now < 3 * DAY;
