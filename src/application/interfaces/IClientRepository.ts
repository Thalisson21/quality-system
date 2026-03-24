import type { Client } from '../../domain/entities/Client';

export interface IClientRepository {
  findAll(): Client[];
  findById(id: string): Client | undefined;
  save(client: Client): void;
  delete(id: string): void;
}
