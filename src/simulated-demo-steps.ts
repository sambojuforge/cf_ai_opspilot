/**
 * Turns the recorded simulated demo (simulated-demo-data.ts) into the steps
 * the demo page reveals one at a time. Pure, so it can be tested without a
 * browser.
 */
import { SIMULATED_DEMO } from "./simulated-demo-data";

export const SIMULATED_DEMO_PATH = "/demo";

export const SIMULATED_DEMO_LABEL =
  "Simulated demo: a recording of mock mode, replayed in your browser. No AI model is called, nothing is sent to a server, and every host and result is synthetic.";

export type DemoStep =
  | { kind: "user"; text: string }
  | { kind: "tool"; tool: string; input: unknown; output: unknown }
  | { kind: "assistant"; text: string };

export function demoSteps(): DemoStep[] {
  const steps: DemoStep[] = [];
  for (const message of SIMULATED_DEMO.messages) {
    for (const part of message.parts) {
      if (part.type === "tool") {
        steps.push({
          kind: "tool",
          tool: part.tool,
          input: part.input,
          output: part.output
        });
      } else {
        steps.push({
          kind: message.role === "user" ? "user" : "assistant",
          text: part.text
        });
      }
    }
  }
  return steps;
}

/** One line per tool call, built from its recorded result. */
export function toolLine(step: Extract<DemoStep, { kind: "tool" }>): string {
  const output = step.output as {
    evidenceId?: string;
    observation?: { rcode?: string; finalStatus?: number };
    recorded?: boolean;
  };
  if (step.tool === "lookupDns")
    return `${output.evidenceId}: DNS lookup answered ${output.observation?.rcode}`;
  if (step.tool === "checkHttpEndpoint")
    return `${output.evidenceId}: HTTP HEAD answered ${output.observation?.finalStatus}`;
  if (step.tool === "recordFinding") return "Finding recorded";
  return step.tool;
}
