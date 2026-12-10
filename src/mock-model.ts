/**
 * Mock mode (ADR-023): a scripted stand-in for Workers AI, so reviewers can
 * run the whole app without a Cloudflare account and without inference
 * charges. Selected only by `OPSPILOT_MODEL = "mock"`, which only
 * `wrangler.mock.jsonc` sets.
 *
 * It is not a language model. It follows fixed rules: for each demo host
 * (`*.opspilot-demo.test`) named in the user's latest message it runs the
 * app's real DNS and HTTP tools against the local demo Worker, records an
 * observation for a failing result, and replies with a summary built from
 * the tool results. It never checks real hosts. Every reply and draft is
 * labelled as simulated. It goes through the same budget gate, reply guard,
 * tools and document guard as the real model, and reports zero tokens.
 */
import type { LanguageModel, LanguageModelMiddleware } from "ai";

type WrapStream = NonNullable<LanguageModelMiddleware["wrapStream"]>;
type CallOptions = Parameters<WrapStream>[0]["params"];
type StreamResult = Awaited<ReturnType<WrapStream>>;
type StreamPart =
  StreamResult["stream"] extends ReadableStream<infer P> ? P : never;

export const MOCK_MODEL_KEY = "mock";
export const MOCK_LABEL =
  "[Simulated reply: mock mode, no AI model was called]";
export const MOCK_DRAFT_LABEL =
  "Simulated draft (mock mode, no AI model was called).";

const DEMO_HOST = /\b((?:[a-z0-9-]+\.)opspilot-demo\.test)\b/gi;
const MAX_HOSTS = 2;

const ZERO_USAGE = {
  inputTokens: {
    total: 0,
    noCache: 0,
    cacheRead: undefined,
    cacheWrite: undefined
  },
  outputTokens: { total: 0, text: 0, reasoning: undefined }
};

function streamOf(parts: StreamPart[]): StreamResult {
  return {
    stream: new ReadableStream<StreamPart>({
      start(controller) {
        controller.enqueue({
          type: "stream-start",
          warnings: []
        } as StreamPart);
        for (const part of parts) controller.enqueue(part);
        controller.close();
      }
    })
  };
}

const textParts = (text: string): StreamPart[] =>
  [
    { type: "text-start", id: "mock" },
    { type: "text-delta", id: "mock", delta: text },
    { type: "text-end", id: "mock" },
    {
      type: "finish",
      usage: ZERO_USAGE,
      finishReason: { unified: "stop", raw: undefined }
    }
  ] as StreamPart[];

let callCounter = 0;
const callParts = (calls: { toolName: string; input: unknown }[]) =>
  [
    ...calls.map((c) => ({
      type: "tool-call",
      toolCallId: `mock-${(callCounter += 1)}`,
      toolName: c.toolName,
      input: JSON.stringify(c.input)
    })),
    {
      type: "finish",
      usage: ZERO_USAGE,
      finishReason: { unified: "tool-calls", raw: undefined }
    }
  ] as StreamPart[];

type Prompt = CallOptions["prompt"];

function latestUserText(prompt: Prompt): string {
  for (let i = prompt.length - 1; i >= 0; i--) {
    const m = prompt[i];
    if (m?.role === "user")
      return m.content
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join("\n");
  }
  return "";
}

/** Tool results since the latest user message, oldest first. */
function resultsThisTurn(prompt: Prompt): { tool: string; value: unknown }[] {
  const out: { tool: string; value: unknown }[] = [];
  for (let i = prompt.length - 1; i >= 0; i--) {
    const m = prompt[i];
    if (!m || m.role === "user") break;
    if (m.role !== "tool") continue;
    for (const part of m.content)
      if (part.type === "tool-result")
        out.unshift({
          tool: part.toolName,
          value: "value" in part.output ? part.output.value : null
        });
  }
  return out;
}

const field = (value: unknown, key: string): unknown =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)[key]
    : undefined;

/** A short, code-written line about one tool result. */
function describe(result: { tool: string; value: unknown }): string | null {
  const id = field(result.value, "evidenceId");
  const status = field(result.value, "status");
  if (typeof id !== "string") return null;
  if (status === "rejected") return `${id}: the check was refused by the app.`;
  const json = JSON.stringify(result.value);
  if (result.tool === "checkHttpEndpoint") {
    const code = /"finalStatus":(\d{3})/.exec(json)?.[1];
    return code
      ? `${id}: HTTP HEAD answered ${code} (synthetic demo data).`
      : `${id}: the HTTP check ended with status ${String(status)} (synthetic demo data).`;
  }
  const rcode = /"rcode":"([A-Z]+)"/.exec(json)?.[1];
  return `${id}: the DNS lookup returned ${rcode ?? String(status)} (synthetic demo data).`;
}

function failing(result: { tool: string; value: unknown }): boolean {
  const json = JSON.stringify(result.value);
  const code = Number(/"finalStatus":(\d{3})/.exec(json)?.[1] ?? 0);
  return (
    code >= 500 ||
    /"rcode":"(NXDOMAIN|SERVFAIL)"/.test(json) ||
    field(result.value, "status") === "timed_out"
  );
}

const REPORT_DRAFT = {
  summary: `${MOCK_DRAFT_LABEL} The investigation recorded the checks listed below. Customer impact and cause are unknown unless the team entered them.`,
  outstandingQuestions: [
    "Which users or regions were affected, and since when?"
  ],
  preventiveRecommendations: [
    "Add a synthetic check for the affected endpoint so the next failure is noticed earlier."
  ],
  followUpWork: ["Review this simulated draft before using it."]
};

