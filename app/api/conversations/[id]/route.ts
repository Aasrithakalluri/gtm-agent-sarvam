import { handle, isUuid } from "@/lib/http";
import { UserError } from "@/lib/service";
import { store } from "@/lib/store";
import { toView } from "@/lib/view";

export const GET = (_req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params;
  const c = isUuid(id) ? await store().get(id) : null;
  if (!c) throw new UserError("That conversation does not exist.", 404);
  return toView(c);
});
