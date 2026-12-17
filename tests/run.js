// Runs every snippet that works outside Mirth in a fresh sandbox and checks its results.
// Usage: node tests/run.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
function load(file, globals) {
  const ctx = vm.createContext(Object.assign({}, globals));
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
  return ctx;
}
let passed = 0;
function test(name, fn) { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } }
const eq = (a, b) => a === undefined || b === undefined ? assert.strictEqual(a, b) : assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const ADT = 'MSH|^~\\&|EPIC|HOSP|LAB|LABFAC|20260304101530-0500||ADT^A08^ADT_A01|MSG00042|P|2.5.1\r' +
  'EVN|A08|20260304101530\r' +
  'PID|1||12345^^^HOSP^MR~999-88-7777^^^SSA^SS||Smith\\T\\Jones^Ana^Maria^Jr^Dr^^L~Smith^Annie^^^^^N||19800215|F|||123 Main St^Apt 4^Miami^FL^33101^USA^H||^PRN^PH^^1^305^5551234~^NET^Internet^ana@example.com|^WPN^PH^^1^305^5559999^12||||||||||||||||\r' +
  'PV1|1|I\r';

// hl7-datetime
const dt = load('mirth/hl7/hl7-datetime.js');
test('hl7ToIso date', () => eq(dt.hl7ToIso('20260304'), '2026-03-04'));
test('hl7ToIso minutes + zone', () => eq(dt.hl7ToIso('202603041015-0500'), '2026-03-04T10:15-05:00'));
test('hl7ToIso fraction', () => eq(dt.hl7ToIso('20260304101530.1234+0100'), '2026-03-04T10:15:30.1234+01:00'));
test('hl7ToIso year only', () => eq(dt.hl7ToIso('2026'), '2026'));
test('hl7ToIso empty', () => eq(dt.hl7ToIso('  '), ''));
test('hl7ToIso rejects month 13', () => assert.throws(() => dt.hl7ToIso('20261301')));
test('hl7ToIso rejects Feb 30', () => assert.throws(() => dt.hl7ToIso('20260230')));
test('hl7ToIso accepts leap day', () => eq(dt.hl7ToIso('20240229'), '2024-02-29'));
test('hl7ToIso rejects junk', () => assert.throws(() => dt.hl7ToIso('2026-03-04')));
test('hl7ToFhirDateTime default zone', () => eq(dt.hl7ToFhirDateTime('202603041015', '-05:00'), '2026-03-04T10:15:00-05:00'));
test('hl7ToFhirDateTime needs zone', () => assert.throws(() => dt.hl7ToFhirDateTime('202603041015')));
test('hl7ToFhirDateTime date only', () => eq(dt.hl7ToFhirDateTime('20260304'), '2026-03-04'));
test('isoToHl7 Z', () => eq(dt.isoToHl7('2026-03-04T10:15:30Z'), '20260304101530+0000'));
test('isoToHl7 offset + fraction', () => eq(dt.isoToHl7('2026-03-04T10:15:30.123456-05:00'), '20260304101530.1234-0500'));
test('isoToHl7 date', () => eq(dt.isoToHl7('2026-03-04'), '20260304'));
test('round trip', () => eq(dt.isoToHl7(dt.hl7ToIso('20260304101530-0500')), '20260304101530-0500'));

// hl7-escape
const es = load('mirth/hl7/hl7-escape.js');
const d = es.hl7Delimiters(ADT);
test('delimiters', () => eq(d, { field: '|', component: '^', repetition: '~', escape: '\\', subcomponent: '&' }));
test('custom delimiters', () => eq(es.hl7Delimiters('MSH#$*/@').field, '#'));
test('unescape', () => eq(es.hl7Unescape('Smith \\T\\ Jones \\F\\ \\S\\ \\R\\ \\E\\', d), 'Smith & Jones | ^ ~ \\'));
test('unescape hex + br', () => eq(es.hl7Unescape('A\\X41\\B\\.br\\C', d), 'AAB\nC'));
test('unescape keeps unknown', () => eq(es.hl7Unescape('a\\Zfoo\\b', d), 'a\\Zfoo\\b'));
test('unescape lone backslash', () => eq(es.hl7Unescape('C:\\temp', d), 'C:\\temp'));
test('escape', () => eq(es.hl7Escape('A|B^C&D~E\\F', d), 'A\\F\\B\\S\\C\\T\\D\\R\\E\\E\\F'));
test('escape line breaks', () => eq(es.hl7Escape('a\r\nb\nc', d), 'a\\.br\\b\\.br\\c'));
test('escape/unescape round trip', () => { const s = 'x|y^z&w~v\\u\nt'; eq(es.hl7Unescape(es.hl7Escape(s, d), d), s); });

