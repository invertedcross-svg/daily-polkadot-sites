import "@fontsource/young-serif/latin-400.css";
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-600.css";
import "@fontsource/courier-prime/latin-400.css";
import "./tokens.css";
import "./style.css";
import { boot } from "./app.ts";

void boot(document.getElementById("app")!);
