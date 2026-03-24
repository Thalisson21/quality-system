/**
 * Composition Root — single place where all layers are wired together.
 * Presentation never imports Infrastructure directly; it only sees use-cases.
 */
import { InMemoryContainerRepository } from '../infrastructure/repositories/InMemoryContainerRepository';
import { InMemoryContainerTypeRepository } from '../infrastructure/repositories/InMemoryContainerTypeRepository';
import { InMemoryClientRepository } from '../infrastructure/repositories/InMemoryClientRepository';
import { InMemoryContractRepository } from '../infrastructure/repositories/InMemoryContractRepository';

import { mockContainers } from '../infrastructure/data/mockContainers';
import { mockContainerTypes } from '../infrastructure/data/mockContainerTypes';
import { mockClients } from '../infrastructure/data/mockClients';
import { mockContracts } from '../infrastructure/data/mockContracts';

import { ContainerUseCases } from '../application/use-cases/ContainerUseCases';
import { ContractUseCases } from '../application/use-cases/ContractUseCases';
import { ClientUseCases } from '../application/use-cases/ClientUseCases';
import { ContainerTypeUseCases } from '../application/use-cases/ContainerTypeUseCases';

// ── Repositories (Infrastructure) ─────────────────────────────────────────
const containerRepo = new InMemoryContainerRepository(mockContainers);
const containerTypeRepo = new InMemoryContainerTypeRepository(mockContainerTypes);
const clientRepo = new InMemoryClientRepository(mockClients);
const contractRepo = new InMemoryContractRepository(mockContracts);

// Sync container statuses with contracts on boot
function syncContainerStatuses() {
  const contracts = contractRepo.findAll();
  const containers = containerRepo.findAll();

  for (const container of containers) {
    const activeContract = contracts.find(
      (c) =>
        c.status === 'ACTIVE' &&
        c.items.some((item) => item.containerId === container.id),
    );
    if (activeContract && container.status !== 'MAINTENANCE') {
      containerRepo.save({
        ...container,
        status: 'RENTED',
        currentContractId: activeContract.id,
        expectedAvailableDate: activeContract.expectedEndDate,
      });
    }
  }
}
syncContainerStatuses();

// ── Use Cases (Application) ────────────────────────────────────────────────
export const containerUseCases = new ContainerUseCases(containerRepo, contractRepo);
export const contractUseCases = new ContractUseCases(contractRepo, containerRepo);
export const clientUseCases = new ClientUseCases(clientRepo);
export const containerTypeUseCases = new ContainerTypeUseCases(containerTypeRepo);
