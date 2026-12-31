import { handle, inboxOf, isUuid, mayOpen } from "@/lib/http";
import { UserError } from "@/lib/service";
import { store } from "@/lib/store";
import { toView } from "@/lib/view";

export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params;
  const c = isUuid(id) ? await store().get(id) : null;
  if (!c || !mayOpen(c, inboxOf(req))) throw new UserError("That conversation does not exist.", 404);
  return toView(c);
});
