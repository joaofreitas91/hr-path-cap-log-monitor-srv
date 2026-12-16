# Spec Delta

## Purpose

Defines how the payload of an integration execution is ingested and stored — one record per row instead of one string per log — so that an execution sending its data in several batches is logged as a single execution, and every consumer reads the same predictable structure.

## ADDED Requirements

### Requirement: Payload records of an execution

An integration log SHALL own a list of payload records. Each record SHALL hold exactly one payload object and SHALL keep the position it was sent in, counted across every batch of that log, so that each consumer reads the records of an execution in the order the sending system produced them. A log SHALL be valid with no record at all. Reading a log's payload records SHALL require the same access as reading the log itself: a `report-viewer` SHALL read the records of a log reachable through a group with access to its integration and no other; an `administrator` SHALL read every record.

#### Scenario: Records keep the order they were sent in

- **WHEN** a log is created with two records and two more are appended afterwards
- **THEN** the log holds four records, read in the order the two requests sent them

#### Scenario: Execution without payload

- **WHEN** a log is created with no payload
- **THEN** the log is stored and holds no payload record

#### Scenario: Viewer without access

- **WHEN** a user with only the `report-viewer` role requests the payload records of a log whose integration is not reachable through any of their groups
- **THEN** no record of that log is returned

#### Scenario: Viewer with access

- **WHEN** a `report-viewer` requests the payload records of a log of an integration reachable through one of their groups
- **THEN** every record of that log is returned

### Requirement: The log request carries the first batch

The log creation request of `LogMonitorIntegration` SHALL accept the execution's payload as a JSON string, as it does today, and SHALL store one record per object it holds: an array of n objects SHALL produce n records, a single object SHALL produce one record, and an absent payload or an empty array SHALL produce none. The log and its records SHALL be stored together: if the payload is rejected, no log SHALL be created, and if the log cannot be created, no record SHALL remain.

#### Scenario: Batch of two records

- **WHEN** a log is created with a payload holding an array of 2 objects
- **THEN** one log is created with 2 payload records

#### Scenario: Single object

- **WHEN** a log is created with a payload holding one object
- **THEN** one log is created with 1 payload record

#### Scenario: Empty array

- **WHEN** a log is created with a payload holding an empty array
- **THEN** the log is created and holds no payload record

#### Scenario: Nothing is half stored

- **WHEN** a log is created with a payload that is rejected
- **THEN** no log and no payload record exist afterwards

### Requirement: Further batches are appended to the log

An external system SHALL be able to append more payload records to a log it has already created, by posting a batch against the payload entity of `LogMonitorIntegration` referencing that log. The batch SHALL be accepted in the same form as the payload of the log request — an array of objects or a single object — and its records SHALL be appended after the records the log already holds, without changing the log itself. A batch referencing a log that does not exist SHALL be rejected with HTTP 400 and SHALL store nothing. Only the `system-user` role SHALL be able to append records; a `report-viewer` SHALL NOT.

#### Scenario: Second batch

- **WHEN** a batch of 3 objects is appended to a log that already holds 2 records
- **THEN** the log holds 5 records, the 3 new ones after the 2 existing ones, and its status and execution timestamp are unchanged

#### Scenario: Unknown log

- **WHEN** a batch references a log ID that does not exist
- **THEN** the request is rejected with HTTP 400, a message states that the log was not found, and no record is stored

#### Scenario: Batch after the execution was finalised

- **WHEN** a batch is appended to a log whose status is already final
- **THEN** the records are stored and no notification e-mail is sent

#### Scenario: Report viewer cannot append

- **WHEN** a user with only the `report-viewer` role posts a batch
- **THEN** the request is rejected and no record is stored

### Requirement: Only payload objects are stored

A payload SHALL be rejected with HTTP 400, storing nothing, when it is not valid JSON, when it is a value that is not an object or an array (a number, a string, a boolean), or when it is an array holding any element that is not an object. The rejection SHALL state in pt-BR what is wrong with the payload. This SHALL apply equally to the payload of the log request and to an appended batch, so that a stored record is always a JSON object.

#### Scenario: Payload that is not JSON

- **WHEN** a log is created with a payload that is not valid JSON
- **THEN** the request is rejected with HTTP 400 and no log is created

#### Scenario: Scalar payload

- **WHEN** a batch is posted with a payload holding the string `"abc"`
- **THEN** the request is rejected with HTTP 400 and no record is stored

#### Scenario: Array with a non-object element

- **WHEN** a payload holds an array whose second element is a number
- **THEN** the request is rejected with HTTP 400 and none of the array's objects is stored

### Requirement: The sending system drives the execution status

While an execution is still sending batches, its log SHALL be kept with status `RUNNING` by the sending system, and the system SHALL be able to finalise it afterwards by updating that log's status to `SUCCESS`, `WARNING` or `ERROR` through `LogMonitorIntegration`. A caller holding only the `system-user` role SHALL be able to change nothing but the status: a request carrying any other field of the log SHALL be rejected with HTTP 400 and SHALL change nothing. An `administrator` SHALL keep full maintenance of logs through `LogMonitorCockpit`.

#### Scenario: Finalising the execution

- **WHEN** the sending system updates the status of its `RUNNING` log to `ERROR`
- **THEN** the log's status is `ERROR` and its records are unchanged

#### Scenario: Another field in the same request

- **WHEN** the sending system tries to update the log's execution timestamp, alone or together with the status
- **THEN** the request is rejected with HTTP 400, a message states that only the status may be changed, and the log keeps its previous status and timestamp

#### Scenario: The ingestion role cannot read or delete logs

- **WHEN** a caller holding only the `system-user` role requests or deletes an existing log
- **THEN** the request is rejected

### Requirement: Records are removed with their log

Deleting an integration log SHALL delete its payload records, and deleting an integration SHALL delete its logs together with their records, leaving no record of a log that no longer exists.

#### Scenario: Delete a log

- **WHEN** an administrator deletes a log holding 4 payload records
- **THEN** the log and its 4 records are gone

#### Scenario: Delete an integration

- **WHEN** an administrator deletes an integration with logs that hold payload records
- **THEN** its logs and all of their payload records are gone
