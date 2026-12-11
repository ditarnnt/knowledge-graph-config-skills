/**
 * Implements: TC-22, LON-F12, LON-F25, LON-F30, ENT-16, ENT-22
 */
import type { VerificationType } from '../../common/types';

export type Requirement = 'REQUIRED' | 'OPTIONAL' | 'NOT_USED';

export interface StrategyRow {
  segment: string;
  verificationType: VerificationType;
  requirement: Requirement;
}

export interface CopItem {
  id: number;
  label: string;
  sortOrder: number;
  isActive: boolean;
}
