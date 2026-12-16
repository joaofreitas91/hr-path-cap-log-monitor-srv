# Tasks

Manual verification runs against `cds watch` (SQLite, mocked auth), with the REST Client files of `srv/http/` in their numbered order for reference data, `npx maildev` for the notification tasks, and the users `integration` (system-user), `alice@dummy.com` (report-viewer) and `john.doe@dummy.com` (report-viewer + administrator). `cds deploy --to sqlite` recreates `db.sqlite` after the model changes; there is no data migration.

## 1. Data model and access

- [ ] 1.1 Add the `Payloads` entity to `db/schema.cds` (`integrationLog` association, `sequence`, `content`) with its `@restrict` mirroring `IntegrationLogs` (`system-user` CREATE, `report-viewer` READ through `integrationLog.integration.integrationGroups.group.userGroups.user.email = $user`, `administrator` `*`); verify `cds deploy --to sqlite` recreates the database with the new table
- [ ] 1.2 In `IntegrationLogs`, remove `payload`, add the `payloads` composition and extend the `system-user` grant to `['CREATE', 'UPDATE']`; verify `cds watch` starts with no model error and `$metadata` of the three services no longer offers `payload` on the log entity
- [ ] 1.3 Expose `Payloads` in `srv/cockpit-service.cds` (full projection) and in `srv/report-service.cds` (`@readonly`); verify `GET /odata/v4/log-monitor-cockpit/Payloads` answers for `john.doe@dummy.com` and is rejected for `alice@dummy.com`, and that the report's projection is readable but not writable

## 2. Ingesting a batch with the log

- [ ] 2.1 Add `virtual null as payload : LargeString` to the `IntegrationLogs` projection of `srv/integration-service.cds` and log `req.data.payload` in the existing `before CREATE` handler; **verify first, before any other work,** that the value posted as `payload` reaches `req.data`, and that the POST still succeeds now that `@insertonly` is removed from that entity (see design.md — Risks: the fallback is the native deep-insert contract)
- [ ] 2.2 Add `srv/lib/payload-records.js` with `parseRecords` (object → one record, array → n records, empty/absent → none, tagged errors for invalid JSON and non-object content) and `toRows(records, startSequence)`; verify by posting one object, an array of 2, `[]`, no payload, `"abc"` and `[{},5]` and checking the records created or the 400 returned for each
- [ ] 2.3 Expand the payload in `before CREATE IntegrationLogs` (parse, `delete req.data.payload`, set `req.data.payloads`), keeping the existing `INTEGRATION_NOT_FOUND` check; verify a log posted with 2 records creates 1 log and 2 rows with `sequence` 1 and 2, read through `GET /odata/v4/log-monitor-cockpit/Payloads?$filter=integrationLog_ID eq <id>&$orderby=sequence`
- [ ] 2.4 Add `PAYLOAD_INVALID_JSON` and `PAYLOAD_NOT_OBJECTS` to `_i18n/messages.properties` in pt-BR; verify a rejected payload returns the pt-BR text and that no log and no record exist afterwards

## 3. Appending further batches

- [ ] 3.1 Expose `Payloads` as `@insertonly` with `virtual null as payload : LargeString` in `srv/integration-service.cds` and implement `on CREATE Payloads`: reject an unknown log with 400 `LOG_NOT_FOUND` (new pt-BR message), read the log's highest `sequence` and insert the parsed records after it; verify appending 2 records to a log that holds 2 leaves 4 rows with `sequence` 1..4 and answers 204
- [ ] 3.2 Verify the batch leaves the log itself untouched (status and `executedAt` unchanged after appending) and that a batch of a single object creates one row
- [ ] 3.3 Verify access: `alice@dummy.com` cannot post a batch, can read the records of a log of an integration reachable through her groups, and reads none for a log she may not see
- [ ] 3.4 Add the batch requests to `srv/http/integration-service/integration-logs.http` (append a batch, unknown log, invalid JSON, scalar payload); verify each request answers as the file documents

## 4. Finalising the execution

