import saved from "../data/leads/run.json";
import type { LeadRun } from "./leads";
import { store, type Store } from "./store";

/** The last finished run. The copy in the code is there so that the page still works if the database does not. */
export async function lastRun(from: () => Pick<Store, "lastLeadRun"> = store): Promise<LeadRun> {
  try {
    const run = await from().lastLeadRun();
    if (run) return run;
  } catch (e) { console.error("Could not read the last research run", (e as Error).message); }
  return saved as unknown as LeadRun;
}
