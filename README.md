# Carrr

**Carrr** is a mobile-first car-rental management system. It is being built to help an owner manage vehicles, drivers, rental agreements, daily operations, payments, expenses, and maintenance reserves.

> **Project status:** In development. The current repository baseline contains the SQL Server database setup and its documentation. The mobile application is not yet included in this repository baseline.

## Start here

If you are new to Carrr, follow this order:

1. Read this README to understand the project and repository.
2. Read [Database/README.md](Database/README.md) for the database setup and execution instructions.
3. Open [Database/CarrrDB_Consolidated.sql](Database/CarrrDB_Consolidated.sql) in SQL Server Management Studio (SSMS) and run it on a development SQL Server instance.
4. Review the generated objects and sample records using the completion queries at the end of the script.
5. Read [Database/DATABASE_AUDIT.md](Database/DATABASE_AUDIT.md) for known design limitations and validation status.

## Repository structure

```text
CARRRR/
├── Database/
│   ├── CarrrDB_Consolidated.sql       # Main SQL Server setup script
│   ├── Migrations/
│   │   └── 001_Allow_Multiple_Managed_Vehicles_Per_Owner.sql
│   ├── DATABASE_AUDIT.md              # Known design gaps and validation notes
│   └── README.md                      # Database setup guide
├── .gitattributes
└── README.md
```

Historical development SQL and ad-hoc test queries are preserved on the `archive` branch, not mixed into the clean main-branch workflow.

## What the database currently covers

| Area | Main objects |
|---|---|
| Owners and fleet | `Owners`, `Vehicles` |
| Drivers and assignments | `Drivers`, `DriverAssignments` |
| Rental terms | `RentalAgreements` |
| Daily operations | `VehicleDailyRecords` |
| Driver money records | `DriverPayments`, `DriverRefunds`, `DriverManualTransactions` |
| Vehicle expenses | `VehicleExpenses`, `VehicleExpensePayments`, `VehicleExpenseAllocations` |
| Maintenance reserve | `VehicleReserveRates`, `VehicleReserveTransactions` |
| Driver balance reporting | `vw_DriverManualBalances` |

The manual driver ledger is the balance-entry approach represented in the current setup script: each adjustment records whether the driver owes the company or the company owes the driver.

## Important status and safety notes

- The SQL setup script is the single documented starting point for a **new development database**.
- The script has been reviewed as source code but has **not** been executed against SQL Server in this session. Do not describe it as runtime-tested or production-ready.
- The setup script includes clearly identified development sample records. Replace placeholder details before using a private development environment.
- The migration under `Database/Migrations/` is for upgrading an older existing database; it is not needed when creating a fresh database with the current setup script.
- Do not commit real driver identities, customer information, payment data, credentials, or production records to this public repository.

## Contribution workflow

- `main` is the clean, integrated project baseline.
- Create a focused branch for each change (for example, `feature/...`, `fix/...`, or `chore/...`).
- Test changes on a disposable development database.
- Open a Pull Request and merge only after review.
- Keep experiments, superseded scripts, and ad-hoc tests on the `archive` branch unless a specific test is deliberately promoted into the maintained project.

## Technology

- Microsoft SQL Server
- T-SQL
- SQL Server Management Studio (SSMS)

---

*Carrr — a work in progress.*
