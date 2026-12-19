import "@fontsource/cormorant/latin-500.css";
import "@fontsource/cormorant/latin-600.css";
import "@fontsource/cormorant/latin-500-italic.css";
import "@fontsource/inter-tight/latin-400.css";
import "@fontsource/inter-tight/latin-500.css";
import "@fontsource/inter-tight/latin-600.css";
import "./tokens.css";
import "./style.css";
import { boot } from "./app.ts";

void boot(document.getElementById("app")!);
