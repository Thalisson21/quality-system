import type { ContainerType } from '../../domain/entities/ContainerType';
import type { IContainerTypeRepository } from '../interfaces/IContainerTypeRepository';

export class ContainerTypeUseCases {
  private typeRepo: IContainerTypeRepository;

  constructor(typeRepo: IContainerTypeRepository) {
    this.typeRepo = typeRepo;
  }

  getAll(): ContainerType[] {
    return this.typeRepo.findAll();
  }

  create(data: Omit<ContainerType, 'id'>): ContainerType {
    const type: ContainerType = { ...data, id: crypto.randomUUID() };
    this.typeRepo.save(type);
    return type;
  }

  update(id: string, data: Partial<Omit<ContainerType, 'id'>>): ContainerType {
    const existing = this.typeRepo.findById(id);
    if (!existing) throw new Error(`ContainerType ${id} not found`);
    const updated = { ...existing, ...data };
    this.typeRepo.save(updated);
    return updated;
  }

  delete(id: string): void {
    this.typeRepo.delete(id);
  }
}
