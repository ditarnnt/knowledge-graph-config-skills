/**
 * Implements: TC-20, API-45
 */
import type { Request, Response } from 'express';
import { ok } from '../../common/http';
import type { SimulationQuery } from './simulation.schema';
import type { SimulationService } from './simulation.service';

export class SimulationController {
  constructor(private readonly service: SimulationService) {}

  simulate = (req: Request, res: Response): void => {
    const q = req.validated.query as SimulationQuery;
    ok(res, this.service.simulate(q.amount, q.tenor));
  };
}
