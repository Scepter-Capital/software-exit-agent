// Net proceeds: from headline price to what each shareholder actually takes home.
// Handles debt, fees, escrow, preferred stock (non-participating and participating,
// with seniority) and options. Tax is generic: an optional flat rate the founder supplies.

const n = v => (v === null || v === undefined || v === "" ? 0 : Number(v));
const r2 = v => Math.round(v * 100) / 100;

/**
 * @param {object} p
 * @param {number} p.price                 Headline enterprise value / purchase price
 * @param {number} [p.cash]                Company cash delivered to the buyer (cash-free, debt-free deals add it back)
 * @param {number} [p.debt]                Debt paid off at closing
 * @param {number} [p.workingCapitalAdjustment]  + if working capital is above the peg, (negative) if below
 * @param {number} [p.transactionFees]     Advisors, lawyers, accountants paid from proceeds
 * @param {number} [p.escrowPct]           Share of equity proceeds held back (e.g. 10)
 * @param {number} [p.escrowAmount]        Or a fixed amount
 * @param {number} [p.managementCarveOut]  Bonus pool paid before shareholders
 * @param {Array}  [p.preferred]           [{ name, shares, invested, multiple=1, participating=false, cap=null, seniority=1 }]  seniority 1 = paid first
 * @param {Array}  [p.common]              [{ name, shares }]
 * @param {Array}  [p.options]             [{ name, count, strike }]  vested, exercisable at closing
 * @param {string} [p.founder]             Holder name to report on
 * @param {number} [p.taxRatePct]          Optional flat estimate supplied by the founder
 */
export function netProceeds(p) {
  const price = n(p.price);
  if (price <= 0) throw new Error("price must be greater than 0");
  const steps = [];
  const equityValue = price + n(p.cash) - n(p.debt) + n(p.workingCapitalAdjustment);
  steps.push(["Headline price", price]);
  if (n(p.cash)) steps.push(["Plus company cash", n(p.cash)]);
  if (n(p.debt)) steps.push(["Less debt paid off", -n(p.debt)]);
  if (n(p.workingCapitalAdjustment)) steps.push(["Working capital adjustment", n(p.workingCapitalAdjustment)]);
  steps.push(["Equity value", equityValue]);
  const fees = n(p.transactionFees), carve = n(p.managementCarveOut);
  if (fees) steps.push(["Less transaction fees", -fees]);
  if (carve) steps.push(["Less management carve-out", -carve]);
  const distributable = Math.max(0, equityValue - fees - carve);
  steps.push(["Available to shareholders", distributable]);

  const preferred = (p.preferred || []).map(x => ({ name: x.name, shares: n(x.shares), pref: n(x.invested) * (x.multiple === undefined ? 1 : n(x.multiple)), participating: !!x.participating, cap: x.cap ? n(x.cap) * n(x.invested) : null, seniority: n(x.seniority) || 1 }));
  const common = (p.common || []).map(x => ({ name: x.name, shares: n(x.shares) }));
  const options = (p.options || []).map(x => ({ name: x.name, count: n(x.count), strike: n(x.strike) }));

  const result = waterfall(distributable, preferred, common, options);

  // Escrow: held back pro rata from every holder
  const escrowTotal = p.escrowAmount !== undefined ? Math.min(n(p.escrowAmount), distributable) : distributable * n(p.escrowPct) / 100;
  const escrowShare = distributable > 0 ? escrowTotal / distributable : 0;
  const holders = result.holders.map(h => {
    const escrow = h.total * escrowShare, atClose = h.total - escrow;
    const tax = p.taxRatePct ? h.total * n(p.taxRatePct) / 100 : null;
    return { ...h, total: r2(h.total), atClose: r2(atClose), escrow: r2(escrow), estTax: tax === null ? null : r2(tax), afterTax: tax === null ? null : r2(h.total - tax) };
  });
  if (escrowTotal) steps.push(["Of which held in escrow", -escrowTotal]);

  const founder = p.founder ? holders.find(h => h.name === p.founder) || null : null;
  return {
    equityValue: r2(equityValue), distributable: r2(distributable), escrowTotal: r2(escrowTotal),
    pricePerCommonShare: r2(result.pps), converted: result.converted,
    holders, founder, steps: steps.map(([label, amount]) => ({ label, amount: r2(amount) }))
  };
}

