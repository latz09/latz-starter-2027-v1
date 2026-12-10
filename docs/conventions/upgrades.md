# Upgrades: Studio wrappers, next-sanity, npm install scripts

Moved from `CLAUDE.md` in 1.8.0 (B0). Read it on any Sanity, next-sanity or dependency upgrade.

- **Studio wrappers:** `formFieldSuspense()` must stay the first entry in
  `sanity.config.js` `plugins` (it's the outermost field wrapper, catching the
  built-in comments plugin's lazy field), and `/latz-studio` renders
  `StudioGate`, which shows a "site data blocked" message in place of a
  SecurityError crash. Re-check both on a Sanity upgrade.
- **On every next-sanity upgrade**, re-check
  `components/ui/VisualEditingClient.js` (debounced `router.refresh()` on draft
  edits) and the draft-mode API. A bump once broke live preview.
- **npm 11 `allowScripts`** (1.8.0, B25): npm 11 skips dependency install
  scripts unless `package.json` → `allowScripts` lists the package, and `npm ci`
  ends with "install scripts not yet covered by allowScripts". `esbuild@0.28.2`
  is approved (its postinstall checks its native binary). When a bump changes
  esbuild's version or adds a package with an install script: run
  `npm install-scripts ls`, check what the script does, then
  `npm install-scripts approve <pkg>` (writes a pinned `<pkg>@<version>` entry
  in `allowScripts`, nothing else) and `npm install-scripts prune` to drop the
  old pin. Commit `package.json` with the bump.
