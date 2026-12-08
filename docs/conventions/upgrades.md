# Upgrades: Studio wrappers and next-sanity

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it on any Sanity or next-sanity upgrade.

- **Studio wrappers:** `formFieldSuspense()` must stay the first entry in
  `sanity.config.js` `plugins` (it's the outermost field wrapper, catching the
  built-in comments plugin's lazy field), and `/latz-studio` renders
  `StudioGate`, which shows a "site data blocked" message in place of a
  SecurityError crash. Re-check both on a Sanity upgrade.
- **On every next-sanity upgrade**, re-check
  `components/ui/VisualEditingClient.js` (debounced `router.refresh()` on draft
  edits) and the draft-mode API. A bump once broke live preview.
