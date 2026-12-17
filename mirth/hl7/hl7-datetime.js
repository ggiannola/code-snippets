/**
 * HL7 v2 date/time <-> ISO 8601 / FHIR
 *
 * Use in: any filter, transformer, code template. Plain ES5, no Mirth APIs, so it also runs in Node.
 *
 * HL7 DTM is YYYY[MM[DD[HH[MM[SS[.S[S[S[S]]]]]]]]][+/-ZZZZ] and keeps whatever precision the sender used.
 * These functions keep that precision instead of inventing midnight or seconds, and reject bad values
 * (month 13, minute 61) instead of passing them on.
 *
 *   hl7ToIso('20260304')                 -> '2026-03-04'
 *   hl7ToIso('202603041015-0500')        -> '2026-03-04T10:15-05:00'
 *   hl7ToFhirDateTime('202603041015', '-05:00') -> '2026-03-04T10:15:00-05:00'  (FHIR needs seconds and a zone)
 *   isoToHl7('2026-03-04T10:15:30Z')     -> '20260304101530+0000'
 *
 * Author: Giovanni Giannola. MIT License.
 */
function hl7ToIso(value) {
    var p = parseHl7DateTime(value);
    if (!p) return '';
    var out = p.year;
    if (p.month) out += '-' + p.month;
    if (p.day) out += '-' + p.day;
    if (p.hour) {
        out += 'T' + p.hour + ':' + (p.minute || '00');
        if (p.second) out += ':' + p.second;
        if (p.second && p.fraction) out += '.' + p.fraction;
        if (p.offset) out += p.offset;
    }
    return out;
}

/** Like hl7ToIso, but a time always gets seconds and a zone, as FHIR dateTime requires. */
function hl7ToFhirDateTime(value, defaultOffset) {
    var p = parseHl7DateTime(value);
    if (!p) return '';
    if (!p.hour) return hl7ToIso(value);                 // a date alone is a valid FHIR dateTime
    var zone = p.offset || defaultOffset;
    if (!zone) throw new Error('HL7 time has no zone and no defaultOffset was given: ' + value);
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + (p.minute || '00') + ':' + (p.second || '00') +
        (p.fraction ? '.' + p.fraction : '') + zone;
}

function isoToHl7(value) {
    if (value == null) return '';
    var s = String(value).replace(/^\s+|\s+$/g, '');
    if (s === '') return '';
    var m = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?)?)?)?$/.exec(s);
    if (!m) throw new Error('Not an ISO 8601 date/time: ' + s);
    var out = m[1] + (m[2] || '') + (m[3] || '');
    if (m[4]) {
        out += m[4] + m[5] + (m[6] || '');
        if (m[6] && m[7]) out += '.' + m[7].substr(0, 4);
        if (m[8]) out += m[8] === 'Z' ? '+0000' : m[8].replace(':', '');
    }
    return out;
}

/** Splits an HL7 DTM into its parts, or returns null for an empty value. Throws on a malformed one. */
function parseHl7DateTime(value) {
    if (value == null) return null;
    var s = String(value).replace(/^\s+|\s+$/g, '');
    if (s === '') return null;
    var m = /^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(?:\.(\d{1,4}))?([+-]\d{4})?$/.exec(s);
    if (!m) throw new Error('Not an HL7 date/time: ' + s);
    var p = { year: m[1], month: m[2], day: m[3], hour: m[4], minute: m[5], second: m[6], fraction: m[7],
              offset: m[8] ? m[8].substr(0, 3) + ':' + m[8].substr(3) : undefined };
    function check(v, lo, hi, what) {
        if (v !== undefined && (Number(v) < lo || Number(v) > hi)) throw new Error('HL7 date/time has a bad ' + what + ': ' + s);
    }
    check(p.month, 1, 12, 'month');
    check(p.day, 1, 31, 'day');
    check(p.hour, 0, 23, 'hour');
    check(p.minute, 0, 59, 'minute');
    check(p.second, 0, 59, 'second');
    if (p.day) {
        var last = new Date(Date.UTC(Number(p.year), Number(p.month), 0)).getUTCDate();
        if (Number(p.day) > last) throw new Error('HL7 date/time has a bad day for its month: ' + s);
    }
    return p;
}
