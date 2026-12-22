// Unsolicited offer decoder: what the offer is really worth, what is at risk,
// and which terms deserve a question before the founder replies.
// Checks are rules of thumb for "ask about this", not market data.

const n = v => (v === null || v === undefined || v === "" ? 0 : Number(v));
const r0 = v => Math.round(v);
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

/**
 * @param {object} o
 * @param {number} o.headline             The number in the offer
 * @param {number} [o.cashAtClose]        Cash paid at closing (defaults to headline minus everything below)
 * @param {number} [o.escrow]             Held back for claims
 * @param {number} [o.escrowMonths]
 * @param {number} [o.earnout]            Maximum earnout
 * @param {number} [o.earnoutYears]
 * @param {number} [o.earnoutLikelihoodPct]  Founder's own estimate of how much of the earnout they will hit (default 50)
 * @param {number} [o.rollover]           Equity the founder must reinvest in the buyer
 * @param {number} [o.sellerNote]         Part of the price paid later by the buyer as a loan
 * @param {number} [o.sellerNoteYears]
 * @param {number} [o.stock]              Paid in buyer stock
 * @param {boolean} [o.stockIsPublic]
 * @param {number} [o.exclusivityDays]
 * @param {boolean} [o.workingCapitalPegDefined]
 * @param {boolean} [o.cashFreeDebtFree]
 * @param {boolean} [o.financingContingency]
 * @param {number} [o.discountRatePct]    For valuing deferred money today (default 10)
 */
