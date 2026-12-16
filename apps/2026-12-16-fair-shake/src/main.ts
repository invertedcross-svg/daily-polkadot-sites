import "@fontsource/saira-stencil-one/latin-400.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "./tokens.css";
import "./style.css";
import { boot } from "./app.ts";

void boot(document.getElementById("app")!);
