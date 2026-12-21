import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Wifi, WifiOff } from 'lucide-react'

import { useNetworkStatus } from '@/hooks/use-network-status'

export default function NetworkStatusBanner() {
  const { t } = useTranslation()
  const { isOnline } = useNetworkStatus()

  const [previousOnline, setPreviousOnline] = useState(isOnline)
  const [showRestored, setShowRestored] = useState(false)

  if (previousOnline !== isOnline) {
    setPreviousOnline(isOnline)
    setShowRestored(isOnline)
  }

  useEffect(() => {
    if (!showRestored || !isOnline) return

    const timer = window.setTimeout(() => {
      setShowRestored(false)
    }, 3000)

    return () => window.clearTimeout(timer)
  }, [isOnline, showRestored])

  if (isOnline && !showRestored) return null

  const Icon = isOnline ? Wifi : WifiOff

  return (
    <div
      data-testid="network-status-banner"
      data-status={isOnline ? 'restored' : 'offline'}
      role={isOnline ? 'status' : 'alert'}
      aria-atomic="true"
      className="
        pointer-events-none fixed inset-x-0 z-[100]
        top-[calc(env(safe-area-inset-top,0px)+0.5rem)]
        flex justify-center
        pl-[calc(0.75rem+env(safe-area-inset-left,0px))]
        pr-[calc(0.75rem+env(safe-area-inset-right,0px))]
      "
    >
      <div
        className={
          'flex w-full max-w-md items-center justify-center ' +
          'gap-2 rounded-xl px-4 py-3 text-center ' +
          'text-sm font-medium text-white shadow-lg ' +
          (isOnline ? 'bg-emerald-700' : 'bg-red-700')
        }
      >
        <Icon
          size={19}
          aria-hidden="true"
          className="shrink-0"
        />

        <span>
          {isOnline
            ? t('networkStatus.restored')
            : t('networkStatus.offline')}
        </span>
      </div>
    </div>
  )
}
