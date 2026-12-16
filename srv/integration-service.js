import cds from '@sap/cds';
import { resolveRecipients } from './lib/notification-recipients.js';
import { render } from './lib/notification-email.js';
import { mailer, sender } from './lib/mailer.js';
import { parseRecords, toRows } from './lib/payload-records.js';

const LOG = cds.log('notifications');

// An execution that is still sending batches stays RUNNING; the other values end it
const FINAL_STATUS = ['SUCCESS', 'WARNING', 'ERROR'];

// The sender creates, appends and finalises: the only element it may change afterwards is the status
const UPDATABLE = ['ID', 'status'];

export default function () {
    const { IntegrationLogs, Payloads } = this.entities;
    const db = cds.entities('log.monitor.db');

    // @assert.target cannot do this here: CAP skips the check because Integrations is not
    // exposed in this service, so the foreign key is verified explicitly.
    this.before('CREATE', IntegrationLogs, async req => {
        const sIntegrationID = req.data.integration_ID ?? req.data.integration?.ID;
        if (!sIntegrationID) return;

        if (!await cds.run(SELECT.one.from(db.Integrations).columns('ID').where({ ID: sIntegrationID }))) {
            req.reject(400, 'INTEGRATION_NOT_FOUND');
        }
    });

    // "payload" is the ingestion contract but no column: it is expanded into the log's own records
    // here, so CAP writes the log and its records in one transaction as a deep insert and a
    // rejected payload leaves nothing behind.
    this.before('CREATE', IntegrationLogs, req => {
        let aRecords;
        try {
            aRecords = parseRecords(req.data.payload);
        } catch (oError) {
            return req.reject(400, oError.code);
        }

        delete req.data.payload;
        if (aRecords.length > 0) req.data.payloads = toRows(aRecords);
    });

    // A further batch of an execution already logged: its records are appended after the ones the
    // log holds, and the log itself is left untouched. Written on the db entity, since inserting
    // through the service entity would re-enter this handler.
    this.on('CREATE', Payloads, async req => {
        const sLogID = req.data.integrationLog_ID ?? req.data.integrationLog?.ID;
        const oLog = sLogID && await cds.run(
            SELECT.one.from(db.IntegrationLogs).columns('ID').where({ ID: sLogID })
        );
        if (!oLog) return req.reject(400, 'LOG_NOT_FOUND');

        let aRecords;
        try {
            aRecords = parseRecords(req.data.payload);
        } catch (oError) {
            return req.reject(400, oError.code);
        }
        if (aRecords.length === 0) return;

        // Continues the log's own numbering; two concurrent batches may read the same value,
        // which only affects the display order within those two batches
        const oLast = await cds.run(SELECT.one.from(db.Payloads)
            .columns('sequence').where({ integrationLog_ID: sLogID }).orderBy({ sequence: 'desc' }));

        await cds.run(INSERT.into(db.Payloads).entries(
            toRows(aRecords, oLast?.sequence ?? 0).map(oRow => ({ ...oRow, integrationLog_ID: sLogID }))
        ));
    });

    // The execution is finalised by a PATCH of its status: the entity is updatable for that alone,
    // so every other element is rejected and the ingestion API stays "create, append, finalise".
    this.before('UPDATE', IntegrationLogs, async req => {
        if (Object.keys(req.data).some(sElement => !UPDATABLE.includes(sElement))) {
            return req.reject(400, 'ONLY_STATUS_UPDATABLE');
        }
        if (!FINAL_STATUS.includes(req.data.status)) return;

        // Reading the stored status here is what makes "at most one e-mail per log" enforceable:
        // only the step out of RUNNING notifies, so a later correction of the status does not.
        const sLogID = logIdOf(req);
        const oStored = await cds.run(
            SELECT.one.from(db.IntegrationLogs).columns('ID', 'status').where({ ID: sLogID })
        );
        if (oStored?.status === 'RUNNING') req.isFinalising = true;
    });

    const notifyLog = async sLogID => {
        const oLog = await cds.run(
            SELECT.one.from(db.IntegrationLogs)
                .columns('ID', 'executedAt', 'status', 'integration_ID').where({ ID: sLogID })
        );
        if (!oLog) return;

        const aRecipients = await resolveRecipients(oLog.integration_ID, oLog.status);
        if (aRecipients.length === 0) return;

        const oTransporter = mailer();
        if (!oTransporter) {
            LOG.info(`Notification for log ${oLog.ID} skipped, SMTP is not configured. Recipients:`, aRecipients.map(oRecipient => oRecipient.email).join(', '));
            return;
        }

        const oIntegration = await cds.run(
            SELECT.one.from(db.Integrations).columns('ID', 'description', 'source', 'target').where({ ID: oLog.integration_ID })
        );
        const aFields = await cds.run(
            SELECT.from(db.IntegrationFields).columns('fieldName', 'label').where({ integration_ID: oLog.integration_ID })
        );
        // Every batch the log holds, in the order the records were sent
        const aRecords = await cds.run(SELECT.from(db.Payloads)
            .columns('content').where({ integrationLog_ID: sLogID }).orderBy({ sequence: 'asc' }, { createdAt: 'asc' }));

        const { subject, html, text } = render({
            log: oLog,
            integration: oIntegration,
            fields: aFields,
            records: aRecords.map(oRow => JSON.parse(oRow.content))
        });

        // One message per recipient, so recipients never see each other and one rejected address cannot suppress the rest
        const aResults = await Promise.allSettled(aRecipients.map(oRecipient => oTransporter.sendMail({
            from: sender(),
            to: { name: oRecipient.name, address: oRecipient.email },
            subject,
            html,
            text
        })));

        aResults.forEach((oResult, iIndex) => {
            if (oResult.status === 'rejected') {
                LOG.error(`Could not notify ${aRecipients[iIndex].email} about log ${oLog.ID}:`, oResult.reason?.message ?? oResult.reason);
            }
        });
        LOG.info(`Log ${oLog.ID} notified ${aResults.filter(oResult => oResult.status === 'fulfilled').length} of ${aRecipients.length} recipients`);
    };

    // The notification work is registered on the request outcome, so it starts only once the log and its
    // records are committed and can neither roll the request back nor change its response.
    const notifyWhenCommitted = (req, sLogID) => req.on('succeeded', () =>
        notifyLog(sLogID).catch(oError => LOG.error(`Could not notify about log ${sLogID}:`, oError)));

    // A log created with a final status notifies at creation, as before; one created as RUNNING
    // notifies when it is finalised.
    this.after('CREATE', IntegrationLogs, (result, req) => {
        if (!FINAL_STATUS.includes(req.data.status)) return;
        notifyWhenCommitted(req, req.data.ID ?? [].concat(result ?? [])[0]?.ID);
    });

    this.after('UPDATE', IntegrationLogs, (result, req) => {
        if (req.isFinalising) notifyWhenCommitted(req, logIdOf(req));
    });
}

// The key of a single-entity request is in the URL, not necessarily in the body
const logIdOf = req => {
    if (req.data.ID) return req.data.ID;
    const vKey = req.params?.[req.params.length - 1];
    return typeof vKey === 'object' ? vKey?.ID : vKey;
};
