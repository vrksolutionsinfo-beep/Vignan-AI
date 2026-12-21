import { handle } from "../../../../server/api.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function serve(request: Request) {
  return handle(request, undefined);
}
export { serve as GET, serve as POST, serve as PUT, serve as DELETE };
