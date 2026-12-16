# report/log-detail Specification

## Purpose

Shows everything recorded for a single integration log — execution data, the payload fields declared for its integration, and the raw payload — so a viewer can investigate one execution.

## Requirements

### Requirement: Detail header
The detail column SHALL show the integration description as its title, the status with the same translated text, semantic state and icon used in the list, and the execution attributes (origem, destino, data/hora de execução) as label-over-value pairs. Closing the detail SHALL return to the list, both on screen and in the URL: the layout SHALL become a single full-width column and the address SHALL no longer name the closed log.

#### Scenario: Header of an error log
- **WHEN** the log of integration "Contratações" (`SF → SAP`) executed on 26/09/2026 14:03:12 with status `ERROR` is opened
- **THEN** the header shows "Contratações", "Erro" with the error color and icon, and the attributes SF, SAP and 26/09/2026 14:03:12

#### Scenario: Close the detail
- **WHEN** the viewer closes the detail column
- **THEN** the list returns to a single full-width column and the URL hash no longer names the log

### Requirement: A reopened log shows its current records
Opening a log SHALL show the payload records it holds at that moment, in the custom fields table as well as in the payload block, whatever was displayed before. A log that received further batches since it was last opened SHALL therefore show them as soon as it is opened again, with no reload of the app.

#### Scenario: Reopen a log that received a batch
- **WHEN** the viewer opens a log with 3 records, closes the detail, 4 more records are appended to that log and the viewer presses its row again
- **THEN** the table and the payload block show the 7 records, and the counters report 7

#### Scenario: Another log in between
- **WHEN** the viewer opens log A, opens log B from the list and goes back to log A
- **THEN** log A is shown with the records it holds at that moment

#### Scenario: The status of a reopened log
- **WHEN** a log opened while `RUNNING` is finalised as `ERROR` and the viewer opens it again
- **THEN** the header shows "Erro"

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

### Requirement: Copy the payload
The payload block SHALL offer a "Copiar" action that puts the displayed payload text on the clipboard and confirms it to the viewer; if the copy cannot be performed, the viewer SHALL be told it failed.

#### Scenario: Copy succeeds
- **WHEN** the viewer presses "Copiar"
- **THEN** the payload text as displayed is on the clipboard and a confirmation message is shown

#### Scenario: Copy is not available
- **WHEN** the browser refuses the clipboard access
- **THEN** a message states that the payload could not be copied, and the detail stays open

### Requirement: Filter the custom fields table
The custom fields table SHALL offer a search field that keeps the rows in which any declared field contains the typed text, matching partial content and ignoring case. It SHALL also offer a "Filtros" action opening a `ViewSettingsDialog` restricted to filtering, with one filter page per field declared for the integration listing the values the rows of the current log actually hold. The values selected within a field SHALL be combined with OR, and the fields SHALL be combined with each other and with the search field with AND, so that a row is kept only when it satisfies all of them. The action SHALL show how many values are selected and the dialog SHALL offer resetting them all at once; cancelling the dialog SHALL leave the applied selection unchanged. The table title SHALL show the number of rows currently displayed. Opening another log SHALL reset the search and the selection, and rebuild the filter pages from the new payload. Filtering SHALL NOT change the raw payload block, which keeps showing the whole payload.

#### Scenario: Search across the fields
- **WHEN** the payload is an array of 20 objects and the viewer types "rejeitado" in the search field
- **THEN** only the rows in which some declared field contains "rejeitado" are listed and the counter shows how many

#### Scenario: Search ignores case and matches partially
- **WHEN** the viewer types "ANA" and a row holds the value "Mariana"
- **THEN** that row is kept

#### Scenario: Filter by one field
- **WHEN** the viewer opens "Filtros", selects `42` on the `employeeId` page and confirms
- **THEN** only the rows whose `employeeId` is 42 are listed and the action shows that one value is selected

#### Scenario: Several values of one field
- **WHEN** the viewer selects `42` and `43` on the `employeeId` page and confirms
- **THEN** the rows of either employee are listed

#### Scenario: Criteria are combined
- **WHEN** the viewer has typed "rejeitado" in the search field and selected `42` on the `employeeId` page
- **THEN** only the rows satisfying both are listed

#### Scenario: Reset the selection
- **WHEN** the viewer presses the dialog's reset action and confirms
- **THEN** no value is selected any more, the action no longer shows a count and the rows kept are the ones the search field alone allows

#### Scenario: Cancel the dialog
- **WHEN** the viewer changes the selection and closes the dialog with "Cancelar"
- **THEN** the table keeps the selection that was applied before the dialog was opened

#### Scenario: No row matches
- **WHEN** the applied criteria match no row
- **THEN** an illustrated message states that no row matches the filters and invites adjusting them, distinct from the message shown when the integration declares no field

#### Scenario: The payload block is untouched
- **WHEN** the table is filtered down to one row
- **THEN** the raw payload block still shows the whole payload

#### Scenario: Another log resets the filters
- **WHEN** the viewer opens a different log from the list
- **THEN** the search field is empty, no value is selected, every row of the new payload is listed and the filter pages offer the values of that payload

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
