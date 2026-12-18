import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "./tokens.css";
import "./style.css";
import { boot } from "./app.ts";

void boot(document.getElementById("app")!);
