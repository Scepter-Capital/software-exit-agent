import { test } from "node:test";
import assert from "node:assert/strict";
import { netProceeds } from "../src/proceeds.js";
import { decodeOffer } from "../src/offer.js";
import { valuationRange } from "../src/valuation.js";

test("bootstrapped company: simple common split with debt, fees and escrow", () => {
  const r = netProceeds({ price: 20_000_000, debt: 2_000_000, transactionFees: 1_000_000, escrowPct: 10,
    common: [{ name: "Founder", shares: 800_000 }, { name: "Cofounder", shares: 200_000 }], founder: "Founder" });
  assert.equal(r.distributable, 17_000_000);
  assert.equal(r.founder.total, 13_600_000);
  assert.equal(r.founder.escrow, 1_360_000);
  assert.equal(r.founder.atClose, 12_240_000);
});

test("non-participating preferred takes its preference when that beats converting", () => {
  // $10M invested for 50% of shares; $12M exit: 1x pref ($10M) beats 50% ($6M)
  const r = netProceeds({ price: 12_000_000, preferred: [{ name: "VC", shares: 1_000_000, invested: 10_000_000 }], common: [{ name: "Founder", shares: 1_000_000 }], founder: "Founder" });
  assert.equal(r.holders.find(h => h.name === "VC").total, 10_000_000);
  assert.equal(r.founder.total, 2_000_000);
  assert.deepEqual(r.converted, []);
});

test("non-participating preferred converts when that pays more", () => {
  // $50M exit: 50% = $25M beats $10M pref
  const r = netProceeds({ price: 50_000_000, preferred: [{ name: "VC", shares: 1_000_000, invested: 10_000_000 }], common: [{ name: "Founder", shares: 1_000_000 }], founder: "Founder" });
  assert.deepEqual(r.converted, ["VC"]);
  assert.equal(r.founder.total, 25_000_000);
});

test("participating preferred double-dips", () => {
  const r = netProceeds({ price: 30_000_000, preferred: [{ name: "VC", shares: 1_000_000, invested: 10_000_000, participating: true }], common: [{ name: "Founder", shares: 1_000_000 }], founder: "Founder" });
  assert.equal(r.holders.find(h => h.name === "VC").total, 20_000_000); // 10 pref + half of 20
  assert.equal(r.founder.total, 10_000_000);
});

test("seniority: senior preferred paid first in a low exit", () => {
  const r = netProceeds({ price: 15_000_000, preferred: [
    { name: "Series B", shares: 500_000, invested: 12_000_000, seniority: 1 },
    { name: "Series A", shares: 500_000, invested: 5_000_000, seniority: 2 }],
    common: [{ name: "Founder", shares: 1_000_000 }], founder: "Founder" });
  assert.equal(r.holders.find(h => h.name === "Series B").total, 12_000_000);
  assert.equal(r.holders.find(h => h.name === "Series A").total, 3_000_000);
  assert.equal(r.founder.total, 0);
});

test("options exercise only when in the money", () => {
  const r = netProceeds({ price: 10_000_000, common: [{ name: "Founder", shares: 900_000 }], options: [{ name: "Staff", count: 100_000, strike: 2 }], founder: "Founder" });
  // pps = (10M + 200K) / 1M = 10.2; staff get 100K x 8.2 = 820K; founder 9.18M
  assert.equal(r.pricePerCommonShare, 10.2);
  assert.equal(r.holders.find(h => h.name === "Staff").total, 820_000);
  assert.equal(r.founder.total, 9_180_000);
  const r2 = netProceeds({ price: 1_000_000, common: [{ name: "Founder", shares: 900_000 }], options: [{ name: "Staff", count: 100_000, strike: 5 }], founder: "Founder" });
  assert.equal(r2.holders.find(h => h.name === "Staff").total, 0);
  assert.equal(r2.founder.total, 1_000_000);
});

