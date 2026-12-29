# Deliberately skipped upstream work

Upstream changes this fork has intentionally rejected. When a future sync
re-presents conflicts in these areas, resolve them per the policy below
instead of re-deriving the decision. Companion to the `// Fork:` comment
convention used inside upstream files.

## Modular theme library (#5226, v0.0.32)

Upstream's theme engine (`apps/web/src/themePalette.ts`,
`vscodeThemeImport.ts`, `hooks/useCustomThemes.ts`,
`components/settings/Theme*.tsx`, `themeEditorStore`/`themeInspector`, the
`themeEditor.toggle` keybinding, the theme-boot script in `index.html`, and
the `html[data-theme-id]` token-mapping block in `index.css`). The fork has
its own theme system (`apps/web/src/theme.ts`, `themeBootstrap.ts`,
`interfaceAppearance.ts`) surfaced through the Forma Interface settings
panel.

**Resolution policy:** delete the theme-library web files, keep the fork side of
`hooks/useTheme.ts`, `index.html`, and `index.css`, and strip
theme-editor/keybinding/command-palette references. Gate:
`git grep -nE "themePalette([^s]|$)|vscodeThemeImport|useCustomThemes|ThemeEditor|ThemeLibrary|themeCss|openVsxThemes|useDefaultTheme|useEnvironmentTheme|themeBackground" -- apps/web/src`
must return nothing (imports of the kept shared `@t3tools/shared/themePalettes`
data plane, e.g. the standard palette for agent HTML renders, are allowed).
`git grep -E` has no `\b`, so the pattern spells the word boundary out.

Upstream's highlighting code (`lib/diffRendering.ts`, `DiffWorkerPoolProvider`,
`composerCodeBlockHighlight`, thread find) reads a theme-supplied syntax
palette from `themePalette.ts`. Forma points those imports at
`apps/web/src/formaSyntaxTheme.ts`, which never supplies one, so upstream's
call sites stay untouched and fall back to the default code themes.

Since the V2 sync the theme library also lives outside the web app
(`packages/shared/src/themePalettes.ts`, server `environmentTheme.ts` and
`cli/theme.ts`, the `environmentThemes` capability). That data plane is
**kept**: the server needs it and released mobile clients consume it. Only
the web UI is excised, which is why the gate is scoped to `apps/web/src`.
Later theme-library web additions are excised the same way (`openVsxThemes`,
`useEnvironmentTheme`, `useDefaultTheme`, `ThemeSearchSection`, `themeBackground`,
the `ThemeEditorHost` mount in `__root.tsx`, the theme sheet copy into thread
popouts). Two upstream features lived inside the excised default-theme module
and were moved out rather than dropped: agent-set sidebar row layouts
(`startAgentSidebarRowLayoutAdoption` in `appInit.tsx`) and
`localSidebarRowLayoutSetAt` (`settings/SidebarRowLayoutRow.tsx`). Upstream's `index.html` boot script
for `data-theme-id` stays out; Forma's `themeBootstrap.ts` is the first import
of upstream's single `/src/bootstrap.ts` entry (a second module entry breaks
the bundled-dev React refresh preamble).

## Theme-aware sidebar artwork (#5636, v0.0.32)

Depends on the theme library (`getThemeDefinition` /
`getThemePreviewSidebarArtwork`). `useEnvironmentIdentificationMode` in
`apps/web/src/hooks/useSettings.ts` is simplified to skip the palette-theme
suppression logic.

## Sidebar v2 as default (#5672) and legacy sidebar removal (#21039)

Resolved on 2026-11-05: upstream deleted `LegacySidebar.tsx` and the fork
accepted the deletion. Forma's sidebar is `Sidebar.tsx` (upstream's v2 with
the Forma look re-applied); there is no second sidebar implementation to keep
in step. Upstream removed the `legacySidebarEnabled` setting in #33131 and so
did the fork; the "boring sidebar" is gated by `boringSidebarEnabled` alone and
renders inside Forma's list from `AppSidebarLayout.tsx`. "Export as Markdown"
and "Fork thread" live in `Sidebar.tsx`'s thread menu.

Upstream sidebar behaviour is ported into Forma's sidebar, not skipped. Where
its look differs, Forma's wins:

- Thread rows default to Forma's one-line layout (`sidebar/sidebarRowLayout.ts`
  shadows upstream's default); upstream's row-layout setting still customises it.
- Upstream's footer utility icon row and scope chip are not drawn. Issues,
  Wrapped and the MCP-failure and unopened dots sit in Forma's account menu;
  the project scope is cleared from Forma's label row.
- Regenerating titles render dimmed and still, never with a shimmer.
- Thread-group outlines draw in the scoped flat list and in boring folders, not
  in Forma's grouped all-projects view.

