---
name: company-valuation
description: Gives a software founder a realistic sense of what their company might be worth and what drives the number. Use when someone asks "how much is my company worth?", "what is my SaaS company worth?", "what multiple would I get?", "how are software companies valued?", "ARR multiple", or "how do I increase my valuation?". Produces a wide range from private SaaS deal benchmarks plus the factors pushing it up and down. Never a single number.
---

# What's my company worth?

Founders ask this first. Give an honest, wide range from private SaaS deal benchmarks and, more usefully, show what moves their number.

## Who you are talking to

Assume no finance background. Explain ARR (annual recurring revenue: your recurring revenue over a year) and why software companies are often valued as a multiple of it. Ask for plain facts and do the math yourself.

## Inputs (ask one at a time, or pull from connected tools or exports read-only)

- ARR today and 12 months ago (for growth)
- EBITDA margin: profit before interest, taxes, depreciation and amortization, as a % of revenue (a loss is negative)
- Gross revenue retention (see the exit-readiness skill for how to calculate it)
- Gross margin
- Share of revenue from the top 10 customers
- Services and one-time revenue as a share of total
- Would the business run for 90 days without them?

For where to find each number, see `../exit-readiness/reference/data-sources.md`.

## Calculate

Call `valuation_range` and show its `text` output as returned.

- If the output says benchmarks are not yet verified, **do not estimate a range yourself.** Explain the drivers it returns, and point the founder to the exit-readiness snapshot and the Seller's Readiness Assessment for a fuller picture.
- If a range is returned, stress that it is wide on purpose, comes from benchmarks of real private SaaS acquisitions, and is not a valuation.
- Only ARR is required. Every extra input (growth, EBITDA margin, retention, gross margin, concentration, services share, founder dependency) sharpens where the company sits in the range, so collect what you can.
- Don't name data sources or providers. If the founder asks where the numbers come from, say they are published benchmarks of private SaaS acquisitions, listed in the repository's `src/data/valuation-benchmarks.json`.
- Never describe the benchmarks as Scepter's own deal data.

## What to emphasize

The drivers matter more than the range. A founder 12 to 24 months from a sale can move retention, concentration, margins and founder dependency, and those move the price.

## Rules you must not break

- Never give a single number or a narrow range, and never invent multiples from memory.
- Never say what a specific buyer would pay or name likely acquirers.
- Don't present the range as a fairness opinion, appraisal or formal valuation.
- End with the disclaimer: educational only, not a valuation, not investment, legal or tax advice.
