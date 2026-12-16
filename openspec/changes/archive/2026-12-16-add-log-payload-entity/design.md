# Design

## Context

See `proposal.md` — Why. What shapes the approach here:

- `IntegrationLogs.payload` is a `LargeString` on the db entity, so the restriction and the column are inherited by all three services. The payload's keys are dynamic per integration (`IntegrationFields`), which is why a record cannot be modelled as entity properties and has to stay a JSON string somewhere.
- `LogMonitorIntegration` exposes `IntegrationLogs` as `@insertonly`, which is why its POST answers 204 and why `srv/integration-service.js` reads the log from `req.data` instead of the handler result.
- Authorization lives on the db entities (`@restrict`), never on the services, and the services are plain projections so the rules apply everywhere.
- The report cannot filter the payload in OData, hence `matchingLogIds`, which today loads every log of an integration and matches in JS.
- There is no automated test suite: verification is `cds watch` plus the REST Client files in `srv/http/`.

## Goals / Non-Goals

**Goals:**

- One ingestion request keeps carrying a whole batch, in the shape external systems already send (`payload` as a JSON string).
- Records of every batch are read uniformly and in a stable order by all four consumers (report detail, cockpit dashboard, notification e-mail, `matchingLogIds`).
- Access to a record is derived from access to its log, with no second rule to keep in sync by hand.
- No consumer keeps a fallback for payload content that is not a JSON object.

**Non-Goals:**

- Server-side filtering of payload keys in OData (no key/value table); `matchingLogIds` stays the filter mechanism.
- Migrating the payload of logs created before this change.
- Changing how the reprocessing selection is built or sent.
- Limiting how many records one batch may carry.

## Decisions

### A child entity holding one JSON object per row

`Payloads { integrationLog, sequence, content }`, with `content` holding one record as a JSON object string, and `IntegrationLogs.payloads` as a `Composition`.

- *Why a composition*: deletion cascades for free — log → records, and integration → logs → records — so `srv/cockpit-service.js` needs no new cleanup (it only deletes the non-composition link rows, which a service-level DELETE would 404 on).
- *Why not a key/value table (EAV)*: it would make the payload filterable in OData and retire `matchingLogIds`, but it multiplies the rows written per execution and rewrites the report detail, the dashboard and the e-mail end to end. Rejected as disproportionate for the problem in the proposal.
- *Why keep the record as a string*: the keys are per integration and arbitrary; typed properties are not possible.
- *Why `sequence`*: all rows written by one request share the same `createdAt` (CAP stamps one timestamp per request), so without an explicit order the records of a batch have no deterministic order. The server fills it, continuing from the highest value the log already has; consumers order by `sequence`.

`Payloads` carries its own `@restrict`, mirroring `IntegrationLogs`: `system-user` CREATE, `report-viewer` READ through `integrationLog.integration.integrationGroups.group.userGroups.user.email = $user`, `administrator` everything. The `report-viewer` rule deliberately has no `not exists` fallback, exactly like the logs rule — an integration with no group is visible, its logs and now its records are not.

### `payload` stays the ingestion contract, as a virtual input element

The column is gone, so `payload` would no longer exist in `$metadata` and OData would reject the property. The ingestion service's projections therefore declare `virtual null as payload : LargeString`: it puts `payload` back in the metadata and in `req.data`, is never persisted, and the handler expands it.

- *Why not make the sender post the composition* (`payloads: [{ content: "…" }]`): it is a native deep insert with no virtual element, but it changes the contract every external system already implements, escapes each record twice in the body and pushes `sequence` onto the client. Rejected for the ingestion path; nothing prevents an administrator from using it through the cockpit service.
- *Why not an action* (`appendPayloads(log, payload)`): a second shape to document for something that is a plain create. The one place an action would help — making the one-request-becomes-n-rows explicit — is already visible in the handler.
- The expansion itself is still a deep insert: `before CREATE IntegrationLogs` parses `payload`, deletes it from `req.data` and sets `req.data.payloads`, so CAP writes the log and its records in one transaction and a rejected payload leaves nothing behind.
- For a batch, one POST has to become n rows, which a `before` handler cannot do — `on CREATE Payloads` inserts them itself. `Payloads` stays `@insertonly` in this service so the request answers 204 and no single-entity representation has to be invented for n rows.

