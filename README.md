# Code Snippets for Mirth Connect & Open Integration Engine

Tested, copy-paste JavaScript and SQL for everyday healthcare integration work: **HL7 v2**, **FHIR**, **X12 EDI**
and channel plumbing for [Mirth Connect](https://github.com/nextgenhealthcare/connect) and
[Open Integration Engine](https://github.com/OpenIntegrationEngine/engine).

Every snippet is plain **ES5**, so it runs on Rhino in any Mirth or OIE version, and paste-ready as a
**code template** (Channels -> Edit Code Templates). Snippets that don't depend on Mirth are checked by
[71 automated tests](tests/run.js) in Node.

## HL7 v2

| Snippet | What it does |
| --- | --- |
| [hl7-datetime.js](mirth/hl7/hl7-datetime.js) | HL7 date/time <-> ISO 8601 and FHIR `dateTime`. Keeps the sender's precision and zone, rejects impossible dates (Feb 30, month 13). |
| [hl7-escape.js](mirth/hl7/hl7-escape.js) | Encode and decode `\F\ \S\ \T\ \R\ \E\`, `\.br\` and `\Xhh\`, using the message's own delimiters. |
| [build-ack.js](mirth/hl7/build-ack.js) | Your own AA / AE / AR ACK from the inbound message, with escaped error text, for when the auto-generated ACK isn't enough. |
| [split-batch.js](mirth/hl7/split-batch.js) | Split an FHS/BHS batch into single messages, whatever the line endings, MLLP framing included. |
| [segment-tools.js](mirth/hl7/segment-tools.js) | E4X helpers: pick the MRN from PID-3 by type and authority, keep only the OBX you want, renumber set IDs. |

## FHIR

| Snippet | What it does |
| --- | --- |
| [hl7-pid-to-fhir-patient.js](mirth/fhir/hl7-pid-to-fhir-patient.js) | PID -> FHIR R4 `Patient`: identifiers with your system URIs, names with uses, birth date, gender, addresses, phones and email, death. |

## X12 EDI

| Snippet | What it does |
| --- | --- |
| [x12-835-summary.js](mirth/x12/x12-835-summary.js) | Parse any X12 interchange (delimiters read from ISA) and summarize an 835: payer, payee, check, and each claim's charged, paid, patient responsibility, denial status and CAS adjustments. |

## Channel plumbing

| Snippet | What it does |
| --- | --- |
| [config-helpers.js](mirth/channel/config-helpers.js) | `requiredCfg`, `cfgInt`, `cfgBool`: Configuration Map values that fail fast with the missing key's name. |
| [dedupe-messages.js](mirth/channel/dedupe-messages.js) | Filter out a message the sender resends within N minutes (for example the same MSH-10). |
| [http-response-retry.js](mirth/channel/http-response-retry.js) | HTTP Sender response transformer: queue and retry 408/429/5xx, fail 4xx at once, stop after N attempts. |

## SQL (PostgreSQL message database)

| Snippet | What it does |
| --- | --- |
| [message-stats-postgres.sql](mirth/sql/message-stats-postgres.sql) | Local channel ids, messages and errors per hour, slowest messages end to end, queue depth per destination, latest errors with their text. |

## Community snippets

[community/diridium](community/diridium) holds 27 snippets from [pacmano1/Mirth-Snippets](https://github.com/pacmano1/Mirth-Snippets)
by pacmano1 / Diridium Technologies Inc. (MIT, their copyright kept): Epic JWT, encrypted secrets in the Configuration
Map, SFTP, PDFs, cacerts, backups, SQL Server over TLS and a diagram of the Mirth database schema. [community/contributors](community/contributors) holds 19 more by Tony Germano, Josh McDonald, Nick Rupley,
DavidM, Eric Butterfield, carles, jcurry5, bharbhar and joshm, included with their permission and credited.

## Run the tests

```bash
node tests/run.js
```

## Notes

- Snippets marked **Mirth / OIE only** use E4X or Mirth's maps and are not covered by the Node tests. Try them on a test channel first.
- Keep patient data out of logs and issues. Sample data here is made up.

## License

[MIT](LICENSE) © 2026 Giovanni Giannola, except [community/](community), which belongs to its authors: Diridium Technologies Inc. (MIT) and the contributors credited there. Issues and pull requests are welcome.
