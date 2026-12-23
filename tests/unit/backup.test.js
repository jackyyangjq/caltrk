import { describe, expect, it } from "vitest";
import { dropEdited, mergeMissing } from "../../src/lib/backup.js";

describe("import never counts an edited entry twice", () => {
  const ids = a => a.map(x => x.id);
  it("skips the version that was edited on this phone, also after several edits", () => {
    const cur = [{ id: "c", was: ["a", "b"] }];
    expect(ids(dropEdited(cur, [{ id: "a" }, { id: "b" }, { id: "x" }]))).toEqual(["x"]);
  });
  it("skips an edited version when this phone still holds the original", () => {
    expect(ids(dropEdited([{ id: "a" }], [{ id: "b", was: ["a"] }, { id: "n" }]))).toEqual(["n"]);
  });
  it("keeps everything on an empty phone and survives odd input", () => {
    expect(dropEdited([], [{ id: "b", was: ["a"] }]).length).toBe(1);
    expect(dropEdited([], undefined)).toEqual([]);
    const cur = [];
    expect(mergeMissing(cur, dropEdited(cur, [null, { id: "a" }]), x => x.id || null)).toBe(1);
  });
});
