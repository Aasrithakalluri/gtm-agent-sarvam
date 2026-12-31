import { describe, expect, it } from "vitest";
import accounts from "../data/accounts.json";
import product from "../data/product.json";
import regulation from "../data/regulation.json";
import { citations, sourceInfo } from "../lib/citations";
import { featured } from "../lib/featured";
import { usable } from "../lib/data";
import { toView } from "../lib/view";

const e = (id: string, source: string) => ({ id, fact: `Fact ${id}`, source });
const evidence = { A: e("A", "https://a.example/x"), B: e("B", "https://b.example/y") };

describe("citations", () => {
  it("lists every source once, numbered by first use, with each sentence that relies on it", () => {
    const got = citations({ sentences: [
      { text: "Two sources.", evidence_ids: ["B", "A"] }, { text: "None.", evidence_ids: [] },
      { text: "One again. ", evidence_ids: ["A", "A"] }, { text: "Unknown.", evidence_ids: ["Z"] },
    ] }, evidence);
    expect(got.map((c) => [c.n, c.id, c.usedFor])).toEqual([[1, "B", ["Two sources."]], [2, "A", ["Two sources.", "One again."]]]);
  });
  it("has none for a message without facts", () => {
    expect(citations({}, evidence)).toEqual([]);
    expect(citations(undefined, evidence)).toEqual([]);
  });
  it("names the publisher of every source the agent can use", () => {
    const all = [...accounts.flatMap((a) => usable(a.facts as { source: string; status?: string }[])), ...usable(product as { source: string; status?: string }[]), ...regulation];
    for (const f of all) expect(sourceInfo(f.source).kind, f.source).not.toBe("Web page");
  });
  it("covers every evidence ID in the published sample conversations", () => {
    for (const f of featured) {
      const view = toView(f.conversation);
      for (const m of view.messages) expect(citations(m, view.evidence).map((c) => c.id).sort()).toEqual([...new Set(m.sentences?.flatMap((s) => s.evidence_ids) ?? [])].sort());
    }
  });
});
