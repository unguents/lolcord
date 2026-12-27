# Lolcord client QA checklist

This checklist is for manual verification in a running Discord client. CI validates the build, type checks, lint, and Windows installer output; it does not replace these interactive checks.

## Upgrade and first run

- [ ] Install over an existing Foldcord installation and confirm the legacy install directory, `foldcord.asar`, plugin settings, and profile data are preserved.
- [ ] Install on Discord Stable and verify switching between Lolcord and the original client restores the previous app correctly.
- [ ] Test PTB/Canary selection and confirm an unselected Discord channel is never modified.
- [ ] Confirm the installer identifies itself as Lolcord and offers install, repair, and uninstall actions.
- [ ] Complete the first-run tour, close it, and confirm it does not unexpectedly repeat.
- [ ] Replay the tour from Lolcord Home and confirm the illustrations/screenshots show the Lolcord identity rather than Foldcord branding.

## Plugin manager

- [ ] Search by plugin name, description, and tag.
- [ ] Filter by category and enabled/disabled state; clear filters from an empty result.
- [ ] Switch list/grid layouts and sort enabled plugins first.
- [ ] Confirm source badges and author information are correct.
- [ ] Enable and disable a normal plugin; confirm restart-required plugins explain the reload.
- [ ] Use Disable all and confirm the action is unavailable when every plugin is already disabled.

## Theme manager

- [ ] Open Browse and confirm the catalog loads with real names, authors, categories, download counts, and safe thumbnails.
- [ ] Filter by category, search, and sort by popularity; confirm equal download counts sort by name.
- [ ] Install a theme whose source is a supported raw GitHub URL and whose filename ends in `.theme.css`.
- [ ] Confirm unsupported source hosts and invalid filenames show a clear error without attempting installation.
- [ ] Enable, disable, reload, and remove an installed theme.
- [ ] Confirm concurrent install/remove/refresh actions are prevented and errors can be retried.

## CloudCord Fake Profile (separate plugin)

- [ ] Confirm the Lolcord home tile is labeled Fake Profile and the plugin keeps its original CloudCord name, author attribution, source notices, and independent identity.
- [ ] Save locally and confirm the local-save path does not publish the profile.
- [ ] Use shared save only with the service owner's authorization and confirm the UI's cloud-sync behavior matches the service request.
- [ ] Test a second signed-in account and confirm its changes remain local until switching to that account.
- [ ] Test custom image/badge uploads, shared-profile lookups, and templates against the authorized CloudCord service.
- [ ] Confirm cosmetic simulations are clearly identified as previews, not real Discord subscriptions, official badges, or account privileges.

## CloudSync and Profile Sets

- [ ] Connect CloudSync on two Lolcord desktop installations using the same Discord account and a v2-capable backend.
- [ ] Save Main Profile and Server Profile presets on the first installation; confirm they appear on the second.
- [ ] Create different presets on both installations while offline, reconnect, and confirm neither preset is lost.
- [ ] Edit the same preset independently on both installations while offline; confirm both edits remain available and the losing edit is clearly marked as a conflict copy.
- [ ] Delete a preset on one installation while the other is offline; reconnect the stale installation and confirm the deleted preset does not reappear.
- [ ] Test an edit racing with a deletion and confirm the timestamp/revision resolution is understandable and no data disappears silently.
- [ ] Confirm pull-only and manual sync directions are respected and offline edits remain saved locally.
- [ ] Confirm legacy v1 backends do not claim to sync DataStore-backed Profile Sets.
- [ ] Confirm Fake Profile's live preview state is not included in Profile Sets sync.

## Backup and restore

- [ ] Export all settings and each individual backup category.
- [ ] Import each category and confirm the overwrite warning is clear.
- [ ] Restore a backup and confirm settings, plugin state, QuickCSS, and DataStore content are as expected.

## Responsive and accessibility checks

- [ ] Check the Lolcord first-run tour at wide and narrow window widths.
- [ ] Check add-on manager cards and controls at narrow desktop window widths.
- [ ] Navigate tabs and controls with the keyboard; confirm visible focus and accurate accessible names.
- [ ] Confirm disabled actions look disabled and cannot be activated.

## Release gate

- [ ] Run the full Test workflow, Stylelint, and Windows installer workflow on the final PR head.
- [ ] Create a version tag and confirm the Windows installer, `desktop.asar`, and SHA-256 checksum file are attached to the GitHub Release.
- [ ] Manually complete the relevant checks above before calling the client release-ready.
