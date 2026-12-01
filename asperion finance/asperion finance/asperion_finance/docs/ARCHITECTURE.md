# Architecture and extension boundaries

```mermaid
flowchart TD
    UI["Browser finance workbench"] --> API["Authenticated local API"]
    API --> M["Planning engines"]
    API --> L["Journal and reporting service"]
    API --> W["Workflow and control service"]
    L --> DB["SQLite transactions and audit"]
    W --> DB
    API --> DB
```

- `finance/models.py`: pure calculation engines, stateless, callable without web layer.
- `finance/store.py`: chart, monetary validation, accounting invariants, reports, transitions and audit writes.
- `finance/server.py`: loopback transport, authentication, role authorization, transactional request scope, static browser assets.
- `web/`: no CDN or third-party scripts; all displayed record text uses textContent to avoid interpreting user data as HTML.
- `data/assumptions.json`: editable seed inputs, read when no saved assumptions exist. Saved assumptions use SQLite.
- `tests/`: temporary databases and ephemeral HTTP servers; no production data modified.

`Asperion` is the legal-entity boundary; segment is a journal attribute. Reporting is all-date cumulative, with no year-end closing engine. Cross-segment reallocation requires explicit balanced journals. Equity share issuance outputs are analytical; share capital journals and legal registers remain separately reviewed.

## Connection strategy

Future adapters should produce staged records, never write ledger lines directly. A collection adapter stores provider reference and net/gross/fee details; a reviewer reconciles to bank evidence, then posts a unique journal. A recognition adapter generates dated monthly journals after contract review. A tax adapter supplies reviewed classifications and rates, and creates liabilities with filing evidence. Provider retries must reuse the same immutable external reference.

## Data model

| Table | Responsibility |
|---|---|
| journals | Immutable transaction header, unique reference, date, entity, segment and optional one-time reversal link |
| lines | Account debits/credits in integer paise |
| records | Typed finance register, JSON evidence, status, creator, approver and version |
| audit | Actor, UTC timestamp, action and payload |
| settings | Saved planning assumptions |
| closed_periods | Locked YYYY-MM months |

Audit and business changes commit in the same SQLite transaction. Invalid journal checks occur before insertion; SQL errors roll back request scope. Local DB administrators retain physical data access; this is not cryptographically tamper-proof.
