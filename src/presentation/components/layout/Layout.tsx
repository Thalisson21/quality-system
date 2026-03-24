import { useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import {
  LayoutDashboard,
  Container,
  FileText,
  Users,
  CalendarRange,
  Search,
  Menu,
  Settings,
} from 'lucide-react';

export type Page = 'dashboard' | 'containers' | 'contracts' | 'clients' | 'timeline' | 'availability' | 'types';

interface NavItem {
  id: Page;
  label: string;
  icon: ReactNode;
  group?: string;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { id: 'timeline', label: 'Timeline', icon: <CalendarRange size={18} />, group: 'Operacional' },
  { id: 'availability', label: 'Disponibilidade', icon: <Search size={18} />, group: 'Operacional' },
  { id: 'containers', label: 'Contêineres', icon: <Container size={18} />, group: 'Cadastros' },
  { id: 'contracts', label: 'Contratos', icon: <FileText size={18} />, group: 'Cadastros' },
  { id: 'clients', label: 'Clientes', icon: <Users size={18} />, group: 'Cadastros' },
  { id: 'types', label: 'Tipos', icon: <Settings size={18} />, group: 'Cadastros' },
];

interface LayoutProps {
  children: ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

export function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const groups = ['', 'Operacional', 'Cadastros'];

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-30 w-64 bg-gray-900 flex flex-col transition-transform duration-200',
          'lg:relative lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-700">
          <div className="w-8 h-8 bg-violet-500 rounded-lg flex items-center justify-center">
            <Container size={16} className="text-white" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm leading-tight">ContainerCRM</p>
            <p className="text-gray-400 text-xs">Gestão de Locação</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {groups.map((group) => {
            const items = navItems.filter((item) => (item.group ?? '') === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="mb-4">
                {group && (
                  <p className="px-3 mb-1 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {group}
                  </p>
                )}
                {items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { onNavigate(item.id); setSidebarOpen(false); }}
                    className={clsx(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer mb-0.5',
                      currentPage === item.id
                        ? 'bg-violet-600 text-white'
                        : 'text-gray-300 hover:bg-gray-800 hover:text-white',
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-700">
          <p className="text-gray-500 text-xs">MVP v1.0 – dados fictícios</p>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 lg:px-6 py-3.5 flex items-center gap-4 shrink-0">
          <button
            className="lg:hidden text-gray-500 hover:text-gray-700 cursor-pointer"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>
          <h1 className="text-lg font-semibold text-gray-900">
            {navItems.find((n) => n.id === currentPage)?.label ?? ''}
          </h1>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
