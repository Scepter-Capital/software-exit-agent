# Software Exit Agent

**An open-source AI agent for software founders thinking about selling their company.**

Ask it the questions founders ask before they ever call a banker:

- **How much is my SaaS company worth?**
- **I got an unsolicited offer. Is it any good, and how do I respond?**
- **How much will I actually take home if I sell?**
- **Is my company ready to sell?**

It runs inside Claude Code, Claude Desktop, Cursor and any other MCP client. **Everything runs on your own machine. Your numbers never leave it.**

Built by [Scepter Capital](https://www.sceptercapital.net), M&A advisory for software and technology companies.

---

## What it does

### How much is my company worth?
A realistic range based on real private SaaS acquisitions, never a single number, plus the factors pushing your value up or down: Rule of 40, retention, gross margin, customer concentration, services mix and founder dependency.

### I got an unsolicited offer. What now?
Paste in the offer, term sheet or letter of intent (LOI). The agent shows:
- how much is cash at closing versus deferred or at risk (escrow, earnout, rollover, seller notes, stock)
- what the offer is realistically worth today
- terms to look at closely, such as long exclusivity, a heavy earnout or an undefined working capital target
- the questions to ask the buyer before you reply

### How much will I take home?
From headline price to cash in your pocket: debt payoff, fees, working capital adjustments, escrow, liquidation preferences (participating or not, with seniority) and options, holder by holder.

### Am I ready to sell?
A buyer's-eye snapshot across the [12 factors buyers price](docs/readiness-guide.md), with named red, yellow and green flags and a general fix for each. It ends with an answer key and a one-click link into the free [Seller's Readiness Assessment](https://www.sceptercapital.net/resources/sellers-readiness-assessment?utm_source=github&utm_medium=readme) for a score out of 100 and a personalized plan.

---

## Built for founders, not finance people

You don't need to know what GRR or EBITDA means. The agent:
- asks for plain facts ("how much recurring revenue did you have a year ago?") and does the math itself
- tells you exactly where to find each number in Stripe, QuickBooks, Xero, HubSpot or Salesforce
- uses your connected tools (read-only) or exported files if you have them, and simple questions if you don't
- accepts ranges and "I don't know"
- shows the source and formula for every number it calculates

---

## Install

### Claude Code (recommended)

```
/plugin marketplace add Scepter-Capital/software-exit-agent
/plugin install software-exit-agent@scepter-capital
```

The Scepter Capital catalogue also has the [Cash Flow Forecast Agent](https://github.com/Scepter-Capital/cash-flow-forecast-agent), a 13-week cash flow forecast that builds itself from your books: `/plugin install cash-flow-forecast@scepter-capital`.

Then just ask: *"I got an offer for my company, can you help me understand it?"*

### Claude Desktop, Cursor and other MCP clients

Requires [Node.js](https://nodejs.org) 18 or later. Add this to your MCP configuration:

```json
{
  "mcpServers": {
    "software-exit-agent": {
      "command": "npx",
      "args": ["-y", "github:Scepter-Capital/software-exit-agent"]
    }
  }
}
```

### Command line

```
git clone https://github.com/Scepter-Capital/software-exit-agent.git
cd software-exit-agent
node bin/sea.js list
node bin/sea.js decode_offer '{"headline": 20000000, "cashAtClose": 12000000, "earnout": 6000000, "earnoutYears": 2, "exclusivityDays": 90}'
```

No dependencies to install.

---

## Tools

| Tool | What it does |
|---|---|
| `valuation_range` | Range from private SaaS deal benchmarks plus value drivers |
| `decode_offer` | Cash vs. deferred, realistic value, red flags, questions to ask |
| `net_proceeds` | Waterfall from price to each holder's take-home |
| `readiness_from_metrics` | Turns raw numbers into readiness answers, with the math |
| `readiness_questions` | The 12 readiness questions, word for word |
| `readiness_snapshot` | Named flags, answer key and prefilled assessment link |

---

## Privacy

- Runs locally. No telemetry, no analytics, no network calls.
- Connected tools are used read-only, and only with your permission.
- The assessment link carries only your answer choices (for example "85 to 90%"), never your actual figures, and nothing is sent unless you click it.

---

## FAQ

**Is this a valuation?** No. It gives a benchmark range from private SaaS deals and explains the drivers. A real valuation depends on who is buying, why, and how the sale is run.

**Does it tell me whether to accept an offer?** No. It shows what the offer is worth and what to ask, so you can decide with clear eyes.

**Who is it for?** Founders and owners of software, SaaS and tech-enabled companies, from bootstrapped to venture-backed.

**Want a second opinion from a person?** [Scepter Capital](https://www.sceptercapital.net) advises software founders on selling, acquiring and preparing for either. info@sceptercapital.net

---

## Contributing

Issues and pull requests are welcome, especially data-source guides for more billing and accounting systems. Run `npm test` before submitting.

## License

[MIT](LICENSE). Copyright 2026 Scepter Capital Partners Limited.

*Educational only. Not investment, legal or tax advice. Scepter Capital is not a broker-dealer, and nothing here is an offer to buy or sell securities.*