- [ ] 4.1 Add `before UPDATE IntegrationLogs` in `srv/integration-service.js` rejecting any element other than `status` with 400 `ONLY_STATUS_UPDATABLE` (new pt-BR message); verify `PATCH { "status": "SUCCESS" }` succeeds while `PATCH` carrying `executedAt` or `integration_ID` is rejected and changes nothing
- [ ] 4.2 In the same handler, read the stored status and flag the request when it is `RUNNING` and the new status is final; verify with a log line that the flag is set for `RUNNING → ERROR` and not for `ERROR → SUCCESS` nor for `SUCCESS → SUCCESS`
- [ ] 4.3 Rework the notification trigger: one helper registered on `req.on('succeeded')` from `after CREATE` (status already final) and from `after UPDATE` (flagged request), with `notifyLog` taking the log's ID and reading the log plus its records from `cds.db` ordered by `sequence`; verify with maildev that a `RUNNING` log sends nothing, `PATCH status=ERROR` sends exactly one e-mail per recipient, a later `PATCH status=SUCCESS` sends none, and a log created directly as `SUCCESS` still notifies
- [ ] 4.4 Verify notifying still cannot affect ingestion: stop maildev, finalise a log, and confirm the `PATCH` succeeds, the status is stored and the failure is written to the server log with the log's ID
- [ ] 4.5 Add the lifecycle to `srv/http/integration-service/integration-logs.http` (create as `RUNNING`, append, finalise, plus the rejected `PATCH`) and move the 24-record sample of `srv/http/cockpit-service/7 - integration-logs.http` here as one array payload; verify the file runs top to bottom against a clean database

## 5. Notification e-mail content

- [ ] 5.1 Change `srv/lib/notification-email.js` to render the records passed in (`render({ log, integration, fields, records })`), dropping the `JSON.parse` and the raw/non-JSON branch and keeping the empty-payload text; verify the e-mail of a log with 2 batches shows all 4 records as separate blocks in order, with the `IntegrationFields` labels applied, and that a log with no record is still sent stating it carries no payload
- [ ] 5.2 Verify the plain-text alternative lists the same records and that payload values are still HTML-escaped (post a record holding `<b>x</b>` and read the e-mail source)

## 6. Report service and report app

- [ ] 6.1 Rewrite `matchingLogIds` in `srv/report-service.js` to read `Payloads` filtered by `integrationLog.integration_ID` and return the distinct log IDs whose record matches every given field; verify the report list still finds a log by a payload value, that the match is case-insensitive and partial, and that `alice@dummy.com` gets no ID for a log she may not see
- [ ] 6.2 In `app/log.monitor.report/webapp/controller/Detail.controller.js`, replace `requestProperty("payload")` with a list binding over the log's `payloads` (sorted by `sequence`, `requestContexts(0, 1000)`) parsed into records, and feed `_buildFieldsTable` and `_describePayload` with them; verify the detail shows one row per record across batches, the payload block reports the record count, and a log with no record shows the empty state
- [ ] 6.3 Remove the obsolete `payloadObject` and `payloadText` keys from `app/log.monitor.report/webapp/i18n/i18n.properties`; verify no `[key]` placeholder appears in the payload block for a log with 1, with several and with no records
- [ ] 6.4 Verify the untouched features still work on a log with records from two batches: search, "Filtros", column sorting, the 15-row cap with 40 records, "Exportar", and "Reprocessar" on an integration with reprocessing enabled

## 7. Cockpit app

- [ ] 7.1 In `app/log.monitor.cockpit/webapp/controller/Dashboard.controller.js`, read the log's records for the payload dialog and drop the two obsolete i18n keys from `app/log.monitor.cockpit/webapp/i18n/i18n.properties`; verify "Detalhe" shows every record of a log with two batches, formatted, and reports an execution with no payload
- [ ] 7.2 Update the Integration API reference (`controller/IntegrationDetail.controller.js`, `fragment/IntegrationApiDialog.fragment.xml`, i18n): sample with `status: "RUNNING"` and `payload` as an array holding one object of the integration's fields, the batch call and the finalising `PATCH` with the payload endpoint's path, and a "Schema" tab stating the array contract, the rejections, the batch fields and when the notification is sent; verify the dialog shows the three calls and that copying the sample and posting it unchanged as `integration` creates a log with one record
- [ ] 7.3 Rewrite `srv/http/cockpit-service/7 - integration-logs.http` for the administrator side (create a log, add records with `content` on `/Payloads`, read them back, delete the log); verify the records are gone after deleting the log, and that deleting the integration removes its logs and records as well

## 8. End-to-end

- [ ] 8.1 Walk one execution end to end with a clean database: create it as `RUNNING` with 2 records as `integration`, append 3 more, check the detail as `alice@dummy.com`, finalise as `ERROR`, confirm the single e-mail in maildev lists all 5 records, and confirm the dashboard's "Detalhe" shows the same 5
- [ ] 8.2 Run `npm run build` and verify both apps build with no missing-dependency warning