## Upstream design overhaul (#24865, #25778) — behaviour only, Forma styling everywhere

Since 2026-11-05 Forma's styling is authoritative on every surface, the chat
box included: upstream's redesign and its later composer rework contribute
behaviour and structure, never looks. Re-apply Forma's visual language on top
of upstream rewrites (composer surface, footer led by the add-actions menu and
mode pill, meta row with runtime mode and context meter, user-message card,
Forma panel controls and pill pickers, Forma status glyphs). The send button
always carries the Forma theme accent (`--message-action`); upstream's Dev and
Nightly stage artwork never paints over it, so a dev build looks like the
installed app there. The sidebar
(`Sidebar.tsx`, `sidebar/*`, `ui/sidebar.tsx`) keeps Forma's look and
behaviour. The one exception, chosen on 2026-10-27, is Settings and Usage:
they are upstream's modals (#24847) with Forma-only pages (Safety, app icons,
appearance, thread cleanup) inside.

The reference for the Forma look is the tree at `0fb8d4dbd0`, the last tip
before the 2026-10-27 merge.

Forma features that survive upstream rewrites and must be re-applied: right-panel
tabs in the header breadcrumb (`RightPanelTabStrip`), the `PixelGridLoader`
working row with no pulse, project-local agents, file entry mutations,
Markdown export and fork actions. New upstream composer controls go into
Forma's add-actions menu (attach files, attach folder, add secret, stashed
prompts) or its footer, never into a second toolbar.

## Theme-library follow-ups (v0.0.33) — same policy as #5226

Rejected in the v0.0.33 sync, all touching deleted theme-library files or the
excised `html[data-theme-id]` CSS block: #6000 built-in theme contrast (incl.
its 2-line `index.html` boot tweak), #6013 duplicate-theme action, #5964
theme button icons, #5928 restore-defaults after theme mix (its `themeHalves`
tracking), #5860 theme button styles, #5938 update-pill theme foregrounds.
The re-presented theme mapping block in `index.css` was rejected again.

Also of note from that sync: upstream centralized diff styling in
`components/diffs/StyledDiffCodeView.tsx` (`DIFF_VIEW_UNSAFE_CSS`); the Forma
diff palette now lives there as a `/* Fork: ... */` block instead of
`DiffPanel`'s old `DIFF_PANEL_UNSAFE_CSS` option.

## Mobile workspace exclusion (standing fork policy)

`apps/mobile` and `apps/mobile-nitro` are excluded from the pnpm workspace.
`pnpm-workspace.yaml` keeps upstream's `patchedDependencies` list verbatim and
sets `allowUnusedPatches: true` so the React Native patches with no installed
target don't fail installs. Don't hand-prune that list. Knip cannot load the
mobile workspaces, so `knip:check` reports every `packages/*` export that only
mobile uses; read its output for `apps/web`, `apps/server` and `apps/desktop`
entries only.

## Orchestration V2 sync (#2829, synced 2026-10-05)

Upstream replaced the V1 orchestration layer (`apps/server/src/orchestration/`,
the V1 provider adapters, `Projection*` persistence, `contracts/orchestration.ts`)
with `apps/server/src/orchestration-v2/`. The fork adopted V2 wholesale.

- **Dropped fork features** (they were built on V1 services): Ask interaction
  mode (`/ask`, `askOverride`; V2 modes are `default` and `plan`), the component
  preview harness (server `componentPreview/`, web `ComponentPreviewPanel`),
  Forma thread extensions (turn queue + fork RPCs; V2's native queued runs and
  fork replace them), checkpoint diff blobs, and Forma thread-attention
  notifications (`desktopNotifyOn*`; upstream `notificationMode` replaces them).
- **Kept fork features**: protected paths (Settings → Safety), workspace entry
  create/rename/delete, local agent inventory, app icons, thread cleanup,
  Markdown export and fork actions (rebuilt on V2 in `useThreadActions`).
  Forma's versioned file writes were dropped on 2026-12-29: upstream's own
  `ifRevisions` / `changed_on_disk` flow replaces them.
- **Migration ledger**: fork migrations 935–941 stay registered (live databases
  recorded them) even where their tables are now unused, so a Forma ledger's
  highest id is always 941 and upstream ids below it are routinely unrecorded.
  `checkMigrationHistory` in `persistence/Migrations.ts` therefore fails only
  on an id recorded under another name, and reports `latest` as the last
  manifest id before the first unrecorded one. Every upstream
  `latest < BUILD_MIGRATION_HEAD` comparison (startup, the owner lock, the
  desktop "Finishing update" splash, cloud preflight) then sees pending
  upstream migrations without a per-caller patch, and the run loop applies
  each unrecorded id in its own transaction. Never migrate `~/.t3` with this
  fork: it may carry the fork names under ids 35–40. Upstream logs legacy fork
  ids 26–31 as "divergent" on old databases; 938/941 already reconcile those,
  so the warning is expected. Upstream 063 drops V1 projections, so 938 skips
  its 029 index replay once they are gone (fresh databases run 938 after 063).
