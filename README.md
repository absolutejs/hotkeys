# @absolutejs/hotkeys

Keyboard shortcuts that stay honest: chords, sequences, scopes, and a registry
that can describe itself — so the shortcuts-help overlay is generated from the
bindings that actually exist rather than hand-maintained beside them.

```bash
bun add @absolutejs/hotkeys
```

## Core (no framework)

```ts
import { hotkeys, listenForHotkeys } from "@absolutejs/hotkeys";

const stop = listenForHotkeys();

hotkeys.register("j", selectNext, { description: "Next", group: "Navigation" });
hotkeys.register("mod+k", openPalette, { description: "Command palette" });
hotkeys.register("g i", goToInbox, { description: "Go to inbox" });
```

- **`mod`** is Meta on Apple platforms and Control everywhere else, so one
  binding string is correct on every machine.
- **Sequences** (`g i`) fire only when typed in order within a second; a wrong
  key aborts rather than lingering.
- **Text entry is respected.** Bindings don't fire while an `input`,
  `textarea` or contenteditable has focus unless they pass
  `allowInInput: true` — typing "e" in a reply must never dismiss a thread.

## Scopes

A scope is a stack. Push one when a modal or a focused list takes over, and
its bindings win over the app-wide ones until it pops.

```ts
hotkeys.register("escape", closeApp);
hotkeys.register("escape", closeModal, { scope: "modal" });

hotkeys.pushScope("modal"); // escape now closes the modal
hotkeys.popScope("modal");  // ...and the app-wide binding is back
```

`when: () => boolean` gates a binding at press time for finer conditions.

## Vue

```ts
import { useHotkeys, useHotkeyScope } from "@absolutejs/hotkeys/vue";

useHotkeyScope("inbox");
useHotkeys({
  e: { description: "Dismiss", group: "Actions", handler: dismiss },
  j: selectNext,
  k: selectPrevious,
});
```

Bindings unregister with the component's effect scope, so a closed modal
can't leave a live shortcut behind.

## Shortcuts help

```ts
import { groupedBindings } from "@absolutejs/hotkeys";

groupedBindings(); // [{ group: "Navigation", bindings: [{ display: "⌘ K", … }] }]
```

Only described bindings appear: if it isn't worth naming, it isn't worth
teaching.

## License

MIT
