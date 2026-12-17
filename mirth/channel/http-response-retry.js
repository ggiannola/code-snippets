/**
 * HTTP Sender response transformer: queue and retry what can succeed later, error out what can't
 *
 * Use in: the response transformer of an HTTP Sender destination with queuing turned on
 * (Destination Settings -> Queue: On Failure or Always). Mirth / OIE only, except classifyHttpStatus.
 *
 *   2xx                      -> SENT
 *   408, 425, 429, 5xx, none -> QUEUED, retried until maxAttempts, then ERROR
 *   other 4xx                -> ERROR at once (resending the same request won't fix it)
 *
 * Response transformer:
 *   var code = parseInt(String($('responseStatusLine')).split(' ')[1], 10);
 *   applyHttpRetryPolicy(code, 5);
 *
 * Author: Giovanni Giannola. MIT License.
 */
function classifyHttpStatus(code) {
    if (isNaN(code) || code === 0) return 'retry';
    if (code >= 200 && code < 300) return 'ok';
    if (code === 408 || code === 425 || code === 429 || code >= 500) return 'retry';
    return 'fail';
}

function applyHttpRetryPolicy(code, maxAttempts) {
    var kind = classifyHttpStatus(code);
    var attempts = connectorMessage.getSendAttempts();
    if (kind === 'ok') {
        responseStatus = SENT;
    } else if (kind === 'retry' && attempts < (maxAttempts || 5)) {
        responseStatus = QUEUED;
        responseStatusMessage = 'HTTP ' + (code || 'no response') + ', retry ' + attempts + ' of ' + (maxAttempts || 5);
    } else {
        responseStatus = ERROR;
        responseErrorMessage = 'HTTP ' + (code || 'no response') + (kind === 'retry' ? ' after ' + attempts + ' attempts' : '');
    }
    return kind;
}
