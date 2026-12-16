# cockpit/integrations Specification

## Purpose

Lets administrators maintain integrations and the payload fields (IntegrationFields) that drive the Log Monitor's dynamic filters and columns, reusing the cockpit's standard list pattern.

## Requirements

### Requirement: Integrations list
The Integrações screen SHALL follow the same list pattern as the Usuários screen (title with counter "Integrações (N)", search field, multi-selection table, "Adicionar"/"Excluir" toolbar actions, per-row "Editar" opening the same create/edit dialog). Columns SHALL be ID, Descrição, Origem (source), Destino (target), number of fields, number of groups, last modified date and "Editar". The ID SHALL be the first column and SHALL show the integration's UUID in monospace, the same presentation already used for technical identifiers elsewhere in the cockpit. Search SHALL match description, source or target.

#### Scenario: Search by source
- **WHEN** the administrator searches for "successfactors"
- **THEN** integrations whose description, source or target contain it are listed and the counter updates

#### Scenario: ID is visible in the list
- **WHEN** the administrator opens the Integrações screen
- **THEN** the first column of each row shows the integration's UUID, so it can be read or selected without opening the detail page

### Requirement: Integration dialog
The create/edit dialog SHALL have fields Descrição, Origem and Destino, all required, with the same validation and cancel behavior as the user dialog.

#### Scenario: Create integration
- **WHEN** the administrator fills the three fields and presses "Salvar"
- **THEN** the integration is created and appears in the list

### Requirement: Integration delete warns about cascade
Deleting integrations SHALL require a confirmation that explicitly states that the integrations' logs and payload fields will also be deleted, including the total number of logs that will be removed.

#### Scenario: Confirmation shows log count
- **WHEN** the administrator selects two integrations with 100 and 20 logs and presses "Excluir"
- **THEN** the confirmation states that 120 logs will be deleted

#### Scenario: Delete integration
- **WHEN** the administrator confirms deletion of an integration that has logs
- **THEN** the integration, its logs, its fields and its group links are deleted

### Requirement: Navigate to integration detail
Pressing an integration row (outside the "Editar" button and selection checkbox) SHALL open the integration detail page, which shows the description as title, source → target, the integration's ID in monospace and created/modified dates, and offers "Editar" using the same dialog and "Integration API" opening the API reference. The page SHALL present its content in four sections, in this order: "Campos do payload", "Grupos com acesso", "Reprocessamento" and "Notificação".

#### Scenario: Open detail
- **WHEN** the administrator presses the row of "S/4HANA → Salesforce"
- **THEN** its detail page opens

#### Scenario: ID is visible in the detail header
- **WHEN** the integration detail page is open
- **THEN** the header shows the integration's UUID alongside source, target and dates

#### Scenario: Sections available
- **WHEN** the integration detail page is open
- **THEN** the sections "Campos do payload", "Grupos com acesso", "Reprocessamento" and "Notificação" can each be reached from the page

#### Scenario: Reprocessamento sits before Notificação
- **WHEN** the administrator moves through the sections in order
- **THEN** "Reprocessamento" comes after "Grupos com acesso" and before "Notificação"

### Requirement: Payload fields maintenance
The integration detail page SHALL list the integration's payload fields using the same list pattern (title with counter, search, multi-select, "Adicionar"/"Excluir", per-row "Editar", one shared dialog). Columns SHALL be Nome técnico (`fieldName`), Rótulo (`label`), Descrição and Filtrável. The dialog SHALL have Nome técnico (required), Rótulo (required), Descrição (optional) and a switch Filtrável (default off). A payload field SHALL NOT carry a sortability flag: whether the report can sort by a field is not configurable per field. New fields SHALL belong to the integration being displayed.

#### Scenario: Add a filterable field
- **WHEN** the administrator adds field `employeeId` with label "Matrícula" and Filtrável on
- **THEN** the field is listed in the detail page and the Log Monitor report offers a "Matrícula" filter for that integration

#### Scenario: Missing label
- **WHEN** the administrator saves a field without Rótulo
- **THEN** saving is blocked and Rótulo is marked as required

