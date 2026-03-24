import type { Client } from '../../domain/entities/Client';
import type { IClientRepository } from '../../application/interfaces/IClientRepository';

export class InMemoryClientRepository implements IClientRepository {
  private store: Map<string, Client>;

  constructor(seed: Client[]) {
    this.store = new Map(seed.map((c) => [c.id, { ...c }]));
  }

  findAll(): Client[] {
    return Array.from(this.store.values());
  }

  findById(id: string): Client | undefined {
    const raw = this.store.get(id);
    return raw ? { ...raw } : undefined;
  }

  save(client: Client): void {
    this.store.set(client.id, { ...client });
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
