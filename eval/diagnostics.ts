/**
 * Diagnostics for evaluation runs, with no live traffic: demo names go to
 * the demo Worker's own handler in memory, as the service binding would,
 * and portfolio names get faked public answers. Those faked answers are
 * labelled live by the app, as real ones would be, which is what the label
 * checks need. Limits are kept in in-memory counters.
 */
import demoWorker from "../demo-targets/src/index";
import {
  globalRules,
  SESSION_RULES,
  SqlDiagnosticCounters
} from "../src/diagnostics/counters";
import { demoDnsTransport } from "../src/diagnostics/dns";
import type { DiagnosticDeps } from "../src/diagnostics/tools";
import { DIAGNOSTIC_LIMITS } from "../src/limits";
import { demoHttp, fakeResolver, portfolioHttp } from "../test/support/http";
import { memorySql } from "../test/support/sqlite";

export type EvalDiagnostics = Omit<
  DiagnosticDeps,
  "store" | "clock" | "budget" | "messageId"
>;

/** Fresh diagnostics for one case: nothing shared between cases. */
export function evalDiagnostics(): EvalDiagnostics {
  const global = new SqlDiagnosticCounters(memorySql());
  const session = new SqlDiagnosticCounters(memorySql());
  const portfolioAddresses = {
    A: ["104.21.0.10"],
    AAAA: ["2606:4700::6810:a"]
  };
  return {
    nowMs: () => Date.now(),
    global: {
      cached: async (key, now) =>
        global.cached(key, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds),
      admit: async (portfolio, now) =>
        global.admit(globalRules(portfolio), now),
      store: async (key, value, now) =>
        global.store(key, value, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds)
    },
    session: { admit: async (now) => session.admit(SESSION_RULES, now) },
    dns: {
      portfolio: fakeResolver(portfolioAddresses),
      demo: demoDnsTransport({
        fetch: (request: Request) => demoWorker.fetch(request)
      })
    },
    http: {
      portfolio: portfolioHttp(undefined, portfolioAddresses).transport,
      demo: demoHttp().transport
    },
    origin: "local_dev"
  };
}
