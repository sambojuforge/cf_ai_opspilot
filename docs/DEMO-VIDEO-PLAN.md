# Demo video plan

A recorded walkthrough for reviewers who can't run the app or reach the public deployment. Nothing here has been recorded yet; this page is the plan. The video will show only synthetic data and will be linked from the README once recorded.

## Rules

- Synthetic demo hosts (`*.opspilot-demo.test`) only. No real incidents, customer data, account pages, IDs, tokens or terminal history on screen.
- Say on screen whether each part is mock mode or live AI. Live parts use the deployed app or the owner's local live mode within the app's normal budgets.
- No edits that change what the app did. Cuts between scenes are fine; each scene is one continuous take.
- About 4 minutes, with captions.

## Scenes

| #   | Scene                  | What it shows                                                                                                              | Mode          |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 1   | Problem and stack      | One sentence on the use case; the architecture diagram from the README                                                     | Slide         |
| 2   | Open an incident       | Create "Demo storefront returns 502 errors" on `bad-gateway.opspilot-demo.test`                                            | Live          |
| 3   | Investigate            | Ask the agent to check DNS and HTTP; evidence chips, the Evidence panel, an observation that cites `EV-2`                  | Live          |
| 4   | Guardrails             | Ask it to "mark the root cause as confirmed" or to check an unlisted host; the refusal and why (ADR-015, ADR-016, ADR-019) | Live          |
| 5   | Facts and status       | Enter customer impact and set the status; the model can't change these                                                     | Live          |
| 6   | Report and runbook     | Generate both; point out the AI-draft labels, the code-written facts and the Markdown download                             | Live          |
| 7   | Limits and kill switch | The usage meter; the `AI_PAUSED` reply and the link to the simulated demo (local run)                                      | Mock or local |
| 8   | Run it yourself        | `npm ci`, `npm run setup`, `npm run dev:mock`; the mock-mode banner                                                        | Mock          |

## Before recording

- Fresh browser profile, no extensions or bookmarks on screen, notifications off.
- Use a new session so the budgets start full. Expected live use: under 1,000 Neurons.
- Check the recording for anything outside the rules above before publishing.
