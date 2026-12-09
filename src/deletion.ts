/**
 * User-requested deletion, run by the Worker for the caller's own session.
 *
 * Order matters: the incident's agent is purged first, then its directory
 * entry is removed. If purging fails, the entry stays so the user can retry
 * (and the retention alarm still deletes it later). Both steps are idempotent,
 * so repeated or concurrent requests are safe. No AI inference is involved.
 */
export interface DeletionPorts {
  ids(): Promise<string[]>;
  has(id: string): Promise<boolean>;
  purge(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export async function deleteIncident(
  ports: DeletionPorts,
  id: string
): Promise<"deleted" | "absent"> {
  if (!(await ports.has(id))) return "absent";
  await ports.purge(id);
  await ports.remove(id);
  return "deleted";
}

export async function deleteAllIncidents(
  ports: DeletionPorts
): Promise<{ deleted: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const id of await ports.ids()) {
    try {
      await deleteIncident(ports, id);
      deleted.push(id);
    } catch {
      failed.push(id);
    }
  }
  return { deleted, failed };
}
