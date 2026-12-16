# Spec Delta

## MODIFIED Requirements

### Requirement: Payload rendered with the configured labels

The e-mail SHALL present the log's payload records as readable name/value pairs, covering every record the log holds at the moment it is notified — every batch, in the order the records were sent. A payload key that is configured as an `IntegrationField` of that integration SHALL be shown with that field's label; any other key SHALL be shown with the key itself. Every record SHALL be presented as its own block. When the log holds no payload record, the e-mail SHALL still be sent, stating that no payload is available.

#### Scenario: Labels applied

- **WHEN** the log's only record is `{"employeeId":"999","costCenter":"001"}` and `employeeId` is configured with label "Matrícula"
- **THEN** the e-mail shows "Matrícula: 999" and "costCenter: 001"

#### Scenario: Array payload

- **WHEN** the log holds 3 payload records
- **THEN** the e-mail presents them as 3 separate blocks, in the order they were sent

#### Scenario: Records of several batches

- **WHEN** a log is created with 2 records, 2 more are appended in a second batch, and the log is then finalised
- **THEN** the e-mail shows all 4 records, the appended ones after the first two

#### Scenario: Invalid payload

- **WHEN** an external system posts a payload that is not valid JSON
- **THEN** the ingestion rejects it, so no notification can carry raw payload content

#### Scenario: No payload

- **WHEN** the log holds no payload record
- **THEN** the e-mail is sent and states that the execution carries no payload
