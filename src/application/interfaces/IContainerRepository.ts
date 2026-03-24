import type { Container } from '../../domain/entities/Container';

export interface IContainerRepository {
  findAll(): Container[];
  findById(id: string): Container | undefined;
  save(container: Container): void;
  delete(id: string): void;
}
