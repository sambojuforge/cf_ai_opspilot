/**
 * UsageLedger: one instance for the whole app, named "global". Holds the
 * global daily Neuron budget (GLOBAL_DAILY_NEURONS). Never routable from a
 * browser; only IncidentAgents reach it, through internal stubs. Stores only
 * random reservation ids, day keys and Neuron counts: no session ids and no
 * conversation content.
 */
import { Agent } from "agents";
import { GLOBAL_DAILY_NEURONS } from "./limits";
import { nowSeconds } from "./retention";
import { type Reservation, SqlUsageStore } from "./usage";

export const GLOBAL_LEDGER_NAME = "global";

export class UsageLedger extends Agent<Env> {
  private storeInstance: SqlUsageStore | undefined;

  private get store(): SqlUsageStore {
    this.storeInstance ??= new SqlUsageStore(
      this.ctx.storage.sql,
      GLOBAL_DAILY_NEURONS
    );
    return this.storeInstance;
  }

  reserve(id: string, neurons: number, now: number): Reservation {
    return this.store.reserve(id, neurons, now);
  }

  settle(id: string, neurons: number): void {
    this.store.settle(id, neurons);
  }

  remaining(): number {
    return this.store.remaining(nowSeconds());
  }
}
