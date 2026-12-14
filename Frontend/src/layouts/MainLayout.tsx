import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

import {
  CarFront,
  LayoutDashboard,
  Users,
  Link2,
  FileText,
  CalendarDays,
  Wrench,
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

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/hooks/use-sidebar'

const navigation = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Fleet Management',
    items: [
      { name: 'Vehicles', path: '/vehicles', icon: CarFront },
      { name: 'Drivers', path: '/drivers', icon: Users },
      { name: 'Assignments', path: '/assignments', icon: Link2 },
      { name: 'Agreements', path: '/agreements', icon: FileText },
    ],
  },
  {
    label: 'Operations',
    items: [
      { name: 'Daily Records', path: '/daily-records', icon: CalendarDays },
      { name: 'Expenses', path: '/expenses', icon: Wrench },
      { name: 'Driver Debts', path: '/debts', icon: Wallet },
    ],
  },
  {
    label: 'Insights',
    items: [
      { name: 'History', path: '/history', icon: History },
      { name: 'Reports', path: '/reports', icon: ChartNoAxesCombined },
      { name: 'Settings', path: '/settings', icon: Settings },
    ],
  },
]

interface Props {
  children: ReactNode
  onLogout: () => void
}

function CarrrSidebar({ onLogout }: Pick<Props, 'onLogout'>) {
  const location = useLocation()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-3">
        <Link
          to="/dashboard"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-3 overflow-hidden rounded-lg p-2"
        >
          <CarFront className="size-7 shrink-0" />
          <div className="group-data-[collapsible=icon]:hidden">
            <span className="block text-xl font-bold">Carrr</span>
            <span className="block text-[10px] tracking-widest opacity-70">
              FLEET MANAGEMENT
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        {navigation.map(group => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>
              {group.label}
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map(item => {
                  const Icon = item.icon
                  const active = location.pathname === item.path

                  return (
                    <SidebarMenuItem key={item.path}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.name}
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
                        <span>{item.name}</span>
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
            <p className="text-sm font-semibold">Owner</p>
            <p className="text-xs opacity-70">Administrator</p>
          </div>
        </div>

        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sign out"
              onClick={onLogout}
              className="min-h-11"
            >
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}

function CarrrHeader({ onLogout }: Pick<Props, 'onLogout'>) {
  const location = useLocation()

  const currentPage = navigation
    .flatMap(group => group.items)
    .find(item => item.path === location.pathname)

  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b bg-background px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="size-11" />

        <h1 className="truncate text-base font-semibold">
          {currentPage?.name ?? 'Carrr'}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {import.meta.env.DEV && (
          <Badge variant="outline">Development</Badge>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Sign out"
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
  onLogout,
}: Props) {
  return (
    <SidebarProvider>
      <CarrrSidebar onLogout={onLogout} />

      <SidebarInset className="min-w-0">
        <CarrrHeader onLogout={onLogout} />

        <div className="min-w-0 flex-1 p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}