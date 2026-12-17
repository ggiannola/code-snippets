/**
 * Split an HL7 v2 batch (FHS/BHS ... MSH ... BTS/FTS) into single messages
 *
 * Use in: a channel that receives a whole batch as one message (HTTP, a file, a database column) and needs
 * to send each message on, for example with router.routeMessage. Plain ES5, also runs in Node.
 * For files, the File Reader's own "Process Batch" option is usually simpler; use this when you can't.
 *
 * It accepts \r, \n or \r\n between segments, drops the batch and file header/trailer segments, and
 * returns each message with \r between segments, as HL7 expects.
 *
 *   var messages = splitHl7Batch(connectorMessage.getRawData());
 *   for (var i = 0; i < messages.length; i++) router.routeMessage('ADT inbound', messages[i]);
 *
 * Author: Giovanni Giannola. MIT License.
 */
function splitHl7Batch(raw) {
    var lines = String(raw == null ? '' : raw).split(/\r\n|\r|\n/);
    var messages = [], current = null;
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].replace(/^\s+/, '').replace(/^\x0b/, '').replace(/\x1c$/, '');
        if (line === '') continue;
        var name = line.substring(0, 3);
        if (name === 'FHS' || name === 'BHS' || name === 'BTS' || name === 'FTS') { current = null; continue; }
        if (name === 'MSH') { current = [line]; messages.push(current); continue; }
        if (current) current.push(line);   // segments before the first MSH are ignored
    }
    var out = [];
    for (var m = 0; m < messages.length; m++) out.push(messages[m].join('\r') + '\r');
    return out;
}
