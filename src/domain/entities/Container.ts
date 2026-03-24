export type ContainerStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export interface Container {
  id: string;
  serialNumber: string;
  typeId: string;
  status: ContainerStatus;
  expectedAvailableDate: string | null; // ISO date string, null if available
  baseValue: number;                    // monthly rental base value in BRL
  currentContractId: string | null;
  acquisitionCost: number;              // for CAPEX/ROI calculation
  acquisitionDate: string;              // ISO date string
}
