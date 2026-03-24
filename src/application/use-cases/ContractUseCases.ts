import type { Contract, ContractItem } from '../../domain/entities/Contract';
import type { IContractRepository } from '../interfaces/IContractRepository';
import type { IContainerRepository } from '../interfaces/IContainerRepository';
import { isContainerAvailableForPeriod } from '../../domain/rules/ContainerRules';

export interface CreateContractInput {
  clientId: string;
  items: ContractItem[];
  startDate: string;
  expectedEndDate: string;
  totalValue?: number;
  notes: string;
}

export class ContractUseCases {
  private contractRepo: IContractRepository;
  private containerRepo: IContainerRepository;

  constructor(contractRepo: IContractRepository, containerRepo: IContainerRepository) {
    this.contractRepo = contractRepo;
    this.containerRepo = containerRepo;
  }

  getAll(): Contract[] {
    return this.contractRepo.findAll();
  }

  getById(id: string): Contract | undefined {
    return this.contractRepo.findById(id);
  }

  getByClient(clientId: string): Contract[] {
    return this.contractRepo.findAll().filter((c) => c.clientId === clientId);
  }

  create(input: CreateContractInput): Contract {
    if (input.items.length === 0) throw new Error('A contract must have at least one container.');
    const start = new Date(input.startDate);
    const end = new Date(input.expectedEndDate);
    const existingContracts = this.contractRepo.findAll();

    for (const item of input.items) {
      if (!isContainerAvailableForPeriod(item.containerId, start, end, existingContracts)) {
        const container = this.containerRepo.findById(item.containerId);
        throw new Error(
          `Container ${container?.serialNumber ?? item.containerId} is not available for the selected period.`,
        );
      }
    }

    const autoTotal = input.items.reduce((sum, item) => sum + item.unitValue, 0);
    const isManual = input.totalValue !== undefined && input.totalValue !== autoTotal;

    const contract: Contract = {
      id: crypto.randomUUID(),
      clientId: input.clientId,
      items: input.items,
      totalValue: isManual ? input.totalValue! : autoTotal,
      isManualTotal: isManual,
      startDate: input.startDate,
      expectedEndDate: input.expectedEndDate,
      status: 'ACTIVE',
      notes: input.notes,
    };

    this.contractRepo.save(contract);

    for (const item of input.items) {
      const container = this.containerRepo.findById(item.containerId);
      if (container) {
        this.containerRepo.save({
          ...container,
          status: 'RENTED',
          currentContractId: contract.id,
          expectedAvailableDate: input.expectedEndDate,
        });
      }
    }

    return contract;
  }

  updateStatus(id: string, status: Contract['status']): Contract {
    const contract = this.contractRepo.findById(id);
    if (!contract) throw new Error(`Contract ${id} not found`);
    const updated = { ...contract, status };
    this.contractRepo.save(updated);

    if (status === 'COMPLETED' || status === 'CANCELLED') {
      for (const item of contract.items) {
        const container = this.containerRepo.findById(item.containerId);
        if (container && container.currentContractId === id) {
          this.containerRepo.save({
            ...container,
            status: 'AVAILABLE',
            currentContractId: null,
            expectedAvailableDate: null,
          });
        }
      }
    }
    return updated;
  }

  delete(id: string): void {
    const contract = this.contractRepo.findById(id);
    if (!contract) return;
    if (contract.status === 'ACTIVE') {
      throw new Error('Cannot delete an active contract. Cancel it first.');
    }
    this.contractRepo.delete(id);
  }
}
