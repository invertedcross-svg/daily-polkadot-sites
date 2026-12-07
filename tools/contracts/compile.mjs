// Compile every .sol file in <app-dir>/contracts to EVM bytecode and ABI.
// Usage: node tools/contracts/compile.mjs apps/<dir>
// Writes apps/<dir>/contracts/build/<Contract>.json ({ contract, abi, bytecode, solc }).
import fs from "node:fs";
import path from "node:path";
import solc from "solc";

const appDir = process.argv[2];
if (!appDir) { console.error("Usage: node compile.mjs <app-dir>"); process.exit(2); }
const srcDir = path.join(appDir, "contracts");
const outDir = path.join(srcDir, "build");
const files = fs.existsSync(srcDir) ? fs.readdirSync(srcDir).filter((f) => f.endsWith(".sol")) : [];
if (!files.length) { console.error(`No .sol files in ${srcDir}`); process.exit(1); }

const sources = Object.fromEntries(files.map((f) => [f, { content: fs.readFileSync(path.join(srcDir, f), "utf8") }]));
const input = {
  language: "Solidity",
  sources,
  settings: {
    evmVersion: "cancun",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (out.errors ?? []).filter((e) => e.severity === "error");
for (const e of out.errors ?? []) console.error(e.formattedMessage);
if (errors.length) process.exit(1);

fs.mkdirSync(outDir, { recursive: true });
for (const [file, contracts] of Object.entries(out.contracts)) {
  for (const [name, c] of Object.entries(contracts)) {
    const bytecode = "0x" + c.evm.bytecode.object;
    if (bytecode === "0x") continue; // interfaces and abstract contracts
    const size = (c.evm.deployedBytecode.object.length / 2) | 0;
    fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ contract: name, source: file, solc: solc.version(), abi: c.abi, bytecode }, null, 2) + "\n");
    console.log(`Compiled ${name} from ${file}: ${size} bytes deployed`);
  }
}
