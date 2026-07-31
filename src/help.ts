import { modModifier, parseBinding } from "./chord";
import { hotkeys, type HotkeyBinding, type HotkeyRegistry } from "./registry";

// Everything a shortcuts-help overlay needs. Because the registry already
// knows every binding, the help screen can't drift from what actually works
// — which is the usual failure mode of hand-maintained shortcut lists.

const SYMBOLS: Record<string, string> = {
  " ": "Space",
  alt: "⌥",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  ctrl: "Ctrl",
  enter: "↵",
  escape: "Esc",
  meta: "⌘",
  shift: "⇧",
};

const label = (token: string) =>
  SYMBOLS[token] ?? (token.length === 1 ? token.toUpperCase() : token);

/** A binding string rendered for display: "mod+k" → "⌘ K" (or "Ctrl K"). */
export const formatBinding = (binding: string) => {
  const sequence = parseBinding(binding);
  if (!sequence) return binding;

  return sequence
    .map((chord) => {
      const parts: string[] = [];
      if (chord.meta) parts.push(label("meta"));
      if (chord.ctrl) parts.push(label("ctrl"));
      if (chord.alt) parts.push(label("alt"));
      // Shift is implied by a printable key's own glyph ("?" is Shift+/).
      if (chord.shift && chord.key.length > 1) parts.push(label("shift"));
      parts.push(label(chord.key));

      return parts.join(" ");
    })
    .join(" then ");
};

export type BindingGroup = {
  bindings: (HotkeyBinding & { display: string })[];
  group: string;
};

/** Described bindings, grouped for a help overlay. Undescribed ones are
 *  omitted: if it isn't worth naming, it isn't worth teaching. */
export const groupedBindings = (
  registry: HotkeyRegistry = hotkeys,
): BindingGroup[] => {
  const groups = new Map<string, (HotkeyBinding & { display: string })[]>();
  for (const binding of registry.bindings()) {
    if (!binding.description) continue;
    const key = binding.group ?? "General";
    const entries = groups.get(key) ?? [];
    entries.push({ ...binding, display: formatBinding(binding.binding) });
    groups.set(key, entries);
  }

  return Array.from(groups, ([group, bindings]) => ({ bindings, group }));
};

/** Whether `mod` currently renders as ⌘ (Apple) or Ctrl. */
export const modLabel = () => label(modModifier());
