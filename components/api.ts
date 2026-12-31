import type { Step } from "@/lib/llm";
import type { View } from "@/lib/view";

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

/** Calls the server. Long work reports each step as it starts. */
export async function api<T = View>(path: string, body?: unknown, onStep?: (s: Step) => void): Promise<T> {
  const res = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/x-ndjson, application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new Error("We could not reach the server. Check your connection and try again."); });
  if (res.body && res.headers.get("content-type")?.includes("ndjson")) {
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = "", chunk; !(chunk = await reader.read().catch(() => { throw new Error("The connection dropped. Refresh the page to see where the conversation got to."); })).done;) {
      const lines = (rest + chunk.value).split("\n");
      rest = lines.pop()!;
      for (const l of lines.filter(Boolean).map((x) => JSON.parse(x))) {
        if (l.step) onStep?.(l.step);
        else if (l.status === 200) return l.body;
        else throw new ApiError(l.body?.error ?? "Something went wrong. Please try again.", l.status);
      }
    }
    throw new Error("The connection dropped. Refresh the page to see where the conversation got to.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new ApiError(data?.error ?? "Something went wrong. Please try again.", res.status);
  return data;
}
