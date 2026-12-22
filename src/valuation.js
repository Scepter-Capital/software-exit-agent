// "What's my company worth?" A wide range from private SaaS deal benchmarks, plus what moves it.
// Never a single number. Refuses to answer if the benchmark file is not verified.
import { readFileSync } from "node:fs";

const n = v => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const r1 = v => Math.round(v * 10) / 10;

export function loadBenchmarks(path) {
  return JSON.parse(readFileSync(path || new URL("./data/valuation-benchmarks.json", import.meta.url), "utf8"));
}

/** Count strengths and weaknesses (Scepter method, stated as such in the output). */
export function position(c, P) {
  const s = [], w = [];
  const g = n(c.arrGrowthPct), m = n(c.ebitdaMarginPct);
  if (g !== null && m !== null) { const r = g + m; if (r >= P.ruleOf40.strengthAtLeast) s.push("Rule of 40"); else if (r < P.ruleOf40.weaknessBelow) w.push("Rule of 40"); }
  const grr = n(c.grrPct); if (grr !== null) { if (grr >= P.grr.strengthAtLeast) s.push("retention"); else if (grr < P.grr.weaknessBelow) w.push("retention"); }
  const gm = n(c.grossMarginPct); if (gm !== null) { if (gm >= P.grossMargin.strengthAtLeast) s.push("gross margin"); else if (gm < P.grossMargin.weaknessBelow) w.push("gross margin"); }
  const cc = n(c.top10ConcentrationPct); if (cc !== null) { if (cc < P.concentration.strengthBelow) s.push("customer spread"); else if (cc > P.concentration.weaknessAbove) w.push("customer concentration"); }
  const sv = n(c.servicesSharePct); if (sv !== null) { if (sv <= P.servicesShare.strengthAtMost) s.push("low services mix"); else if (sv > P.servicesShare.weaknessAbove) w.push("services-heavy mix"); }
  if (c.founderDependent === true) w.push("founder dependency"); else if (c.founderDependent === false) s.push("runs without the founder");
  const net = s.length - w.length;
  return { strengths: s, weaknesses: w, half: net >= 2 ? "upper" : net <= -2 ? "lower" : "full" };
}

/**
 * @param {object} c  arr (required), arrGrowthPct, ebitdaMarginPct, grrPct, grossMarginPct,
 *                    top10ConcentrationPct, servicesSharePct, founderDependent
 */
export function valuationRange(c, bench = loadBenchmarks()) {
  if (!bench.verified) {
    return { available: false, message: "The valuation benchmarks in this version are not verified, so no range is given. The drivers below still show what moves your number.", drivers: drivers(c) };
  }
  const arr = n(c.arr);
  if (!arr || arr <= 0) throw new Error("arr is required");
  const P = bench.private;
  const band = arr * P.smallDeals.median < P.smallDealThreshold ? P.smallDeals : P.allDeals;
  const pos = position(c, bench.positioning);
  const [lowX, highX] = pos.half === "upper" ? [band.median, band.p75] : pos.half === "lower" ? [band.p25, band.median] : [band.p25, band.p75];
  const g = n(c.arrGrowthPct);
  const pub = bench.publicContext;
  const bucket = g === null ? null : pub.buckets.find(b => b.minGrowth === null || g > b.minGrowth);
  return {
    available: true, asOf: bench.asOf,
    multipleOfRevenue: { low: lowX, high: highX },
    value: { low: Math.round(arr * lowX), high: Math.round(arr * highX) },
    benchmark: { label: band.label, p25: band.p25, median: band.median, p75: band.p75, deals: band.deals, period: P.period },
    position: pos,
    publicContext: bucket ? { label: bucket.label, multiple: bucket.multiple, overall: pub.overall, date: pub.date } : { overall: pub.overall, date: pub.date },
    ruleOf40: g !== null && n(c.ebitdaMarginPct) !== null ? r1(g + n(c.ebitdaMarginPct)) : null,
    drivers: drivers(c),
    caveat: "A benchmark range, not a valuation. What a buyer actually pays depends on who is buying, why, and how the sale is run."
  };
}

/** What moves the number, in plain English. Works with or without benchmarks. */
export function drivers(c) {
  const up = [], down = [];
  const g = n(c.arrGrowthPct), m = n(c.ebitdaMarginPct);
  if (g !== null && m !== null) (g + m >= 40 ? up : down).push(`Rule of 40 at ${r1(g + m)} (growth ${g}% + EBITDA margin ${m < 0 ? "(" + Math.abs(m) + "%)" : m + "%"}). Buyers use 40 as the line.`);
  const grr = n(c.grrPct); if (grr !== null) (grr >= 90 ? up : down).push(`Gross revenue retention ${grr}%. ${grr >= 90 ? "Sticky revenue earns a premium." : "Below 90%, buyers worry about revenue leaking."}`);
  const gm = n(c.grossMarginPct); if (gm !== null) (gm >= 80 ? up : down).push(`Gross margin ${gm}%. ${gm >= 80 ? "True software economics." : "Buyers look for 80% or more in software."}`);
  const cc = n(c.top10ConcentrationPct); if (cc !== null) (cc < 15 ? up : down).push(`Top 10 customers are ${cc}% of revenue. ${cc < 15 ? "Well spread." : cc > 45 ? "A red flag for most buyers." : "Buyers will ask about your largest accounts."}`);
  const sv = n(c.servicesSharePct); if (sv !== null && sv > 15) down.push(`Services are ${sv}% of revenue. Buyers value services at a fraction of software revenue.`);
  if (c.founderDependent === true) down.push("The business depends on you. Buyers discount for key-person risk or tie more of the price to an earnout.");
  if (c.founderDependent === false) up.push("The business runs without you. Buyers pay for that.");
  return { up, down };
}
