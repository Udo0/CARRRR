# Carrr
[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2FUdo0%2FCARRRR.svg?type=shield)](https://app.fossa.com/projects/git%2Bgithub.com%2FUdo0%2FCARRRR?ref=badge_shield)


Mobile-first rental fleet management system designed around real daily vehicle operations.

**Status:** Database V1 release candidate. SQL Server migration successfully executed by the project owner. Backend and mobile client are planned, not implemented.

## Business problem

Track rental collections, driver attendance, outstanding balances and maintenance expenses across vehicles without duplicating financial entries.

## Implemented database capabilities

- Vehicle and driver assignments with dated rental agreements.
- Editable daily rent due, actual collection and financial responsibility.
- Automatic shortfall reconciliation through an append-only driver ledger.
- Expense payments and allocations with amount validation.
- Weekly and monthly driver reporting, missing-day coverage and attendance targets.
- Cash-basis maintenance history and monthly vehicle/fleet reporting.
- Date overlap protection and a restricted application database role.

Owner settlement, net profit reporting and maintenance reserve automation are outside the V1 scope.

## Technology

Microsoft SQL Server 2025 · T-SQL · SSMS · GitHub

The attendance functions use GENERATE_SERIES and require database compatibility level 160 or higher.

## Repository layout

```text
Database/
  CarrrDB_Consolidated.sql   # Schema setup without production seed records
  Migrations/              # Incremental upgrades and legacy upgrade
  Testing/                 # Isolated setup, SQL tests and migration rehearsal
  REPORTING_SCOPE.md       # V1 business requirements
  DATABASE_AUDIT.md        # Earlier audit and known gaps
  README.md
```

## Getting started

For a new disposable development database, review the target database name in [the consolidated setup](Database/CarrrDB_Consolidated.sql) before executing it in SSMS. For isolated testing use [the test setup](Database/Testing/CarrrDB_Test_Setup.sql) on a fresh test database. The legacy production upgrade is tailored to the owner's original baseline, not a general installer.

## Validation

The project owner reported successful basic rent, ledger, expense, reporting and permission smoke tests, backup restoration, migration rehearsal and production migration with baseline row counts preserved. These are not exhaustive concurrency, security or integration tests. Clean installation after the latest seed cleanup and actual application-role write workflows still need verification.

## Roadmap

- Phase 1: SQL Server database — implemented, release review ongoing.
- Phase 2: Backend and API — planned.
- Phase 3: Mobile client — planned.
- Phase 4: End-to-end testing and deployment — planned.

## Data privacy

Use synthetic fixtures only. Never commit credentials, real operational records or database backups. Earlier repository history may contain operational identifiers; current-file cleanup does not remove historical copies.



## License
[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2FUdo0%2FCARRRR.svg?type=large)](https://app.fossa.com/projects/git%2Bgithub.com%2FUdo0%2FCARRRR?ref=badge_large)