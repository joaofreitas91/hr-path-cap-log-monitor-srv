# Spec Delta

## MODIFIED Requirements

### Requirement: Detail header
The detail column SHALL show the integration description as its title, the status with the same translated text, semantic state and icon used in the list, and the execution attributes (origem, destino, data/hora de execução) as label-over-value pairs. Closing the detail SHALL return to the list, both on screen and in the URL: the layout SHALL become a single full-width column and the address SHALL no longer name the closed log.

#### Scenario: Header of an error log
- **WHEN** the log of integration "Contratações" (`SF → SAP`) executed on 26/09/2026 14:03:12 with status `ERROR` is opened
- **THEN** the header shows "Contratações", "Erro" with the error color and icon, and the attributes SF, SAP and 26/09/2026 14:03:12

#### Scenario: Close the detail
- **WHEN** the viewer closes the detail column
- **THEN** the list returns to a single full-width column and the URL hash no longer names the log

## ADDED Requirements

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
