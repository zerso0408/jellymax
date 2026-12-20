import type { SavedServer } from "@/utils/secureCredentials";

/**
 * Forget every saved server the way removing one does: its accounts'
 * credentials, Seerr passwords and proxy headers, and their sessions on the
 * server. Emptying the list alone left all of that behind (upstream #2525).
 *
 * One server that cannot be removed does not keep the others.
 */
export async function forgetAllServers(
  servers: SavedServer[],
  removeSavedServer: (serverUrl: string) => Promise<void>,
): Promise<void> {
  for (const server of servers) {
    try {
      await removeSavedServer(server.address);
    } catch (error) {
      console.error("Failed to forget saved server:", error);
    }
  }
}
