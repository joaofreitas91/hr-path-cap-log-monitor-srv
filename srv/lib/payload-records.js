// The payload of an execution arrives as a JSON string holding one object or an array of objects,
// and each object becomes one Payloads row. Parsing and validation live here, so the log request
// and an appended batch reject exactly the same content and a stored record is always an object.

export const PAYLOAD_INVALID_JSON = 'PAYLOAD_INVALID_JSON';
export const PAYLOAD_NOT_OBJECTS = 'PAYLOAD_NOT_OBJECTS';

// The message key travels on the error, so the handler can hand it to req.reject
const tagged = sCode => Object.assign(new Error(sCode), { code: sCode });

const isRecord = vValue => vValue !== null && typeof vValue === 'object' && !Array.isArray(vValue);

/**
 * Records held by a payload string: one per object, none when the payload is absent or empty.
 * @throws an error tagged with PAYLOAD_INVALID_JSON or PAYLOAD_NOT_OBJECTS
 */
export const parseRecords = sPayload => {
    if (sPayload === null || sPayload === undefined || String(sPayload).trim() === '') return [];

    let vPayload;
    try {
        vPayload = JSON.parse(sPayload);
    } catch {
        throw tagged(PAYLOAD_INVALID_JSON);
    }

    const aRecords = Array.isArray(vPayload) ? vPayload : [vPayload];
    if (!aRecords.every(isRecord)) throw tagged(PAYLOAD_NOT_OBJECTS);
    return aRecords;
};

/** Payload rows for those records, numbered after the ones the log already holds. */
export const toRows = (aRecords, iStartSequence = 0) => aRecords.map((oRecord, iIndex) => ({
    sequence: iStartSequence + iIndex + 1,
    content: JSON.stringify(oRecord)
}));
