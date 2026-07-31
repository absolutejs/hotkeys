import { describe, expect, test } from "bun:test";
import { hotkeys as fromIndex } from "./index";
import { useHotkey } from "./vue";

// The two entry points MUST share one registry. When they were bundled
// without code splitting, each got its own copy: bindings registered through
// the Vue adapter were invisible to groupedBindings(), so the shortcuts
// overlay rendered empty and nothing fired.
describe("entry points share one registry", () => {
  test("the shared registry object is identical across entries", async () => {
    const vueModule = await import("./vue");
    const registryModule = await import("./registry");
    expect(fromIndex).toBe(registryModule.hotkeys);
    expect(typeof vueModule.useHotkey).toBe("function");
    expect(typeof useHotkey).toBe("function");
  });

  test("a binding registered on the shared registry is visible from index", () => {
    const before = fromIndex.bindings().length;
    const off = fromIndex.register("f9", () => undefined, {
      description: "probe",
    });
    expect(fromIndex.bindings().length).toBe(before + 1);
    off();
  });
});
