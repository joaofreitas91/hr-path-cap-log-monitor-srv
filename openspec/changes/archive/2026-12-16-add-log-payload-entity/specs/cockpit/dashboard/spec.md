# Spec Delta

## MODIFIED Requirements

### Requirement: Payload detail dialog

Each row of the error table SHALL have a "Detalhe" button in its last column that opens a dialog with the integration, execution date/time, status and the log's payload records pretty-printed as read-only JSON — every record the log holds, in the order they were sent, covering every batch — with actions to copy the payload and to close the dialog. A log with no payload record SHALL open the dialog reporting that it holds none.

#### Scenario: Show payload

- **WHEN** the administrator presses "Detalhe" on a row whose log holds the single payload record `{"employeeId":"42"}`
- **THEN** a dialog shows the payload formatted over multiple indented lines, and the page behind it is unchanged

#### Scenario: Array payload

- **WHEN** the log holds several payload records, appended in more than one batch
- **THEN** all of them are shown formatted, in the order they were sent

#### Scenario: Non-JSON payload

- **WHEN** an external system posts a payload that is not valid JSON
- **THEN** the ingestion rejects it, so no log whose dialog would hold raw text reaches the error table

#### Scenario: Log without payload

- **WHEN** the log holds no payload record
- **THEN** the dialog opens and reports that the execution carries no payload
