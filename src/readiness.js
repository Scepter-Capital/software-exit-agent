// Readiness snapshot: turn a founder's numbers and answers into named flags,
// an answer key for the full Seller's Readiness Assessment, and a prefilled link.
// Deliberately gives no score, no weighting and no ranked plan.
import { readFileSync } from "node:fs";

const DATA = JSON.parse(readFileSync(new URL("./data/readiness-questions.json", import.meta.url), "utf8"));
export const QUESTIONS = DATA.questions;
export const VERSION = DATA.version;
export const ASSESSMENT_URL = DATA.assessmentUrl;
export const UNTRACKED = 0;

const num = v => (v === null || v === undefined || v === "" || Number.isNaN(Number(v))) ? null : Number(v);
const round1 = v => Math.round(v * 10) / 10;

// ---------- From raw numbers to the matching answer option (1-based; 0 = "I don't track this") ----------

/** Q1. Gross revenue retention (%) = (starting ARR - churned ARR - contraction ARR) / starting ARR. */
export function grrPercent({ startingArr, churnedArr = 0, contractionArr = 0 }) {
  const s = num(startingArr);
  if (!s || s <= 0) return null;
  return round1(((s - num(churnedArr) - num(contractionArr)) / s) * 100);
}
export const optionForGrr = pct => pct === null ? UNTRACKED : pct < 85 ? 1 : pct < 90 ? 2 : pct < 95 ? 3 : 4;

/** Q2. Rule of 40 = ARR growth % + EBITDA margin %. */
export function ruleOf40({ arrGrowthPct, ebitdaMarginPct }) {
  const g = num(arrGrowthPct), m = num(ebitdaMarginPct);
  return g === null || m === null ? null : round1(g + m);
}
export const optionForRuleOf40 = v => v === null ? UNTRACKED : v < 20 ? 1 : v < 40 ? 2 : v < 60 ? 3 : 4;

/** Q3. Gross margin % = (revenue - direct cost to deliver) / revenue. */
export function grossMarginPct({ revenue, costOfRevenue }) {
  const r = num(revenue), c = num(costOfRevenue);
  return !r || r <= 0 || c === null ? null : round1(((r - c) / r) * 100);
}
export const optionForGrossMargin = v => v === null ? UNTRACKED : v < 70 ? 1 : v < 80 ? 2 : v < 90 ? 3 : 4;

/** Q4. Revenue model: the option for whichever source is largest. Inputs are amounts or shares. */
export function optionForRevenueMix({ licenceMaintenanceServices = 0, usageTransaction = 0, monthlySubscription = 0, annualMultiYear = 0 }) {
  const v = [licenceMaintenanceServices, usageTransaction, monthlySubscription, annualMultiYear].map(x => num(x) || 0);
  const max = Math.max(...v);
  return max <= 0 ? null : v.indexOf(max) + 1;
}

/** Q7. Top 10 customers' share of revenue (%). */
export function concentrationPct({ top10Revenue, totalRevenue }) {
  const t = num(top10Revenue), r = num(totalRevenue);
  return !r || r <= 0 || t === null ? null : round1((t / r) * 100);
}
export const optionForConcentration = v => v === null ? UNTRACKED : v > 45 ? 1 : v >= 15 ? 2 : 3;

/** Q8. Services + one-time share of revenue for three consecutive years, oldest first, e.g. [18, 21, 20]. */
export function optionForServicesTrend(shares, tolerance = 1) {
  if (!Array.isArray(shares) || shares.length !== 3 || shares.some(x => num(x) === null)) return UNTRACKED;
  const [a, b, c] = shares.map(Number);
  const up1 = b > a + tolerance, up2 = c > b + tolerance;
  if (up1 && up2) return 1;
  if (up1 || up2) return 2;
  return c < a - tolerance ? 4 : 3;
}

/** Q9. Revenue per full-time employee, counting full-time contractors. */
export function revenuePerFte({ revenue, fullTimeEmployees, fullTimeContractors = 0 }) {
  const r = num(revenue), n = (num(fullTimeEmployees) || 0) + (num(fullTimeContractors) || 0);
  return !r || n <= 0 ? null : Math.round(r / n);
}
export const optionForRevenuePerFte = v => v === null ? UNTRACKED : v < 100000 ? 1 : v < 175000 ? 2 : v < 250000 ? 3 : 4;

/**
 * Q11. Each metric as [two years ago, last year, this year] (or [start, end]).
 * A metric "slipped" if it ended lower than it started by more than the tolerance (percentage points).
 */
export function optionForTrends({ retention, growth, margin }, tolerance = 1) {
  const ms = [retention, growth, margin];
  if (ms.some(m => !Array.isArray(m) || m.length < 2 || m.some(x => num(x) === null))) return UNTRACKED;
  const delta = m => Number(m[m.length - 1]) - Number(m[0]);
  const slipped = ms.filter(m => delta(m) < -tolerance).length;
  const improved = ms.filter(m => delta(m) > tolerance).length;
  if (slipped >= 2) return 1;
  if (slipped === 1) return 2;
  return improved === 3 ? 4 : 3;
}

// ---------- Flags, answer key and prefilled link ----------

/** Red = worst option or not tracked; yellow = second option; green = the rest. */
export function flagFor(option) {
  if (option === UNTRACKED || option === 1) return "red";
  if (option === 2) return "yellow";
  return "green";
}

/**
 * Validate and normalize answers.
 * answers: array of { id: 1-12, option: 1-based number or 0 for "I don't track this", evidence?: string, confirmed?: boolean }
 */