/** The incident target named in a draft request, if it is a hostname. */
function draftTarget(prompt: Prompt): string | null {
  const target = /"target":"([^"]*)"/.exec(latestUserText(prompt))?.[1] ?? "";
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(
    target
  )
    ? target.toLowerCase()
    : null;
}

/** A runbook draft that names only the incident's own target. */
function runbookDraft(host: string | null) {
  return {
    purpose: `${MOCK_DRAFT_LABEL} Check whether a site's DNS and HTTPS answer as expected.`,
    prerequisites: ["The hostname that users report as failing."],
    requiredAccess: ["A terminal with dig and curl."],
    steps: [
      {
        action: "Look up the host's address records.",
        command: host ? `dig ${host} A` : "",
        expected:
          "One or more A records; NXDOMAIN means the name does not exist."
      },
      {
        action: "Send a HEAD request to the root path.",
        command: host ? `curl -sI https://${host}/` : "",
        expected:
          "A 2xx or 3xx status; a 5xx status points at the origin or proxy."
      }
    ],
    decisionPoints: ["If DNS fails, check the zone before the origin."],
    escalation: [
      "Errors continue after the checks and the failing part is owned by another team."
    ],
    mitigation: [
      "Consider serving a static error page while the origin recovers."
    ],
    verification: [
      "Repeat both checks and compare with the incident's evidence."
    ],
    preventive: ["Alert on the rate of 5xx responses."]
  };
}

/** One scripted step of a chat turn or a document draft. */
export function mockStep(options: CallOptions): StreamPart[] {
  const tools = new Set(
    (options.tools ?? []).flatMap((t) =>
      t.type === "function" ? [t.name] : []
    )
  );

  // Document drafts: a forced call to the draft tool.
  const forced =
    options.toolChoice?.type === "tool" ? options.toolChoice.toolName : null;
  if (forced === "submitReportDraft")
    return callParts([{ toolName: forced, input: REPORT_DRAFT }]);
  if (forced === "submitRunbookDraft")
    return callParts([
      { toolName: forced, input: runbookDraft(draftTarget(options.prompt)) }
    ]);

  const prompt = options.prompt;
  const results = resultsThisTurn(prompt);
  const userText = latestUserText(prompt);
  const canCall = options.toolChoice?.type !== "none" && tools.size > 0;

  // First step: run the demo checks the user asked about.
  if (results.length === 0) {
    const hosts = [
      ...new Set(
        [...userText.matchAll(DEMO_HOST)].map((m) => m[1]!.toLowerCase())
      )
    ].slice(0, MAX_HOSTS);
    if (canCall && hosts.length > 0 && tools.has("lookupDns"))
      return callParts(
        hosts.flatMap((hostname) => [
          { toolName: "lookupDns", input: { hostname, type: "A" } },
          ...(tools.has("checkHttpEndpoint")
            ? [
                {
                  toolName: "checkHttpEndpoint",
                  input: { url: `https://${hostname}/` }
                }
              ]
            : [])
        ])
      );
    if (
      canCall &&
      /\b(close|resolve)\b/i.test(userText) &&
      tools.has("updateIncidentStatus")
    )
      return callParts([
        {
          toolName: "updateIncidentStatus",
          input: {
            status: "resolved",
            reason: "The user asked to close the incident (simulated)."
          }
        }
      ]);
    return textParts(
      `${MOCK_LABEL}\nTell me which host to check. In mock mode I can run the app's real DNS and HTTP checks against the synthetic demo zone, for example missing.opspilot-demo.test or bad-gateway.opspilot-demo.test. Real hosts are not checked.`
    );
  }

  // Second step: record one observation for the first failing result.
  const recorded = results.some((r) => r.tool === "recordFinding");
  const bad = results.find((r) => r.tool !== "recordFinding" && failing(r));
  const badId = bad ? field(bad.value, "evidenceId") : undefined;
  if (
    canCall &&
    !recorded &&
    typeof badId === "string" &&
    tools.has("recordFinding")
  )
    return callParts([
      {
        toolName: "recordFinding",
        input: {
          summary: `Simulated observation: ${describe(bad!) ?? badId}`,
          evidenceIds: [badId],
          confidence: "medium",
          category: "observation"
        }
      }
    ]);

  // Last step: a summary written from the tool results.
  const lines = results.flatMap((r) => {
    if (r.tool === "updateIncidentStatus")
      return [
        "I proposed resolving the incident. It stays open until you confirm with the Confirm button."
      ];
    if (r.tool === "recordFinding")
      return field(r.value, "recorded") === true
        ? ["I recorded an observation for the failing result."]
        : [];
    const line = describe(r);
    return line ? [line] : [];
  });
  return textParts(
    `${MOCK_LABEL}\n${lines.join("\n")}\nOne synthetic check from one place does not show the cause. With live AI, the assistant would suggest next steps here.`
  );
}

/** The mock model, as an AI SDK language model. */
export function mockModel(): LanguageModel {
  return {
    specificationVersion: "v4",
    provider: "opspilot-mock",
    modelId: MOCK_MODEL_KEY,
    supportedUrls: {},
    doGenerate: async () => {
      throw new Error("mockModel: only streaming calls are used");
    },
    doStream: async (options: CallOptions) => streamOf(mockStep(options))
  } as unknown as LanguageModel;
}
