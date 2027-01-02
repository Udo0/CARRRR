import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'

export default function TrafficBell() {
  const { t } = useTranslation()
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    let request: AbortController | undefined
    function update() {
      if (document.hidden) return
      request?.abort()
      const controller = new AbortController()
      request = controller
      api.get<number>('/traffic/alerts/count', { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setCount(data) })
        .catch(() => { if (!controller.signal.aborted) setCount(null) })
    }
    update()
    const timer = window.setInterval(update, 60000)
    window.addEventListener('traffic-refresh', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      request?.abort()
      window.clearInterval(timer)
      window.removeEventListener('traffic-refresh', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return (
    <Link to="/traffic" className="relative grid size-11 place-items-center rounded-full hover:bg-muted"
      aria-label={t('navigation.traffic') + (count === null ? '' : ' (' + count + ')')}>
      <Bell className="size-5" />
      {count !== null && count > 0 && (
        <span className="absolute end-0 top-0 rounded-full bg-red-700 px-1.5 text-xs font-semibold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
