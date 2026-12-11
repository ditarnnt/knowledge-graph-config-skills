/**
 * Implements: TC-20, API-45
 */
import { z } from 'zod';

export const simulationQuery = z.object({
  amount: z.coerce.number().int().positive(),
  tenor: z.coerce.number().int().positive(),
});
export type SimulationQuery = z.infer<typeof simulationQuery>;
