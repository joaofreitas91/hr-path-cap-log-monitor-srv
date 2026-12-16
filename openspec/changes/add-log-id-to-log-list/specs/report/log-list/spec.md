# Spec Delta

## MODIFIED Requirements

### Requirement: Log list as a table
The report SHALL present the filtered logs as a table with one row per log, showing the integration (description with `origem → destino` beneath it), the log id, the execution date/time and the status. The log id SHALL be shown as the technical value it is, in the same monospaced style the detail uses, and SHALL be the first column to give way on narrow screens, moving into the row's popin instead of being dropped. The table SHALL load more rows on demand instead of all at once, and its column headers and header toolbar SHALL stay visible while the rows scroll.

#### Scenario: Row content
- **WHEN** a log of integration "Contratações" (`SF → SAP`) executed on 26/09/2026 14:03:12 with status `ERROR` is listed
- **THEN** its row shows "Contratações", "SF → SAP", the log id, the date/time formatted as dd/MM/yyyy HH:mm:ss and the status "Erro"

#### Scenario: The id identifies the log that is opened
- **WHEN** the viewer presses the row showing the id `A1B2`
- **THEN** the detail opens on that same log and shows `A1B2` as its "ID do log"

#### Scenario: Narrow screen
- **WHEN** the list is shown on a screen too narrow for every column
- **THEN** the log id is still reachable in the row's popin

#### Scenario: Load more
- **WHEN** the filters match more logs than the page size
- **THEN** only the first page is shown and the remaining logs are loaded when the viewer requests more
