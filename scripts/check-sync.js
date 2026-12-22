#!/usr/bin/env node
// Checks that the agent's readiness questions still match the live Seller's Readiness Assessment
// word for word. Run before every release: npm run check-sync
import { QUESTIONS, ASSESSMENT_URL } from "../src/readiness.js";

const html = await (await fetch(ASSESSMENT_URL)).text();
const m = /const F = (\[.*?\]);\s*\n/s.exec(html);
if (!m) { console.error("Could not find the question list on the live page."); process.exit(2); }
const live = JSON.parse(m[1]);
const problems = [];
if (live.length !== QUESTIONS.length) problems.push(`Live page has ${live.length} questions, agent has ${QUESTIONS.length}.`);
QUESTIONS.forEach((q, i) => {
  const l = live[i]; if (!l) return;
  if (l.q !== q.question) problems.push(`Q${q.id} question differs:\n  live:  ${l.q}\n  agent: ${q.question}`);
  if (JSON.stringify(l.o) !== JSON.stringify(q.options)) problems.push(`Q${q.id} options differ:\n  live:  ${l.o.join(" | ")}\n  agent: ${q.options.join(" | ")}`);
  if ((l.u || null) !== (q.untracked || null)) problems.push(`Q${q.id} "don't track" option differs: live "${l.u}", agent "${q.untracked}"`);
});
if (problems.length) { console.error("OUT OF SYNC with " + ASSESSMENT_URL + "\n\n" + problems.join("\n")); process.exit(1); }
console.log(`In sync: all ${QUESTIONS.length} questions and options match ${ASSESSMENT_URL}`);
