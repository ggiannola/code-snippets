/**
 * HL7 v2 PID -> FHIR R4 Patient (JSON)
 *
 * Use in: a transformer that turns ADT messages into FHIR, or a JavaScript Writer posting to a FHIR server.
 * It reads the raw message, so it works with any inbound data type. Plain ES5, also runs in Node.
 *
 * Maps PID-3 identifiers (with your own system URIs), PID-5 names, PID-7 birth date, PID-8 gender,
 * PID-11 addresses, PID-13/14 phones and email, PID-29/30 death. HL7 escapes are decoded.
 *
 *   var patient = pidToFhirPatient(connectorMessage.getRawData(), {
 *       systems: { HOSP: 'urn:oid:2.16.840.1.113883.3.999.1', SSA: 'http://hl7.org/fhir/sid/us-ssn' }
 *   });
 *   channelMap.put('fhirPatient', JSON.stringify(patient));
 *
 * Author: Giovanni Giannola. MIT License.
 */
function pidToFhirPatient(rawMessage, options) {
    options = options || {};
    var systems = options.systems || {};
    var raw = String(rawMessage == null ? '' : rawMessage);
    var mshAt = raw.indexOf('MSH');
    var fs = mshAt >= 0 ? raw.charAt(mshAt + 3) : '|';
    var enc = mshAt >= 0 ? raw.substring(mshAt + 4, mshAt + 8) : '^~\\&';
    var CS = enc.charAt(0), RS = enc.charAt(1), ES = enc.charAt(2), SS = enc.charAt(3);

    var pid = null, segs = raw.split(/\r\n|\r|\n/);
    for (var i = 0; i < segs.length; i++) if (segs[i].substring(0, 4) === 'PID' + fs) { pid = segs[i].split(fs); break; }
    if (!pid) throw new Error('No PID segment in the message');

    function unescape(t) {
        return String(t).split(ES + 'F' + ES).join(fs).split(ES + 'S' + ES).join(CS).split(ES + 'T' + ES).join(SS)
            .split(ES + 'R' + ES).join(RS).split(ES + '.br' + ES).join('\n').split(ES + 'E' + ES).join(ES);
    }
    function reps(n) { var v = pid[n] || ''; return v === '' ? [] : v.split(RS); }
    function comps(rep) { var c = rep.split(CS); for (var k = 0; k < c.length; k++) c[k] = unescape(c[k].split(SS)[0]); return c; }
    function val(c, n) { var v = c[n - 1]; return v && v !== '""' ? v : ''; }
    function date(v) {
        var m = /^(\d{4})(\d{2})?(\d{2})?/.exec(v || '');
        return m ? m[1] + (m[2] ? '-' + m[2] : '') + (m[3] ? '-' + m[3] : '') : undefined;
    }

    var p = { resourceType: 'Patient' };

    var ids = [];
    reps(3).forEach(function (r) {
        var c = comps(r), value = val(c, 1);
        if (!value) return;
        var id = { value: value }, authority = val(c, 4), type = val(c, 5);
        if (systems[authority]) id.system = systems[authority];
        else if (authority) id.assigner = { display: authority };
        if (type) id.type = { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: type }] };
        ids.push(id);
    });
    if (ids.length) p.identifier = ids;

    var uses = { L: 'official', D: 'usual', M: 'maiden', N: 'nickname', A: 'anonymous', T: 'temp' };
    var names = [];
    reps(5).forEach(function (r) {
        var c = comps(r), n = {}, given = [];
        if (val(c, 1)) n.family = val(c, 1);
        if (val(c, 2)) given.push(val(c, 2));
        if (val(c, 3)) given.push(val(c, 3));
        if (given.length) n.given = given;
        if (val(c, 4)) n.suffix = [val(c, 4)];
        if (val(c, 5)) n.prefix = [val(c, 5)];
        if (uses[val(c, 7)]) n.use = uses[val(c, 7)];
        if (n.family || n.given) names.push(n);
    });
    if (names.length) p.name = names;

    var genders = { M: 'male', F: 'female', O: 'other', A: 'other', U: 'unknown', N: 'unknown' };
    var g = comps(pid[8] || '')[0];
    if (genders[g]) p.gender = genders[g];
    var birth = date(comps(pid[7] || '')[0]);
    if (birth) p.birthDate = birth;

    var addrUses = { H: 'home', B: 'work', O: 'work', C: 'temp', M: 'home', BA: 'billing' };
    var addresses = [];
    reps(11).forEach(function (r) {
        var c = comps(r), a = {}, lines = [];
        if (val(c, 1)) lines.push(val(c, 1));
        if (val(c, 2)) lines.push(val(c, 2));
        if (lines.length) a.line = lines;
        if (val(c, 3)) a.city = val(c, 3);
        if (val(c, 4)) a.state = val(c, 4);
        if (val(c, 5)) a.postalCode = val(c, 5);
        if (val(c, 6)) a.country = val(c, 6);
        if (addrUses[val(c, 7)]) a.use = addrUses[val(c, 7)];
        if (lines.length || a.city || a.postalCode) addresses.push(a);
    });
    if (addresses.length) p.address = addresses;

    var telecom = [];
    function phones(n, use) {
        reps(n).forEach(function (r) {
            var c = comps(r);
            if (val(c, 2) === 'NET' || val(c, 3) === 'Internet') {
                var email = val(c, 4) || val(c, 1);
                if (email) telecom.push({ system: 'email', value: email });
                return;
            }
            var number = val(c, 6) || val(c, 7) ? '(' + val(c, 6) + ') ' + val(c, 7) : val(c, 1);
            if (val(c, 8) && (val(c, 6) || val(c, 7))) number += ' x' + val(c, 8);
            if (!number) return;
            var t = { system: val(c, 3) === 'FX' ? 'fax' : 'phone', value: number, use: val(c, 3) === 'CP' ? 'mobile' : use };
            telecom.push(t);
        });
    }
    phones(13, 'home');
    phones(14, 'work');
    if (telecom.length) p.telecom = telecom;

    var death = comps(pid[29] || '')[0];
    if (death) p.deceasedDateTime = date(death);
    else if (comps(pid[30] || '')[0] === 'Y') p.deceasedBoolean = true;

    return p;
}