// build-ack
const ack = load('mirth/hl7/build-ack.js');
test('AA ack', () => eq(ack.buildHl7Ack(ADT, 'AA', null, { timestamp: '20260304101600', controlId: 'A1' }),
  'MSH|^~\\&|LAB|LABFAC|EPIC|HOSP|20260304101600||ACK^A08^ACK|A1|P|2.5.1\rMSA|AA|MSG00042\r'));
test('AE ack escapes text', () => assert.ok(ack.buildHl7Ack(ADT, 'AE', 'PID-3 | missing^MRN', { controlId: 'A2' })
  .endsWith('MSA|AE|MSG00042|PID-3 \\F\\ missing\\S\\MRN\r')));
test('ack rejects bad code', () => assert.throws(() => ack.buildHl7Ack(ADT, 'OK')));
test('ack needs MSH', () => assert.throws(() => ack.buildHl7Ack('PID|1', 'AA')));
test('ack with \\n endings', () => assert.ok(ack.buildHl7Ack(ADT.replace(/\r/g, '\n'), 'AA').includes('|ACK^A08^ACK|')));

// split-batch
const sb = load('mirth/hl7/split-batch.js');
const batch = 'FHS|^~\\&|X\r\nBHS|^~\\&|X\r\nMSH|^~\\&|A|B|||1||ADT^A01|1|P|2.5\r\nPID|1\r\nMSH|^~\\&|A|B|||2||ADT^A01|2|P|2.5\nPID|2\nPV1|1\nBTS|2\nFTS|1\n';
test('split batch', () => eq(sb.splitHl7Batch(batch), ['MSH|^~\\&|A|B|||1||ADT^A01|1|P|2.5\rPID|1\r', 'MSH|^~\\&|A|B|||2||ADT^A01|2|P|2.5\rPID|2\rPV1|1\r']));
test('split MLLP framed', () => eq(sb.splitHl7Batch('\x0bMSH|^~\\&|A\rPID|1\x1c\r').length, 1));
test('split empty', () => eq(sb.splitHl7Batch(''), []));

// PID -> FHIR Patient
const fh = load('mirth/fhir/hl7-pid-to-fhir-patient.js');
const pat = fh.pidToFhirPatient(ADT, { systems: { HOSP: 'urn:oid:1.2.3' } });
test('patient identifiers', () => eq(pat.identifier, [
  { value: '12345', system: 'urn:oid:1.2.3', type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'MR' }] } },
  { value: '999-88-7777', assigner: { display: 'SSA' }, type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'SS' }] } }]));
test('patient names (unescaped, uses)', () => eq(pat.name, [
  { family: 'Smith&Jones', given: ['Ana', 'Maria'], suffix: ['Jr'], prefix: ['Dr'], use: 'official' },
  { family: 'Smith', given: ['Annie'], use: 'nickname' }]));
test('patient gender + birth', () => { eq(pat.gender, 'female'); eq(pat.birthDate, '1980-02-15'); });
test('patient address', () => eq(pat.address, [{ line: ['123 Main St', 'Apt 4'], city: 'Miami', state: 'FL', postalCode: '33101', country: 'USA', use: 'home' }]));
test('patient telecom', () => eq(pat.telecom, [
  { system: 'phone', value: '(305) 5551234', use: 'home' }, { system: 'email', value: 'ana@example.com' },
  { system: 'phone', value: '(305) 5559999 x12', use: 'work' }]));
