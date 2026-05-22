#!/usr/bin/env node
/**
 * Wrapper so Ctrl+C (SIGINT) reliably stops Vite on Windows.
 * npm forwards the signal to this process; we kill the child and exit.
 */
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");
const args = process.argv.slice(2);

const child = spawn(process.execPath, [viteBin, ...args], {
  cwd: root,
  stdio: "inherit",
});

function exit(code) {
  child.kill("SIGTERM");
  process.exit(code ?? 0);
}

process.on("SIGINT", () => exit(0));
process.on("SIGTERM", () => exit(0));
child.on("exit", (code) => process.exit(code ?? 0));
