import VehiclesPage from '../pages/VehiclesPage'

import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  CarFront,
  LayoutDashboard,
  Users,
  FileText,
  CalendarDays,
  Wrench,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Vehicles', icon: CarFront },
  { name: 'Drivers', icon: Users },
  { name: 'Agreements', icon: FileText },
  { name: 'Daily Records', icon: CalendarDays },
  { name: 'Maintenance', icon: Wrench },
  { name: 'Debts', icon: Wallet },
  { name: 'Reports', icon: ChartNoAxesCombined },
  { name: 'Settings', icon: Settings },
]

interface Props {
  children: ReactNode
  onLogout: () => void
}

export default function MainLayout({
  children,
  onLogout,
}: Props) {
  const [active, setActive] = useState('Dashboard')
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#f5f7f4]">

      {menuOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-brand-100 flex flex-col transition-transform lg:translate-x-0 ${
        menuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>

        <div className="p-6 flex items-center gap-3 border-b border-brand-100">
          <div className="bg-brand-700 text-white p-3 rounded-xl">
            <CarFront size={26} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-brand-700">
              Carrr
            </h1>
            <p className="text-[10px] tracking-widest text-gray-500">
              FLEET MANAGEMENT
            </p>
          </div>

          <button
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="lg:hidden ml-auto"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <p className="text-[11px] tracking-widest text-gray-400 px-3 mb-4">
            WORKSPACE
          </p>

          <div className="space-y-1">
            {navigation.map(item => {
              const Icon = item.icon

              return (
                <button
                  key={item.name}
                  onClick={() => {
                    setActive(item.name)
                    setMenuOpen(false)
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-left transition-colors ${
                    active === item.name
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Icon size={19} />
                  {item.name}
                </button>
              )
            })}
          </div>
        </nav>

        <div className="border-t border-brand-100 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-brand-50 flex items-center justify-center font-bold text-brand-700">
              O
            </div>
            <div>
              <p className="text-sm font-semibold">Owner</p>
              <p className="text-xs text-gray-500">Administrator</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-600 hover:bg-red-50 hover:text-red-700 rounded-lg"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>

      </aside>

      <div className="lg:ml-64">

        <header className="bg-white border-b border-brand-100 h-20 flex items-center justify-between px-5 md:px-8">

          <div className="flex items-center gap-3">
            <button
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
              className="lg:hidden"
            >
              <Menu size={24} />
            </button>

            <h2 className="text-lg font-semibold text-brand-900">
              {active}
            </h2>
          </div>

          <div className="flex items-center gap-2 text-brand-700 text-sm">
            <ShieldCheck size={18} />
            <span className="hidden sm:inline">Owner Portal</span>
          </div>

        </header>

        <main className="p-5 md:p-8">
          {active === 'Dashboard' ? children : active === 'Vehicles' ? <VehiclesPage /> : (
            <section className="bg-white border border-brand-100 rounded-xl p-8">
              <h2 className="text-2xl font-semibold">
                {active}
              </h2>
              <p className="text-gray-500 mt-3">
                This module is under development.
              </p>
            </section>
          )}
        </main>

      </div>

    </div>
  )
}

