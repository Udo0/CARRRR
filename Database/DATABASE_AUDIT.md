# Carrr Database — Review and Validation Notes

**Review date:** 2026-12-11  
**Review type:** Static source review and repository organization. No SQL Server execution was performed.

## Maintained baseline

`CarrrDB_Consolidated.sql` is the maintained setup script for a fresh development database. It contains the core fleet, driver, rental, daily-operation, payment, expense, reserve, refund, and manual driver-ledger definitions.

The standalone manual driver-ledger logic has been incorporated into the maintained setup as:

- `dbo.DriverManualTransactions`
- `dbo.vw_DriverManualBalances`

The current manual-balance convention is:

- `DriverOwesCompany`: positive balance movement.
- `CompanyOwesDriver`: negative balance movement.
- Positive total: driver owes the company.
- Negative total: company owes the driver.

Earlier development work also contained an automatically derived `vw_DriverBalances` view. The maintained setup no longer creates that view. Existing databases may still contain it; the current setup script does not drop it automatically because dependencies have not been inspected.

## Known design limitations to resolve

### 1. Daily rent collection and shortfall reconciliation

The feature branch adds `AmountPaid` to `VehicleDailyRecords`, limits it to the daily `RentDue`, and automatically posts the shortfall to the driver ledger. A daily override changes only that day's `RentDue`; it does not change `RentalAgreements.DailyRent`. Later edits append only the balancing difference to the linked daily-rent ledger source. This is implemented in the feature branch but still requires SQL Server runtime testing before merge. Existing rows receive `AmountPaid = 0`; historical collections are not inferred.

### 2. Daily record and agreement consistency

The foreign keys ensure that the referenced vehicle and agreement exist, but do not fully enforce that the agreement belongs to the same vehicle assignment or that the record date falls within the agreement period. Add application-level validation and/or a database enforcement mechanism.

### 3. Expense reconciliation

Expenses, expense payments, and expense allocations are separate records. The schema does not automatically guarantee that payment or allocation totals reconcile to `VehicleExpenses.TotalAmount`. Define whether partial payment and split responsibility are allowed, then enforce/report those rules.

### 4. Maintenance reserve auditability

The reserve ledger supports contributions linked to daily records and withdrawals linked to expenses. Confirm effective-rate selection, correction/reversal behavior, and the exact rules for eligible days.

### 5. Existing database upgrade

Migration 001 addresses the former unique owner index. Migration 002 adds daily collection and automatic shortfall reconciliation; it does not migrate the old automatic driver-balance view to the manual ledger. Existing databases require a separately reviewed migration plan before the new manual-ledger view is treated as authoritative.

## Repository classification

- Maintained setup: `CarrrDB_Consolidated.sql`.
- Existing-database migration: `Migrations/001_Allow_Multiple_Managed_Vehicles_Per_Owner.sql`.
- Historical development and ad-hoc test scripts: `archive` branch.

## Validation status

The setup script and migration have **not** been executed against SQL Server in this review. Runtime behavior, dependency compatibility, and data migration safety remain unverified. Test on a clean disposable database and a backup copy of any existing database before relying on these scripts.
