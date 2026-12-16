# Proposal

## Why

The log id is what identifies an execution to whoever ingested it — it is the value the external system holds, the one the detail header shows and the one in the address of a shared link. The list does not show it, so matching a log to an id means opening the rows one by one.

## What Changes

- **The log list shows the log id** as a column of its own, in the same monospaced style the detail uses for it. It gets a column rather than a second line of the existing `ObjectIdentifier`, whose second line already carries `origem → destino`, and it is the column that folds into the row's popin on narrower screens, so the integration, date/time and status keep their space.
- Not changed: the spreadsheet export of the list, which keeps its five columns, and the filters, which already reach a single log through the payload fields.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report/log-list`: the row gains the log id.

## Impact

- `app/log.monitor.report/webapp/view/Report.view.xml` — one column and one cell.
- No controller, text (the `logId` key already exists), CSS, backend, data model, authorization or deployment change.
