/**
 * HL7 v2 escape sequences: encode and decode \F\ \S\ \T\ \R\ \E\, \.br\ and \Xhh\
 *
 * Use in: transformers and code templates. Plain ES5, also runs in Node.
 *
 * Mirth/OIE keep HL7 escape sequences as they are in the XML, so "Smith\T\Jones" reaches your code
 * with the backslashes in it. Decode a value before sending it to JSON, a database or FHIR, and encode
 * any text you put into an HL7 field, or a "|" or "^" in a free-text comment breaks the message.
 *
 *   var d = hl7Delimiters(connectorMessage.getRawData());   // or hl7Delimiters() for the standard |^~\&
 *   hl7Unescape('Smith \\T\\ Jones', d)   -> 'Smith & Jones'
 *   hl7Escape('A|B^C', d)                 -> 'A\\F\\B\\S\\C'
 *
 * Author: Giovanni Giannola. MIT License.
 */
function hl7Delimiters(rawMessage) {
    var s = rawMessage == null ? '' : String(rawMessage);
    var i = s.indexOf('MSH');
    if (i < 0 || s.length < i + 8) {
        return { field: '|', component: '^', repetition: '~', escape: '\\', subcomponent: '&' };
    }
    return { field: s.charAt(i + 3), component: s.charAt(i + 4), repetition: s.charAt(i + 5),
             escape: s.charAt(i + 6), subcomponent: s.charAt(i + 7) };
}

function hl7Escape(text, d) {
    if (text == null) return '';
    d = d || hl7Delimiters();
    var s = String(text), e = d.escape, out = '';
    for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c === e) out += e + 'E' + e;
        else if (c === d.field) out += e + 'F' + e;
        else if (c === d.component) out += e + 'S' + e;
        else if (c === d.subcomponent) out += e + 'T' + e;
        else if (c === d.repetition) out += e + 'R' + e;
        else if (c === '\r' || c === '\n') { out += e + '.br' + e; if (c === '\r' && s.charAt(i + 1) === '\n') i++; }
        else out += c;
    }
    return out;
}

function hl7Unescape(text, d) {
    if (text == null) return '';
    d = d || hl7Delimiters();
    var s = String(text), e = d.escape, out = '', i = 0;
    while (i < s.length) {
        var c = s.charAt(i);
        var end = c === e ? s.indexOf(e, i + 1) : -1;
        if (end < 0) { out += c; i++; continue; }
        var code = s.substring(i + 1, end);
        if (code === 'F') out += d.field;
        else if (code === 'S') out += d.component;
        else if (code === 'T') out += d.subcomponent;
        else if (code === 'R') out += d.repetition;
        else if (code === 'E') out += e;
        else if (code === '.br') out += '\n';
        else if (/^X([0-9A-Fa-f]{2})+$/.test(code)) {
            for (var h = 1; h < code.length; h += 2) out += String.fromCharCode(parseInt(code.substr(h, 2), 16));
        }
        else if (/^(H|N|\.sp\d*|\.in[+-]?\d*|\.ti[+-]?\d*|\.ce|\.fi|\.nf|\.sk\d*)$/.test(code)) { /* formatting: drop */ }
        else out += s.substring(i, end + 1);            // unknown sequence: keep it as it was
        i = end + 1;
    }
    return out;
}
