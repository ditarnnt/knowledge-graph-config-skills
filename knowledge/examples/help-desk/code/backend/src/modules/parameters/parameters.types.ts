export const PARAMETER_VALUE_TYPES = ['BOOLEAN', 'INTEGER', 'STRING'] as const;
export type ParameterValueType = (typeof PARAMETER_VALUE_TYPES)[number];

/** Keys of the runtime-tunable business parameters (stored in system_parameters). */
export const ParameterKeys = {
  AUTO_ASSIGN_ENABLED: 'AUTO_ASSIGN_ENABLED',
  MAX_OPEN_TICKETS_PER_AGENT: 'MAX_OPEN_TICKETS_PER_AGENT',
  REOPEN_WINDOW_DAYS: 'REOPEN_WINDOW_DAYS',
} as const;
export type ParameterKey = (typeof ParameterKeys)[keyof typeof ParameterKeys];

export interface SystemParameter {
  key: string;
  value: string;
  valueType: ParameterValueType;
  description: string;
  updatedBy: number | null;
  updatedByName: string | null;
  updatedAt: string;
}

export interface ParameterDefinition {
  valueType: ParameterValueType;
  description: string;
  defaultValue: string;
  /** Inclusive bounds for INTEGER parameters. */
  min?: number;
  max?: number;
}
