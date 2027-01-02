import test from 'node:test'
import assert from 'node:assert/strict'

// One registration per state. Time is a synthetic observation sequence.
function observe(state, time, piastres, count, settlement, success = true) {
  if (!success || ![piastres, count, settlement].every(n => Number.isSafeInteger(n) && n >= 0)) return 'failed'
  if (time < state.time) return 'stale'
  if (time === state.time) return piastres === state.total && count === state.count && settlement === state.settlement ? 'duplicate' : 'conflict'
  const previous = state.total
  const previousCount = state.count
  Object.assign(state, { time, total: piastres, count, settlement })
  if (previous === undefined) return 'baseline'
  if (piastres <= previous && count <= previousCount) {
    return piastres === previous && count === previousCount ? 'same' : 'lower'
  }
  state.alerts.push({ previous, total: piastres, difference: piastres - previous, previousCount, count, status: 'PENDING' })
  return 'increase'
}

test('500 initial balances, 12 increases, 5 failures, 483 unchanged and a replay', () => {
  const fleet = Array.from({ length: 500 }, () => ({ alerts: [] }))
  for (const car of fleet) assert.equal(observe(car, 1, 80000, 3, 0), 'baseline')
  for (let pass = 0; pass < 2; pass++) {
    fleet.forEach((car, i) => observe(car, 2, i < 12 ? 120000 : 80000, 3, 0, i < 495))
  }
  const alerts = fleet.flatMap(car => car.alerts)
  assert.equal(alerts.length, 12)
  assert.ok(alerts.every(a => a.difference === 40000 && a.status === 'PENDING'))
  assert.equal(fleet.filter(car => car.time === 1).length, 5)
})

test('a confirmed zero is a valid baseline', () => {
  const car = { alerts: [] }
  assert.equal(observe(car, 1, 0, 0, 0), 'baseline')
  assert.equal(observe(car, 2, 1, 0, 0), 'increase')
})

test('failed, invalid, delayed and conflicting readings preserve last success', () => {
  const car = { alerts: [], time: 2, total: 500, count: 2, settlement: 0 }
  for (const value of [null, -1, NaN, 1.2, '0']) assert.equal(observe(car, 3, value, 2, 0), 'failed')
  assert.equal(observe(car, 3, 0, 0, 0, false), 'failed')
  assert.equal(observe(car, 1, 600, 2, 0), 'stale')
  assert.equal(observe(car, 2, 600, 2, 0), 'conflict')
  assert.deepEqual(car, { alerts: [], time: 2, total: 500, count: 2, settlement: 0 })
})

test('decrease resets the comparison and unchanged totals advance time silently', () => {
  const car = { alerts: [], time: 1, total: 500, count: 2, settlement: 0 }
  assert.equal(observe(car, 2, 200, 2, 0), 'lower')
  assert.equal(observe(car, 3, 200, 2, 0), 'same')
  assert.equal(car.time, 3)
  assert.equal(observe(car, 4, 500, 2, 0), 'increase')
  assert.deepEqual(car.alerts, [{ previous: 200, total: 500, difference: 300, previousCount: 2, count: 2, status: 'PENDING' }])
})

test('count increases trigger one review even with a flat or falling total', () => {
  for (const total of [500, 400, 600]) {
    const car = { alerts: [] }
    observe(car, 1, 500, 2, 0)
    assert.equal(observe(car, 2, total, 3, 0), 'increase')
    assert.equal(observe(car, 2, total, 3, 0), 'duplicate')
    assert.deepEqual(car.alerts, [{ previous: 500, total, difference: total - 500,
      previousCount: 2, count: 3, status: 'PENDING' }])
  }
})

test('settlement stays separate and incomplete snapshots never reset the baseline', () => {
  const car = { alerts: [] }
  observe(car, 1, 500, 2, 0)
  assert.equal(observe(car, 2, 500, 2, 100), 'same')
  assert.equal(observe(car, 3, 600, null, 0), 'failed')
  assert.equal(observe(car, 3, 600, 3, undefined), 'failed')
  assert.deepEqual(car, { alerts: [], time: 2, total: 500, count: 2, settlement: 100 })
})
