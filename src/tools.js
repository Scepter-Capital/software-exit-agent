// Tool definitions shared by the MCP server and the CLI.
import * as R from "./readiness.js";
import { decodeOffer } from "./offer.js";
import { netProceeds } from "./proceeds.js";
import { valuationRange } from "./valuation.js";

const money = v => (v < 0 ? "(" : "") + "$" + Math.abs(Math.round(v)).toLocaleString("en-US") + (v < 0 ? ")" : "");
const pctS = v => (v < 0 ? `(${Math.abs(v)}%)` : `${v}%`);
const src = s => (s ? `${s}: ` : "");

/** Turn whatever raw numbers the founder has into answers for the data-driven questions. */
export function readinessFromMetrics(m = {}) {
  const out = [];
  const push = (id, option, evidence) => out.push({ id, option, evidence });
  if (m.retention) { const v = R.grrPercent(m.retention); push(1, R.optionForGrr(v), v === null ? "not enough data" : `${src(m.retention.source)}GRR ${v}%`); }
  if (m.ruleOf40) { const v = R.ruleOf40(m.ruleOf40); push(2, R.optionForRuleOf40(v), v === null ? "not enough data" : `${src(m.ruleOf40.source)}${pctS(m.ruleOf40.arrGrowthPct)} growth + ${pctS(m.ruleOf40.ebitdaMarginPct)} EBITDA margin = ${v}`); }
  if (m.grossMargin) { const v = R.grossMarginPct(m.grossMargin); push(3, R.optionForGrossMargin(v), v === null ? "not enough data" : `${src(m.grossMargin.source)}gross margin ${v}%`); }
  if (m.revenueMix) { const o = R.optionForRevenueMix(m.revenueMix); if (o) push(4, o, `${src(m.revenueMix.source)}largest revenue source`); }
  if (m.concentration) { const v = R.concentrationPct(m.concentration); push(7, R.optionForConcentration(v), v === null ? "not enough data" : `${src(m.concentration.source)}top 10 = ${v}% of revenue`); }
  if (m.servicesShares) { const s = m.servicesShares.shares || m.servicesShares; push(8, R.optionForServicesTrend(s), Array.isArray(s) ? `${src(m.servicesShares.source)}services share ${s.join("% > ")}%` : "not enough data"); }
  if (m.revenuePerFte) { const v = R.revenuePerFte(m.revenuePerFte); push(9, R.optionForRevenuePerFte(v), v === null ? "not enough data" : `${src(m.revenuePerFte.source)}${money(v)} per full-time person`); }
  if (m.trends) { push(11, R.optionForTrends(m.trends), `${src(m.trends.source)}retention, growth and margin over two years`); }
  return out;
}

export function formatOffer(r) {
  const L = ["WHAT THIS OFFER IS REALLY WORTH", ""];
  L.push(`Headline: ${money(r.headline)}`, `Cash at closing: ${money(r.cashAtClose)} (${r.cashAtClosePct}% of headline)`, `At risk or deferred: ${money(r.atRisk)}`, "");
  L.push("How the headline breaks down:");
  for (const p of r.parts) L.push(`- ${p.label}: ${money(p.amount)} (${p.pctOfHeadline}%). ${p.note}`);
  const k10 = v => money(Math.round(v / 10000) * 10000);
  L.push("", `Realistic value today: about ${k10(r.realisticRange.low)} to ${k10(r.realisticRange.high)} (middle case about ${k10(r.realisticRange.base)})`, `Assumptions: ${r.assumptions}`, "");
  if (r.flags.length) { L.push("Terms to look at closely:"); for (const f of r.flags) L.push(`- [${f.level.toUpperCase()}] ${f.term}: ${f.why}`); L.push(""); }
  L.push("Questions to ask before you reply:"); r.questions.forEach((q, i) => L.push(`${i + 1}. ${q}`));
  L.push("", `First move: ${r.firstMove}`, "", "Educational only. Not investment, legal or tax advice. Have a lawyer review any LOI before you sign.");
  return L.join("\n");
}

