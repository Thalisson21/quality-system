import type { Client } from '../../domain/entities/Client';
import type { IClientRepository } from '../interfaces/IClientRepository';

export class ClientUseCases {
  private clientRepo: IClientRepository;

  constructor(clientRepo: IClientRepository) {
    this.clientRepo = clientRepo;
  }

  getAll(): Client[] {
    return this.clientRepo.findAll();
  }

  getById(id: string): Client | undefined {
    return this.clientRepo.findById(id);
  }

  create(data: Omit<Client, 'id'>): Client {
    const client: Client = { ...data, id: crypto.randomUUID() };
    this.clientRepo.save(client);
    return client;
  }

  update(id: string, data: Partial<Omit<Client, 'id'>>): Client {
    const existing = this.clientRepo.findById(id);
    if (!existing) throw new Error(`Client ${id} not found`);
    const updated = { ...existing, ...data };
    this.clientRepo.save(updated);
    return updated;
  }

  delete(id: string): void {
    this.clientRepo.delete(id);
  }
}
