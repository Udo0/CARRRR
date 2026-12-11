# Database V1

## Choose the correct entry point

| Purpose | Script |
|---|---|
| Fresh development schema | [CarrrDB_Consolidated.sql](CarrrDB_Consolidated.sql) |
| Disposable test database with synthetic fixtures | [Testing/CarrrDB_Test_Setup.sql](Testing/CarrrDB_Test_Setup.sql) |
| Legacy upgrade rehearsal on restored copy | [Testing/V1_Migration_Rehearsal.sql](Testing/V1_Migration_Rehearsal.sql) |
| Legacy upgrade for the original project database | [Migrations/V1_Production_Upgrade.sql](Migrations/V1_Production_Upgrade.sql) |

Use SQL Server 2025 and SSMS. Review database names before execution. The setup is not a reset or an existing-schema upgrade. Use SQLCMD Mode for the rehearsal and production upgrade. Those upgrade scripts target a specific legacy baseline with empty daily/financial records; do not rerun them on an upgraded database. Back up and restore-test before any upgrade. Multiple migration batches are not one atomic transaction.

## Business rules

See [REPORTING_SCOPE.md](REPORTING_SCOPE.md). Daily rent due can be overridden without changing the agreement. Amount paid cannot exceed rent due. Driver-responsible shortfalls are reconciled by append-only ledger entries; positive balance means the driver owes the company. Manual adjustments handle other debts. Expense payments and allocations cannot exceed expense total. Attendance and financial responsibility are independent. Missing records are not absences.

## Migrations and testing

Numbered migrations 001–009 document incremental changes already incorporated into the consolidated setup. Do not run them again after a fresh V1 setup. Testing contains rent, ledger, expense, reporting and integrity checks; inspect fixture assumptions and target database before running.

The owner reported successful targeted tests, backup restoration, migration rehearsal and production upgrade with baseline row counts preserved. Clean installation after final cleanup, concurrency, actual application-role writes and legacy view parity remain verification items. The historical audits are not current release verdicts.

## Backend contract

Use the daily records and manual ledger as authoritative rent/debt sources. Use V1 reporting views and attendance functions rather than legacy balance views. Cap attendance ranges at the reporting date. Do not use legacy DriverPayments/DriverRefunds to duplicate rent collections. Owner settlements and reserve automation are deferred. Provision a dedicated user in CarrrAppRole; master-data write workflows require separate design.

## Repository hygiene

The archive branch is historical only. Do not merge superseded scripts into main. Never commit real records, credentials or backups.
