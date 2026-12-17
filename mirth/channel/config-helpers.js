/**
 * Configuration Map helpers: fail fast on a missing setting, read numbers and flags safely
 *
 * Use in: a code template shared by your channels (Settings -> Configuration Map holds the values).
 * Needs $cfg from Mirth / OIE; the functions take an optional reader so they can be tested anywhere.
 *
 *   var url = requiredCfg('lab_api_url');            // stops with a clear error naming the key
 *   var retries = cfgInt('lab_api_retries', 3);      // default when missing or not a number
 *   if (cfgBool('lab_debug', false)) logger.info(msg);
 *
 * Author: Giovanni Giannola. MIT License.
 */
function _cfgRead(key, reader) {
    var v = reader ? reader(key) : $cfg(key);
    return v == null ? '' : String(v).replace(/^\s+|\s+$/g, '');
}

function requiredCfg(key, reader) {
    var v = _cfgRead(key, reader);
    if (v === '') throw new Error('Configuration Map is missing "' + key + '" (Settings -> Configuration Map)');
    return v;
}

function cfgInt(key, fallback, reader) {
    var v = _cfgRead(key, reader);
    return /^-?\d+$/.test(v) ? parseInt(v, 10) : fallback;
}

function cfgBool(key, fallback, reader) {
    var v = _cfgRead(key, reader).toLowerCase();
    if (/^(1|true|yes|y|on)$/.test(v)) return true;
    if (/^(0|false|no|n|off)$/.test(v)) return false;
    return fallback;
}
