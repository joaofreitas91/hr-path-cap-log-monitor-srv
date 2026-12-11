# Tasks

Manual verification runs against `cds watch` with `npm run watch-log.monitor.cockpit`, signed in as `john.doe@dummy.com`, with at least three groups, one of them already linked to the integration under test and also listed as a notification recipient of it. Reference data is created with the REST Client files of `srv/http/cockpit-service/` in their numbered order.

## 1. Rebind the section to the link rows

- [ ] 1.1 Bind `accessGroupsTable` in `app/log.monitor.cockpit/webapp/view/IntegrationDetail.view.xml` to the page entity's `integrationGroups`, with `$count`, `$expand: group($select=ID,description,iasUserGroup;$expand=userGroups($select=ID))` and the sorter on `group/description`, and read the cells from `group/…`; verify the tab lists the same groups as before, in the same order, with the IAS group shown in monospace
- [ ] 1.2 Remove the manual `filter(...)` / `resume()` of the groups binding from `_onRouteMatched` in `app/log.monitor.cockpit/webapp/controller/IntegrationDetail.controller.js`; verify the section still fills when the page is opened from the list, when the browser is reloaded on the detail URL, and when a second integration is opened from Grupos de Acesso without reloading
- [ ] 1.3 Fill the users column from the expanded rows in an `updateFinished` handler, as `onNotificationGroupsUpdateFinished` does; verify a group with 2 users reads 2 and a group with none reads 0
- [ ] 1.4 Point the row navigation at `group/ID`; verify pressing a row opens that group's detail page and the breadcrumb returns to the integration

## 2. Toolbar, search and selection

- [ ] 2.1 Put the table in `MultiSelect` with `selectionChange=".onTableSelectionChange"`, and replace the `manageLinksHint` text with a search field plus the "Vincular" (Emphasized, `sap-icon://chain-link`) and "Desvincular" (Transparent, `sap-icon://broken-link`) buttons, the latter bound to `view>/selected/accessGroupsTable`; verify "Desvincular" is disabled with nothing selected and enabled as soon as a row is checked
- [ ] 2.2 Wire the search to `searchTable("accessGroupsTable", ["group/description", "group/iasUserGroup"], …)`; verify a query matching one linked group leaves only that row and the counters in the title and in the header's "Grupos" follow it, and that clearing the field restores every row
- [ ] 2.3 Replace `noAccessGroupsHint` with an empty state inviting "Vincular", and show the "no results" illustration while a search is active, as the fields table does; verify both states on an integration with no linked group and on a search that matches nothing

## 3. Linking

- [ ] 3.1 Add `app/log.monitor.cockpit/webapp/fragment/LinkAccessGroupsDialog.fragment.xml` — a suspended `TableSelectDialog` over `/Groups` with the Descrição and Grupo IAS columns, modelled on `LinkNotificationGroupsDialog.fragment.xml`; verify it opens with the groups listed and the dialog's own search field visible
- [ ] 3.2 Filter the dialog with `integrationGroups/all(link: link/integration_ID ne <integrationId>)`, refreshing on every open; verify a group already linked is not offered, and that after linking and reopening the dialog it is gone without reloading the page
- [ ] 3.3 Implement the dialog search over `group` description and IAS group combined with that filter; verify a query returns only unlinked matches and that clearing it restores the full list
- [ ] 3.4 Create one `IntegrationGroups` row per selected context in the deferred `link` group and submit one batch, reporting the count with `getCountText`; verify linking 2 groups shows "2 grupos vinculados", both appear in the section, and the header's "Grupos" count increases by 2 without reopening the page
- [ ] 3.5 Verify confirming with nothing selected creates nothing, and that a rejected batch (link the same group from a second browser tab first, to provoke the 409 `LINK_ALREADY_EXISTS`) shows the server message and leaves the section unchanged
- [ ] 3.6 Verify the new access takes effect: sign in to the report app as a user of a group just linked and confirm that integration's logs are now visible

## 4. Unlinking

- [ ] 4.1 Implement "Desvincular" with `confirmDelete` over the selected link rows, with the confirmation text naming the integration and stating that only the link is removed and that the group stops being notified; verify the dialog shows the right count for 1 and for 2 selected rows and that cancelling removes nothing
- [ ] 4.2 Verify confirming removes only the links: the groups still exist in Grupos de Acesso, the integration is gone from the unlinked group's "Integrações" section, and the section counter and the header's "Grupos" count decrease
- [ ] 4.3 Verify the cascade reaches the page: unlink a group that is a notification recipient and confirm it disappears from both "Grupos com acesso" and the "Notificação" tab without reloading, while the other recipients of that integration stay
- [ ] 4.4 Verify the report side: a user whose only access came through the unlinked group no longer sees that integration's logs

## 5. Texts and end-to-end

- [ ] 5.1 Add the pt-BR keys to `app/log.monitor.cockpit/webapp/i18n/i18n.properties` (dialog title, empty states, linked/unlinked toasts with `_one`/`_other`, unlink confirmation and its info line) and remove `manageLinksHint` and the obsolete `noAccessGroupsHint` wording; verify no `[key]` placeholder appears in the section, the dialog or any message
- [ ] 5.2 Walk the whole section once on an integration with no groups: link 2, search, unlink 1, reopen the page, and verify the state matches what the service returns for `GET /odata/v4/log-monitor-cockpit/IntegrationGroups?$filter=integration_ID eq <id>`
- [ ] 5.3 Run `npm run build` and verify the cockpit app builds with the new fragment included and no missing-dependency warning