#### Scenario: Delete fields
- **WHEN** the administrator selects two fields and confirms "Excluir"
- **THEN** only those fields are deleted and the integration remains

#### Scenario: No sortability switch
- **WHEN** the administrator opens the payload field dialog
- **THEN** Filtrável is the only switch offered, and the fields table has no Ordenável column

### Requirement: Manage groups with access
The "Grupos com acesso" section of the integration detail page SHALL let the administrator grant and revoke access to the integration in place, following the cockpit's link pattern: a title with the current counter, a search field, multi-selection, a "Vincular" action and a "Desvincular" action enabled only when at least one row is selected. Columns SHALL be Descrição, Grupo IAS and the group's number of users. Searching SHALL match description or IAS group. Pressing a row SHALL still open that group's detail page. The section SHALL NOT direct the administrator to another screen to maintain these links.

#### Scenario: Section offers the actions
- **WHEN** the administrator opens the "Grupos com acesso" tab of an integration linked to 1 group
- **THEN** the title reads "Grupos com acesso (1)", the group is listed with its IAS group and number of users, and "Vincular" and "Desvincular" are offered

#### Scenario: Desvincular needs a selection
- **WHEN** no row is selected
- **THEN** "Desvincular" is disabled

#### Scenario: Search the linked groups
- **WHEN** the administrator types "hr" in the section's search field
- **THEN** only linked groups whose description or IAS group contains "hr" are listed and the counter updates

#### Scenario: Open a group from the section
- **WHEN** the administrator presses the row of "HR Team"
- **THEN** the detail page of that group opens

#### Scenario: Empty section
- **WHEN** the integration has no groups with access
- **THEN** the section shows an empty state inviting the administrator to use "Vincular", and not a hint pointing at the Grupos de Acesso screen

### Requirement: Link groups from the integration
"Vincular" SHALL open a searchable multi-selection dialog listing only the groups that do not yet have access to the integration, showing Descrição and Grupo IAS. Confirming SHALL grant access to every selected group and SHALL report how many groups were linked. The counter of the section and the integration header's group count SHALL reflect the new links without reopening the page. If a link cannot be created, an error message SHALL be shown and no link of that confirmation SHALL remain.

#### Scenario: Link two groups
- **WHEN** the administrator presses "Vincular", selects 2 groups and confirms
- **THEN** both groups are listed in the section, the section counter and the header's group count increase by 2, and the users of those groups can see the integration's logs in the Log Monitor

#### Scenario: Groups with access are not offered
- **WHEN** the link dialog opens for an integration already linked to "HR Team"
- **THEN** "HR Team" is not offered and the other groups are

#### Scenario: Search in the dialog
- **WHEN** the administrator types "folha" in the dialog's search field
- **THEN** only groups without access whose description or IAS group contains "folha" are offered

#### Scenario: No group left to link
- **WHEN** the link dialog opens for an integration that is already linked to every group
- **THEN** the dialog states that there is no group to link

#### Scenario: Confirming without a selection
- **WHEN** the administrator confirms the dialog with nothing selected
- **THEN** no link is created and the section is unchanged

### Requirement: Unlink groups from the integration
"Desvincular" SHALL ask for confirmation stating how many groups will lose access to the integration, that neither the group nor the integration is deleted, and that a group losing access also stops being notified about the integration. On confirmation it SHALL remove only the selected links, report how many groups were unlinked, and leave the section, the header's group count and the "Notificação" section consistent with the removal.

#### Scenario: Unlink a group
- **WHEN** the administrator selects "HR Team", presses "Desvincular" and confirms
- **THEN** only the link is removed, "HR Team" still exists in Grupos de Acesso, the integration is no longer listed on that group's detail page, and its users no longer see the integration's logs in the Log Monitor

#### Scenario: Unlinking a notified group
- **WHEN** the administrator unlinks a group that is a notification recipient of the integration
- **THEN** the confirmation warns that the group stops being notified, and after confirming the group is listed neither under "Grupos com acesso" nor under "Notificação"

#### Scenario: Cancel
- **WHEN** the administrator cancels the confirmation
- **THEN** no link is removed and the selection is kept
