import test from 'node:test'
import assert from 'node:assert/strict'

// One registration per state. Time is a synthetic observation sequence.
function observe(state, time, piastres, success = true) {
  if (!success || !Number.isSafeInteger(piastres) || piastres < 0) return 'failed'
  if (time < state.time) return 'stale'
  if (time === state.time) return piastres === state.total ? 'duplicate' : 'conflict'
  const previous = state.total
  state.time = time
  state.total = piastres
  if (previous === undefined) return 'baseline'
  if (piastres <= previous) return piastres === previous ? 'same' : 'lower'
  state.alerts.push({ previous, total: piastres, difference: piastres - previous, status: 'PENDING' })
  return 'increase'
}

test('500 initial balances, 12 increases, 5 failures, 483 unchanged and a replay', () => {
  const fleet = Array.from({ length: 500 }, () => ({ alerts: [] }))
  for (const car of fleet) assert.equal(observe(car, 1, 80000), 'baseline')
  for (let pass = 0; pass < 2; pass++) {
    fleet.forEach((car, i) => observe(car, 2, i < 12 ? 120000 : 80000, i < 495))
  }
  const alerts = fleet.flatMap(car => car.alerts)
  assert.equal(alerts.length, 12)
  assert.ok(alerts.every(a => a.difference === 40000 && a.status === 'PENDING'))
  assert.equal(fleet.filter(car => car.time === 1).length, 5)
})

test('a confirmed zero is a valid baseline', () => {
  const car = { alerts: [] }
  assert.equal(observe(car, 1, 0), 'baseline')
  assert.equal(observe(car, 2, 1), 'increase')
})

test('failed, invalid, delayed and conflicting readings preserve last success', () => {
  const car = { alerts: [], time: 2, total: 500 }
  for (const value of [null, -1, NaN, 1.2, '0']) assert.equal(observe(car, 3, value), 'failed')
  assert.equal(observe(car, 3, 0, false), 'failed')
  assert.equal(observe(car, 1, 600), 'stale')
  assert.equal(observe(car, 2, 600), 'conflict')
  assert.deepEqual(car, { alerts: [], time: 2, total: 500 })
})

test('decrease resets the comparison and unchanged totals advance time silently', () => {
  const car = { alerts: [], time: 1, total: 500 }
  assert.equal(observe(car, 2, 200), 'lower')
  assert.equal(observe(car, 3, 200), 'same')
  assert.equal(car.time, 3)
  assert.equal(observe(car, 4, 500), 'increase')
  assert.deepEqual(car.alerts, [{ previous: 200, total: 500, difference: 300, status: 'PENDING' }])
})
