/**
 * Build your own HL7 ACK (AA / AE / AR) from the inbound message
 *
 * Use in: the source transformer (or a JavaScript Writer) when the built-in auto-generated ACK is not
 * enough, for example to reject a message your own validation found wrong while still answering the sender.
 * Plain ES5 apart from the usage lines below, so it also runs in Node.
 *
 * It swaps sender and receiver, keeps the trigger event and version, echoes MSH-10 in MSA-2 and escapes
 * your text so a "|" in an error message can't break the ACK.
 *
 * Usage in Mirth / OIE (source transformer):
 *   var ack = buildHl7Ack(connectorMessage.getRawData(), 'AE', 'PID-3 has no MRN');
 *   responseMap.put('customAck', ResponseFactory.getSentResponse(ack));
 *   // then Source tab -> Source Settings -> Response: customAck
 *
 * Author: Giovanni Giannola. MIT License.
 */
function buildHl7Ack(rawMessage, ackCode, text, options) {
    options = options || {};
    var raw = String(rawMessage == null ? '' : rawMessage);
    var start = raw.indexOf('MSH');
    if (start < 0) throw new Error('No MSH segment in the message');
    var msh = raw.substring(start).split(/\r\n|\r|\n/)[0];
    var fs = msh.charAt(3), enc = msh.substring(4, 8);
    var comp = enc.charAt(0), esc = enc.charAt(2), sub = enc.charAt(3), rep = enc.charAt(1);
    var f = msh.split(fs);                     // f[n] is MSH-(n+1) for n >= 1
    function field(n) { return f[n - 1] || ''; }
    var trigger = field(9).split(comp)[1] || '';
    var code = ackCode || 'AA';
    if (!/^(AA|AE|AR|CA|CE|CR)$/.test(code)) throw new Error('Bad ACK code: ' + code);

    function escape(t) {
        var out = '', s = String(t == null ? '' : t);
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            out += c === esc ? esc + 'E' + esc : c === fs ? esc + 'F' + esc : c === comp ? esc + 'S' + esc :
                   c === sub ? esc + 'T' + esc : c === rep ? esc + 'R' + esc : (c === '\r' || c === '\n') ? ' ' : c;
        }
        return out;
    }
    function now() {
        var d = new Date();
        function p(n) { return (n < 10 ? '0' : '') + n; }
        return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
    }
    var header = ['MSH', enc, field(5), field(6), field(3), field(4), options.timestamp || now(), '',
                  'ACK' + (trigger ? comp + trigger + comp + 'ACK' : ''), options.controlId || String(new Date().getTime()),
                  field(11) || 'P', field(12) || '2.5'].join(fs);
    var msa = ['MSA', code, field(10)];
    if (text) msa.push(escape(text));
    return header + '\r' + msa.join(fs) + '\r';
}