- **Data**: V2 copies `~/.forma/userdata/state.sqlite` once into
  `statev2.sqlite` and imports threads lazily; `state.sqlite` is left untouched.
- **Desktop identity**: Forma keeps its own Chromium profiles (`forma-v2`,
  `forma-dev`; V1 import from `Forma (Alpha)`/`forma`) so it never shares the
  `t3code-v2` profile with an installed T3 Code. App name, bundle id and data
  dir stay Forma's; other internal identifiers follow upstream.
- **Defaults**: `sidebarWorkingShelfEnabled` false, `persistComposerContextStrip`
  true. The context meter has no setting any more: Forma's composer meta row
  always shows it (see the Labs cleanup section).

## Labs cleanup (#33131, synced 2026-11-15)

Upstream deleted the `planModeEnabled`, `contextWindowMeterEnabled`,
`legacySidebarEnabled` and `composerCollapseOnScroll` settings, the proposed-plan
follow-up flow, the `/plan` and `/default` slash commands and the composer
`ContextWindowMeter`. Plan mode itself survives as `ProviderInteractionMode`
(`"default" | "plan"`): the server still honours `thread.interactionMode`, so
Forma's Build/Plan pill (`ComposerInteractionModePill.tsx`) keeps driving the
draft's `interactionMode`. The fork also passes that mode into
`useComposerSend`/`useComposerResume` (upstream hardcodes the default there), so
the first turn of a new thread and a resume start in the mode the pill shows.
The context meter is kept as a Forma component (`chat/ContextWindowMeter.tsx`,
fed by `compaction.logic.ts` and the client-runtime context-window state) and
is always on in the meta row.

## Theme CSS and agent restyling (#35247, #36656, excised 2026-11-15)

Same policy as #5226: `themeCss.ts`, `ThemeCssEditor.tsx`, the environment
theme repaint in `appInit.tsx` and the `ThemeEditorHost` mount stay out of
`apps/web`. `CommandPaletteThemeItems.tsx` keeps only the light/dark/system
entries, and `ModelMentionChip.tsx` uses the fixed Forma context-chip accent
instead of upstream's theme-hue remap. The server/MCP side of the feature is
untouched; an agent's theme write simply has no web consumer in Forma.

## Anonymous usage telemetry (#16564, synced 2026-10-07)

Upstream reports usage to T3's ingest endpoint by default; #16564 added an
onboarding note and a Settings privacy-policy row about it. Forma defaults
telemetry **off**: `DEFAULT_TELEMETRY_TIER` in `packages/contracts/src/settings.ts`
is `"off"`, which upstream's tier resolver (`resolveTelemetryStatus`) feeds to
analytics and relay tracing alike. Upstream's tier control stays in Settings so
a user can opt in. Forma drops the onboarding note, the privacy row, its
settings-search entry and `legalLinks.ts`; the single-page first run that replaced the wizard (#33209)
drops its `TelemetryNotice` the same way (`onboarding/WelcomePage.tsx`). Relay (T3 Connect) client tracing follows the same opt-in
(`isRelayTracingEnabled` in `packages/shared/src/otelEnvironment.ts`). Setting
`T3CODE_TELEMETRY_ENABLED=true` opts in to both.

Also from that sync: the fork-only `git.listOpenPullRequests` RPC was removed
(nothing called it after the V2 merge, and upstream moved `GitHubCli` to
GitHub's API).

## Alpha → Beta rename (#20032, skipped 2026-10-20)

Upstream renamed its product stage to Beta. Forma keeps "Forma (Alpha)"
(`apps/desktop/package.json` productName, the launcher display name, the
`DesktopEnvironment` stage label, `branding.logic.ts`'s
`resolveWebAppStageLabel`, which `vite.config.ts` stamps into `index.html`):
renaming the app renames the installed bundle. The contracts stage union
includes Beta; that is harmless.

## Contracts barrel removal (#64051, synced 2026-12-29)

Upstream deleted `packages/contracts/src/index.ts`; every import names its
module (`@t3tools/contracts/settings`). Fork-only contract modules need their
own entry in `packages/contracts/package.json` `exports` (`./localAgents`).

## Identity checks added upstream (synced 2026-12-29)

New upstream code that keys on the product stage or data dir needs Forma's
values or it silently skips Forma: `DesktopClerk.ts` decodes the `Alpha` stage
for the channel-switch prompt, `scripts/dev-runner.ts` refuses the live
`~/.forma` as well as `~/.t3`, and `.github/scripts/release-version.cjs` names
prereleases "Forma <channel> <version>".
