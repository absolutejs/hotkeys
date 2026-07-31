import {
  chordFromEvent,
  chordMatches,
  parseBinding,
  type ChordSequence,
  type KeyboardLikeEvent,
} from "./chord";

// The framework-agnostic core: a registry of bindings plus the matcher that
// decides which one an event fires. Everything stateful lives here so the
// Vue/React/Svelte/Angular adapters are thin lifecycle wrappers.

export type HotkeyHandler = (event: KeyboardLikeEvent) => void;

export type HotkeyOptions = {
  /** Fire even while a text input, textarea or contenteditable has focus.
   *  Off by default — typing "e" in a reply must not dismiss a thread. */
  allowInInput?: boolean;
  /** Human-readable action name for the shortcuts overlay. Bindings without
   *  one still work; they're just not advertised. */
  description?: string;
  /** Group heading in the shortcuts overlay ("Navigation", "Actions"). */
  group?: string;
  /** Higher wins when several bindings match the same chord. */
  priority?: number;
  /** Only fire while this returns true — evaluated at keypress time. */
  when?: () => boolean;
};

export type HotkeyBinding = HotkeyOptions & {
  binding: string;
  handler: HotkeyHandler;
  scope: string;
  sequence: ChordSequence;
};

/** The always-present scope; bindings registered without one land here. */
export const GLOBAL_SCOPE = "global";

const SEQUENCE_TIMEOUT_MS = 1000;
const DEFAULT_PRIORITY = 0;

const INPUT_TAGS = new Set(["input", "select", "textarea"]);

type EventTargetLike = {
  isContentEditable?: boolean;
  tagName?: string;
};

/** Whether the event happened inside a text-entry surface. */
export const isTextEntryTarget = (target: unknown) => {
  if (typeof target !== "object" || target === null) return false;
  const element: EventTargetLike = target;
  if (element.isContentEditable === true) return true;

  return INPUT_TAGS.has((element.tagName ?? "").toLowerCase());
};

export type HotkeyRegistry = {
  /** Every registered binding — the source for a shortcuts-help overlay. */
  bindings: () => HotkeyBinding[];
  /** Feed a keyboard event in. Returns the binding it fired, if any. */
  handle: (event: KeyboardLikeEvent, target?: unknown) => HotkeyBinding | null;
  /** Pop the active scope, restoring the previous one. */
  popScope: (scope: string) => void;
  /** Push a scope (a modal, a focused list) to the top of the stack. */
  pushScope: (scope: string) => void;
  register: (
    binding: string,
    handler: HotkeyHandler,
    options?: HotkeyOptions & { scope?: string },
  ) => () => void;
  /** The scope bindings currently resolve against. */
  scope: () => string;
};

type RegistryState = {
  bindings: HotkeyBinding[];
  scopes: string[];
  sequence: { chords: ChordSequence; expiresAt: number };
};

const matchesSequence = (
  binding: HotkeyBinding,
  pressed: ChordSequence,
) =>
  binding.sequence.length === pressed.length &&
  binding.sequence.every((chord, index) => {
    const candidate = pressed[index];

    return candidate !== undefined && chordMatches(chord, candidate);
  });

const isSequencePrefix = (binding: HotkeyBinding, pressed: ChordSequence) =>
  binding.sequence.length > pressed.length &&
  pressed.every((chord, index) => {
    const bound = binding.sequence[index];

    return bound !== undefined && chordMatches(bound, chord);
  });

/** Create an isolated registry. Most apps use one (see `hotkeys`), but tests
 *  and embedded widgets can hold their own. */
export const createHotkeyRegistry = (
  now: () => number = () => Date.now(),
): HotkeyRegistry => {
  const state: RegistryState = {
    bindings: [],
    scopes: [GLOBAL_SCOPE],
    sequence: { chords: [], expiresAt: 0 },
  };
  const activeScope = () => state.scopes[state.scopes.length - 1] ?? GLOBAL_SCOPE;

  const candidatesFor = (scope: string) =>
    state.bindings
      .filter(
        (binding) => binding.scope === scope || binding.scope === GLOBAL_SCOPE,
      )
      .sort(
        (first, second) =>
          (second.priority ?? DEFAULT_PRIORITY) -
            (first.priority ?? DEFAULT_PRIORITY) ||
          // A scoped binding beats a global one at equal priority: the modal
          // that just opened is more specific than the app-wide default.
          Number(second.scope !== GLOBAL_SCOPE) -
            Number(first.scope !== GLOBAL_SCOPE),
      );

  return {
    bindings: () => [...state.bindings],
    handle: (event, target) => {
      const time = now();
      const pressed =
        state.sequence.expiresAt > time ? [...state.sequence.chords] : [];
      pressed.push(chordFromEvent(event));
      const inText = isTextEntryTarget(target);
      const candidates = candidatesFor(activeScope()).filter(
        (binding) =>
          (binding.allowInInput === true || !inText) &&
          (binding.when === undefined || binding.when()),
      );
      const fired = candidates.find((binding) => matchesSequence(binding, pressed));
      if (fired) {
        state.sequence = { chords: [], expiresAt: 0 };
        fired.handler(event);

        return fired;
      }
      // Keep waiting only while the keys so far still lead somewhere.
      const pending = candidates.some((binding) =>
        isSequencePrefix(binding, pressed),
      );
      state.sequence = pending
        ? { chords: pressed, expiresAt: time + SEQUENCE_TIMEOUT_MS }
        : { chords: [], expiresAt: 0 };

      return null;
    },
    popScope: (scope) => {
      const index = state.scopes.lastIndexOf(scope);
      if (index > 0) state.scopes.splice(index, 1);
    },
    pushScope: (scope) => {
      state.scopes.push(scope);
    },
    register: (binding, handler, options = {}) => {
      const sequence = parseBinding(binding);
      if (!sequence) return () => undefined;
      const { scope = GLOBAL_SCOPE, ...rest } = options;
      const entry: HotkeyBinding = {
        ...rest,
        binding,
        handler,
        scope,
        sequence,
      };
      state.bindings.push(entry);

      return () => {
        const index = state.bindings.indexOf(entry);
        if (index >= 0) state.bindings.splice(index, 1);
      };
    },
    scope: activeScope,
  };
};

/** The shared registry the framework adapters bind to by default. */
export const hotkeys = createHotkeyRegistry();
