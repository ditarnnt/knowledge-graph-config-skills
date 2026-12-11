import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/common/errors';
import { PARAMETER_DEFINITIONS, normaliseParameterValue } from '../../src/modules/parameters/parameters.service';

describe('parameters - value validation', () => {
  it('[UT-HD-036] normalises BOOLEAN values and rejects anything but true/false', () => {
    const def = PARAMETER_DEFINITIONS.AUTO_ASSIGN_ENABLED;
    expect(normaliseParameterValue(def, 'TRUE')).toBe('true');
    expect(normaliseParameterValue(def, 'false')).toBe('false');
    expect(() => normaliseParameterValue(def, 'yes')).toThrow(AppError);
  });

  it('[UT-HD-037] enforces INTEGER format and the definition bounds', () => {
    const def = PARAMETER_DEFINITIONS.MAX_OPEN_TICKETS_PER_AGENT;
    expect(normaliseParameterValue(def, '010')).toBe('10');
    expect(() => normaliseParameterValue(def, '0')).toThrow(/Invalid parameter value/);
    expect(() => normaliseParameterValue(def, '51')).toThrow(AppError);
    expect(() => normaliseParameterValue(def, '2.5')).toThrow(AppError);
  });
});
