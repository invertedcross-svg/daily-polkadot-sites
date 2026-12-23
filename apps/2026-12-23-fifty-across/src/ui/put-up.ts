import type { Shop } from "../state/shop.ts";
import type { Sky } from "./sky.ts";
import type { Screen } from "./solve.ts";
import { shelfScreen } from "./shelf.ts";
export const putUpScreen = (shop: Shop, sky: Sky, go: (to: string) => void): Screen => shelfScreen(shop, sky, go);