test('patient not deceased', () => { eq(pat.deceasedBoolean, undefined); eq(pat.deceasedDateTime, undefined); });
test('patient deceased', () => {
  const f = new Array(31).fill(''); f[0] = 'PID'; f[1] = '1'; f[3] = '1^^^H^MR'; f[5] = 'Doe^John'; f[7] = '19500101'; f[8] = 'M'; f[29] = '20260101'; f[30] = 'Y';
  const p = fh.pidToFhirPatient('MSH|^~\\&|A\r' + f.join('|') + '\r');
  eq(p.deceasedDateTime, '2026-01-01'); eq(p.gender, 'male'); });
test('patient "" means empty', () => eq(fh.pidToFhirPatient('MSH|^~\\&|A\rPID|1||1^^^H^MR||Doe^""\r').name, [{ family: 'Doe' }]));
test('patient needs PID', () => assert.throws(() => fh.pidToFhirPatient('MSH|^~\\&|A\rPV1|1\r')));

// X12 835
const x = load('mirth/x12/x12-835-summary.js');
const isa = 'ISA*00*          *00*          *ZZ*PAYERID        *ZZ*PROVIDERID     *260304*1015*^*00501*000000001*0*P*:~';
const e835 = isa + '\nGS*HP*PAYER*PROV*20260304*1015*1*X*005010X221A1~\nST*835*0001~\nBPR*I*1250.00*C*ACH*CCP*01*999999999*DA*123456*1234567890**01*999988880*DA*98765*20260305~\n' +
  'TRN*1*CHK12345*1234567890~\nN1*PR*ACME HEALTH PLAN~\nN1*PE*RIVERSIDE CLINIC*XX*1234567893~\n' +
  'CLP*PCN001*1*1500*1000*200*12*PAYERCLM1~\nCAS*CO*45*250*1*45*50~\nCAS*PR*1*200~\n' +
  'CLP*PCN002*4*800*0*0*12*PAYERCLM2~\nCAS*CO*50*800~\nSE*12*0001~\nGE*1*1~\nIEA*1*000000001~\n';
test('x12 is 106-char ISA', () => eq(isa.length, 106));
const s835 = x.summarize835(e835);
test('835 header', () => { eq(s835.payer, 'ACME HEALTH PLAN'); eq(s835.payee, 'RIVERSIDE CLINIC'); eq(s835.checkNumber, 'CHK12345'); eq(s835.paymentAmount, 1250); eq(s835.paymentDate, '20260305'); });
test('835 claims', () => eq(s835.claims, [
  { patientControlNumber: 'PCN001', status: '1', statusText: 'Processed as primary', charged: 1500, paid: 1000, patientResponsibility: 200, payerClaimNumber: 'PAYERCLM1',
    adjustments: [{ group: 'CO', reason: '45', amount: 250 }, { group: 'CO', reason: '45', amount: 50 }, { group: 'PR', reason: '1', amount: 200 }] },
  { patientControlNumber: 'PCN002', status: '4', statusText: 'Denied', charged: 800, paid: 0, patientResponsibility: 0, payerClaimNumber: 'PAYERCLM2',
    adjustments: [{ group: 'CO', reason: '50', amount: 800 }] }]));
test('x12 other delimiters', () => {
  const alt = isa.replace(/\*/g, '|').replace(/:~$/, '>\n') + 'GS|HP|A\nST|835|1\n';
  const segs = x.x12Segments(alt); eq(segs[1], ['GS', 'HP', 'A']); eq(segs.component, '>'); });
test('x12 rejects non-X12', () => assert.throws(() => x.x12Segments('MSH|^~\\&')));

