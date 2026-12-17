/**
 * Read any X12 interchange into segments, and summarize an 835 remittance (payments and denials)
 *
 * Use in: a channel that receives 835s from a clearinghouse (for example Stedi or Availity), to alert on
 * denials, load payments into a database, or post a readable summary. Plain ES5, also runs in Node.
 *
 * Delimiters are read from the ISA segment, so files using ~ * : or \n | ^ all work.
 *
 *   var s = summarize835(connectorMessage.getRawData());
 *   // s.payer, s.payee, s.checkNumber, s.paymentAmount, s.claims[...]
 *   // each claim: patientControlNumber, status, statusText, charged, paid, patientResponsibility,
 *   //             payerClaimNumber, adjustments [{group, reason, amount}]
 *
 * Author: Giovanni Giannola. MIT License.
 */
function x12Segments(raw) {
    var s = String(raw == null ? '' : raw).replace(/^\s+/, '');
    if (s.substring(0, 3) !== 'ISA' || s.length < 106) throw new Error('Not an X12 interchange (no ISA segment)');
    var element = s.charAt(3), component = s.charAt(104), terminator = s.charAt(105);
    var out = [], parts = s.split(terminator);
    for (var i = 0; i < parts.length; i++) {
        var seg = parts[i].replace(/^[\r\n]+|[\r\n]+$/g, '');
        if (seg !== '') out.push(seg.split(element));
    }
    out.component = component;
    return out;
}

function summarize835(raw) {
    var segs = x12Segments(raw);
    var statuses = { '1': 'Processed as primary', '2': 'Processed as secondary', '3': 'Processed as tertiary',
                     '4': 'Denied', '19': 'Processed as primary, forwarded', '20': 'Processed as secondary, forwarded',
                     '21': 'Processed as tertiary, forwarded', '22': 'Reversal of previous payment', '23': 'Not our claim, forwarded' };
    function money(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
    var summary = { payer: '', payee: '', checkNumber: '', paymentAmount: 0, paymentDate: '', claims: [] };
    var claim = null;
    for (var i = 0; i < segs.length; i++) {
        var e = segs[i], id = e[0];
        if (id === 'BPR') { summary.paymentAmount = money(e[2]); summary.paymentDate = e[16] || ''; }
        else if (id === 'TRN' && !summary.checkNumber) summary.checkNumber = e[2] || '';
        else if (id === 'N1' && e[1] === 'PR') summary.payer = e[2] || '';
        else if (id === 'N1' && e[1] === 'PE') summary.payee = e[2] || '';
        else if (id === 'CLP') {
            claim = { patientControlNumber: e[1] || '', status: e[2] || '', statusText: statuses[e[2]] || 'Other',
                      charged: money(e[3]), paid: money(e[4]), patientResponsibility: money(e[5]),
                      payerClaimNumber: e[7] || '', adjustments: [] };
            summary.claims.push(claim);
        }
        else if (id === 'CAS' && claim) {
            // CAS*group*reason*amount*qty*reason*amount*qty... up to 6 reason/amount pairs
            for (var k = 2; k + 1 < e.length; k += 3) {
                if (e[k]) claim.adjustments.push({ group: e[1], reason: e[k], amount: money(e[k + 1]) });
            }
        }
        else if (id === 'SE') claim = null;
    }
    return summary;
}
