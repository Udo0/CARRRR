import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/api/client'
import { getVehicles, type Vehicle } from '@/api/vehicles'

function parseValue(raw: string, money: boolean) {
  const value = raw.trim().replace(/[٠-٩]/g, n => String(n.charCodeAt(0) - 1632)).replace('٫', '.')
  if (!(money ? /^\d{1,12}(?:\.\d{1,2})?$/ : /^\d{1,9}$/).test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  return money ? Number(whole) * 100 + Number(fraction.padEnd(2, '0')) : Number(whole)
}

export default function TrafficEntry({ done }: { done: (key: string) => void }) {
  const { t } = useTranslation()
  const [cars, setCars] = useState<Vehicle[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [uncertain, setUncertain] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    getVehicles(controller.signal).then(rows => {
      if (!controller.signal.aborted) setCars(rows.filter(v => !v.isArchived && v.licensePlate))
    }).catch(() => { if (!controller.signal.aborted) setError('traffic.error') })
    return () => controller.abort()
  }, [revision])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || uncertain) return
    const data = new FormData(e.currentTarget)
    const car = cars?.find(v => v.vehicleId === Number(data.get('vehicle')))
    const count = parseValue(String(data.get('count')), false)
    const total = parseValue(String(data.get('total')), true)
    const settlement = parseValue(String(data.get('settlement')), true)
    if (!car || count === null || total === null || settlement === null) {
      setError('traffic.invalid')
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await api.post<{ outcome: string }>('/traffic/observations', {
        vehicleId: car.vehicleId, plate: car.licensePlate,
        reading: { observedAt: new Date().toISOString(), count, total, settlement },
      })
      const outcome = response.data.outcome
      done(outcome === 'Baseline' ? 'traffic.baseline' : outcome === 'Alert' ? 'traffic.alert' : 'traffic.saved')
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setUncertain(status !== 400)
      setError(status === 409 ? 'traffic.conflict' : status === 400 ? 'traffic.invalid' : 'traffic.saveError')
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 text-base'
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-4">
      <p className="text-sm">{t('traffic.manual')}</p>
      {cars && <fieldset disabled={busy || uncertain} className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
        <label>{t('traffic.plate')}
          <select className={field} required name="vehicle" defaultValue="">
            <option value="" disabled>{t('traffic.select')}</option>
            {cars.map(v => <option key={v.vehicleId} value={v.vehicleId}>{v.licensePlate}</option>)}
          </select>
        </label>
        {['count','total','settlement'].map(name => <label key={name}>{t('traffic.' + name)}
          <input className={field} required name={name} dir="ltr" inputMode={name === 'count' ? 'numeric' : 'decimal'} />
        </label>)}
      </fieldset>}
      {error && <p role="alert" className="text-destructive">{t(error)}</p>}
      <div className="flex gap-3">
        {cars && <button type="submit" disabled={busy || uncertain || !cars.length}
          className="min-h-11 rounded-lg bg-primary px-5 text-primary-foreground disabled:opacity-50">{t('common.save')}</button>}
        {!cars && (error ? <button type="button" onClick={() => { setError(''); setRevision(n => n+1) }}>{t('common.retry')}</button>
          : <span>{t('common.loading')}</span>)}
        <button type="button" disabled={busy} onClick={() => done('')}>{t('common.close')}</button>
      </div>
    </form>
  )
}
