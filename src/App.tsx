import { useState } from 'react';
import { AppProvider } from './presentation/context/AppContext';
import { Layout, type Page } from './presentation/components/layout/Layout';
import { DashboardPage } from './presentation/pages/DashboardPage';
import { ContainersPage } from './presentation/pages/ContainersPage';
import { ContractsPage } from './presentation/pages/ContractsPage';
import { ClientsPage } from './presentation/pages/ClientsPage';
import { TimelinePage } from './presentation/pages/TimelinePage';
import { AvailabilityPage } from './presentation/pages/AvailabilityPage';
import { ContainerTypesPage } from './presentation/pages/ContainerTypesPage';

function Pages({ current }: { current: Page }) {
  switch (current) {
    case 'dashboard':    return <DashboardPage />;
    case 'containers':   return <ContainersPage />;
    case 'contracts':    return <ContractsPage />;
    case 'clients':      return <ClientsPage />;
    case 'timeline':     return <TimelinePage />;
    case 'availability': return <AvailabilityPage />;
    case 'types':        return <ContainerTypesPage />;
    default:             return <DashboardPage />;
  }
}

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');

  return (
    <AppProvider>
      <Layout currentPage={page} onNavigate={setPage}>
        <Pages current={page} />
      </Layout>
    </AppProvider>
  );
}
