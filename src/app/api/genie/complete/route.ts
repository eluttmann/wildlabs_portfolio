import { genieRouteDeps } from "@/living-world/genie-routes";
import { handleComplete } from "@/living-world/genie-session";

/** Ends a ride's billing: the client's complete() or its pagehide beacon reports the streamed seconds. 404 on production. */
export async function POST(request: Request) {
  return handleComplete(request, genieRouteDeps());
}
