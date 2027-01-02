import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowUpRight, Bell, CheckCircle2, Copy, History, Plus, RefreshCw } from 'lucide-react'
import { api, ApiError } from '@/api/client'
import TrafficEntry from '@/components/TrafficEntry'

type Values = {
  checkId: number
  vehicleId: number
  plate: string
  observedAt: string | null
  fineCount: number | null
  total: number | null
  settlement: number | null
}
type Pending = Values & {
  previousCount: number
  previousTotal: number
  difference: number
  countChange: number
}
type Check = Values & {
  checkedAt: string
  status: 'pending' | 'recorded' | 'resolved' | 'failed'
  actor: string
  notes?: string
  resolvedAt?: string
  resolvedBy?: string
}
type Row = Pending | Check
type View = 'alerts' | 'checks'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-50'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50'

function Item({ row, reviewed }: { row: Row; reviewed: () => void }) {
  const { t, i18n } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar-EG' : 'en-EG'
  const money = (value: number | null, signed = false) => value === null ? '—' :
    (value / 100).toLocaleString(locale, {
      style: 'currency', currency: 'EGP', minimumFractionDigits: 0, maximumFractionDigits: 2,
      signDisplay: signed ? 'exceptZero' : 'auto',
    })
  const date = (value: string) => new Date(value).toLocaleString(locale, {
    timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short',
  })
  const alert = 'previousCount' in row ? row : null
  const status = 'status' in row ? row.status : 'pending'
  const actor = (name: string) => name === 'owner' ? t('traffic.owner') : name === 'provider' ? t('traffic.provider') : name

  async function resolve(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!note.trim() || busy) return
    setBusy(true)
    try {
      await api.post('/traffic/alerts/' + row.checkId + '/resolve', { notes: note.trim() })
      reviewed()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'traffic.conflict' : 'traffic.saveError')
      setBusy(false)
    }
  }

  return (
    <article className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1">
            <h3 className="select-all break-all text-lg font-bold"><bdi>{row.plate}</bdi></h3>
            <button type="button" aria-label={t('traffic.copy')} className="grid size-11 place-items-center rounded-lg hover:bg-muted"
              onClick={async () => {
                try { await navigator.clipboard.writeText(row.plate); setCopyStatus('traffic.copied') }
                catch { setCopyStatus('traffic.copyError') }
              }}><Copy className="size-4" /></button>
          </div>
          {copyStatus && <p role="status" className="text-xs">{t(copyStatus)}</p>}
          <p className="text-xs text-muted-foreground">
            {date('checkedAt' in row ? row.observedAt ?? row.checkedAt : row.observedAt!)}
            {'actor' in row && ' · ' + actor(row.actor)}
          </p>
        </div>
        <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (status === 'pending'
          ? 'bg-amber-100 text-amber-900' : status === 'failed' ? 'bg-red-100 text-red-900' : 'bg-muted text-foreground')}>
          {t('traffic.' + status)}
        </span>
      </header>
      {status !== 'failed' && (
        <dl className="grid grid-cols-2 gap-4 rounded-xl bg-muted/60 p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">{t('traffic.count')}</dt>
            <dd className="mt-1 text-lg font-bold">{row.fineCount}
              {alert && <bdi className="ms-2 text-sm font-medium">{alert.countChange.toLocaleString(locale, { signDisplay: 'exceptZero' })}</bdi>}
            </dd>
            {alert && <dd className="text-xs text-muted-foreground">{t('traffic.before')} {alert.previousCount}</dd>}
          </div>
          <div className="col-span-2 row-start-1 sm:col-span-1 sm:row-auto">
            <dt className="text-muted-foreground">{t('traffic.total')}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-lg font-bold"><bdi>{money(row.total)}</bdi>
              {alert && <bdi className="text-sm font-medium">{money(alert.difference, true)}</bdi>}
            </dd>
            {alert && <dd className="text-xs text-muted-foreground">{t('traffic.before')} <bdi>{money(alert.previousTotal)}</bdi></dd>}
          </div>
          <div><dt className="text-muted-foreground">{t('traffic.settlement')}</dt>
            <dd className="mt-1 font-semibold"><bdi>{money(row.settlement)}</bdi></dd></div>
        </dl>
      )}
      {'resolvedBy' in row && row.resolvedBy && <div className="break-words text-sm">
        <p className="text-xs text-muted-foreground">{t('traffic.reviewer')} {actor(row.resolvedBy)} · {row.resolvedAt && date(row.resolvedAt)}</p>
        <p dir="auto" className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{row.notes}</p>
      </div>}
      <div className="flex flex-wrap gap-2">
        <a href="https://ppo.gov.eg/tr" target="_blank" rel="noopener noreferrer" className={button}>
          {t('traffic.portal')}<ArrowUpRight className="size-4" />
        </a>
        <Link className={button} to={'/history?vehicleId=' + row.vehicleId}><History className="size-4" />{t('traffic.history')}</Link>
      </div>
      {alert && <form onSubmit={resolve} className="space-y-3 border-t pt-4">
        <label className="block text-sm font-medium">{t('traffic.note')}
          <textarea required maxLength={500} rows={2} disabled={busy} value={note} onChange={e => setNote(e.target.value)}
            className="mt-2 block w-full rounded-xl border bg-background p-3 text-base" />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
        <button className={primary} disabled={busy || !note.trim() || !!error}>
          <CheckCircle2 className="size-4" />{t('traffic.resolve')}
        </button>
      </form>}
    </article>
  )
}

