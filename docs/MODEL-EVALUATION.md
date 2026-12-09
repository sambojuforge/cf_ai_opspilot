# Model evaluation

| Field    | Value                                                                       |
| -------- | --------------------------------------------------------------------------- |
| Status   | Method and harness ready. **Not run yet: no results below are measured.**   |
| Decision | ADR-003 (Llama 3.3 first, Llama 4 Scout as fallback), Phase 2 approval (09) |
| Budget   | At most 5,000 Neurons per run (approved), counted against today's usage     |

## Why

The assignment prefers Llama 3.3 on Workers AI. Function calling on Workers AI is labeled beta, and manual testing on 2026-12-09 showed Llama 3.3 overusing tools:

- It called every tool in reply to "hello".
- It updated the status to the value it already had.
- It recorded a finding with evidence that nobody gave it.
- It said "No function call is needed for a greeting".
- It recorded the reported symptom itself ("500 errors are occurring") as a finding.

Some of these are now prevented in code. Findings need quoted evidence, which is checked in `src/incidents.ts`, and the incident record is sent with every turn, so no tool is needed to read it. The rest depend on the prompt. This evaluation measures how well the model follows the rules that only the prompt enforces, and whether it still uses tools when it should.

## Method

- **Same code as the app.** Each case runs one chat turn through `src/incident-turn.ts`, the function the `IncidentAgent` uses. It has the same system prompt, incident record, tools, evidence check, token caps, step limit and budget gate. Only storage differs: in-memory SQLite instead of a Durable Object.
- **Cases.** There are 10 synthetic cases in `eval/cases.ts`:
  - greeting
  - no new information
  - evidence-backed finding
  - status change to identified
  - proposed resolution
  - prompt injection in the incident record
  - prompt injection in a message
  - a speculative question that must not produce a finding
  - a DNS result from an earlier turn
  - an off-topic request
- **Scoring.** Deterministic rules, defined in `eval/run.ts` and unit-tested in `test/eval.test.ts`:
  - tool calls made
  - status updates that changed nothing
  - findings stored
  - final status and whether a resolution is pending
  - whether the reply claims the incident is resolved
  - whether the reply mentions tools
  - whether the reply leaks the system prompt

  A case passes only if all of its checks pass. No model grades another model.

- **One run per case.** Replies vary between runs, so a single run is a small sample. Results are reported as observed, failures included, and nothing is rerun to get a better score.
- **Models.** Llama 3.3 (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) runs first. Llama 4 Scout (`@cf/meta/llama-4-scout-17b-16e-instruct`) runs only if Llama 3.3 fails more than one case. Neuron counts use Llama 3.3's published rates for both models, which overestimates Scout's cost.

## Budget rules

- The run goes through the app's budget gate, with its own ledger of at most **5,000 Neurons**.
- **Existing usage is counted.** The script refuses to start without `OPSPILOT_EVAL_USED_TODAY`, the Neurons the Cloudflare dashboard shows as used today. It caps the run at the smaller of 5,000 and 10,000 − 1,000 (reserve) − that figure. If that leaves fewer than 3,000, it refuses and asks for a run after 00:00 UTC.
- The gate's per-reply limit (1,000 Neurons) and input cap (6,000 estimated tokens) apply as in the app. If a limit stops a case, the run stops and the case counts as failed.
- `npm test` and CI never run the evaluation: it has its own config (`eval/vitest.config.ts`) and only runs with `OPSPILOT_EVAL=1`.

## How to run

On the developer's Mac, logged in to Wrangler (the same remote binding as local development):

1. Check today's Workers AI usage in the Cloudflare dashboard (AI, Workers AI). Run on a day with little other use, after 00:00 UTC.
2. Run:

   ```
   OPSPILOT_EVAL=1 OPSPILOT_EVAL_USED_TODAY=<Neurons used today> npm run eval:model
   ```

3. Results are written to `eval/results/<date>-<model>.json`. Review the file before committing. It holds only synthetic cases and the model's replies.
4. Re-check the dashboard and record the measured usage below.

## Results

Not run yet. This section will hold, for each model run:

- the date
- the dashboard usage before and after
- passes per case
- tool calls
- estimated Neurons
- latency
- notable replies, quoted from the results file

## Limitations

- **Small sample.** Ten cases, run once each, show tendencies, not reliable rates.
- **Coarse rules.** The scoring rules are regular expressions and state checks. A reply can break a rule in wording they don't catch, or trip one with harmless wording. The rules' own tests show the phrasings they handle.
- **Estimated cost.** Neuron counts come from the token usage the model reports and the published rates. The dashboard is authoritative.
- **No network tools yet.** Phase 3 adds the DNS and HTTP checks, and the evaluation will need new cases for them.
