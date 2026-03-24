export type ContractStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface ContractItem {
  containerId: string;
  unitValue: number; // value per container per month
}

export interface Contract {
  id: string;
  clientId: string;
  items: ContractItem[];
  totalValue: number;       // can be manually overridden
  isManualTotal: boolean;   // true when user manually set totalValue
  startDate: string;        // ISO date string
  expectedEndDate: string;  // ISO date string
  status: ContractStatus;
  notes: string;
}
