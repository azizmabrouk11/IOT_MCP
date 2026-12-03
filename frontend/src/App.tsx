import Devices from './pages/Devices'
import Dashboard from './pages/Dashboard'
import Security from './pages/Security'
import HistoryPage from './pages/History'
import Approvals from './pages/Approvals'
import Audit from './pages/Audit'
import { LiveDataProvider } from './context/LiveDataContext'
import { useState } from 'react'
import { NavLink, Routes, Route, Navigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Cpu,
  History,
  Shield,
  ClipboardCheck,
  FileText,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react'

const navigation = [
  { name: 'Overview', path: '/overview', icon: LayoutDashboard },
  { name: 'Devices', path: '/devices', icon: Cpu },
  { name: 'History', path: '/history', icon: History },
  { name: 'Security', path: '/security', icon: Shield },
  { name: 'Approvals', path: '/approvals', icon: ClipboardCheck },
  { name: 'Audit', path: '/audit', icon: FileText },
]

export default function App() {
  const [darkMode, setDarkMode] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <LiveDataProvider>
      <div className={darkMode ? 'dark' : ''}>
        <div className="flex min-h-screen bg-gray-50 text-gray-900 dark:bg-[#0b1120] dark:text-gray-100">

          {/* Sidebar */}
          <aside
            className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform dark:border-gray-800 dark:bg-[#111827] lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
          >
            <div className="flex h-20 items-center justify-between border-b border-gray-200 px-6 dark:border-gray-800">
              <div>
                <h1 className="text-xl font-bold tracking-wide text-blue-600">
                  NEXUS IoT
                </h1>
                <p className="text-xs text-gray-500">Smart monitoring system</p>
              </div>

              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden"
                aria-label="Close sidebar"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex-1 space-y-2 px-4 py-6">
              <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Workspace
              </p>

              {navigation.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white'
                    }`
                  }
                >
                  <Icon size={19} />
                  {name}
                </NavLink>
              ))}
            </nav>

            <div className="border-t border-gray-200 p-4 dark:border-gray-800">
              <p className="text-xs text-gray-400">NEXUS IoT Dashboard</p>
              <p className="mt-1 text-xs text-gray-500">Version 1.0.0</p>
            </div>
          </aside>

          {/* Main area */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-20 items-center justify-between border-b border-gray-200 bg-white px-5 dark:border-gray-800 dark:bg-[#111827] sm:px-8">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden"
                  aria-label="Open sidebar"
                >
                  <Menu size={22} />
                </button>

                <div>
                  <h2 className="font-semibold">Dashboard</h2>
                  <p className="text-xs text-gray-500">
                    Monitor and manage your IoT system
                  </p>
                </div>
              </div>

              <button
                onClick={() => setDarkMode(!darkMode)}
                className="rounded-lg border border-gray-200 p-2.5 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun size={19} /> : <Moon size={19} />}
              </button>
            </header>

            <main className="flex-1 p-5 sm:p-8">
              <Routes>
                <Route path="/" element={<Navigate to="/overview" replace />} />
                <Route path="/overview" element={<Dashboard />} />
                <Route path="/devices" element={<Devices />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/security" element={<Security />} />
                <Route path="/approvals" element={<Approvals />} />
                <Route path="/audit" element={<Audit />} />
              </Routes>
            </main>
          </div>
        </div>
      </div>
    </LiveDataProvider>
  )
}
