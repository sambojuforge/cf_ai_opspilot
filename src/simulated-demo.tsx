/**
 * Client-side simulated demo (ADR-023). Shown at /demo, which the Worker
 * never handles (static assets only), so it still works when the kill switch
 * is in MAINTENANCE, live AI is paused, or the daily budget is spent. It
 * replays one recorded mock-mode run and makes no network requests.
 */
import { useState } from "react";
import { Badge, Button, Text } from "@cloudflare/kumo";
import { SIMULATED_DEMO } from "./simulated-demo-data";
import {
  demoSteps,
  SIMULATED_DEMO_LABEL,
  toolLine,
  type DemoStep
} from "./simulated-demo-steps";

const STEPS = demoSteps();

function StepView({ step }: { step: DemoStep }) {
  if (step.kind === "user") {
    return (
      <div className="ml-auto max-w-[80%] rounded-lg bg-kumo-brand px-4 py-2 text-white">
        {step.text}
      </div>
    );
  }
  if (step.kind === "tool") {
    return (
      <details className="rounded-lg border border-kumo-line px-3 py-2">
        <summary className="cursor-pointer text-sm">
          <span className="font-mono">{step.tool}</span>{" "}
          <Text size="sm" variant="secondary">
            {toolLine(step)}
          </Text>
        </summary>
        <pre className="mt-2 overflow-x-auto text-xs whitespace-pre-wrap">
          {JSON.stringify({ input: step.input, output: step.output }, null, 2)}
        </pre>
      </details>
    );
  }
  return (
    <div className="max-w-[80%] rounded-lg bg-kumo-control px-4 py-2 whitespace-pre-wrap">
      {step.text}
    </div>
  );
}

export default function SimulatedDemo() {
  const [shown, setShown] = useState(1);
  const [doc, setDoc] = useState<"report" | "runbook" | null>(null);
  const done = shown >= STEPS.length;
  const { incident } = SIMULATED_DEMO;
  return (
    <div className="min-h-screen bg-kumo-base">
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <div
          role="note"
          className="rounded-md border border-kumo-warning px-3 py-2"
        >
          <Text size="sm">{SIMULATED_DEMO_LABEL}</Text>
        </div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-kumo-default">
            OpsPilot AI simulated demo
          </h1>
          <a className="text-sm underline" href="/">
            Back to OpsPilot AI
          </a>
        </div>
        <div className="rounded-lg border border-kumo-line px-4 py-3 space-y-1">
          <div className="flex items-center gap-2">
            <Text bold>{incident.title}</Text>
            <Badge variant="secondary">{incident.severity}</Badge>
          </div>
          <Text size="sm" variant="secondary">
            Target: {incident.target}
          </Text>
          <Text size="sm">{incident.description}</Text>
        </div>
        <div className="space-y-3" aria-live="polite">
          {STEPS.slice(0, shown).map((step, index) => (
            <div key={index} className="flex">
              <StepView step={step} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {!done && (
            <Button variant="primary" onClick={() => setShown(shown + 1)}>
              Show next step
            </Button>
          )}
          {done && (
            <>
              <Button onClick={() => setDoc("report")}>Show report</Button>
              <Button onClick={() => setDoc("runbook")}>Show runbook</Button>
              <Button
                onClick={() => {
                  setShown(1);
                  setDoc(null);
                }}
              >
                Start again
              </Button>
            </>
          )}
        </div>
        {doc && (
          <pre className="rounded-lg border border-kumo-line p-3 text-xs whitespace-pre-wrap">
            {doc === "report" ? SIMULATED_DEMO.report : SIMULATED_DEMO.runbook}
          </pre>
        )}
        <Text size="xs" variant="secondary">
          {SIMULATED_DEMO.about}
        </Text>
      </div>
    </div>
  );
}
