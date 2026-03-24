import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import type { Container } from '../../domain/entities/Container';
import type { ContainerType } from '../../domain/entities/ContainerType';
import type { Client } from '../../domain/entities/Client';
import type { Contract } from '../../domain/entities/Contract';
import {
  containerUseCases,
  contractUseCases,
  clientUseCases,
  containerTypeUseCases,
} from '../../main/compositionRoot';

interface AppState {
  containers: Container[];
  containerTypes: ContainerType[];
  clients: Client[];
  contracts: Contract[];
}

interface AppContextValue extends AppState {
  refreshAll: () => void;
  // container actions
  createContainer: typeof containerUseCases.create;
  updateContainer: typeof containerUseCases.update;
  deleteContainer: typeof containerUseCases.delete;
  searchAvailable: typeof containerUseCases.searchAvailable;
  // contract actions
  createContract: typeof contractUseCases.create;
  updateContractStatus: typeof contractUseCases.updateStatus;
  deleteContract: typeof contractUseCases.delete;
  // client actions
  createClient: typeof clientUseCases.create;
  updateClient: typeof clientUseCases.update;
  deleteClient: typeof clientUseCases.delete;
  // type actions
  createContainerType: typeof containerTypeUseCases.create;
  updateContainerType: typeof containerTypeUseCases.update;
  deleteContainerType: typeof containerTypeUseCases.delete;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadState(): AppState {
  return {
    containers: containerUseCases.getAll(),
    containerTypes: containerTypeUseCases.getAll(),
    clients: clientUseCases.getAll(),
    contracts: contractUseCases.getAll(),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);

  const refreshAll = useCallback(() => {
    setState(loadState());
  }, []);

  function wrap<T extends unknown[], R>(fn: (...args: T) => R) {
    return (...args: T): R => {
      const result = fn(...args);
      refreshAll();
      return result;
    };
  }

  const value: AppContextValue = {
    ...state,
    refreshAll,
    createContainer: wrap(containerUseCases.create.bind(containerUseCases)),
    updateContainer: wrap(containerUseCases.update.bind(containerUseCases)),
    deleteContainer: wrap(containerUseCases.delete.bind(containerUseCases)),
    searchAvailable: containerUseCases.searchAvailable.bind(containerUseCases),
    createContract: wrap(contractUseCases.create.bind(contractUseCases)),
    updateContractStatus: wrap(contractUseCases.updateStatus.bind(contractUseCases)),
    deleteContract: wrap(contractUseCases.delete.bind(contractUseCases)),
    createClient: wrap(clientUseCases.create.bind(clientUseCases)),
    updateClient: wrap(clientUseCases.update.bind(clientUseCases)),
    deleteClient: wrap(clientUseCases.delete.bind(clientUseCases)),
    createContainerType: wrap(containerTypeUseCases.create.bind(containerTypeUseCases)),
    updateContainerType: wrap(containerTypeUseCases.update.bind(containerTypeUseCases)),
    deleteContainerType: wrap(containerTypeUseCases.delete.bind(containerTypeUseCases)),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