export function formatProceeds(r) {
  const L = ["FROM HEADLINE PRICE TO CASH IN YOUR POCKET", ""];
  for (const s of r.steps) L.push(`${s.label.padEnd(32, ".")} ${money(s.amount)}`);
  L.push("", "By holder (before tax unless a tax rate was given):");
  for (const h of r.holders) L.push(`- ${h.name}: ${money(h.total)} total, ${money(h.atClose)} at closing, ${money(h.escrow)} in escrow${h.afterTax !== null ? `, about ${money(h.afterTax)} after tax` : ""}`);
  if (r.converted.length) L.push("", `Converted to common because it pays them more: ${r.converted.join(", ")}`);
  if (r.founder) L.push("", `YOU TAKE HOME: ${money(r.founder.total)} (${money(r.founder.atClose)} at closing${r.founder.afterTax !== null ? `, about ${money(r.founder.afterTax)} after tax` : ""})`);
  L.push("", "Taxes depend on where you live and how the deal is structured. Talk to a tax advisor before you sign.", "Educational only. Not investment, legal or tax advice.");
  return L.join("\n");
}

export function formatValuation(r) {
  const L = ["WHAT YOUR COMPANY MIGHT BE WORTH", ""];
  if (!r.available) L.push(r.message, "");
  else {
    const where = r.position.half === "upper" ? "the upper half of the range, because your strengths outweigh your weaknesses"
      : r.position.half === "lower" ? "the lower half of the range, because your weaknesses outweigh your strengths"
      : "the full middle range, because your strengths and weaknesses roughly balance";
    L.push(`Benchmark range: about ${money(r.value.low)} to ${money(r.value.high)} (${r.multipleOfRevenue.low}x to ${r.multipleOfRevenue.high}x revenue)`, "");
    L.push(`How we got there: the middle half of private SaaS acquisitions (${r.benchmark.label}) sold for ${r.benchmark.p25}x to ${r.benchmark.p75}x revenue, with a median of ${r.benchmark.median}x. You sit in ${where}.`);
    if (r.position.strengths.length) L.push(`Strengths: ${r.position.strengths.join(", ")}.`);
    if (r.position.weaknesses.length) L.push(`Weaknesses: ${r.position.weaknesses.join(", ")}.`);
    L.push("", r.publicContext.label
      ? `For context, public SaaS companies ${r.publicContext.label} trade around ${r.publicContext.multiple}x next year's revenue. Private companies usually sell below public ones.`
      : `For context, the median public SaaS company trades around ${r.publicContext.overall}x next year's revenue. Private companies usually sell below public ones.`, "");
  }
  if (r.drivers.up.length) { L.push("Pushing your number up:"); r.drivers.up.forEach(x => L.push("- " + x)); L.push(""); }
  if (r.drivers.down.length) { L.push("Pulling your number down:"); r.drivers.down.forEach(x => L.push("- " + x)); L.push(""); }
  if (r.caveat) L.push(r.caveat, "");
  L.push("For how buyers would score your readiness, take the Seller's Readiness Assessment: " + R.ASSESSMENT_URL + "?utm_source=github&utm_medium=agent", "", "Educational only. Not a valuation, and not investment, legal or tax advice.");
  return L.join("\n");
}

const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: true });

