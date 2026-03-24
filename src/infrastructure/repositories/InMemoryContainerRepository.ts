import type { Container } from '../../domain/entities/Container';
import type { IContainerRepository } from '../../application/interfaces/IContainerRepository';

/** DataMapper: maps raw records to domain entities and back */
export class InMemoryContainerRepository implements IContainerRepository {
  private store: Map<string, Container>;

  constructor(seed: Container[]) {
    this.store = new Map(seed.map((c) => [c.id, { ...c }]));
  }

  findAll(): Container[] {
    return Array.from(this.store.values());
  }

  findById(id: string): Container | undefined {
    const raw = this.store.get(id);
    return raw ? { ...raw } : undefined;
  }

  save(container: Container): void {
    this.store.set(container.id, { ...container });
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
