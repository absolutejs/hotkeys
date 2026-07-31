import { onScopeDispose } from "vue";
import { hotkeys, type HotkeyOptions, type HotkeyHandler } from "./registry";
import type { HotkeyRegistry } from "./registry";

// Vue adapter. Bindings unregister with the component's effect scope, so a
// closed modal can't leave a live shortcut behind.

export type UseHotkeyOptions = HotkeyOptions & {
  registry?: HotkeyRegistry;
  scope?: string;
};

/** Bind one shortcut for the lifetime of the calling component. */
export const useHotkey = (
  binding: string,
  handler: HotkeyHandler,
  options: UseHotkeyOptions = {},
) => {
  const { registry = hotkeys, ...rest } = options;
  const unregister = registry.register(binding, handler, rest);
  onScopeDispose(unregister);

  return unregister;
};

export type HotkeyMap = Record<
  string,
  HotkeyHandler | (HotkeyOptions & { handler: HotkeyHandler })
>;

/** Bind a whole map at once: `{ "j": next, "mod+k": { handler, description } }`. */
export const useHotkeys = (
  map: HotkeyMap,
  options: UseHotkeyOptions = {},
) => {
  const unregisters = Object.entries(map).map(([binding, entry]) =>
    typeof entry === "function"
      ? useHotkey(binding, entry, options)
      : useHotkey(binding, entry.handler, { ...options, ...entry }),
  );

  return () => {
    for (const unregister of unregisters) unregister();
  };
};

/** Push a scope while the component is alive (a modal, a focused list), so
 *  its bindings win over the app-wide ones and vanish when it closes. */
export const useHotkeyScope = (
  scope: string,
  options: { registry?: HotkeyRegistry } = {},
) => {
  const { registry = hotkeys } = options;
  registry.pushScope(scope);
  onScopeDispose(() => {
    registry.popScope(scope);
  });
};
