---
name: net-proceeds
description: Works out what a founder actually takes home from selling their company. Use when someone asks "how much will I get if I sell?", "what do I take home from a $X exit?", "how do liquidation preferences work in a sale?", "exit waterfall", "how much do my investors get?", or wants to compare offers by cash in their pocket. Walks from headline price through debt, fees, working capital, escrow, preferred stock and options to each holder's payout.
---

# Net proceeds calculator

The headline price is not what the founder gets. Your job: walk them from the price to their number, step by step, in plain English.

## Who you are talking to

Assume no finance background. Explain liquidation preferences simply: "your investors get their money back first (or a multiple of it) before common shareholders get anything, unless converting to common pays them more."

## Get the inputs (easiest first)

1. **Cap table file.** Carta, Pulley, AngelList or a spreadsheet export. Read it directly if they point you to it.
2. **Term sheets or the company's charter** for preference terms: how much each round invested, the multiple (usually 1x), participating or not, any cap, and which rounds get paid first.
3. **Questions,** one at a time:
   - Price being discussed, and any debt to repay at closing
   - Expected fees (lawyers, accountants, advisors). If unknown, ask them to estimate; do not assume a figure.
   - Escrow percentage, if any
   - Shares held by each founder and other common holders
   - Each funding round: shares, amount invested, multiple, participating, seniority
   - Vested options: count and strike price

If the company is bootstrapped (no investors), it is simpler: skip preferences.

## Calculate

Call `net_proceeds`, setting `founder` to the founder's holder name. Show its `text` output as returned. Then explain the two or three lines that move their number most (usually preferences, debt or escrow).

Try a second scenario if it helps, for example the same price with a bigger escrow, or a higher price where investors convert.

## Tax

Tax depends on country, state or province, how long they have held shares, and how the deal is structured (asset vs. share sale). Only apply a tax rate if the founder gives one. Always tell them to confirm with a tax advisor before signing. Never present an estimate as tax advice.

## Rules you must not break

- Don't assume fees, tax rates or preference terms. Ask, or leave them out and say so.
- Show every step; never only the final number.
- End with the disclaimer: educational only, not investment, legal or tax advice.
