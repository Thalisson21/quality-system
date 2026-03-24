import type { Contract } from '../../domain/entities/Contract';

export interface IContractRepository {
  findAll(): Contract[];
  findById(id: string): Contract | undefined;
  save(contract: Contract): void;
  delete(id: string): void;
}
