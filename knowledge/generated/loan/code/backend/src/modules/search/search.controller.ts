/**
 * Implements: TC-23, API-58, API-59
 */
import type { Request, Response } from 'express';
import { currentUser, okPage, sendCsv } from '../../common/http';
import type { ExportQuery, SearchQuery } from './search.schema';
import type { SearchService } from './search.service';

export class SearchController {
  constructor(private readonly service: SearchService) {}

  search = (req: Request, res: Response): void => {
    const { page, pageSize, sort, ...filter } = req.validated.query as SearchQuery;
    okPage(res, this.service.search(filter, sort, { page, pageSize }, currentUser(req)));
  };

  exportCsv = (req: Request, res: Response): void => {
    const { sort, ...filter } = req.validated.query as ExportQuery;
    sendCsv(res, 'applications.csv', this.service.exportCsv(filter, sort, currentUser(req)));
  };
}
