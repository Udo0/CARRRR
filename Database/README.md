# Carrr Database

This folder contains the SQL Server database scripts for Carrr.

## Files and responsibilities

### `CarrrDB_Consolidated.sql`

The consolidated schema script and the best starting point for understanding the current database design. It defines the core owner, vehicle, driver, rental, daily-record, payment, expense, and reserve structures, with development sample records.

The installer now allows one external owner to be linked to multiple managed vehicles. It keeps a non-unique index on `Vehicles.OwnerID` for lookups and retains the foreign key to `Owners`.

This script has been inspected as repository content, but has not been verified by executing it against a clean SQL Server instance. Review its target database, object-creation behavior, constraints, and sample records before running it.

### `SQL01.sql`

An earlier development/work file containing SQL accumulated during the design process. Treat it as project history and a source for reviewing earlier decisions—not as a repeatable installation script. It may contain experimental or repeated statements.

### `SQLQuery05 Mannual adding For Driver VALUS.sql`

An additional script for manual driver transactions and the `vw_DriverManualBalances` view.

Before running it, confirm that its referenced tables and columns match the current consolidated schema. The filename is retained exactly as it exists in the repository.

### `SQLQuery2.sql`

Inspection and validation queries for reviewing database objects and records. It is intended for development checks, not for creating the complete database.

### `DATABASE_AUDIT.md`

Initial static review of the current schema. It records design inconsistencies and questions that should be resolved before changing the installer or applying migrations.

## Migrations

The `Migrations/` folder contains versioned changes for databases that already exist. In particular, `001_Allow_Multiple_Managed_Vehicles_Per_Owner.sql` removes the old unique owner index and replaces it with a non-unique lookup index. It preserves the `OwnerID` foreign key and existing vehicle data. Back up the target database and test the migration on a development copy before applying it to a live database.

## Suggested review workflow

1. Read `DATABASE_AUDIT.md` and confirm the intended business rules.
2. For an existing database, review and apply the required scripts under `Migrations/` in order.
3. Create a separate, empty development database in SQL Server.
4. Review `CarrrDB_Consolidated.sql` and confirm its target database and object-creation behavior.
5. Execute it only in that development database.
6. Inspect the created tables, primary keys, foreign keys, constraints, indexes, and sample records.
7. Review the manual driver transaction script against the actual table and column names. Resolve differences before executing it.
8. Run the inspection queries in `SQLQuery2.sql` and verify the results.
9. Keep `SQL01.sql` as historical material unless individual statements are deliberately migrated and tested.

This is a suggested review sequence, not a claim that the scripts have already passed these steps.

## Current domain areas

| Domain | Related objects |
|---|---|
| Ownership and fleet | `Owners`, `Vehicles` |
| Drivers and assignments | `Drivers`, `DriverAssignments` |
| Rental terms | `RentalAgreements` |
| Daily operations | `VehicleDailyRecords` |
| Driver money movement | `DriverPayments`, plus the separate manual transaction script |
| Vehicle costs | `VehicleExpenses`, `VehicleExpensePayments`, `VehicleExpenseAllocations` |
| Maintenance reserve | `VehicleReserveRates`, `VehicleReserveTransactions` |
| Driver refunds | `DriverRefunds` |

Use the SQL definitions as the source of truth for exact columns, relationships, and constraints.

## Working conventions

- Make schema changes in deliberate, reviewable steps.
- Keep one clearly identified consolidated schema rather than treating a historical query file as the installer.
- Update this document when scripts are added, renamed, or their purpose changes.
- Test destructive or data-changing statements only against disposable development data first.
- Do not store real personal, financial, or production data in this public repository.

## Validation checklist

- [ ] Consolidated script runs on a clean development database.
- [ ] All expected tables and views exist.
- [ ] Primary and foreign key relationships are verified.
- [ ] Constraints and indexes are verified.
- [ ] Manual driver transactions are compatible with the current schema.
- [ ] Validation queries return expected results.
- [ ] Setup steps are reproducible and documented.
