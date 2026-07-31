// Parsing and matching for keyboard chords and sequences.
//
// A binding is written the way people say it: "mod+k", "shift+/", "g i".
// `mod` resolves to Meta on Apple platforms and Control everywhere else, so
// one binding string is correct on every machine.

export type Chord = {
  alt: boolean;
  ctrl: boolean;
  /** Normalized key name, lowercased for single characters. */
  key: string;
  meta: boolean;
  shift: boolean;
};

/** One binding: a single chord, or a sequence like "g i" typed in order. */
export type ChordSequence = Chord[];

const MODIFIER_ALIASES: Record<string, "alt" | "ctrl" | "meta" | "shift"> = {
  alt: "alt",
  cmd: "meta",
  command: "meta",
  control: "ctrl",
  ctrl: "ctrl",
  meta: "meta",
  option: "alt",
  opt: "alt",
  shift: "shift",
};

const KEY_ALIASES: Record<string, string> = {
  del: "delete",
  down: "arrowdown",
  esc: "escape",
  left: "arrowleft",
  return: "enter",
  right: "arrowright",
  space: " ",
  spacebar: " ",
  up: "arrowup",
};

const isApplePlatform = () => {
  const platform =
    globalThis.navigator?.platform ?? globalThis.navigator?.userAgent ?? "";

  return /mac|iphone|ipad|ipod/i.test(platform);
};

/** Which physical modifier `mod` means here: Meta on Apple, Control elsewhere. */
export const modModifier = (): "ctrl" | "meta" =>
  isApplePlatform() ? "meta" : "ctrl";

const emptyChord = (): Chord => ({
  alt: false,
  ctrl: false,
  key: "",
  meta: false,
  shift: false,
});

const parseChord = (raw: string) => {
  const chord = emptyChord();
  const parts = raw
    .split("+")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  for (const part of parts) {
    if (part === "mod") {
      chord[modModifier()] = true;
      continue;
    }
    const modifier = MODIFIER_ALIASES[part];
    if (modifier) {
      chord[modifier] = true;
      continue;
    }
    chord.key = KEY_ALIASES[part] ?? part;
  }

  return chord.key ? chord : null;
};

/** Parse a binding string ("mod+k", "g i") into its chord sequence, or null
 *  when it names no actual key. */
export const parseBinding = (binding: string) => {
  const chords = binding
    .trim()
    .split(/\s+/u)
    .map(parseChord)
    .filter((chord): chord is Chord => chord !== null);

  return chords.length > 0 ? chords : null;
};

export type KeyboardLikeEvent = {
  altKey: boolean;
  ctrlKey: boolean;
  key: string;
  metaKey: boolean;
  shiftKey: boolean;
};

/** The chord a keyboard event represents. */
export const chordFromEvent = (event: KeyboardLikeEvent): Chord => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key.toLowerCase();

  return {
    alt: event.altKey,
    ctrl: event.ctrlKey,
    key,
    meta: event.metaKey,
    shift: event.shiftKey,
  };
};

/** Whether a pressed chord satisfies a bound chord. Shift is ignored for
 *  printable keys, because "?" is already Shift+/ on most layouts and
 *  demanding both would make the binding unreachable. */
export const chordMatches = (bound: Chord, pressed: Chord) => {
  if (bound.key !== pressed.key) return false;
  if (bound.alt !== pressed.alt) return false;
  if (bound.ctrl !== pressed.ctrl) return false;
  if (bound.meta !== pressed.meta) return false;
  const printable = bound.key.length === 1 && bound.key !== " ";

  return printable ? true : bound.shift === pressed.shift;
};
