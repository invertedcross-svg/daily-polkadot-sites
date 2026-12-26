// Boots the adapters and the state, then hands both to the interface. Nothing here waits for the
// host or the chain, so the first screen can paint at once.

import { boot } from "./state/app.ts";
import { start } from "./start.ts";

start(boot());