export const TOOLS = [
  {
    name: "readiness_questions",
    description: "List the 12 Seller's Readiness Assessment questions with their exact answer options, plain-English 'why buyers care' and generic fixes. Use to ask the founder the judgment questions (5, 6, 10, 12) word for word.",
    inputSchema: obj({}),
    run: () => ({ json: { version: R.VERSION, questions: R.QUESTIONS.map(q => ({ id: q.id, factor: q.factor, question: q.question, options: q.options, untracked: q.untracked, judgment: q.judgment })) } })
  },
  {
    name: "readiness_from_metrics",
    description: "Convert raw numbers (from Stripe, accounting exports or the founder's answers) into the matching assessment answer for questions 1, 2, 3, 4, 7, 8, 9 and 11. Give whichever groups you have. Each group may include a 'source' label such as 'Stripe, Dec 2025 to Dec 2026'.",
    inputSchema: obj({
      retention: obj({ startingArr: { type: "number" }, churnedArr: { type: "number" }, contractionArr: { type: "number" }, source: { type: "string" } }),
      ruleOf40: obj({ arrGrowthPct: { type: "number" }, ebitdaMarginPct: { type: "number" }, source: { type: "string" } }),
      grossMargin: obj({ revenue: { type: "number" }, costOfRevenue: { type: "number" }, source: { type: "string" } }),
      revenueMix: obj({ licenceMaintenanceServices: { type: "number" }, usageTransaction: { type: "number" }, monthlySubscription: { type: "number" }, annualMultiYear: { type: "number" }, source: { type: "string" } }),
      concentration: obj({ top10Revenue: { type: "number" }, totalRevenue: { type: "number" }, source: { type: "string" } }),
      servicesShares: obj({ shares: { type: "array", items: { type: "number" }, description: "Services + one-time share of revenue (%) for three consecutive years, oldest first" }, source: { type: "string" } }),
      revenuePerFte: obj({ revenue: { type: "number" }, fullTimeEmployees: { type: "number" }, fullTimeContractors: { type: "number" }, source: { type: "string" } }),
      trends: obj({ retention: { type: "array", items: { type: "number" } }, growth: { type: "array", items: { type: "number" } }, margin: { type: "array", items: { type: "number" } }, source: { type: "string" } })
    }),
    run: a => ({ json: { answers: readinessFromMetrics(a) } })
  },
  {
    name: "readiness_snapshot",
    description: "Build the readiness snapshot: named red/yellow/green flags, the answer key for the website assessment, and (once all 12 are answered and judgment answers confirmed) a link that opens the assessment with the answers already selected. Show the 'text' field to the founder as is.",
    inputSchema: obj({
      answers: { type: "array", description: "One per question: { id: 1-12, option: 1-based option number or 0 for \"I don't track this\", evidence: short source and math, confirmed: true once the founder confirmed a judgment answer }", items: obj({ id: { type: "integer" }, option: { type: "integer" }, evidence: { type: "string" }, confirmed: { type: "boolean" } }, ["id", "option"]) }
    }, ["answers"]),
    run: a => { const s = R.buildSnapshot(a.answers); return { text: s.text, json: { complete: s.complete, missing: s.missing, unconfirmed: s.unconfirmed, link: s.link } }; }
  },
  {
    name: "decode_offer",
    description: "Decode an unsolicited offer or LOI: cash at closing vs. deferred and at-risk money, a realistic value range, terms to look at closely, and questions to ask before replying. All amounts in the same currency.",
    inputSchema: obj({
      headline: { type: "number" }, cashAtClose: { type: "number" }, escrow: { type: "number" }, escrowMonths: { type: "number" },
      earnout: { type: "number" }, earnoutYears: { type: "number" }, earnoutLikelihoodPct: { type: "number" },
      rollover: { type: "number" }, sellerNote: { type: "number" }, sellerNoteYears: { type: "number" },
      stock: { type: "number" }, stockIsPublic: { type: "boolean" }, exclusivityDays: { type: "number" },
      workingCapitalPegDefined: { type: "boolean" }, cashFreeDebtFree: { type: "boolean" }, financingContingency: { type: "boolean" }, discountRatePct: { type: "number" }
    }, ["headline"]),
    run: a => { const r = decodeOffer(a); return { text: formatOffer(r), json: r }; }
  },
  {
    name: "net_proceeds",
    description: "Walk from headline price to what each shareholder takes home: debt, fees, working capital, escrow, preferred stock preferences (with conversion and participation) and options. Set 'founder' to the founder's holder name to get their number.",
    inputSchema: obj({
      price: { type: "number" }, cash: { type: "number" }, debt: { type: "number" }, workingCapitalAdjustment: { type: "number" },
      transactionFees: { type: "number" }, escrowPct: { type: "number" }, escrowAmount: { type: "number" }, managementCarveOut: { type: "number" },
      preferred: { type: "array", items: obj({ name: { type: "string" }, shares: { type: "number" }, invested: { type: "number" }, multiple: { type: "number" }, participating: { type: "boolean" }, cap: { type: "number" }, seniority: { type: "integer" } }) },
      common: { type: "array", items: obj({ name: { type: "string" }, shares: { type: "number" } }) },
      options: { type: "array", items: obj({ name: { type: "string" }, count: { type: "number" }, strike: { type: "number" } }) },
      founder: { type: "string" }, taxRatePct: { type: "number" }
    }, ["price"]),
    run: a => { const r = netProceeds(a); return { text: formatProceeds(r), json: r }; }
  },
  {
    name: "valuation_range",
    description: "A wide valuation range from private SaaS deal benchmarks, plus the drivers pushing it up or down. Never a single number. Only arr is required; every extra input sharpens where the company sits in the range.",
    inputSchema: obj({
      arr: { type: "number" }, arrGrowthPct: { type: "number" }, ebitdaMarginPct: { type: "number" }, grrPct: { type: "number" },
      grossMarginPct: { type: "number" }, top10ConcentrationPct: { type: "number" }, servicesSharePct: { type: "number" }, founderDependent: { type: "boolean" }
    }, ["arr"]),
    run: a => { const r = valuationRange(a); return { text: formatValuation(r), json: r }; }
  }
];