export function decodeOffer(o) {
  const H = n(o.headline);
  if (H <= 0) throw new Error("headline must be greater than 0");
  const escrow = n(o.escrow), earnout = n(o.earnout), rollover = n(o.rollover), note = n(o.sellerNote), stock = n(o.stock);
  const deferred = escrow + earnout + rollover + note + stock;
  const cashAtClose = o.cashAtClose !== undefined ? n(o.cashAtClose) : H - deferred;
  const unexplained = H - (cashAtClose + deferred);
  const d = (n(o.discountRatePct) || 10) / 100;
  const pv = (amt, years) => amt / Math.pow(1 + d, Math.max(0, years || 0));
  const likely = (o.earnoutLikelihoodPct === undefined ? 50 : n(o.earnoutLikelihoodPct)) / 100;
  const eoYears = n(o.earnoutYears) || 2, escYears = (n(o.escrowMonths) || 12) / 12, noteYears = n(o.sellerNoteYears) || 3;

  // escrow usually comes back; earnouts often don't; rollover and stock depend on the buyer
  const scenarios = {
    low:  cashAtClose + pv(escrow * 0.8, escYears) + 0 + pv(note * 0.8, noteYears) + rollover * 0.5 + stock * 0.7,
    base: cashAtClose + pv(escrow, escYears) + pv(earnout * likely, eoYears) + pv(note, noteYears / 2) + rollover * 0.85 + stock * 0.9,
    high: cashAtClose + escrow + earnout + note + rollover + stock
  };

  const parts = [
    ["Cash at closing", cashAtClose, "Yours at closing, before debt, fees and taxes."],
    ["Escrow / holdback", escrow, `Held ${o.escrowMonths || "?"} months for claims. Usually returned, not guaranteed.`],
    ["Earnout", earnout, `Paid only if targets are hit over ${o.earnoutYears || "?"} years. Many earnouts pay out less than the maximum.`],
    ["Rollover equity", rollover, "Reinvested in the buyer. Worth something only when the buyer sells again."],
    ["Seller note", note, `A loan you make to the buyer, repaid over ${o.sellerNoteYears || "?"} years. You carry their credit risk.`],
    ["Buyer stock", stock, o.stockIsPublic ? "Public stock: the value moves with the share price." : "Private stock: hard to sell, value set by the buyer."]
  ].filter(x => x[1]).map(([label, amount, note]) => ({ label, amount: r0(amount), pctOfHeadline: pct(amount, H), note }));

  const flags = [];
  const flag = (level, term, why, ask) => flags.push({ level, term, why, ask });
  if (pct(cashAtClose, H) < 60) flag("red", "Cash at closing", `Only ${pct(cashAtClose, H)}% of the headline is paid at closing.`, "Can more of the price move to cash at closing, even at a lower headline?");
  if (pct(earnout, H) > 30) flag("red", "Earnout", `${pct(earnout, H)}% of the price depends on future targets.`, "What exactly are the targets, who controls the levers to hit them, and what happens if the buyer changes the business?");
  else if (earnout) flag("yellow", "Earnout", "Part of the price depends on future targets.", "How are the targets measured, and is there a catch-up if you miss one year and beat the next?");
  if (pct(escrow, H) > 15) flag("yellow", "Escrow", `${pct(escrow, H)}% held back is on the high side.`, "Would the buyer use representations and warranties insurance to reduce the escrow?");
  if (n(o.escrowMonths) > 18) flag("yellow", "Escrow period", `${o.escrowMonths} months is a long time for money to be held.`, "Can part of the escrow be released earlier?");
  if (pct(rollover, H) > 30) flag("yellow", "Rollover", `${pct(rollover, H)}% must be reinvested.`, "What rights come with the rollover: board seat, information rights, and what happens if you leave?");
  if (note) flag("yellow", "Seller note", "Part of the price is a loan to the buyer.", "Is the note secured, what is the interest rate, and does it rank behind the buyer's bank debt?");
  if (stock && !o.stockIsPublic) flag("yellow", "Private stock", "Paid in stock you cannot easily sell.", "How was the stock valued, and when can you sell it?");
  if (n(o.exclusivityDays) > 60) flag("red", "Exclusivity", `${o.exclusivityDays} days of exclusivity stops you talking to other buyers for a long time.`, "Can exclusivity be 30 to 45 days, with an extension only if diligence is on track?");
  else if (n(o.exclusivityDays) > 0) flag("info", "Exclusivity", `${o.exclusivityDays} days of exclusivity.`, "Before you sign, do you know what other buyers would pay?");
  if (o.workingCapitalPegDefined === false) flag("red", "Working capital", "No working capital target is defined.", "What working capital target (peg) is the price based on, and how was it calculated?");
  if (o.cashFreeDebtFree === undefined) flag("info", "Cash and debt", "The offer does not say whether it is cash-free, debt-free.", "Is the price cash-free, debt-free? Your cash and debt can move the number you take home.");
  if (o.financingContingency) flag("red", "Financing", "The buyer still needs to raise the money.", "What is the buyer's committed financing, and what happens if it falls through?");
  if (Math.abs(unexplained) > 0.005 * H) flag("yellow", "Unexplained gap", `The parts add up to ${r0(H - unexplained)}, not the ${r0(H)} headline.`, "Ask the buyer to break the headline into cash at closing and every deferred piece.");

  const questions = [
    "Is this a firm number or an opening range?",
    "What diligence do you still need, and how long will it take?",
    "Who approves the deal on your side, and is the money committed?",
    ...flags.filter(f => f.level !== "info").map(f => f.ask)
  ];

  return {
    headline: r0(H), cashAtClose: r0(cashAtClose), atRisk: r0(deferred), cashAtClosePct: pct(cashAtClose, H),
    realisticRange: { low: r0(scenarios.low), base: r0(scenarios.base), high: r0(scenarios.high) },
    assumptions: `Deferred money valued today at a ${Math.round(d * 100)}% discount rate; earnout at ${Math.round(likely * 100)}% likelihood in the base case and 0% in the low case; escrow and seller note at 100% in the base case and 80% in the low case; rollover at 50%/85%/100% and private stock at 70%/90%/100% of face value (low/base/high). Change any of these to match your view.`,
    parts, flags, questions,
    firstMove: "Don't reply with a number yet. Thank them, ask the questions above, and find out what the business is worth to other buyers before you negotiate."
  };
}
