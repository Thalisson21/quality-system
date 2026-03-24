import type { Container } from '../../domain/entities/Container';

// 100 containers with mixed types, statuses, and acquisition dates
const typeIds = ['ct-1', 'ct-2', 'ct-3', 'ct-4', 'ct-5'];
const baseValues: Record<string, number> = {
  'ct-1': 2800,  // Escritório
  'ct-2': 1200,  // Banheiro
  'ct-3': 2200,  // Almoxarifado
  'ct-4': 3200,  // Refeitório
  'ct-5': 1800,  // Vestiário
};
const acquisitionCosts: Record<string, number> = {
  'ct-1': 28000,
  'ct-2': 10000,
  'ct-3': 22000,
  'ct-4': 35000,
  'ct-5': 18000,
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dateStr(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export const mockContainers: Container[] = Array.from({ length: 100 }, (_, i) => {
  const idx = i + 1;
  const typeId = typeIds[i % typeIds.length];
  const prefix = typeId === 'ct-1' ? 'ESC'
    : typeId === 'ct-2' ? 'BAN'
    : typeId === 'ct-3' ? 'ALM'
    : typeId === 'ct-4' ? 'REF'
    : 'VES';

  // Spread acquisition dates from 2019-2024
  const acqYear = 2019 + Math.floor(i / 20);
  const acqMonth = (i % 12) + 1;

  // Assign statuses: 60% RENTED, 30% AVAILABLE, 10% MAINTENANCE
  let status: Container['status'];
  let expectedAvailableDate: string | null = null;
  let currentContractId: string | null = null;

  if (i % 10 === 0) {
    status = 'MAINTENANCE';
  } else if (i % 10 <= 3) {
    status = 'AVAILABLE';
  } else {
    status = 'RENTED';
    // expectedAvailableDate will be set by contract linking below
    currentContractId = `cnt-${Math.floor(idx / 3) + 1}`;
  }

  return {
    id: `con-${idx}`,
    serialNumber: `${prefix}-${pad(Math.floor(i / 5) + 1)}${pad(idx)}`,
    typeId,
    status,
    expectedAvailableDate,
    currentContractId,
    baseValue: baseValues[typeId],
    acquisitionCost: acquisitionCosts[typeId],
    acquisitionDate: dateStr(acqYear, acqMonth, 1),
  };
});