test("offer decoder: deferred-heavy offer gets red flags and questions", () => {
  const r = decodeOffer({ headline: 20_000_000, cashAtClose: 10_000_000, escrow: 2_000_000, escrowMonths: 18, earnout: 8_000_000, earnoutYears: 3, exclusivityDays: 90, workingCapitalPegDefined: false });
  assert.equal(r.cashAtClosePct, 50);
  assert.equal(r.atRisk, 10_000_000);
  const reds = r.flags.filter(f => f.level === "red").map(f => f.term);
  assert.ok(reds.includes("Cash at closing") && reds.includes("Earnout") && reds.includes("Exclusivity") && reds.includes("Working capital"));
  assert.ok(r.realisticRange.low < r.realisticRange.base && r.realisticRange.base < r.realisticRange.high);
  assert.equal(r.realisticRange.high, 20_000_000);
});

test("offer decoder: all-cash clean offer has no red flags", () => {
  const r = decodeOffer({ headline: 15_000_000, cashAtClose: 15_000_000, cashFreeDebtFree: true, exclusivityDays: 45, workingCapitalPegDefined: true });
  assert.equal(r.flags.filter(f => f.level === "red").length, 0);
  assert.equal(r.realisticRange.low, 15_000_000);
});

test("offer decoder flags a headline the parts don't add up to", () => {
  const r = decodeOffer({ headline: 20_000_000, cashAtClose: 12_000_000, earnout: 5_000_000 });
  assert.ok(r.flags.some(f => f.term === "Unexplained gap"));
});

test("valuation refuses to give a range when benchmarks are not verified", () => {
  const r = valuationRange({ arr: 8_000_000, arrGrowthPct: 30, ebitdaMarginPct: 5, grrPct: 88 }, { verified: false });
  assert.equal(r.available, false);
  assert.ok(r.drivers.down.length > 0);
});

test("small company with balanced profile gets the full middle range of small deals", () => {
  const r = valuationRange({ arr: 8_000_000, arrGrowthPct: 30, ebitdaMarginPct: 5, grrPct: 88 });
  assert.equal(r.available, true);
  assert.equal(r.benchmark.label, "deals under $50M");
  assert.deepEqual(r.multipleOfRevenue, { low: 2.3, high: 5.2 });
  assert.equal(r.value.low, 18_400_000);
});

test("strong profile moves to the upper half, weak profile to the lower half", () => {
  const strong = valuationRange({ arr: 8_000_000, arrGrowthPct: 35, ebitdaMarginPct: 10, grrPct: 93, grossMarginPct: 84, top10ConcentrationPct: 12, founderDependent: false });
  assert.equal(strong.position.half, "upper");
  assert.deepEqual(strong.multipleOfRevenue, { low: 3.3, high: 5.2 });
  const weak = valuationRange({ arr: 8_000_000, arrGrowthPct: 5, ebitdaMarginPct: -10, grrPct: 80, top10ConcentrationPct: 55, founderDependent: true });
  assert.equal(weak.position.half, "lower");
  assert.deepEqual(weak.multipleOfRevenue, { low: 2.3, high: 3.3 });
});

test("larger company uses the all-deal benchmark", () => {
  const r = valuationRange({ arr: 30_000_000 });
  assert.equal(r.benchmark.label, "all deal sizes");
  assert.deepEqual(r.multipleOfRevenue, { low: 2.6, high: 7.2 });
});

test("valuation output carries no source names or fine print", async () => {
  const { TOOLS } = await import("../src/tools.js");
  const out = TOOLS.find(t => t.name === "valuation_range").run({ arr: 8_000_000, arrGrowthPct: 30, ebitdaMarginPct: 5 });
  const all = out.text + JSON.stringify(out.json);
  for (const banned of [/Aventis/i, /Mergermarket/i, /Clouded/i, /Fine print/i, /Capital IQ/i]) assert.doesNotMatch(all, banned);
});
