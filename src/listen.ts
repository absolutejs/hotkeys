import { hotkeys, type HotkeyRegistry } from "./registry";

// The single DOM seam. Adapters call this once; everything else in the
// package is pure logic that never touches `document`.

export type ListenOptions = {
  /** Call preventDefault when a binding fires. On by default — a shortcut
   *  that also scrolls the page or triggers browser find is a bug. */
  preventDefault?: boolean;
  registry?: HotkeyRegistry;
  /** Defaults to `document` when one exists. */
  target?: {
    addEventListener: (type: string, listener: (event: Event) => void) => void;
    removeEventListener: (
      type: string,
      listener: (event: Event) => void,
    ) => void;
  };
};

type DomKeyboardEvent = Event & {
  altKey: boolean;
  ctrlKey: boolean;
  key: string;
  metaKey: boolean;
  preventDefault: () => void;
  shiftKey: boolean;
};

const isKeyboardEvent = (event: Event): event is DomKeyboardEvent =>
  "key" in event && typeof Reflect.get(event, "key") === "string";

/** Start dispatching keydown events into a registry. Returns the stop
 *  function; safe to call when there is no DOM (returns a no-op). */
export const listenForHotkeys = (options: ListenOptions = {}) => {
  const {
    preventDefault = true,
    registry = hotkeys,
    target = globalThis.document,
  } = options;
  if (!target) return () => undefined;
  const onKeydown = (event: Event) => {
    if (!isKeyboardEvent(event)) return;
    const fired = registry.handle(event, event.target);
    if (fired && preventDefault) event.preventDefault();
  };
  target.addEventListener("keydown", onKeydown);

  return () => {
    target.removeEventListener("keydown", onKeydown);
  };
};
