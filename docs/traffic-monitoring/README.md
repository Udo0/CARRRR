# Traffic balance monitoring feasibility

Decision on 2027-01-02 — proceed with offline comparison and authorized manual readings. Keep unattended portal access disabled pending confirmation of a supported channel.

## Portal observations

The [official traffic service](https://ppo.gov.eg/tr) presents a vehicle balance inquiry. The vehicle form includes letters and digits, or digits with governorate and licence type. Owner options include national ID, passport and commercial registration with governorate. In one operator-reported manual session, the summary showed a count, comprehensive total and settlement total. Opening the details with incident dates, locations and amounts required no further input in that session. Other verification flows, automation terms, quotas and fleet access remain unverified. A commercial registration option does not establish fleet access.

Use the portal support option to request routing to the relevant integration team. Draft only, without identifiers.

> نطوّر نظامًا لإدارة أساطيل التأجير ونرغب في الاستعلام عن إجمالي مخالفات رخص المركبات فقط، مرة يوميًا لنحو ٥٠٠ مركبة مملوكة للشركة أو مُدارة بتفويض. هل تتوفر واجهة رسمية أو ملف دوري معتمد؟ ما مستندات التفويض المطلوبة لكل حالة، وحدود الاستخدام والرسوم وشروط حفظ البيانات؟ وهل تتاح بيئة اختبار وتوثيق لمعنى الرصيد وتوقيت تحديثه وكيفية تمييز الصفر عن فشل الاستعلام؟ نرجو توجيهنا للجهة المختصة.

## Proposed pilot

1. Link readings to Vehicles.VehicleID. Start with an authorized operator opening the portal independently. Capture only vehicle ID, observation time with offset, verified comprehensive total in integer piastres, violation count, separate settlement total in integer piastres, source and operator. Keep owner credentials and document numbers out of imports, logs and alerts.
2. Use a per-registration baseline. Reset on verified registration changes. Reject conflicting timestamps for review. Store failed attempts separately. Never interpret missing data as zero.
3. In SQL Server serialize updates per registration and commit the reading, balance and pending alert together. Enforce one alert per accepted reading. Retry delivery by alert ID. Track overdue checks separately from balance increases.
4. Let an authorized agent resolve once with a note, agent ID and timestamp. Verify incident dates against contract history manually. Create one review alert when either count or comprehensive total rises. Show both signed changes. A settlement-only change updates the snapshot silently. Never add settlement to the comprehensive total. Net changes in both indicators can still hide fines offset by payments. No automatic charges.
5. Before scheduling at 04:00 Africa/Cairo, confirm provider authorization, quota, freshness, error handling and host scheduling. Validate against an authorized test vehicle before scaling.

## Manual review when totals are unchanged

If a payment and a new fine cancel out in both count and value, the summary cannot trigger a review. Allow staff to initiate a vehicle review independently of alerts. Open the official service from its public entry point and compare incident dates and times with handover and return records, including closed contracts. If a date covers multiple renters and time is missing, leave responsibility unassigned pending evidence. Keep result URLs and screenshots out of review notes.

For future automated item comparison, first confirm that an authorized feed supplies stable per-violation identifiers and complete lists. Date, location and amount alone can match multiple incidents.

## Offline verification

Run `node --test docs/traffic-monitoring/balance.test.mjs` from the repository root. This in-memory behavior model uses synthetic values only. It makes no external calls and does not test SQL concurrency, delivery or provider throughput.
