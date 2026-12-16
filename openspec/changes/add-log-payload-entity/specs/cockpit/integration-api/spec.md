# Spec Delta

## ADDED Requirements

### Requirement: The batch lifecycle is documented

The reference SHALL show the external system how to log an execution that sends its data in more than one batch: that the log is created with `status` `"RUNNING"` carrying the first batch, that each further batch is posted against the payload endpoint of `LogMonitorIntegration` referencing the log's ID, and that the execution is closed by updating the log's `status` to `SUCCESS`, `WARNING` or `ERROR`. It SHALL state that the notification e-mail is sent when the log reaches that final status, and that only the status may be changed afterwards. The payload endpoint's service-relative path SHALL be shown the same way as the log endpoint's — obtained from the backend, with no host.

#### Scenario: Batch calls shown

- **WHEN** the administrator opens the reference of an integration
- **THEN** it shows the three calls — create the log as `RUNNING`, append a batch, finalise the status — each with the path it is sent to

#### Scenario: Notification moment stated

- **WHEN** the administrator reads when the recipients are notified
- **THEN** it states that the e-mail is sent when the log reaches `SUCCESS`, `WARNING` or `ERROR`, not while it is `RUNNING`

#### Scenario: Single-batch execution

- **WHEN** an integration sends everything in one request
- **THEN** the reference makes clear that creating the log already carrying its final status is enough, and that it notifies at creation

## MODIFIED Requirements

### Requirement: Sample request built from the integration

The "Exemplo" tab SHALL show a sample log request for the displayed integration containing `integration_ID` with that integration's real UUID, a fixed example `executedAt` timestamp in ISO 8601 UTC, `status` `"RUNNING"`, and `payload` holding an array with one object carrying one key per payload field configured for the integration (`fieldName`), each with an empty string value. The sample SHALL be displayed with the payload expanded as an indented array so it can be read.

#### Scenario: Fields appear in the sample

- **WHEN** the integration has the payload fields `employeeId` and `costCenter`
- **THEN** the sample's payload holds one object with exactly those two keys, each with an empty string value, and `integration_ID` holds the integration's UUID

#### Scenario: Integration without payload fields

- **WHEN** the integration has no payload fields configured
- **THEN** the sample still shows `integration_ID`, `executedAt` and `status`, with an empty object in the payload array and a note that any keys may be sent

#### Scenario: Sample reflects a field added in the same session

- **WHEN** the administrator adds a payload field and then opens "Integration API"
- **THEN** the new field appears in the sample payload

### Requirement: Copying the sample yields a valid request body

The "Exemplo" tab SHALL offer a button that copies the sample to the clipboard as a request body the ingestion endpoint accepts: valid JSON in which `payload` is a JSON **string** holding the array, not a nested array. The copied text SHALL therefore differ from the expanded form shown on screen, and posting it unchanged to the endpoint SHALL be accepted.

#### Scenario: Copy produces an accepted body

- **WHEN** the administrator presses the copy button of the sample and posts the copied text to the ingestion endpoint as the system user
- **THEN** the request is accepted and a log is created for that integration with one payload record

#### Scenario: Copy failure is reported

- **WHEN** the clipboard is not available
- **THEN** a message states that copying failed and the sample remains visible for manual selection

### Requirement: Schema tab documents the contract

The "Schema" tab SHALL document each field of the log request: whether it is required, its type, and its accepted values. It SHALL cover exactly the fields an external system sends — `integration_ID`, `executedAt`, `status` and `payload` — and SHALL NOT document the log's own `ID`, which the service generates. It SHALL state that `status` accepts exactly `RUNNING`, `SUCCESS`, `ERROR` and `WARNING`; that `executedAt` is an ISO 8601 timestamp; that `integration_ID` is the UUID of an existing integration; and that `payload` is a JSON string holding an array of objects with any keys, that a single object is accepted as one record, and that each object becomes one payload record of the log. It SHALL state that content that is not JSON, or JSON that is not an object or an array of objects, is rejected. It SHALL also document the fields of an appended batch — the log's ID and the payload — and make clear that the integration's configured payload fields are the keys the Log Monitor can filter and sort on, not a restriction on what may be sent.

#### Scenario: Status values documented

- **WHEN** the administrator opens the "Schema" tab
- **THEN** the four accepted `status` values are listed

#### Scenario: Payload flexibility documented

- **WHEN** the administrator reads the `payload` entry in the "Schema" tab
- **THEN** it states that the payload is sent as a JSON string holding an array of objects with arbitrary keys, that one object alone is accepted as a single record, that each object becomes one record of the log, and that anything else is rejected

#### Scenario: Batch fields documented

- **WHEN** the administrator reads the entry for appending a batch
- **THEN** it documents the log ID it references and the payload it carries, in the same form as the log request's payload
