# Traffic monitoring pilot

Off by default. Use an isolated CarrrDB_Test, apply Database/Migrations/TrafficMonitor.sql in that database, and set Traffic__Enabled=true on the test API. No provider is registered. The API uses the existing Owner JWT and does not provision staff accounts.

- POST /api/traffic/observations accepts a verified snapshot. Use an existing synthetic vehicle ID and exact plate. Money is in integer piastres. Use the original observation timestamp with offset on retries.
- GET /api/traffic/alerts/count returns the number of pending alerts for the header bell.
- GET /api/traffic/checks lists the latest 100 attempts. Pass before with the last check ID to page backwards. Failed checks have null amounts.
- GET /api/traffic/alerts?after=0 lists up to 100 pending increases. Use the last checkId for the next page. Start from zero on refresh.
- POST /api/traffic/alerts/{checkId}/resolve accepts {"notes":"Reviewed"} once. Review incident dates against contract history first. Never enter identity documents in notes.

Example for a synthetic fixture

```json
{"vehicleId":1,"plate":"TEST-001","reading":{"observedAt":"2025-01-01T04:00:00+02:00","count":3,"total":80000,"settlement":0}}
```

The latest successful check is the baseline. A changed plate or owner starts over. Invalid readings never reset it. A count or comprehensive total increase opens one alert. Equal net totals and counts can conceal simultaneous payments and fines. Settlement is independent. No ledger writes or external messaging.

Run dotnet test Backend/Carrr.slnx --filter FullyQualifiedName~TrafficMonitorTests. The SQL case requires CARRR_TEST_SQL_CONNECTION for a disposable CarrrDB_Test and inserts a synthetic vehicle. No automatic schema changes on API startup.

Before enabling automatic access, register an authorized ITrafficProvider before the worker registration. The adapter must enforce authorization, rate limits and per-vehicle retries, and emit stable timestamps. The worker polls the Cairo clock every 15 minutes, running after 04:00. Completion is per process. Use one instance and add durable coordination before enabling multiple replicas or strict daily request budgets. Restarts can repeat reads.
