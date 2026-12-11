# Design

## Context

See proposal.md — Why. What shapes the approach is where the change lands: `LogMonitorCockpit` already exposes `IntegrationGroups`, already rejects a duplicate integration–group pair with 409 (`LINK_ALREADY_EXISTS`) and already deletes the `IntegrationNotifications` rows that referenced a removed link (`srv/cockpit-service.js`, `before DELETE IntegrationGroups`). The cockpit spec `cockpit/link-integrity` already describes both. So this is a UI change in `app/log.monitor.cockpit` only.

Two existing implementations do almost exactly this and set the pattern to follow:

- `GroupDetail.controller.js` links users and integrations to a group — `LINK_KINDS` table, a `TableSelectDialog` filtered with `<nav>/all(link: link/group_ID ne <id>)`, creation of the link rows in the deferred `link` update group, `confirmDelete` for the unlink.
- The "Notificação" section of `IntegrationDetail.controller.js` does the same from the integration side, over `IntegrationNotifications`.

The obstacle is how the section is bound today: `accessGroupsTable` binds the absolute `/Groups` set, filtered in `_onRouteMatched` with `integrationGroups/any(link: link/integration_ID eq <id>)`, so each row is a **group**, not the link. That is why it can show `{userGroups/$count}` directly — and why an unlink built on the existing helpers would delete the groups themselves.

## Goals / Non-Goals

**Goals:**

- Link and unlink access groups from the integration detail page, reusing `BaseController`'s list helpers (`searchTable`, `confirmDelete`, `refreshTable`, `onTableSelectionChange`) rather than new machinery.
- Keep the section's current content visible: description, IAS group, number of users, and navigation to the group.
- Keep the "Notificação" section consistent after an unlink, without a second round-trip written by hand.

**Non-Goals:**

- No change to `srv/`, `db/` or `xs-security.json`.
- No change to the Grupos de Acesso screen, which keeps maintaining the same links from the other side.
- Creating a group from inside the dialog is out of scope; only existing groups are offered.

## Decisions

### Bind the section to `integrationGroups`, not to `/Groups`

The table is re-bound to the page entity's own `integrationGroups` association, with `$expand: group($select=ID,description,iasUserGroup;$expand=userGroups($select=ID))` and sorted by `group/description`. Each row is then the `IntegrationGroups` link row, which is what must be deleted on unlink, so `confirmDelete` works unchanged — the same way the "Notificação" tables are bound to `notifications` and unlinked with the same helper. The cells read `group/description` and `group/iasUserGroup`, and row navigation reads `group/ID`, mirroring `onLinkedIntegrationPress` in `GroupDetail.controller.js`.

Alternative considered: keep `/Groups` and resolve the link IDs at unlink time (a second query per selected group, or an extra `$expand`, plus a hand-written delete loop that bypasses `confirmDelete`). Rejected: more code, a second request, and a row-is-a-group table whose selection means "delete this link" is exactly the ambiguity to avoid.

A consequence of the rebinding is that the manual `filter(...)` + `resume()` of `accessGroupsTable` in `_onRouteMatched` disappears: a relative binding resolves when the view's element binding is set, as `fieldsTable` already does.

### Count the group's users in `updateFinished`, not with a binding path

With the rebinding, the users column sits two levels deep (`group/userGroups`). The existing "Notificação" groups table has the same shape and solves it in `onNotificationGroupsUpdateFinished`, which reads the expanded rows and fills a `view>/userCounts/<rowId>` map. The same handler shape is used here rather than betting on a `group/userGroups/$count` path, which nothing in the app exercises.

### Reuse the existing `link` update group for the creation

`onLinkDialogConfirm` creates one `IntegrationGroups` row per selected group through `bindList("/IntegrationGroups", …, { $$updateGroupId: "link" })` and a single `submitBatch("link")`, then reports failure with `_lastErrorMessage()` and `resetChanges("link")` — identical to `GroupDetail` and to the notification linking. One batch means the server sees the whole selection as one changeset, and the 409 on a duplicate (possible if someone linked the same group meanwhile) rolls the whole confirmation back rather than leaving half of it applied.

### Let the refresh cascade through the element binding

After linking or unlinking, `refreshTable("accessGroupsTable")` is enough: for a relative binding, `BaseController.refreshTable` refreshes the parent element binding, which also re-reads the "Notificação" tables, so a recipient removed by the server's cascade disappears without an explicit second refresh. The header's "Grupos" counter reads `view>/counts/accessGroupsTable`, which `onTableUpdateFinished` sets, so it follows automatically.

### Replace the hint, keep the texts in pt-BR

`manageLinksHint` and `noAccessGroupsHint` ("…na tela de Grupos de Acesso") no longer describe the screen and are replaced: the toolbar gets `link`/`unlink` (already translated) and the empty state invites "Vincular". The new keys follow the naming already in `i18n.properties` (`linkAccessGroupsTitle`, `noGroupsToLink`, `accessGroupsLinked_one/_other`, `unlinkAccessGroupsText_one/_other`, `unlinkAccessGroupsTextInfo`, `accessGroupsUnlinked_one/_other`), with the `_one`/`_other` plurals that `getCountText` expects.

## Risks / Trade-offs

- **Searching the section also changes the header's "Grupos" counter**, because that counter mirrors the table's count → Accepted: the "Campos" counter already behaves this way for the payload fields search, so the page stays internally consistent.
- **`refreshTable` on a relative binding refreshes the whole element binding, which fails if there are unsaved edits elsewhere on the page** (the Reprocessamento form edits the same entity in the deferred `dialog` group) → Pre-existing for the notification linking on this page and not made worse here; the realistic sequence (edit the form, leave it unsaved, go link a group) is rare and surfaces as an error message, not as lost data.
- **A group can be linked from two places** (this section and the group detail page), so two administrators can race → The service already answers the duplicate with 409 and the batch is rolled back, after which the refreshed dialog no longer offers the group.
- **Unlinking silently removes notification recipients** → Mitigated by the confirmation text, which states it; the cascade itself is already specified in `cockpit/link-integrity`.

## Migration Plan

None. No schema or service change, so the deployment is the regular UI5 build and MTA deploy; rollback is the previous archive.
