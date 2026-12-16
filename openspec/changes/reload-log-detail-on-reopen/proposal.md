# Proposal

## Why

A log opened in the detail column keeps showing the records it held when it was first opened: closing the column only collapses the layout, leaving the hash on `log/<id>`, so pressing the same row again changes no hash, matches no route and reloads nothing. A log that received further batches in the meantime still shows the old ones, and only a reload of the whole app brings them up.

## What Changes

- **Closing the detail navigates back to the list route** instead of only setting the layout to one column, so the hash follows what is on screen and reopening a log — the same one included — matches the route again and reloads its header, its records and its payload block.
- **The layout comes with the route**, declared in the routing configuration instead of being set by the controller that triggers the navigation. This also repairs the direct link, which `report/log-list` already requires: a log opened straight from its address was loaded into a mid column the layout never expanded, so the page came up showing only the list.
- Not changed: how the records are read, which already fetches them fresh on every route match; the layout a log opens in, which stays the two-column one; and the log list, which keeps its own "Atualizar" action.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report/log-detail`: closing the detail returns to the list route, and reopening a log shows the records it holds at that moment.

## Impact

- `app/log.monitor.report/webapp/controller/Detail.controller.js` — `onCloseColumn` navigates to `RouteMaster`.
- `app/log.monitor.report/webapp/manifest.json` — each route declares its layout.
- `app/log.monitor.report/webapp/controller/Report.controller.js` — the press handler no longer sets the layout itself.
- No view, text, CSS, backend, data model, authorization or deployment change.
