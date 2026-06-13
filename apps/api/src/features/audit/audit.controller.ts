import type { Request, Response } from 'express';
import { asyncHandler, ok } from '../../lib/http.js';
import { auditQueryRepository } from './audit.repository.js';
import type { AuditListQuery, PaginationMeta } from '@worksphere/shared';

export const listAuditHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as AuditListQuery;
  const result = await auditQueryRepository.list(query);
  const meta: PaginationMeta = {
    total: result.total,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 50,
    totalPages: Math.ceil(result.total / (query.pageSize ?? 50)),
  };
  ok(res, result.items, meta);
});
