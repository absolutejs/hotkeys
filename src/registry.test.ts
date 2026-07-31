import { describe, expect, test } from "bun:test";
import { formatBinding, groupedBindings } from "./help";
import { createHotkeyRegistry, isTextEntryTarget } from "./registry";
import type { KeyboardLikeEvent } from "./chord";

const press = (
  key: string,
  modifiers: Partial<KeyboardLikeEvent> = {},
): KeyboardLikeEvent => ({
  altKey: false,
  ctrlKey: false,
  key,
  metaKey: false,
  shiftKey: false,
  ...modifiers,
});

describe("chords", () => {
  test("fires a single-key binding", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    registry.register("j", () => {
      fired += 1;
    });
    registry.handle(press("j"));
    expect(fired).toBe(1);
  });

  test("requires the exact modifier set", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    registry.register("ctrl+k", () => {
      fired += 1;
    });
    registry.handle(press("k"));
    expect(fired).toBe(0);
    registry.handle(press("k", { ctrlKey: true }));
    expect(fired).toBe(1);
  });

  test("uppercase key events still match", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    registry.register("e", () => {
      fired += 1;
    });
    registry.handle(press("E", { shiftKey: true }));
    expect(fired).toBe(1);
  });
});

describe("sequences", () => {
  test("fires only after the full sequence", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    registry.register("g i", () => {
      fired += 1;
    });
    registry.handle(press("g"));
    expect(fired).toBe(0);
    registry.handle(press("i"));
    expect(fired).toBe(1);
  });

  test("a wrong second key aborts instead of firing later", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    registry.register("g i", () => {
      fired += 1;
    });
    registry.handle(press("g"));
    registry.handle(press("x"));
    registry.handle(press("i"));
    expect(fired).toBe(0);
  });

  test("the sequence expires", () => {
    let clock = 0;
    const registry = createHotkeyRegistry(() => clock);
    let fired = 0;
    registry.register("g i", () => {
      fired += 1;
    });
    registry.handle(press("g"));
    clock += 5000;
    registry.handle(press("i"));
    expect(fired).toBe(0);
  });
});

describe("scopes and guards", () => {
  test("a pushed scope wins over a global binding", () => {
    const registry = createHotkeyRegistry();
    const calls: string[] = [];
    registry.register("escape", () => calls.push("global"));
    registry.register("escape", () => calls.push("modal"), { scope: "modal" });
    registry.pushScope("modal");
    registry.handle(press("Escape"));
    registry.popScope("modal");
    registry.handle(press("Escape"));
    expect(calls).toEqual(["modal", "global"]);
  });

  test("bindings stay silent while typing unless opted in", () => {
    const registry = createHotkeyRegistry();
    const calls: string[] = [];
    registry.register("e", () => calls.push("dismiss"));
    registry.register("escape", () => calls.push("close"), {
      allowInInput: true,
    });
    const textarea = { tagName: "TEXTAREA" };
    registry.handle(press("e"), textarea);
    registry.handle(press("Escape"), textarea);
    expect(calls).toEqual(["close"]);
  });

  test("`when` gates a binding at press time", () => {
    const registry = createHotkeyRegistry();
    let enabled = false;
    let fired = 0;
    registry.register(
      "r",
      () => {
        fired += 1;
      },
      { when: () => enabled },
    );
    registry.handle(press("r"));
    expect(fired).toBe(0);
    enabled = true;
    registry.handle(press("r"));
    expect(fired).toBe(1);
  });

  test("unregister removes the binding", () => {
    const registry = createHotkeyRegistry();
    let fired = 0;
    const off = registry.register("j", () => {
      fired += 1;
    });
    off();
    registry.handle(press("j"));
    expect(fired).toBe(0);
  });

  test("contenteditable counts as text entry", () => {
    expect(isTextEntryTarget({ isContentEditable: true })).toBe(true);
    expect(isTextEntryTarget({ tagName: "DIV" })).toBe(false);
  });
});

describe("help surface", () => {
  test("only described bindings are advertised, grouped", () => {
    const registry = createHotkeyRegistry();
    registry.register("j", () => undefined);
    registry.register("e", () => undefined, {
      description: "Dismiss",
      group: "Actions",
    });
    const groups = groupedBindings(registry);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.group).toBe("Actions");
    expect(groups[0]?.bindings[0]?.display).toBe("E");
  });

  test("formats sequences readably", () => {
    expect(formatBinding("g i")).toBe("G then I");
    expect(formatBinding("shift+/")).toBe("/");
  });
});
