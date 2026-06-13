import type { NextFunction, Request, Response } from 'express';
import {
  roleHasPermission,
  type Permission,
} from '@worksphere/shared';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

/**
 * RBAC guard. Use after authenticate():
 *   router.get('/', authenticate, authorize(PERMISSIONS.EMPLOYEE_READ_ALL), handler)
 *
 * With several permissions, ANY match grants access — handlers can then
 * narrow scope (e.g. read:all vs read:team) by checking req.user.role.
 */
export function authorize(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    const allowed = permissions.some((p) => roleHasPermission(req.user!.role, p));
    if (!allowed) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
