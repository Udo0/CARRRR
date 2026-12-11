# Carrr — Archived Database Work

This branch preserves the original SQL work files, experiments, validation queries, and migration snapshots that were moved out of the clean main-branch presentation.

## What is here

- `Legacy/SQL01.sql`: accumulated development history. It contains repeated and superseded statements and is **not** a safe installer.
- `Legacy/SQLQuery05_Manual_Driver_Balance_Legacy.sql`: the standalone manual-ledger script preserved as historical source. Its logic is incorporated into the clean setup script on `main`; do not run both copies.
- `Tests/SQLQuery2.sql`: ad-hoc inspection queries. It references `DriverDailyLogStaging`, which is not created by the current consolidated schema, so it is not a universal test suite.
- `Migrations/001_Allow_Multiple_Managed_Vehicles_Per_Owner.sql`: migration history for databases created before the owner index was changed. The current clean setup already creates the non-unique index.

## Important

This branch is a preservation/archive area, not the current source of truth. Use the setup script and documentation on `main` for the current database baseline. Archived SQL has not been certified for execution. Review every statement and its dependencies before running it against any database.
