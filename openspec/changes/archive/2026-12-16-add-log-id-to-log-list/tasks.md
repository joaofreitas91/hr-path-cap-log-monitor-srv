# Tasks

Manual verification runs against `cds watch` with `npm run watch-log.monitor.report`, signed in as `john.doe@dummy.com`.

## 1. Log id in the list

- [x] 1.1 Add a log id column and its cell to the table of `app/log.monitor.report/webapp/view/Report.view.xml`, using the existing `logId` text, the `lmcMonospace` class, a width sized for a UUID and `demandPopin` with `minScreenWidth="Desktop"`
- [x] 1.2 Verify the id shown in a row is the one the detail shows as "ID do log" for that same log
- [x] 1.3 Verify the integration, date/time and status columns keep their space, and that narrowing the window moves the id into the row's popin instead of dropping it
- [x] 1.4 Verify the spreadsheet export is unchanged, with its five columns
- [x] 1.5 Run `npm run build` and verify the report app builds
