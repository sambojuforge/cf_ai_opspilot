/**
 * Per-turn diagnostic budget (prompt entry 15, ADR-016): caps the external
 * requests one chat turn can make, and runs diagnostics one at a time so a
 * turn never opens several connections at once. A new budget is created for
 * every turn by the app; the model cannot reset it.
 */
import { DIAGNOSTIC_LIMITS } from "../limits";
import type { DiagnosticTool } from "../incidents";

export type BudgetRefusal =
  | "turn_dns_limit"
  | "turn_http_limit"
  | "turn_subrequest_budget"
  | "turn_time_budget";

export class TurnBudget {
  private subrequests = 0;
  private readonly checks: Record<DiagnosticTool, number> = { dns: 0, http: 0 };
  private queue: Promise<unknown> = Promise.resolve();
  private readonly results = new Map<string, Record<string, unknown>>();
  private startedAtMs: number | null = null;

  constructor(
    private readonly limits: {
      subrequestsPerTurn: number;
      dnsLookupsPerTurn: number;
      httpChecksPerTurn: number;
      diagnosticMsPerTurn?: number;
    } = DIAGNOSTIC_LIMITS
  ) {}

  /**
   * Whether this turn's diagnostics have used up their time
   * (DIAGNOSTIC_LIMITS.diagnosticMsPerTurn). The clock starts at the first
   * call, made just before the turn's first network request.
   */
  timeUp(nowMs: number): boolean {
    if (this.startedAtMs === null) {
      this.startedAtMs = nowMs;
      return false;
    }
    const allowed =
      this.limits.diagnosticMsPerTurn ?? DIAGNOSTIC_LIMITS.diagnosticMsPerTurn;
    return nowMs - this.startedAtMs >= allowed;
  }

  /** Counts one diagnostic of this kind, or refuses if the turn's cap is reached. */
  startCheck(tool: DiagnosticTool): BudgetRefusal | null {
    const cap =
      tool === "dns"
        ? this.limits.dnsLookupsPerTurn
        : this.limits.httpChecksPerTurn;
    if (this.checks[tool] >= cap)
      return tool === "dns" ? "turn_dns_limit" : "turn_http_limit";
    this.checks[tool] += 1;
    return null;
  }

  /**
   * Takes one external request from the turn's budget, before it is sent.
   * Every request counts, including each redirect hop and each address
   * lookup made for a safety check.
   */
  takeSubrequest(): boolean {
    if (this.subrequests >= this.limits.subrequestsPerTurn) return false;
    this.subrequests += 1;
    return true;
  }

  get subrequestsUsed(): number {
    return this.subrequests;
  }

  /**
   * The result an identical diagnostic already returned in this turn, if any
   * (prompt entry 16). Keys are built by the app from the normalized target,
   * never by the model.
   */
  recall(key: string): Record<string, unknown> | undefined {
    return this.results.get(key);
  }

  remember(key: string, result: Record<string, unknown>): void {
    if (!this.results.has(key)) this.results.set(key, result);
  }

  /** Runs diagnostics strictly one after another, in call order. */
  serial<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }
}
