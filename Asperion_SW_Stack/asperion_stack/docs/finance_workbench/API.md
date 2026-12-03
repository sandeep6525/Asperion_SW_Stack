# API v1 (local)

All `/api/*` routes require `Authorization: Bearer TOKEN`. Static UI routes do not require authentication and contain no financial records. JSON POST bodies limited to 1 MB. No CORS enabled. Error body `{ "error": "..." }`; 400 validation, 403 authorization, 404 missing route, 500 unexpected error.

| Method | Route | Behavior |
|---|---|---|
| GET | /api/state | User role, account map, modules, registers, journal headers, statements, assumptions and locks |
| GET | /api/audit | Audit events |
| GET | /api/export | Trial balance CSV |
| POST | /api/calculate/{engine} | Stateless computation, no database posting; engine keys in MODEL_DICTIONARY.md |
| POST | /api/assumptions | Replace full assumptions object; audit previous revisions available through events |
| POST | /api/journals | Post balanced journal; admin/approver |
| POST | /api/records/{module} | Create draft with title and owner; optional additional payload fields |
| POST | /api/transition/{id} | `{ "version":1, "status":"submitted" }`; optimistic version check |
| POST | /api/close | `{ "period":"2026-11" }`; admin only |

Journal request:
```json
{"reference":"CAP-001","day":"2026-11-10","entity":"Asperion","segment":"Corporate","memo":"Reconciled capital receipt","lines":[{"account":"1000","debit":100000,"credit":0},{"account":"3000","debit":0,"credit":100000}]}
```

Model request schemas and working inputs are in `data/assumptions.json`. The simulation engine accepts `{"assumptions": {forecast inputs}, "trials":500, "seed":42}`. Saved model inputs can be edited through the browser JSON editor. Model requests are not persisted unless explicitly saved.

Backup example (stop server first for simplest file copy): copy `data/finance.db` to encrypted off-device storage; restore to FINANCE_DB path and run the tests against a separate temporary database. For online backup use Python sqlite3 Connection.backup, never copy only the main DB while WAL writes are active.

## CFO extension v1.1

Eight additional engine routes use `/api/calculate/cfo-three-statement`, `cfo-treasury`, `cfo-workforce`, `cfo-cohorts`, `cfo-fundraise`, `cfo-covenants`, `cfo-allocation`, and `cfo-board`. Full request examples are in `data/cfo_examples.json`. These are authenticated stateless calculations with no automatic ledger posting. `/api/state` now includes `cfo_examples` and merges new default models with previously saved assumptions. No new role, secret or database schema is required.
