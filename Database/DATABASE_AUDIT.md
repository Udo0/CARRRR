# Carrr Database Audit

**Review target:** the SQL files currently on `main`, reviewed on 2026-12-11.  
**Review type:** static source review only. The scripts were not executed against SQL Server.

## Executive summary

The repository has a useful first version of the core fleet and finance schema, but the consolidated installer and the separate manual-driver-balance script do not yet describe one consistent final design. A few important operational fields and integrity rules also need to be resolved before treating the consolidated script as production-ready.

**Do not run the current files as a production migration.** Validate proposed changes on a clean, disposable development database first.

## Current consolidated objects

| Area | Objects |
|---|---|
| Ownership and fleet | `Owners`, `Vehicles` |
| Driver and vehicle assignment | `Drivers`, `DriverAssignments` |
| Rental terms | `RentalAgreements` |
| Daily activity | `VehicleDailyRecords` |
| Driver payments and refunds | `DriverPayments`, `DriverRefunds` |
| Vehicle expenses | `VehicleExpenses`, `VehicleExpensePayments`, `VehicleExpenseAllocations` |
| Maintenance reserve | `VehicleReserveRates`, `VehicleReserveTransactions` |
| Derived driver balance | `vw_DriverBalances` |

The separate `SQLQuery05 Mannual adding For Driver VALUS.sql` defines `DriverManualTransactions` and `vw_DriverManualBalances`.

## Findings to resolve

### 1. Two different driver-balance approaches exist

The consolidated installer creates `vw_DriverBalances`, which derives a driver's balance from rent due, expense allocations, driver payments, driver-paid expenses, and refunds.

The separate manual script creates `DriverManualTransactions` and `vw_DriverManualBalances`, where balance changes are entered manually as either `DriverOwesCompany` or `CompanyOwesDriver`.

The intended Carrr workflow discussed for this project is manual balance entry rather than automatically calculating the driver's debt from all operational activity. These two approaches should not be left as competing sources of truth. The final schema should explicitly identify the manual ledger as authoritative if that remains the agreed rule, and retire or clearly deprecate the derived balance view.

### 2. Daily records do not store the actual amount collected

`VehicleDailyRecords` currently stores `RentDue` and `RentResponsibility`, but has no `AmountPaid` field.

The agreed daily workflow needs to distinguish the rent expected for that date from the amount actually received. A daily record therefore needs an explicit collected/paid amount (with a clear rule for company-off and driver-off days), or a documented payment-allocation design that links payments to individual daily records. The current `DriverPayments` table is not linked to a daily record.

### 3. Multiple managed vehicles per owner are a confirmed requirement

The project owner confirmed that one external owner may have multiple managed vehicles. The old filtered unique index `UX_Vehicles_OwnerID` conflicts with that rule. The revised installer therefore uses a non-unique `IX_Vehicles_OwnerID` lookup index, while a separate migration drops the old unique index from existing databases. The `OwnerID` foreign key and ownership-type check remain in place.

### 4. Daily record / agreement consistency needs stronger validation

`VehicleDailyRecords` references a vehicle and an optional rental agreement independently. The current foreign keys do not guarantee that the selected agreement belongs to the same vehicle's driver assignment or that the record date falls within the agreement period. This should be enforced in the application service and/or a database validation mechanism.

### 5. Expense totals need reconciliation rules

Expenses, expense payments, and expense allocations are stored separately. The schema does not by itself guarantee that the sum of payment rows or allocation rows matches `VehicleExpenses.TotalAmount`. Decide whether partial payments and split responsibility are allowed, then implement validation and reporting around those rules.

### 6. Reserve transactions need an auditable business rule

The reserve ledger supports contributions linked to daily records and withdrawals linked to expenses. Confirm that every eligible working day creates at most one contribution, how the reserve rate effective on that date is selected, and how corrections/reversals are recorded without silently overwriting history.

## Recommended next implementation sequence

1. Confirm the intended manual driver-balance ledger as the single source of truth.
2. Define how daily actual collections are stored and how they relate to driver payments.
3. Remove the one-vehicle-per-owner unique index in the installer and migrate existing databases to a non-unique lookup index.
4. Add integrity validation for the vehicle, assignment, agreement, and daily-record date relationship.
5. Define expense payment/allocation reconciliation and reserve correction rules.
6. Produce a revised, repeatable SQL Server install script and a separate migration script; preserve the existing scripts as history until the new version is tested.

## Scope and limitations

This review identifies issues visible in the checked-in SQL text. It does not prove runtime failures, and it does not replace execution tests, query-plan review, or verification against the actual development database. No database objects or business logic were changed as part of this audit document.
