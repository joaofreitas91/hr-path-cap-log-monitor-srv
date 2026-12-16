# Tasks

Manual verification runs against `cds watch` with `npm run watch-log.monitor.report`, signed in as `john.doe@dummy.com`. New batches are appended to an open log with the `POST .../Payloads` request of `srv/http/integration-service/integration-logs.http`.

## 1. Reload a reopened log

- [x] 1.1 Make `onCloseColumn` of `app/log.monitor.report/webapp/controller/Detail.controller.js` navigate to `RouteMaster` when the detail column is closed
- [x] 1.2 Verify closing the detail leaves the address with no `log/<id>` hash and the list full width
- [x] 1.3 Verify the reported case: open a log, close it, append a batch to it, press its row again and confirm the fields table, its counter and the payload block show the appended records
- [x] 1.4 Verify a log finalised from `RUNNING` to `ERROR` while closed shows "Erro" when opened again
- [x] 1.5 Verify opening log A, then log B, then A again still works, and that the browser's back button after a close reopens the log
- [x] 1.6 Verify a direct link to `#/log/<id>` still opens that log beside the list
- [x] 1.7 Run `npm run build` and verify the report app builds
- [x] 1.8 Declare the layout of each route in `app/log.monitor.report/webapp/manifest.json` — `OneColumn` for `RouteMaster`, `TwoColumnsMidExpanded` for `RouteDetail` — and drop the `setLayout` calls from `onCloseColumn` and from `onIntegrationPress` of `app/log.monitor.report/webapp/controller/Report.controller.js`, with the `_getFCL` helper they left unused there
- [x] 1.9 Verify the layout still follows every path: pressing a row opens the two columns, closing returns to one, and the browser's back and forward land on the right one
