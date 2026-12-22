#!/usr/bin/env node
// CLI: run any tool with a JSON file or inline JSON.
//   sea <tool> <input.json | '{"headline": 20000000}'>
//   sea list
import { readFileSync, existsSync } from "node:fs";
import { TOOLS } from "../src/tools.js";

const [, , name, arg] = process.argv;
if (!name || name === "list" || name === "--help") {
  console.log("Software Exit Agent\n\nUsage: sea <tool> <input.json | inline JSON>\n\nTools:");
  for (const t of TOOLS) console.log(`  ${t.name.padEnd(24)} ${t.description.split(". ")[0]}.`);
  process.exit(0);
}
const tool = TOOLS.find(t => t.name === name);
if (!tool) { console.error(`Unknown tool: ${name}. Run "sea list".`); process.exit(1); }
let input = {};
if (arg) input = JSON.parse(existsSync(arg) ? readFileSync(arg, "utf8") : arg);
try {
  const out = tool.run(input);
  console.log(out.text || JSON.stringify(out.json, null, 2));
} catch (e) { console.error("Error: " + e.message); process.exit(1); }