/**
 * Liquidation waterfall. Non-participating preferred takes the greater of its preference or
 * converting to common; the conversion choices are solved by iterating until stable.
 */
function waterfall(total, preferred, common, options) {
  let convert = preferred.map(() => false);
  let best = null;
  for (let iter = 0; iter < 50; iter++) {
    const out = distribute(total, preferred, common, options, convert);
    // each non-participating class: would it get more by flipping its choice?
    let changed = false;
    const next = convert.slice();
    preferred.forEach((cls, i) => {
      if (cls.participating && cls.cap === null) return; // uncapped participating never converts
      const flipped = convert.slice(); flipped[i] = !flipped[i];
      const alt = distribute(total, preferred, common, options, flipped);
      if (alt.byClass[i] > out.byClass[i] + 0.005) { next[i] = !convert[i]; changed = true; }
    });
    best = out;
    if (!changed) break;
    convert = next;
  }
  return { ...best, converted: preferred.filter((_, i) => convert[i]).map(c => c.name) };
}

function distribute(total, preferred, common, options, convert) {
  let left = total;
  const byClass = preferred.map(() => 0);
  // 1. Preferences, by seniority (1 first); classes at the same seniority share pro rata
  const levels = [...new Set(preferred.map(c => c.seniority))].sort((a, b) => a - b);
  for (const lvl of levels) {
    const idx = preferred.map((c, i) => i).filter(i => preferred[i].seniority === lvl && !convert[i]);
    const owed = idx.reduce((s, i) => s + preferred[i].pref, 0);
    const pay = Math.min(left, owed);
    idx.forEach(i => { byClass[i] += owed ? pay * preferred[i].pref / owed : 0; });
    left -= pay;
  }
  // 2. Remaining to common: common + converted preferred + participating preferred (as-converted) + in-the-money options
  const participants = [];
  common.forEach(c => participants.push({ kind: "common", ref: c, shares: c.shares }));
  preferred.forEach((c, i) => { if (convert[i] || c.participating) participants.push({ kind: "pref", i, shares: c.shares }); });
  // options exercise only if in the money; solve price per share with strikes added back
  let opts = options.slice(), pps = 0;
  for (let k = 0; k < 20; k++) {
    const shares = participants.reduce((s, x) => s + x.shares, 0) + opts.reduce((s, o) => s + o.count, 0);
    const strikes = opts.reduce((s, o) => s + o.count * o.strike, 0);
    pps = shares > 0 ? (left + strikes) / shares : 0;
    const keep = options.filter(o => o.strike < pps);
    if (keep.length === opts.length) break;
    opts = keep;
  }
  // participating caps: if a capped participating class would exceed its cap, limit it and redistribute
  const capped = new Set();
  for (let k = 0; k < 10; k++) {
    let over = false;
    preferred.forEach((c, i) => {
      if (!c.participating || convert[i] || c.cap === null || capped.has(i)) return;
      if (byClass[i] + c.shares * pps > c.cap) { over = true; capped.add(i); }
    });
    if (!over) break;
    const fixed = [...capped].reduce((s, i) => s + Math.max(0, preferred[i].cap - byClass[i]), 0);
    const shares = participants.filter(x => !(x.kind === "pref" && capped.has(x.i))).reduce((s, x) => s + x.shares, 0) + opts.reduce((s, o) => s + o.count, 0);
    const strikes = opts.reduce((s, o) => s + o.count * o.strike, 0);
    pps = shares > 0 ? (left - fixed + strikes) / shares : 0;
  }
  preferred.forEach((c, i) => {
    if (capped.has(i)) byClass[i] = Math.max(byClass[i], c.cap);
    else if (convert[i] || c.participating) byClass[i] += c.shares * pps;
  });
  // holders
  const map = new Map();
  const add = (name, v) => map.set(name, (map.get(name) || 0) + v);
  common.forEach(c => add(c.name, c.shares * pps));
  preferred.forEach((c, i) => add(c.name, byClass[i]));
  opts.forEach(o => add(o.name, o.count * (pps - o.strike)));
  options.filter(o => !opts.includes(o)).forEach(o => add(o.name, 0));
  return { byClass, pps, holders: [...map].map(([name, total]) => ({ name, total })) };
}
