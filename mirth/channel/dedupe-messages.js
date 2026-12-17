/**
 * Drop duplicate messages that arrive again within a time window (for example a sender resending MSH-10)
 *
 * Use in: the source filter. Mirth / OIE only (uses globalChannelMap and Java).
 * Memory only: the list empties when the channel is redeployed, and each server in a cluster keeps its own.
 *
 * Deploy script:
 *   globalChannelMap.put('dedupeSeen', new java.util.concurrent.ConcurrentHashMap());
 *
 * Source filter (return true to accept the message):
 *   var key = msg['MSH']['MSH.4']['MSH.4.1'].toString() + '|' + msg['MSH']['MSH.10']['MSH.10.1'].toString();
 *   return !isDuplicateMessage(key, 60);
 *
 * Author: Giovanni Giannola. MIT License.
 */
function isDuplicateMessage(key, windowMinutes) {
    var seen = globalChannelMap.get('dedupeSeen');
    if (seen == null) throw new Error('Put a ConcurrentHashMap in globalChannelMap "dedupeSeen" in the deploy script');
    var now = new Date().getTime(), windowMs = (windowMinutes || 60) * 60000;
    var previous = seen.putIfAbsent(String(key), now);
    if (previous != null && now - Number(previous) < windowMs) return true;
    seen.put(String(key), now);

    if (seen.size() > 50000) {                       // keep memory bounded
        var it = seen.entrySet().iterator();
        while (it.hasNext()) if (now - Number(it.next().getValue()) >= windowMs) it.remove();
    }
    return false;
}
