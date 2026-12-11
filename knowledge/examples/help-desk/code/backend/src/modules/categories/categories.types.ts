import type { Priority } from '../../common/types';

export interface Category {
  id: number;
  code: string;
  name: string;
  description: string | null;
  defaultPriority: Priority;
  slaHours: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewCategory {
  code: string;
  name: string;
  description: string | null;
  defaultPriority: Priority;
  slaHours: number;
}

export interface CategoryChanges {
  name?: string;
  description?: string | null;
  defaultPriority?: Priority;
  slaHours?: number;
  isActive?: boolean;
}
