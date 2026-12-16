# Spec Delta

## MODIFIED Requirements

### Requirement: Custom fields table

The detail SHALL show the payload fields declared for the log's integration in a table, one column per declared field, over the log's payload records: one row per record, covering every batch of that log, in the order the records were sent. A field missing from a record SHALL leave its cell empty rather than failing. The table SHALL show at most 15 rows at a time: beyond that the remaining rows SHALL be reached by scrolling inside the table, with the column headers staying visible, and the page itself SHALL NOT grow with the number of rows. No row SHALL be dropped — the cap is on the visible height only, and the row counter SHALL keep reporting every row matching the current filters. With 15 rows or fewer the table SHALL shrink to its content and show no scroll area.

#### Scenario: Object payload

- **WHEN** the integration declares the fields `employeeId` and `name`, and the log holds the single payload record `{"employeeId":"42","name":"Ana"}`
- **THEN** the table shows one row with 42 and Ana

#### Scenario: Array payload

- **WHEN** the log holds 3 payload records
- **THEN** the table shows 3 rows, one per record

#### Scenario: Records of several batches

- **WHEN** the log was created with 2 records and 2 more were appended to it afterwards
- **THEN** the table shows 4 rows, the appended ones after the first two

#### Scenario: Field absent from the payload

- **WHEN** the integration declares `costCenter` but a record has no such key
- **THEN** the `costCenter` cell of that row is empty and the other cells are still shown

#### Scenario: Integration without declared fields

- **WHEN** the log's integration declares no payload field
- **THEN** an illustrated empty state is shown in place of the field rows

#### Scenario: Payload longer than the cap

- **WHEN** the log holds 40 payload records
- **THEN** 15 rows are visible, the other 25 are reached by scrolling inside the table with the headers still visible, and the counter reports 40

#### Scenario: Payload shorter than the cap

- **WHEN** the log holds 3 payload records
- **THEN** the table is as tall as its 3 rows and offers no scroll area

### Requirement: Payload block

The detail SHALL show the log's payload records as read-only, pretty-printed JSON in a monospaced block — the records as a collection, in the order they were sent, covering every batch — together with an indication of how many records the log holds, or that it holds none.

#### Scenario: Object payload

- **WHEN** the log holds the single payload record `{"employeeId":"42"}`
- **THEN** the block shows the collection indented over multiple lines and reports one record

#### Scenario: Array payload

- **WHEN** the log holds 3 payload records
- **THEN** the block shows the 3 records, in the order they were sent, and reports that there are 3

#### Scenario: Non-JSON payload

- **WHEN** an external system posts a payload that is not valid JSON
- **THEN** the ingestion rejects it, so no log whose payload block would hold raw text can be opened

#### Scenario: Empty payload

- **WHEN** the log holds no payload record
- **THEN** the block is empty and the type is reported as empty

### Requirement: Sort the custom fields table

The custom fields table SHALL let the viewer order its rows by any field declared for the log's integration; sortability SHALL NOT be configurable per field. Sorting SHALL use the table's own sorting: every column SHALL declare the field it sorts by, so the table offers ascending and descending order for it and shows the sort indicator on the sorted column. Sorting one column SHALL replace the previous order. Sorting SHALL happen over the rows produced from the payload records, leaving the payload block itself unchanged, and a log SHALL open with its rows in the order its records were sent.

#### Scenario: Sort an array payload

- **WHEN** the log holds 10 payload records and the viewer sorts the `employeeId` column ascending
- **THEN** the 10 rows are ordered by `employeeId` ascending and that column shows the ascending indicator

#### Scenario: Reverse the direction

- **WHEN** the viewer then sorts the same column descending
- **THEN** the rows are ordered by `employeeId` descending and the indicator follows

#### Scenario: Sorting composes with the field filters

- **WHEN** the table is filtered down to a handful of rows and the viewer sorts a column
- **THEN** the filtered rows are shown in the sorted order, and changing a filter afterwards keeps that order

#### Scenario: Sorting does not touch the payload block

- **WHEN** the viewer sorts the table of a log holding several records
- **THEN** the raw payload block still shows the records in the order they were sent

#### Scenario: Single-row payload

- **WHEN** the log holds one payload record and the viewer sorts a column
- **THEN** the one row stays shown and nothing fails

#### Scenario: A newly opened log

- **WHEN** the viewer opens another log
- **THEN** its rows are in the order of its own records, with no column sorted

### Requirement: Export the custom fields

The custom fields table SHALL offer an "Exportar" action that produces a spreadsheet file with one column per field declared for the log's integration, using each field's label as the column header, and the rows exactly as displayed — same rows, same order. A field missing from a record SHALL leave its cell empty, as it does on screen. When the integration declares no field the action SHALL be unavailable.

#### Scenario: Export an array payload

- **WHEN** the integration declares `employeeId` ("Matrícula") and `name` ("Nome"), the log holds 10 payload records and the viewer presses "Exportar"
- **THEN** a spreadsheet file with the headers "Matrícula" and "Nome" and 10 rows is downloaded

#### Scenario: Export a single-object payload

- **WHEN** the log holds one payload record
- **THEN** the file holds one row

#### Scenario: Field absent from the payload

- **WHEN** a declared field has no key in a record
- **THEN** its column is present in the file and its cell is empty

#### Scenario: Integration without declared fields

- **WHEN** the log's integration declares no payload field
- **THEN** the "Exportar" action is unavailable and no file is produced
