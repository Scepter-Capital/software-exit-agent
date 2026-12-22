import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/readiness.js";
import { readinessFromMetrics } from "../src/tools.js";

test("12 questions, judgment questions are 5, 6, 10, 12", () => {
  assert.equal(R.QUESTIONS.length, 12);
  assert.deepEqual(R.QUESTIONS.filter(q => q.judgment).map(q => q.id), [5, 6, 10, 12]);
});

test("bucket boundaries match the website's options", () => {
  assert.equal(R.optionForGrr(84.9), 1); assert.equal(R.optionForGrr(85), 2); assert.equal(R.optionForGrr(90), 3); assert.equal(R.optionForGrr(95), 4);
  assert.equal(R.optionForRuleOf40(19.9), 1); assert.equal(R.optionForRuleOf40(20), 2); assert.equal(R.optionForRuleOf40(40), 3); assert.equal(R.optionForRuleOf40(60), 4);
  assert.equal(R.optionForGrossMargin(69), 1); assert.equal(R.optionForGrossMargin(80), 3);
  assert.equal(R.optionForConcentration(45.1), 1); assert.equal(R.optionForConcentration(45), 2); assert.equal(R.optionForConcentration(15), 2); assert.equal(R.optionForConcentration(14.9), 3);
  assert.equal(R.optionForRevenuePerFte(99999), 1); assert.equal(R.optionForRevenuePerFte(175000), 3); assert.equal(R.optionForRevenuePerFte(250000), 4);
  assert.equal(R.optionForGrr(null), 0);
});

test("raw metric calculations", () => {
  assert.equal(R.grrPercent({ startingArr: 1000, churnedArr: 80, contractionArr: 36 }), 88.4);
  assert.equal(R.ruleOf40({ arrGrowthPct: 31, ebitdaMarginPct: -3 }), 28);
  assert.equal(R.grossMarginPct({ revenue: 100, costOfRevenue: 24 }), 76);
  assert.equal(R.concentrationPct({ top10Revenue: 30, totalRevenue: 100 }), 30);
  assert.equal(R.revenuePerFte({ revenue: 6000000, fullTimeEmployees: 40, fullTimeContractors: 10 }), 120000);
  assert.equal(R.optionForRevenueMix({ monthlySubscription: 40, annualMultiYear: 55, usageTransaction: 5 }), 4);
});

test("services trend and trends logic", () => {
  assert.equal(R.optionForServicesTrend([10, 14, 18]), 1);
  assert.equal(R.optionForServicesTrend([10, 14, 14]), 2);
  assert.equal(R.optionForServicesTrend([10, 10.5, 10]), 3);
  assert.equal(R.optionForServicesTrend([20, 17, 14]), 4);
  assert.equal(R.optionForServicesTrend([20, 17]), 0);
  assert.equal(R.optionForTrends({ retention: [92, 88], growth: [40, 25], margin: [10, 12] }), 1);
  assert.equal(R.optionForTrends({ retention: [92, 88], growth: [20, 25], margin: [10, 12] }), 2);
  assert.equal(R.optionForTrends({ retention: [92, 92], growth: [20, 25], margin: [10, 12] }), 3);
  assert.equal(R.optionForTrends({ retention: [88, 92], growth: [20, 25], margin: [10, 12] }), 4);
});

test("flags: worst or untracked = red, second = yellow, rest = green", () => {
  assert.equal(R.flagFor(0), "red"); assert.equal(R.flagFor(1), "red"); assert.equal(R.flagFor(2), "yellow"); assert.equal(R.flagFor(3), "green"); assert.equal(R.flagFor(4), "green");
});

const full = [
  { id: 1, option: 2, evidence: "Stripe: GRR 88.4%" }, { id: 2, option: 2 }, { id: 3, option: 2 }, { id: 4, option: 4 },
  { id: 5, option: 3, confirmed: true }, { id: 6, option: 2, confirmed: true }, { id: 7, option: 2 }, { id: 8, option: 3 },
  { id: 9, option: 2 }, { id: 10, option: 2, confirmed: true }, { id: 11, option: 3 }, { id: 12, option: 2, confirmed: true }
];

test("complete snapshot builds the prefilled link the website expects", () => {
  const s = R.buildSnapshot(full);
  assert.equal(s.complete, true);
  assert.equal(s.link, "https://www.sceptercapital.net/resources/sellers-readiness-assessment?utm_source=github&utm_medium=agent#v1=2.2.2.4.3.2.2.3.2.2.3.2");
  assert.match(s.text, /YOUR ANSWER KEY/);
  assert.match(s.text, /85 to 90%/);
});

test("no link until judgment answers are confirmed", () => {
  const a = full.map(x => x.id === 10 ? { id: 10, option: 2 } : x);
  const s = R.buildSnapshot(a);
  assert.equal(s.complete, false);
  assert.equal(s.link, null);
  assert.deepEqual(s.unconfirmed, [10]);
  assert.match(s.text, /YOUR CALL/);
});

test("guardrails: no score, percentage, band names or ranking in the output", () => {
  const s = R.buildSnapshot(full);
  for (const banned of [/out of 100\b(?!,)/i, /Nearly ready/, /Well prepared/, /Foundations in place/, /Not yet ready to sell/, /\bscored?\b/i, /\bpoints\b/i, /priority/i]) {
    const hits = s.text.split("\n").filter(l => banned.test(l) && !/gives you a score out of 100/.test(l));
    assert.equal(hits.length, 0, `banned pattern ${banned} found: ${hits.join(" | ")}`);
  }
});

test("rejects invalid options", () => {
  assert.throws(() => R.buildSnapshot([{ id: 4, option: 0 }]), /no "I don't track this"/);
  assert.throws(() => R.buildSnapshot([{ id: 7, option: 4 }]), /option must be 1 to 3/);
});

test("untracked answers become red flags and digit 0 in the link", () => {
  const a = full.map(x => x.id === 1 ? { id: 1, option: 0 } : x);
  const s = R.buildSnapshot(a);
  assert.ok(s.flags.red.some(f => f.id === 1 && f.untracked));
  assert.match(s.link, /#v1=0\./);
});

test("readinessFromMetrics maps raw numbers to answers with evidence", () => {
  const out = readinessFromMetrics({ retention: { startingArr: 1000, churnedArr: 116, source: "Stripe" }, ruleOf40: { arrGrowthPct: 31, ebitdaMarginPct: -3 } });
  assert.deepEqual(out.map(o => [o.id, o.option]), [[1, 2], [2, 2]]);
  assert.match(out[0].evidence, /^Stripe: GRR 88.4%/);
  assert.match(out[1].evidence, /\(3%\) EBITDA margin = 28/);
});
