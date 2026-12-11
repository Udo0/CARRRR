# Carrr

**Carrr** is a mobile-first car-rental management project focused on helping an owner manage vehicles, drivers, rental agreements, daily activity, payments, expenses, and maintenance reserves.

> **Status:** In development. This repository currently contains the SQL Server database work. The mobile application and its integration are separate work in progress.

## Project goals

- Organize vehicle, driver, and assignment information.
- Track rental agreements and daily vehicle activity.
- Record driver payments and manual driver balance adjustments.
- Track vehicle expenses, expense payments, and allocations.
- Monitor maintenance reserves and reserve transactions.
- Provide a foundation for owner dashboards and reports.

## Repository structure

```text
CARRRR/
├── Database/
│   ├── CarrrDB_Consolidated.sql
│   ├── SQL01.sql
│   ├── SQLQuery05 Mannual adding For Driver VALUS.sql
│   ├── SQLQuery2.sql
│   ├── DATABASE_AUDIT.md
│   └── README.md
├── .gitattributes
└── README.md
```

## Database scripts

| File | Purpose | Guidance |
|---|---|---|
| `CarrrDB_Consolidated.sql` | Consolidated database schema and development sample records. | Current schema reference; review before running against any existing database. |
| `SQL01.sql` | Earlier accumulated development SQL. | Historical working file; not a clean installation script. |
| `SQLQuery05 Mannual adding For Driver VALUS.sql` | Manual driver transactions and balance view. | Check dependencies against the consolidated schema before execution. |
| `SQLQuery2.sql` | Inspection and validation queries. | Development checks, not the main schema installer. |

See [Database/README.md](Database/README.md) for details and [Database/DATABASE_AUDIT.md](Database/DATABASE_AUDIT.md) for the initial design review.

## Current database scope

The consolidated schema covers owners, vehicles, drivers, driver assignments, rental agreements, daily vehicle records, driver payments, vehicle expenses and their payments/allocations, reserve rates and transactions, and driver refunds. See the SQL definitions for exact columns and relationships.

## Development notes

- The scripts have been inspected as repository content; this does **not** mean they have been executed or validated on a live SQL Server instance.
- The audit identifies differences between the current scripts and intended workflows. Resolve these before treating the database as production-ready.
- Keep historical experiments separate from the consolidated schema.
- Review and test schema changes on a disposable development database first.
- Do not commit real customer, driver, payment, credential, or production data. Use fictional sample data in this public repository.

## Suggested milestones

1. Resolve the database audit findings and confirm business rules.
2. Produce and validate a repeatable consolidated SQL installation script.
3. Document database relationships and key workflows.
4. Build and connect the mobile application.
5. Add tests and repeatable setup instructions.

## Technology

- Microsoft SQL Server
- T-SQL

Document the application stack and deployment approach here once finalized.

---

*Carrr — a work in progress.*
