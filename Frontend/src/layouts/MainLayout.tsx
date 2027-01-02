import TrafficBell from '@/components/TrafficBell'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import {
  CarFront,
  LayoutDashboard,
  Users,
  Link2,
  FileText,
  CalendarDays,
  Wrench,
  Bell,
  Wallet,
  History,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  ShieldCheck,
} from 'lucide-react'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from '@/components/ui/sidebar'

import { TooltipProvider } from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/hooks/use-sidebar'
import MobileNavigation from '@/components/MobileNavigation'
import LanguageSwitcher from '@/components/LanguageSwitcher'

const navigation = [
  {
    label: 'mainLayout.overview',
    items: [
      { name: 'navigation.dashboard', path: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'mainLayout.fleetManagement',
    items: [
      { name: 'navigation.vehicles', path: '/vehicles', icon: CarFront },
      { name: 'navigation.drivers', path: '/drivers', icon: Users },
      { name: 'navigation.assignments', path: '/assignments', icon: Link2 },
      { name: 'navigation.agreements', path: '/agreements', icon: FileText },
    ],
  },
  {
    label: 'mainLayout.operations',
    items: [
      { name: 'navigation.dailyRecords', path: '/daily-records', icon: CalendarDays },
      { name: 'navigation.expenses', path: '/expenses', icon: Wrench },
      { name: 'navigation.traffic', path: '/traffic', icon: Bell },
      { name: 'mainLayout.driverDebts', path: '/debts', icon: Wallet },
    ],
  },
  {
    label: 'mainLayout.insights',
    items: [
      { name: 'mainLayout.history', path: '/history', icon: History },
      { name: 'navigation.reports', path: '/reports', icon: ChartNoAxesCombined },
      { name: 'mainLayout.settings', path: '/settings', icon: Settings },
    ],
  },
]

interface Props {
  trafficEnabled?: boolean
  children: ReactNode
  onLogout: () => void
}

function CarrrSidebar({ onLogout, trafficEnabled }: Omit<Props, 'children'>) {
  const { t, i18n } = useTranslation()
  const isArabic = i18n.resolvedLanguage === 'ar'
  const location = useLocation()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon" side={isArabic ? 'right' : 'left'} dir={isArabic ? 'rtl' : 'ltr'}>
      <SidebarHeader className="p-3">
        <Link
          to="/dashboard"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-3 overflow-hidden rounded-lg p-2"
        >
          <CarFront className="size-7 shrink-0" />
          <div className="group-data-[collapsible=icon]:hidden">
            <span className="block text-xl font-bold">Carrr</span>
            <span className="block text-[10px] tracking-widest rtl:tracking-normal opacity-70">
              {t('mainLayout.fleetManagement')}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        {navigation.map(group => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>
              {t(group.label)}
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map(item => {
                  if (item.path === '/traffic' && !trafficEnabled) return null
                  const Icon = item.icon
                  const active = location.pathname === item.path

                  return (
                    <SidebarMenuItem key={item.path}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={t(item.name)}
                        className="min-h-11"
                        render={
                          <Link
                            to={item.path}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setOpenMobile(false)}
                          />
                        }
                      >
                        <Icon />
                        <span>{t(item.name)}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-3 overflow-hidden p-2">
          <ShieldCheck className="size-6 shrink-0" />
          <div className="group-data-[collapsible=icon]:hidden">
            <p className="text-sm font-semibold">{t('mainLayout.owner')}</p>
            <p className="text-xs opacity-70">{t('mainLayout.administrator')}</p>
          </div>
        </div>

        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t('navigation.logout')}
              onClick={onLogout}
              className="min-h-11"
            >
              <LogOut />
              <span>{t('navigation.logout')}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}

function CarrrHeader({ onLogout, trafficEnabled }: Omit<Props, 'children'>) {
  const { t } = useTranslation()
  const location = useLocation()

  const currentPage = navigation
    .flatMap(group => group.items)
    .find(item => item.path === location.pathname)

  return (
    <header className="sticky top-0 z-20 flex min-h-[calc(4rem+env(safe-area-inset-top,0px))] items-center justify-between gap-3 border-b bg-background pt-[env(safe-area-inset-top,0px)] pl-[calc(1rem+env(safe-area-inset-left,0px))] pr-[calc(1rem+env(safe-area-inset-right,0px))] md:pl-[calc(1.5rem+env(safe-area-inset-left,0px))] md:pr-[calc(1.5rem+env(safe-area-inset-right,0px))]">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="size-11" aria-label={t('mainLayout.toggleSidebar')} />

        <h1 className="truncate text-base font-semibold">
          {currentPage ? t(currentPage.name) : 'Carrr'}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {trafficEnabled && <TrafficBell />}
        <LanguageSwitcher />

        {import.meta.env.DEV && (
          <Badge variant="outline" className="hidden md:inline-flex">{t('mainLayout.development')}</Badge>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={t('navigation.logout')}
          onClick={onLogout}
        >
          <LogOut />
        </Button>
      </div>
    </header>
  )
}

export default function MainLayout({
  children,
  trafficEnabled,
  onLogout,
}: Props) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <CarrrSidebar onLogout={onLogout} trafficEnabled={trafficEnabled} />

        <SidebarInset className="min-w-0 max-md:pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
          <CarrrHeader onLogout={onLogout} trafficEnabled={trafficEnabled} />

          <div className="min-w-0 flex-1 py-4 pl-[calc(1rem+env(safe-area-inset-left,0px))] pr-[calc(1rem+env(safe-area-inset-right,0px))] md:pt-6 md:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:pl-[calc(1.5rem+env(safe-area-inset-left,0px))] md:pr-[calc(1.5rem+env(safe-area-inset-right,0px))]">
            {children}
          </div>
        </SidebarInset>
        <MobileNavigation />
      </SidebarProvider>
    </TooltipProvider>
  )
}
