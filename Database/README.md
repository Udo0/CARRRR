# Carrr Database

This folder contains the maintained SQL Server database baseline for Carrr.

## Main setup script

### `CarrrDB_Consolidated.sql`

This is the **single starting script for a fresh development database**. It:

1. Creates the `CarrrDB` database if it does not already exist.
2. Creates the core owners, vehicles, drivers, assignments, agreements, daily records (including `RentDue` and `AmountPaid`), payments, expenses, allocations, reserve, refund, and manual driver-ledger objects when they do not already exist.
3. Automatically reconciles each driver's daily rent shortfall into `DriverManualTransactions`; later edits post only the difference as a balancing ledger entry.
4. Rejects daily collections greater than that day's `RentDue`.
5. Creates the current non-unique owner lookup index, so one managed owner can be associated with multiple vehicles.
6. Adds the project's explicitly marked development sample vehicle/driver and initial assignment/agreement where they are not already present.
7. Creates `vw_DriverManualBalances` and runs completion/inspection queries.

### Run it

1. Use a local or disposable SQL Server development instance.
2. Open `CarrrDB_Consolidated.sql` in SQL Server Management Studio.
3. Connect using an account allowed to create databases and schema objects.
4. Review the sample-data section before execution.
5. Execute the complete script.
6. Inspect the completion output and verify the created objects and sample rows.

The script is designed as the fresh-database baseline. It is not a production deployment procedure and has not yet been executed against SQL Server as part of this repository cleanup.

## Safe test run

For validation without touching your existing `CarrrDB`, use
`Testing/CarrrDB_Test_Setup.sql`.

1. Download and open that test script in SSMS.
2. Confirm the first database-creation section says `CarrrDB_Test`.
3. Execute the complete test script on your local SQL Server.
4. In Object Explorer, refresh **Databases** and confirm `CarrrDB_Test` was created.
5. Review the Messages and Results tabs for execution errors and the expected tables/views.

This test copy creates and switches to `CarrrDB_Test`; it does not target `CarrrDB`.
It is not a database reset script. If `CarrrDB_Test` already exists, existing objects
may be skipped, so use a fresh test database for a clean-install test.

## Daily rent collection rule

`VehicleDailyRecords` stores one daily amount due and one total amount collected; payment method and installment breakdown are intentionally not part of this current workflow.

- `RentDue` is prefilled from the active agreement by the application, but can be overridden for that date only. The agreement's `DailyRent` is not changed by a daily override.
- `AmountPaid` stores the total actually collected for that date and cannot exceed `RentDue`.
- A positive difference (`RentDue - AmountPaid`) is posted automatically to `DriverManualTransactions` as `DailyRentShortfall`.
- If the daily record is edited later, the trigger posts only the difference needed to reconcile the original posting. It does not rewrite the old ledger rows.
- Daily shortfall entries are linked to `DailyRecordID`; the balance view includes them automatically.
- A driver-responsible daily record must reference an agreement linked to an assigned driver.

Existing databases: back up first, then run `Migrations/002_Daily_Rent_Collection_And_Shortfall_Ledger.sql` against a test copy. Historical `AmountPaid` values are initialized to zero; the migration cannot infer collections that were never stored.

## Driver balance rule

The current setup includes `DriverManualTransactions` and `vw_DriverManualBalances`.

- `DriverOwesCompany` adds a positive amount to the driver's balance.
- `CompanyOwesDriver` subtracts an amount from that balance.
- Positive balance means the driver owes the company.
- Negative balance means the company owes the driver.

The old automatically derived `vw_DriverBalances` approach from earlier development work is not created by the maintained setup script. Existing databases that already have that old view need a separately reviewed migration/cleanup; this setup script does not automatically drop existing objects.

## Migrations

`Migrations/001_Allow_Multiple_Managed_Vehicles_Per_Owner.sql` is retained for databases created with the earlier unique `UX_Vehicles_OwnerID` index. It replaces that restriction with a normal lookup index.

- Do not run this migration on a fresh database created by the current setup script.
- Back up an existing database and test the migration on a development copy first.
- Confirm the actual index names before applying it.

## Archived development SQL

The `archive` branch preserves earlier and experimental work:

- The accumulated `SQL01.sql` file is historical development material with repeated/superseded statements. It is not a setup script.
- The ad-hoc `SQLQuery2.sql` checks refer to `DriverDailyLogStaging`, which is not created by the current maintained setup.
- The standalone manual-ledger SQL is retained as history; its logic is incorporated into `CarrrDB_Consolidated.sql`.

Use the `archive` branch to inspect history, not as the current database source of truth.

## Current database areas

| Domain | Objects |
|---|---|
| Ownership and fleet | `Owners`, `Vehicles` |
| Drivers and assignments | `Drivers`, `DriverAssignments` |
| Rental terms | `RentalAgreements` |
| Daily activity | `VehicleDailyRecords` |
| Driver money movement | `DriverPayments`, `DriverRefunds`, `DriverManualTransactions` |
| Vehicle costs | `VehicleExpenses`, `VehicleExpensePayments`, `VehicleExpenseAllocations` |
| Maintenance reserve | `VehicleReserveRates`, `VehicleReserveTransactions` |
| Manual balance reporting | `vw_DriverManualBalances` |

## Validation status

- [ ] Run the complete setup script on a clean SQL Server instance.
- [ ] Verify all expected tables, keys, constraints, indexes, and the balance view.
- [ ] Verify sample records and the initial agreement.
- [ ] Test manual balance entries for both transaction types.
- [ ] Run `Testing/Daily_Rent_Collection_Tests.sql` and confirm every assertion passes.
- [ ] Confirm that existing-database upgrade steps are documented and tested.

Static source review is not proof that a SQL script executes successfully. Runtime validation remains outstanding.
