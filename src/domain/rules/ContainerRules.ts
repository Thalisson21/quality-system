import type { Contract } from '../entities/Contract';

/**
 * A container can only be booked if no active/future contract overlaps
 * with the requested period.
 */
export function isContainerAvailableForPeriod(
  containerId: string,
  startDate: Date,
  endDate: Date,
  contracts: Contract[],
): boolean {
  const activeContracts = contracts.filter(
    (c) =>
      c.status !== 'CANCELLED' &&
      c.items.some((item) => item.containerId === containerId),
  );

  for (const contract of activeContracts) {
    const contractStart = new Date(contract.startDate);
    const contractEnd = new Date(contract.expectedEndDate);
    // Overlap check: two periods overlap if start1 < end2 AND start2 < end1
    if (startDate < contractEnd && contractStart < endDate) {
      return false;
    }
  }
  return true;
}

/**
 * Returns the earliest date a container becomes available after a given date.
 * Returns null if it's already free.
 */
export function getNextAvailableDate(
  containerId: string,
  fromDate: Date,
  contracts: Contract[],
): Date | null {
  const relevant = contracts
    .filter(
      (c) =>
        c.status !== 'CANCELLED' &&
        c.items.some((item) => item.containerId === containerId) &&
        new Date(c.expectedEndDate) > fromDate,
    )
    .sort(
      (a, b) =>
        new Date(a.expectedEndDate).getTime() -
        new Date(b.expectedEndDate).getTime(),
    );

  if (relevant.length === 0) return null;
  return new Date(relevant[relevant.length - 1].expectedEndDate);
}
