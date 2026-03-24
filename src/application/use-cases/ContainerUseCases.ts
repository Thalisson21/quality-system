import type { Container } from '../../domain/entities/Container';
import type { IContainerRepository } from '../interfaces/IContainerRepository';
import type { IContractRepository } from '../interfaces/IContractRepository';
import { isContainerAvailableForPeriod } from '../../domain/rules/ContainerRules';

export class ContainerUseCases {
  private containerRepo: IContainerRepository;
  private contractRepo: IContractRepository;

  constructor(containerRepo: IContainerRepository, contractRepo: IContractRepository) {
    this.containerRepo = containerRepo;
    this.contractRepo = contractRepo;
  }

  getAll(): Container[] {
    return this.containerRepo.findAll();
  }

  getById(id: string): Container | undefined {
    return this.containerRepo.findById(id);
  }

  create(data: Omit<Container, 'id'>): Container {
    const container: Container = { ...data, id: crypto.randomUUID() };
    this.containerRepo.save(container);
    return container;
  }

  update(id: string, data: Partial<Omit<Container, 'id'>>): Container {
    const existing = this.containerRepo.findById(id);
    if (!existing) throw new Error(`Container ${id} not found`);
    const updated = { ...existing, ...data };
    this.containerRepo.save(updated);
    return updated;
  }

  delete(id: string): void {
    const contracts = this.contractRepo.findAll();
    const isInActiveContract = contracts.some(
      (c) => c.status === 'ACTIVE' && c.items.some((item) => item.containerId === id),
    );
    if (isInActiveContract) {
      throw new Error('Cannot delete a container that is part of an active contract.');
    }
    this.containerRepo.delete(id);
  }

  searchAvailable(startDate: Date, endDate: Date): Container[] {
    const contracts = this.contractRepo.findAll();
    return this.containerRepo.findAll().filter(
      (c) =>
        c.status !== 'MAINTENANCE' &&
        isContainerAvailableForPeriod(c.id, startDate, endDate, contracts),
    );
  }
}