// config helpers
const cfgValues = { url: ' https://lab.example/api ', n: '7', bad: 'x', yes: 'Yes', off: 'off' };
const cf = load('mirth/channel/config-helpers.js', { $cfg: k => cfgValues[k] });
test('requiredCfg trims', () => eq(cf.requiredCfg('url'), 'https://lab.example/api'));
test('requiredCfg names the key', () => assert.throws(() => cf.requiredCfg('missing'), /"missing"/));
test('cfgInt', () => { eq(cf.cfgInt('n', 3), 7); eq(cf.cfgInt('bad', 3), 3); eq(cf.cfgInt('missing', 3), 3); });
test('cfgBool', () => { eq(cf.cfgBool('yes', false), true); eq(cf.cfgBool('off', true), false); eq(cf.cfgBool('bad', true), true); });

// dedupe (with a stand-in for java ConcurrentHashMap)
function fakeConcurrentMap() {
  const m = new Map();
  return { putIfAbsent: (k, v) => { if (m.has(k)) return m.get(k); m.set(k, v); return null; }, put: (k, v) => m.set(k, v), size: () => m.size,
    entrySet: () => ({ iterator: () => { const keys = [...m.keys()]; let i = -1;
      return { hasNext: () => i + 1 < keys.length, next: () => { i++; return { getValue: () => m.get(keys[i]) }; }, remove: () => m.delete(keys[i]) }; } }) };
}
const gcm = new Map([['dedupeSeen', fakeConcurrentMap()]]);
const dd = load('mirth/channel/dedupe-messages.js', { globalChannelMap: { get: k => gcm.get(k) } });
test('first message passes', () => eq(dd.isDuplicateMessage('HOSP|1', 60), false));
test('repeat is duplicate', () => eq(dd.isDuplicateMessage('HOSP|1', 60), true));
test('other key passes', () => eq(dd.isDuplicateMessage('HOSP|2', 60), false));
test('outside window passes', () => { gcm.get('dedupeSeen').put('HOSP|3', Date.now() - 2 * 3600000); eq(dd.isDuplicateMessage('HOSP|3', 60), false); });
test('needs deploy script', () => assert.throws(() => load('mirth/channel/dedupe-messages.js', { globalChannelMap: { get: () => null } }).isDuplicateMessage('a')));

// http retry
const hr = load('mirth/channel/http-response-retry.js', { SENT: 'SENT', QUEUED: 'QUEUED', ERROR: 'ERROR', connectorMessage: { getSendAttempts: () => 1 } });
test('classify', () => { eq(hr.classifyHttpStatus(201), 'ok'); eq(hr.classifyHttpStatus(429), 'retry'); eq(hr.classifyHttpStatus(503), 'retry');
  eq(hr.classifyHttpStatus(NaN), 'retry'); eq(hr.classifyHttpStatus(400), 'fail'); eq(hr.classifyHttpStatus(404), 'fail'); });
test('503 queues', () => { hr.applyHttpRetryPolicy(503, 5); eq(hr.responseStatus, 'QUEUED'); });
test('400 errors', () => { hr.applyHttpRetryPolicy(400, 5); eq(hr.responseStatus, 'ERROR'); });
test('retries run out', () => { hr.connectorMessage = { getSendAttempts: () => 5 }; hr.applyHttpRetryPolicy(503, 5); eq(hr.responseStatus, 'ERROR'); assert.match(hr.responseErrorMessage, /after 5 attempts/); });
test('200 sent', () => { hr.applyHttpRetryPolicy(200, 5); eq(hr.responseStatus, 'SENT'); });

// ES5 check: Rhino-friendly syntax in every snippet
for (const f of ['mirth/hl7/hl7-datetime.js', 'mirth/hl7/hl7-escape.js', 'mirth/hl7/build-ack.js', 'mirth/hl7/split-batch.js', 'mirth/hl7/segment-tools.js',
  'mirth/fhir/hl7-pid-to-fhir-patient.js', 'mirth/x12/x12-835-summary.js', 'mirth/channel/config-helpers.js', 'mirth/channel/dedupe-messages.js', 'mirth/channel/http-response-retry.js']) {
  test('ES5 syntax ' + f, () => { const src = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/=>|\blet\s|\bconst\s|`|\bclass\s/.test(src), 'uses ES6 syntax'); new vm.Script(src); });
}
console.log(process.exitCode ? 'Some tests failed' : 'All ' + passed + ' tests passed');
