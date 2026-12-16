using {log.monitor.db as db} from '../db/schema.cds';

service LogMonitorIntegration @(requires: ['system-user']) {
    // Not @insertonly: the sender finalises an execution with a PATCH of the status,
    // which srv/integration-service.js restricts to that one element.
    // "payload" is the ingestion contract, not a column any more: virtual puts it back into
    // $metadata and into req.data, and the handler expands it into Payloads rows.
    entity IntegrationLogs as projection on db.IntegrationLogs {
        *,
        virtual null as payload : LargeString @Core.Computed: false
    };

    // A further batch of the same execution: one request becomes n records, which only an
    // "on CREATE" handler can write, so the entity stays @insertonly and the request answers 204
    // instead of inventing a single-entity representation for n rows.
    @insertonly
    entity Payloads        as projection on db.Payloads {
        *,
        virtual null as payload : LargeString @Core.Computed: false
    };
}
