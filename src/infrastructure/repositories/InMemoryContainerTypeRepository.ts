import type { ContainerType } from '../../domain/entities/ContainerType';
import type { IContainerTypeRepository } from '../../application/interfaces/IContainerTypeRepository';

export class InMemoryContainerTypeRepository implements IContainerTypeRepository {
  private store: Map<string, ContainerType>;

  constructor(seed: ContainerType[]) {
    this.store = new Map(seed.map((t) => [t.id, { ...t }]));
  }

  findAll(): ContainerType[] {
    return Array.from(this.store.values());
  }

  findById(id: string): ContainerType | undefined {
    const raw = this.store.get(id);
    return raw ? { ...raw } : undefined;
  }

  save(type: ContainerType): void {
    this.store.set(type.id, { ...type });
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
