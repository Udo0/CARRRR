# Carrr Database Production-Readiness Review

> Historical audit of the pre-V1 baseline, not current release status. See the root README and REPORTING_SCOPE.md for implemented changes, deferred scope and remaining verification.

**Review baseline:** `main` at `f582cf0dae93ece9400a5a898eb69888d9c8802f`  
**Review date:** 2026-12-11  
**Review type:** Static review of the committed SQL scripts, repository documentation, migration, and current branch list.  
**Important:** This is not a production approval. No connection to the user's SQL Server instance was available during this review.

## Executive decision

**Status: NOT PRODUCTION READY — schema and operational controls need further design and verification.**

The fresh-install script has been run by the project owner against an isolated `CarrrDB_Test` database. The owner reports that the script completed, the expected initial tables and view were returned, and a manual-balance transaction test returned `500.00` before rollback. These are useful smoke-test results, but they do not establish correctness of every relationship, business rule, failure path, concurrency scenario, backup, restore, or upgrade.

Do not connect the mobile application or real business records to this schema until the critical items below are resolved and tested.

## Confirmed strengths in the current script

- Core entities exist for owners, vehicles, drivers, assignments, rental agreements, daily records, payments, expenses, expense payments, expense allocations, reserve rates, reserve transactions, refunds, and manual driver transactions.
- Primary keys and several foreign keys are defined.
- Basic domain checks exist for positive amounts, ownership type, day status, off day, transaction type, and date order.
- Unique constraints prevent duplicate chassis, engine, and license-plate identifiers.
- Filtered unique indexes limit a vehicle to one open driver assignment and an assignment to one open rental agreement.
- A vehicle can be linked to an external owner through a non-unique owner lookup index.
- Manual driver balance arithmetic is represented by a ledger and view.

## Critical blockers

### P0 — Daily rent due is not reconciled with cash actually collected

The main branch baseline stores `RentDue` and `RentResponsibility` but not actual daily collections. A separate feature branch now adds `AmountPaid`, a no-overpayment constraint, and automatic shortfall reconciliation to the driver ledger. The implementation is not yet runtime-verified or merged. Payment-method and installment breakdowns are intentionally excluded from the current agreed workflow. `DriverPayments` remains a separate legacy structure and must not be used to duplicate daily collections. This previously prevented reliable answers to:
- How much was due for a particular vehicle/day?
- How much was actually collected for that day?
- Was it paid in cash, Instapay, or wallet?
- Was it partially paid, paid in multiple installments, or overpaid?
- Which agreement and vehicle does a payment settle?

**Agreed rule:** one total `AmountPaid` is recorded per vehicle/day; it cannot exceed that day's `RentDue`. The shortfall is posted automatically to the driver balance. A daily `RentDue` override applies only to that date and does not alter the agreement's base `DailyRent`. The feature branch adds a linked, correction-by-difference ledger trigger and test script. **Release condition:** execute the migration and test script on a disposable SQL Server database, then inspect results before merging.

### P0 — Managed-owner settlement and company profit are not represented

The agreed business rule for managed vehicles is that the external owner receives a fixed obligation after the maintenance reserve is accounted for, and the remaining amount is company income/profit. The current schema has an owner reference on a vehicle, but no explicit owner-obligation, settlement-period, settlement-payment, or reconciliation ledger.

**Required decision:** define settlement period, fixed obligation basis, reserve deduction order, treatment of shortfalls, and how/when owner payments are recorded. Do not calculate company profit from incomplete totals.

### P0 — Existing-database upgrade path is incomplete

The setup script is a create-if-missing baseline. It does not alter existing table definitions when columns or constraints are missing or outdated. The existing migration only changes the owner index. It does not migrate the legacy automatic driver-balance model to the manual ledger, reconcile old records, or verify schema versions.

**Required work:** introduce numbered, transactional migrations with preconditions, postconditions, rollback/recovery guidance, and a schema-version table. Test upgrades from a copy of the actual current `CarrrDB`, not only a fresh install.

### P0 — No production-grade operational recovery has been demonstrated

There is no documented and tested backup/restore procedure, recovery-point objective, recovery-time objective, integrity-check schedule, or production deployment checklist in the repository.

**Required work:** choose the SQL Server hosting/edition and deployment environment; configure backups and least-privilege access; perform a restore drill; document monitoring and incident recovery.

### P1 — Daily records can reference an agreement for the wrong vehicle or date

`VehicleDailyRecords.VehicleID` and `AgreementID` are independent foreign keys. The schema does not enforce that the agreement's assignment belongs to the same vehicle or that `RecordDate` falls inside the agreement's effective date range.

**Required work:** enforce this invariant using a suitable relational design and/or controlled stored procedures/triggers, then test boundary dates and mismatched vehicle/agreement combinations.

### P1 — Agreement and assignment date ranges can overlap

The filtered unique indexes prevent multiple rows with NULL end dates, but they do not prevent overlapping closed historical periods. The assignment rule also only prevents two simultaneously open assignments for one vehicle; it does not fully enforce non-overlap of all assignment date ranges.

