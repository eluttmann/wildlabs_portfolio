import { genieRouteDeps } from "@/living-world/genie-routes";
import { handleSession } from "@/living-world/genie-session";

/** Starts a live ride: checks the spend ledger, then returns a single-use token. 404 on production. */
export async function POST(request: Request) {
  return handleSession(request, genieRouteDeps());
}