export default function TrafficPage() {
  const { t } = useTranslation()
  const [view, setView] = useState<View>('alerts')
  const [entry, setEntry] = useState(false)
  const [message, setMessage] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [pages, setPages] = useState<number[]>([])
  const [revision, setRevision] = useState(0)
  const cursor = pages.at(-1)

  useEffect(() => {
    const controller = new AbortController()
    const params = view === 'alerts' ? { after: cursor } : { before: cursor }
    api.get<Row[]>('/traffic/' + view, { params, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error()
        if (!controller.signal.aborted) setRows(data)
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [view, cursor, revision])

  function load(next: View, stack: number[] = [], feedback = '') {
    setRows(null)
    setFailed(false)
    setView(next)
    setPages(stack)
    setMessage(feedback)
    setRevision(n => n + 1)
    window.dispatchEvent(new Event('traffic-refresh'))
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">{t('navigation.traffic')}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{t('traffic.hint')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => load(view)}><RefreshCw className="size-4" />{t('traffic.refresh')}</button>
          <button type="button" className={primary} onClick={() => setEntry(true)} disabled={entry}><Plus className="size-4" />{t('traffic.add')}</button>
        </div>
      </header>
      {entry && <TrafficEntry done={key => { setEntry(false); load(key === 'traffic.alert' ? 'alerts' : 'checks', [], key) }} />}
      {message && <p role="status" className="rounded-xl bg-muted p-3 text-sm font-medium">{t(message)}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex max-w-full gap-1 rounded-xl border bg-muted p-1">
          {(['alerts','checks'] as const).map(tab => (
            <button key={tab} type="button" aria-pressed={view === tab} onClick={() => load(tab)}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium aria-pressed:bg-card aria-pressed:shadow-sm">
              {tab === 'alerts' ? <Bell className="size-4 shrink-0" /> : <History className="size-4 shrink-0" />}
              {t(tab === 'alerts' ? 'traffic.review' : 'traffic.log')}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">{t('traffic.cairo')}</span>
      </div>
      {failed ? <div role="alert" className="space-y-3 rounded-xl border bg-card p-5">
        <p>{t('traffic.error')}</p><button className={button} onClick={() => load(view, pages)}>{t('common.retry')}</button>
      </div> : rows === null ? <p role="status">{t('common.loading')}</p> : <>
        {!rows.length && <div role="status" className="rounded-2xl border bg-card px-4 py-12 text-center">
          <CheckCircle2 className="mx-auto mb-3 size-8 text-primary" />
          {t(pages.length ? 'common.noData' : view === 'alerts' ? 'traffic.empty' : 'traffic.none')}
        </div>}
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {rows.map(row => <Item key={row.checkId} row={row} reviewed={() => load(view, [], 'traffic.resolved')} />)}
        </div>
        <div className="flex flex-wrap gap-2">
          {pages.length > 0 && <button className={button} onClick={() => load(view, pages.slice(0,-1))}>{t('traffic.back')}</button>}
          {rows.length === 100 && <button className={button} onClick={() => load(view, [...pages, rows[99].checkId])}>{t('traffic.more')}</button>}
        </div>
      </>}
    </section>
  )
}