export function normalizeAnswers(answers) {
  if (!Array.isArray(answers)) throw new Error("answers must be an array");
  const byId = new Map(answers.map(a => [Number(a.id), a]));
  return QUESTIONS.map(q => {
    const a = byId.get(q.id);
    if (!a || a.option === undefined || a.option === null) return { q, option: null, evidence: "", confirmed: false };
    const opt = Number(a.option);
    if (opt === UNTRACKED && !q.untracked) throw new Error(`Question ${q.id} has no "I don't track this" option`);
    if (opt !== UNTRACKED && (!Number.isInteger(opt) || opt < 1 || opt > q.options.length)) throw new Error(`Question ${q.id}: option must be 1 to ${q.options.length}${q.untracked ? " or 0" : ""}`);
    return { q, option: opt, evidence: String(a.evidence || ""), confirmed: !q.judgment || a.confirmed === true };
  });
}

export const optionText = (q, option) => option === UNTRACKED ? q.untracked : q.options[option - 1];

/** Build the prefilled assessment link. Only option numbers go in it, never raw figures. */
export function prefillLink(normalized, { utmSource = "github", utmMedium = "agent" } = {}) {
  const digits = normalized.map(n => n.option).join(".");
  return `${ASSESSMENT_URL}?utm_source=${encodeURIComponent(utmSource)}&utm_medium=${encodeURIComponent(utmMedium)}#${VERSION}=${digits}`;
}

/** The full snapshot: flags, answer key and (only when complete and confirmed) the prefilled link. */
export function buildSnapshot(answers, opts = {}) {
  const items = normalizeAnswers(answers);
  const missing = items.filter(n => n.option === null).map(n => n.q.id);
  const unconfirmed = items.filter(n => n.option !== null && !n.confirmed).map(n => n.q.id);
  const answered = items.filter(n => n.option !== null);
  const flags = { red: [], yellow: [], green: [] };
  for (const n of answered) {
    flags[flagFor(n.option)].push({
      id: n.q.id, factor: n.q.factor, answer: optionText(n.q, n.option), evidence: n.evidence,
      untracked: n.option === UNTRACKED, why: n.q.why, fix: n.q.fix
    });
  }
  const answerKey = items.map(n => ({
    id: n.q.id, label: n.q.short,
    click: n.option === null ? null : optionText(n.q, n.option),
    evidence: n.evidence,
    yourCall: n.q.judgment && !n.confirmed
  }));
  const complete = missing.length === 0 && unconfirmed.length === 0;
  return {
    complete, missing, unconfirmed, flags, answerKey,
    link: complete ? prefillLink(items, opts) : null,
    assessmentUrl: `${ASSESSMENT_URL}?utm_source=${encodeURIComponent(opts.utmSource || "github")}&utm_medium=${encodeURIComponent(opts.utmMedium || "agent")}`,
    text: formatSnapshot({ complete, missing, unconfirmed, flags, answerKey, link: complete ? prefillLink(items, opts) : null, opts })
  };
}

// ---------- Plain-text output, in the format the spec fixes ----------

function formatSnapshot({ complete, missing, unconfirmed, flags, answerKey, link, opts }) {
  const L = [];
  const base = `${ASSESSMENT_URL}?utm_source=${encodeURIComponent(opts.utmSource || "github")}&utm_medium=${encodeURIComponent(opts.utmMedium || "agent")}`;
  L.push("YOUR READINESS SNAPSHOT", "");
  if (flags.red.length) {
    L.push("Red flags (buyers will discount for these)");
    for (const f of flags.red) {
      L.push(`- ${f.factor}: ${f.untracked ? "you don't track this." : f.answer + "."}${f.evidence ? " (" + f.evidence + ")" : ""}`);
      L.push(`  ${f.untracked ? "Buyers assume the worst about any number you can't show. " : ""}${f.why}`);
      L.push(`  General fix: ${f.fix}`);
    }
    L.push("");
  }
  if (flags.yellow.length) {
    L.push("Yellow flags (buyers will question these)");
    for (const f of flags.yellow) L.push(`- ${f.factor}: ${f.answer}.${f.evidence ? " (" + f.evidence + ")" : ""} ${f.why}`);
    L.push("");
  }
  if (flags.green.length) {
    L.push("Green (buyers will pay for these)");
    L.push("- " + flags.green.map(f => f.factor).join(", "));
    L.push("");
  }
  L.push("YOUR ANSWER KEY FOR THE FULL ASSESSMENT", "Open the assessment and click these answers:", "");
  for (const k of answerKey) {
    const label = `${String(k.id).padStart(2)}. ${k.label} `.padEnd(36, ".");
    const click = k.click === null ? "NOT ANSWERED YET" : k.yourCall ? `YOUR CALL (suggested: "${k.click}")` : k.click;
    L.push(`${label} ${click}${k.evidence && !k.yourCall ? "   (" + k.evidence + ")" : ""}`);
  }
  L.push("");
  if (complete) {
    L.push("Skip the typing: this link opens the assessment with your answers already selected.", link, "");
  } else {
    if (missing.length) L.push(`Still to answer: question ${missing.join(", ")}.`);
    if (unconfirmed.length) L.push(`Confirm your call on question ${unconfirmed.join(", ")} and I'll build a link that fills in every answer for you.`);
    L.push("");
  }
  L.push("WHAT THIS DOESN'T TELL YOU",
    "Which of these costs you the most, how far your overall readiness is",
    "from where buyers expect it, and which three moves to make first.", "",
    "The full Seller's Readiness Assessment gives you a score out of 100,",
    "how buyers will price each gap, and a personalized plan. 4 minutes:",
    base, "",
    "Educational only. Not investment, legal or tax advice.");
  return L.join("\n");
}
