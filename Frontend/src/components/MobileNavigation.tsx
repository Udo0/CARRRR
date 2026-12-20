import { CarFront, House, Menu, Plus, Receipt } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router-dom'
import { useSidebar } from '@/hooks/use-sidebar'

const tabs = [
  { to: '/dashboard', label: 'navigation.home', icon: House },
  { to: '/vehicles', label: 'navigation.vehicles', icon: CarFront },
  { to: '/daily-records', label: 'navigation.dailyEntry', icon: Plus },
  { to: '/expenses', label: 'navigation.expenses', icon: Receipt },
]

const target = 'flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-center text-[11px] font-medium leading-4 focus-visible:outline-2 focus-visible:outline-brand-700'

export default function MobileNavigation() {
  const { t } = useTranslation()
  const { isMobile, openMobile, setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  if (!isMobile) return null

  const moreActive = openMobile || !tabs.some(tab => tab.to === pathname)

  return (
    <nav
      data-testid="mobile-navigation"
      aria-label={t('navigation.mobileNav')}
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-border bg-background pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] shadow-[0_-4px_18px_rgba(0,0,0,0.05)] md:hidden"
    >
      {tabs.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          state={to === '/daily-records' ? { quickCollection: true } : undefined}
          end
          className={({ isActive }) =>
            target + (isActive
              ? ' bg-brand-50 text-brand-700'
              : ' text-muted-foreground active:bg-accent')
          }
        >
          {to === '/daily-records' ? (
            <span className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-white shadow-sm">
              <Icon size={22} aria-hidden="true" />
            </span>
          ) : (
            <Icon size={21} aria-hidden="true" />
          )}
          <span>{t(label)}</span>
        </NavLink>
      ))}
      <button
        type="button"
        aria-expanded={openMobile}
        aria-haspopup="dialog"
        onClick={() => setOpenMobile(true)}
        className={target + (moreActive
          ? ' bg-brand-50 text-brand-700'
          : ' text-muted-foreground active:bg-accent')}
      >
        <Menu size={21} aria-hidden="true" />
        <span>{t('navigation.more')}</span>
      </button>
    </nav>
  )
}
