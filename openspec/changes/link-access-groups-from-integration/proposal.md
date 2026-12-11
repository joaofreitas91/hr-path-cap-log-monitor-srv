# Proposal

## Why

The "Grupos com acesso" section of the integration detail page is read-only: it lists the groups that can see the integration's logs and points the administrator to another screen ("Gerencie os vínculos na tela de Grupos de Acesso"). Granting or revoking access to an integration therefore means leaving the integration, opening Grupos de Acesso, finding the right group and linking the integration from the other side — once per group. Every other relationship of the page (payload fields, notified users, notified groups) is maintained in place, and the service already supports the link from either side, so the detour is a gap in the cockpit rather than a technical limitation.

## What Changes

- The "Grupos com acesso" section becomes a managed list, following the same link pattern already used by the group detail page and by the "Notificação" section: multi-selection, a search field, a "Vincular" action and a "Desvincular" action enabled only with a selection.
- "Vincular" opens a searchable multi-selection dialog offering only the groups that do not yet have access to the integration, and creates one `IntegrationGroups` row per selected group.
- "Desvincular" asks for confirmation and removes only the selected links; neither the group nor the integration is deleted.
- The confirmation states that groups losing access also stop being notified about the integration, which is what the service already does when an `IntegrationGroups` row is deleted.
- The hint "Gerencie os vínculos na tela de Grupos de Acesso" and the matching empty-state text are replaced by the toolbar actions and by an empty state that invites linking.
- No service, data model or authorization change: `LogMonitorCockpit` already exposes `IntegrationGroups`, already rejects a duplicate integration–group pair with 409, and already deletes the notification recipients that referenced a removed link.

Assumptions recorded here rather than asked, because the cockpit already answers them the same way everywhere else: the section gains a search field (every other list in the cockpit has one), and pressing a row still navigates to the group detail page alongside the new multi-selection.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cockpit/integrations`: the "Groups with access (read-only)" requirement is replaced by a requirement that the section links and unlinks access groups in place.

## Impact

- `app/log.monitor.cockpit/webapp/view/IntegrationDetail.view.xml` — the "Grupos com acesso" table gains multi-selection, a search field and the two toolbar actions, and is re-bound to the integration's own `integrationGroups` association so the rows are the link rows.
- `app/log.monitor.cockpit/webapp/controller/IntegrationDetail.controller.js` — link/unlink/search handlers; the manual filtering of the groups table in `_onRouteMatched` is no longer needed.
- `app/log.monitor.cockpit/webapp/fragment/LinkAccessGroupsDialog.fragment.xml` — new dialog listing the groups without access.
- `app/log.monitor.cockpit/webapp/i18n/i18n.properties` — new pt-BR texts; the "manage links elsewhere" hint is removed.
- No change to `srv/`, `db/` or `xs-security.json`.
