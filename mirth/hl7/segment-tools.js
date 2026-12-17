/**
 * HL7 v2 segment tools for Mirth / OIE (E4X): pick an identifier, keep only some OBX, renumber set IDs
 *
 * Use in: transformers on an HL7 v2 data type (msg / tmp are E4X XML). Mirth/OIE only.
 *
 *   var mrn = getIdentifier(msg, 'MR', 'HOSP');     // PID-3 repetition with type MR from authority HOSP
 *   keepSegments(tmp, 'OBX', function (obx) {        // drop OBX you don't want, then renumber OBX-1
 *       return hl7Value(obx['OBX.3']) !== 'COMMENT';
 *   });
 *   renumberSetIds(tmp, 'NTE');
 *
 * Author: Giovanni Giannola. MIT License.
 */

/** Text of a field or component: the first subcomponent when it has them. '' when missing. */
function hl7Value(node) {
    if (node == null || node.length() === 0) return '';
    var n = node[0];
    while (n.hasComplexContent()) n = n.children()[0];
    return String(n.toString());
}

/** The value of the PID-3 repetition with this identifier type (PID-3.5), optionally from one authority (PID-3.4). */
function getIdentifier(message, idType, authority) {
    var ids = message['PID']['PID.3'];
    for (var i = 0; i < ids.length(); i++) {
        var cx = ids[i];
        if (hl7Value(cx['PID.3.5']) !== idType) continue;
        if (authority && hl7Value(cx['PID.3.4']) !== authority) continue;
        return hl7Value(cx['PID.3.1']);
    }
    return '';
}

/** Removes every segment `name` for which keep(segment) returns false, then renumbers their set IDs. */
function keepSegments(message, name, keep) {
    var segs = message[name];
    for (var i = segs.length() - 1; i >= 0; i--) {
        if (!keep(segs[i])) delete message[name][i];
    }
    renumberSetIds(message, name);
}

/** Sets field 1 (Set ID) of each `name` segment to 1, 2, 3... */
function renumberSetIds(message, name) {
    var segs = message[name];
    for (var i = 0; i < segs.length(); i++) {
        segs[i][name + '.1'][name + '.1.1'] = String(i + 1);
    }
}
