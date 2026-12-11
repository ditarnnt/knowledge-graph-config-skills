/**
 * Implements: TC-22, API-53, API-54, API-55, API-56, API-57
 */
import type { Request, Response } from 'express';
import { created, currentUser, ok, type IdParams } from '../../common/http';
import type { StrategyBody, UpdateCopBody } from './settings.schema';
import type { SettingsService } from './settings.service';

export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  strategy = (_req: Request, res: Response): void => {
    ok(res, this.service.strategy());
  };

  updateStrategy = (req: Request, res: Response): void => {
    const { type } = req.params as { type: string };
    ok(res, this.service.updateStrategy(type, (req.validated.body as StrategyBody).requirement, currentUser(req)));
  };

  copItems = (_req: Request, res: Response): void => {
    ok(res, this.service.copItems());
  };

  addCop = (req: Request, res: Response): void => {
    created(res, this.service.addCop((req.validated.body as { label: string }).label, currentUser(req)));
  };

  updateCop = (req: Request, res: Response): void => {
    const { id } = req.validated.params as IdParams;
    ok(res, this.service.updateCop(id, req.validated.body as UpdateCopBody, currentUser(req)));
  };
}