**Required work:** define inclusive/exclusive date semantics and prevent overlapping periods for a vehicle, assignment, and driver according to the agreed operating model.

### P1 — Expense totals, payment totals, and responsibility allocations are not reconciled

`VehicleExpenses.TotalAmount`, `VehicleExpensePayments.Amount`, and `VehicleExpenseAllocations.Amount` are stored independently. There is no database guarantee that payment or allocation sums equal the expense total, nor a clear representation of unpaid amount, overpayment, refunds, or allocation revisions.

**Required decision:** distinguish who paid from who is financially responsible; define partial payments and split allocation rules; define how corrections and refunds are represented.

### P1 — Maintenance reserve integrity is incomplete

The reserve ledger ties a contribution to a daily record and a withdrawal to an expense, but it does not enforce that those linked records belong to the same vehicle. The rate table permits overlapping effective periods. There is no enforced calculation that the contribution equals the applicable daily rate or that withdrawals do not exceed the available reserve.

**Required work:** define eligible days, effective-rate precedence, correction/reversal behavior, cross-vehicle validation, and whether a reserve can go negative. Add concurrency-safe balance handling.

### P1 — Manual driver ledger is not protected against arbitrary edits or duplicates

The view sums ledger rows correctly for the tested example, but the schema has no correction/reversal workflow, audit identity, immutable transaction policy, or idempotency key. Direct edits/deletes could rewrite historical balances.

**Required work:** use append-only entries with explicit reversal transactions, actor and timestamp audit fields, unique request/idempotency identifiers, and restricted database permissions.

### P1 — Payment and refund records are disconnected from the manual balance ledger

`DriverPayments`, `DriverRefunds`, and `DriverManualTransactions` are separate. The schema does not state whether a driver payment automatically reduces debt, whether refunds affect the balance, or whether a manual transaction must be entered separately. This creates a risk of double-counting or inconsistent balances.

**Required decision:** define the authoritative accounting event for each money movement and whether payment/refund creation writes ledger entries in the same transaction.

### P1 — Sample data is embedded in the main installer

The main setup script inserts a sample vehicle and driver, plus agreements. It includes placeholder driver identity/contact fields and vehicle identifiers. A production installer should not silently create sample business records.

**Required work:** separate schema installation from optional development seed data; use clearly synthetic fixtures in test-only scripts; inspect whether any identifiers in the current seed are real before keeping the repository public.

## Additional design decisions to close before implementation

- Whether a driver may be assigned to more than one vehicle at the same time, and how future shift-based drivers will work.
- Whether one vehicle may have multiple drivers per day/shift in future; avoid a schema that blocks this if it is a near-term requirement.
- Whether Friday off is per driver, per agreement, or changeable by date; how company-off, driver-off, and maintenance days differ.
- How rent due is derived for Working Day, Off Day, and Maintenance Day; whether company responsibility means no driver liability.
- Whether future versions need payment-method or multiple-installment detail; current scope records one total daily collection only.
- Whether vehicle registration expiry and driver licence expiry require reminders and history.
- How owner, driver, and company liabilities are represented for shared expenses.
- Currency precision, timezone, date-only versus timestamp semantics, and business-day cutoffs.
- Retention, privacy, encryption, access roles, and audit history for personal and financial records.

## GitHub repository governance observations

The current repository branch listing showed these branches as unprotected: `main`, `archive`, `Front-End`, `chore/database-reorganization`, `database/multi-vehicle-owner-support`, and `docs/repository-organization`.

**Risks / actions:**
- `main` is not protected in the observed branch listing. Configure branch protection/rulesets to require pull requests and passing checks before merge.
- Review the purpose and status of `Front-End` before deleting, archiving, or merging it. Do not assume it is unused.
- Identify stale merged branches and delete only after confirming their commits are reachable from `main`.
- Add automated SQL static checks and a SQL Server integration-test workflow. A lint pass is not a substitute for executing migrations and tests against the target SQL Server version.
- Protect secrets and ensure real personal/vehicle/financial information is not committed to this public repository.

## Required release gates

The database must not be marked production-ready until all are true:

- [ ] Business rules are approved and mapped to schema constraints and accounting flows.
- [ ] Fresh installation passes on the target SQL Server version.
- [ ] Upgrade from a copy of the actual current database passes with data preserved.
- [ ] Every foreign key, check constraint, unique rule, and date-range rule has positive and negative tests.
- [ ] Daily rent due, collections, partial payments, refunds, driver balances, expenses, owner settlements, and reserve balances reconcile end-to-end.
- [ ] Duplicate/retry and concurrent operations are tested.
- [ ] Backup and restore drill succeeds and is documented.
- [ ] Least-privilege production permissions and secrets handling are configured.
- [ ] CI checks and protected-main PR policy are enabled.
- [ ] No unresolved P0 or P1 findings remain.

## Review conclusion

This review identifies concrete gaps; it does not modify the production schema. The next step is to agree the money-flow rules before designing new tables or migrations. Changes should be implemented in small branches, tested against a disposable SQL Server database, and merged only through reviewed pull requests.