### Finalisation by PATCH of `status`

`IntegrationLogs` loses `@insertonly` in the ingestion service so it accepts `PATCH`; its db `@restrict` gains `UPDATE` for `system-user`, and READ stays ungranted, so the sender still cannot read logs back. A `before UPDATE` handler rejects any element other than `status` with `ONLY_STATUS_UPDATABLE`, which keeps the ingestion API to "create, append, finalise" even though the entity itself is now updatable.

Verified consequence: the log POST keeps answering 204 with the new log's `location`, because READ stays ungranted for `system-user` and CAP therefore returns no representation. The notification work no longer depends on reading the log from `req.data` either way.

### Notification on leaving `RUNNING`

One helper registered on `req.on('succeeded')`, as today, reached from two events:

- `after CREATE` when the status is already final — today's behaviour.
- `after UPDATE` when `before UPDATE` found the stored status to be `RUNNING` and the new one final. Reading the previous status in the `before` handler is what makes "at most one e-mail per log" enforceable, and it costs one `SELECT` on a request that is already writing.

`notifyLog` now takes the log's ID and reads the log and its records from `cds.db` after the commit, instead of taking them from `req.data`: on the PATCH path `req.data` holds only the status, and the e-mail must describe every batch, not the first one. Failures stay caught and logged with the log ID, so neither path can fail or delay ingestion.

### Consumers read records, not a string

- `matchingLogIds` keeps its signature and its semantics (a log matches when one of its records matches all given fields) and queries `Payloads` filtered by `integrationLog.integration_ID`, parsing `content` per row.
- The report detail and the cockpit dashboard read the log's own `payloads` association with a list binding — the same pattern and 1000-row cap already used for `IntegrationFields` — and feed the existing row-building, filtering, sorting and export untouched.
- `notification-email.js` receives the parsed records instead of the string; its `raw` branch and the "payload type" texts for object/plain text disappear.

## Risks / Trade-offs

- **A virtual element might not survive CAP's input processing into `req.data`** → verified first, before any UI work, with a log line in the CREATE handlers; if it does not, the fallback is the native deep insert contract described above (the plan's rejected alternative), which changes only the ingestion request shape, not the model.
- **Removing `@insertonly` from the log entity could require a READ grant to return the created representation** → same first verification step; if it does, the grant is not widened — the entity goes back to `@insertonly` and the status update becomes a bound action instead.
- **Two concurrent batches read the same `max(sequence)`** → duplicate sequence numbers, which only affects display order within those two batches; consumers order by `sequence, createdAt`. Locking is not worth it for an ordering hint.
- **A log can be created with hundreds of records and the detail loads them all** → same as today, where the whole payload arrived in one string; the table still caps the *visible* rows at 15 and the read is capped at 1000 records, as the fields binding is.
- **Records can still be appended after a log was finalised** → accepted and specified: they are stored and send no e-mail. Rejecting them would make a late batch lose data instead.
- **Senders that rely on a non-JSON payload being stored, or on the e-mail arriving at creation while batches are still coming, break** → both are breaking changes called out in the proposal; the Integration API dialog documents the new lifecycle for administrators to pass on.

## Migration Plan

1. Deploy the service and the HDI changes; the `payload` column disappears with the model, and existing logs simply have no records (no data migration, per the proposal).
2. External systems keep working unchanged as long as they post a final status in the log request; they adopt `RUNNING` + batches + `PATCH` when they want batching.
3. Rollback is the previous version of the service: the `Payloads` table is additive and the dropped column is empty of anything the apps still read.
