import type { Contract } from '../../domain/entities/Contract';
import type { IContractRepository } from '../../application/interfaces/IContractRepository';

export class InMemoryContractRepository implements IContractRepository {
  private store: Map<string, Contract>;

  constructor(seed: Contract[]) {
    this.store = new Map(seed.map((c) => [c.id, { ...c }]));
  }

  findAll(): Contract[] {
    return Array.from(this.store.values());
  }

  findById(id: string): Contract | undefined {
    const raw = this.store.get(id);
    return raw ? { ...raw } : undefined;
  }

  save(contract: Contract): void {
    this.store.set(contract.id, { ...contract });
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
