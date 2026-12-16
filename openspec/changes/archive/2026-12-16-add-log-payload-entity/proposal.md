# Proposal

## Why

An execution that sends or receives its data in several batches cannot be logged as one execution: `IntegrationLogs.payload` is a single JSON string written once at creation, so the sender either buffers every batch until the end or creates one log per batch, which is not what ran. The same string is also the reason every consumer — `matchingLogIds`, the report's field table, the cockpit's payload dialog, the notification e-mail — parses and normalises "one object or an array of objects" on its own, each with its own fallback for content that is not JSON at all.

## What Changes

- **BREAKING** `IntegrationLogs.payload` is removed from the data model. The payload becomes a child entity: one row per record, holding that record as a JSON object string. Logs created before this change keep no payload; there is no migration.
- **BREAKING** The payload is always a collection of records. A payload arriving as a single object is stored as one record; content that is not JSON, or JSON that is not an object, is rejected with HTTP 400 instead of being stored verbatim. No consumer renders raw non-JSON payload any more.
- The log ingestion service accepts the batch exactly as it does today — `payload` as a JSON string in the log request — but as an input-only field the handler expands into records.
- Further batches of the same execution are posted against the payload entity, referencing the log, and are appended to the records already stored.
- **BREAKING** The notification e-mail is no longer triggered by the creation of the log but by its finalisation: the sender keeps the log `RUNNING` while batches are being sent and finalises it with a `PATCH` of `status`, which is when exactly one e-mail goes out, describing every record of every batch. A log created directly with a final status still notifies at creation, as today.
- The ingestion service accepts `PATCH` of a log's `status` and nothing else; the cockpit administrator keeps full CRUD.
- The reprocessing configuration, the access rules and the report's filters keep working exactly as they do today — only where the records are read from changes.

## Capabilities

### New Capabilities
- `integration/log-payloads`: how an execution's payload records are ingested — the payload array of the log request, the batches appended afterwards, the one-record-per-row storage with its order, the validation and its rejections, and the removal of the records with their log or integration.

### Modified Capabilities
- `integration/log-notifications`: "a created log notifies the matching recipients" becomes "a log that leaves `RUNNING` for a final status notifies them", at most once per log; notifying still never affects ingestion, now including the `PATCH` response.
- `integration/notification-email`: the payload section is rendered from the log's payload records — every batch, in order — and the "payload is not valid JSON" case disappears, since stored records are always objects.
- `report/log-detail`: the custom fields table and the payload block are built from the log's payload records instead of a payload string; the payload is always a collection, and the non-JSON payload case disappears.
- `cockpit/dashboard`: the payload dialog of the latest errors shows the log's payload records, including those appended after creation.
- `cockpit/integration-api`: the sample request and the "Schema" tab document the array payload, the endpoint that appends a batch and the `RUNNING` → final status lifecycle that triggers the notification.

## Impact

- `db/schema.cds` — new `Payloads` entity with its own `@restrict`; `IntegrationLogs` loses `payload`, gains the composition, and `system-user` gains `UPDATE`.
- `srv/integration-service.cds` / `srv/integration-service.js` — `IntegrationLogs` stops being `@insertonly` so it accepts the finalising `PATCH`; the new `Payloads` entity set; handlers for expanding a batch into records, guarding the `PATCH` and triggering the notification on finalisation.
- `srv/lib/payload-records.js` (new) and `srv/lib/notification-email.js` — parsing/validation in one place; the e-mail renders records instead of a string.
- `srv/report-service.cds` / `srv/report-service.js` — `Payloads` exposed read-only; `matchingLogIds` matches over the records.
- `srv/cockpit-service.cds` — `Payloads` exposed for the administrator.
- `app/log.monitor.report` (`controller/Detail.controller.js`, `i18n`) and `app/log.monitor.cockpit` (`controller/Dashboard.controller.js`, `controller/IntegrationDetail.controller.js`, `fragment/IntegrationApiDialog.fragment.xml`, `i18n`) — read the records; two payload-type texts become obsolete.
- `_i18n/messages.properties` — new rejection messages; `srv/http/integration-service/` and `srv/http/cockpit-service/7 - integration-logs.http` — the batch lifecycle and the rejection cases.
- External systems posting logs are affected only if they rely on a non-JSON or scalar payload being accepted, or on the notification arriving at creation while they still have batches to send.
