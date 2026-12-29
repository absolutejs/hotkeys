// Package-owned offline checks. Only static call metadata is inspected.
const targets = [
  { from: "@absolutejs/hotkeys", name: "createHotkeyRegistry" },
  { from: "@absolutejs/hotkeys", name: "listenForHotkeys" },
];
function inspect(input, { absent, unknown }) {
  function hotkeys({ api, call, get, methods, object, pending, errors }) {
    if (api === "createHotkeyRegistry") {
      const now = call.argumentCallback?.(0);
      if (now === unknown) pending.add("clock");
      else if (now !== true && now !== absent)
        errors.add("Supply a hotkey clock function");
      return;
    }
    if (get("target") !== absent)
      methods("target", "addEventListener", "removeEventListener");
    if (get("registry") !== absent) object("registry");
    const prevent = get("preventDefault");
    if (prevent === unknown) pending.add("preventDefault");
    else if (prevent !== absent && typeof prevent !== "boolean")
      errors.add("Set preventDefault to a boolean");
  }
  hotkeys(input);
}
export default {
  contract: 1,
  check(context) {
    if (!context.reviewSource)
      return [
        {
          id: "source",
          label: "hotkeys diagnostics",
          status: "skip",
          detail: "Use Doctor 0.147.0 or later for package source checks.",
        },
      ];
    return context.reviewSource(targets, inspect);
  },
};
