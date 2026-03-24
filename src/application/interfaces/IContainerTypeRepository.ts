import type { ContainerType } from '../../domain/entities/ContainerType';

export interface IContainerTypeRepository {
  findAll(): ContainerType[];
  findById(id: string): ContainerType | undefined;
  save(type: ContainerType): void;
  delete(id: string): void;
}
