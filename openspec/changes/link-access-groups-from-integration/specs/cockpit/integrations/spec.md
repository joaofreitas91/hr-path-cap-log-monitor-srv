# Spec Delta

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Groups with access (read-only)
**Reason**: The section is no longer read-only; linking and unlinking groups in place replaces it, covered by the three requirements added in this delta.
**Migration**: None. The same links are still maintained from the group detail page ("Integrações" section of Grupos de Acesso), which is unchanged.
