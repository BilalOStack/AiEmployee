import type { DepartmentDoc, DepartmentInput } from '@worksphere/shared';
import type { AccessTokenPayload } from '@worksphere/shared';
import { ConflictError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { departmentRepository } from './department.repository.js';
import { employeeRepository } from './employee.repository.js';

export async function listDepartments(): Promise<DepartmentDoc[]> {
  return departmentRepository.listAll();
}

export async function createDepartment(
  input: DepartmentInput,
  actor: AccessTokenPayload,
): Promise<DepartmentDoc> {
  const dept = await departmentRepository.create({
    name: input.name,
    description: input.description ?? null,
    headId: input.headId ?? null,
    employeeCount: 0,
  });
  await recordAudit({
    action: 'department.created',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'department',
    targetId: dept.id,
    description: `Created department "${dept.name}"`,
  });
  return dept;
}

export async function updateDepartment(
  id: string,
  input: DepartmentInput,
  actor: AccessTokenPayload,
): Promise<DepartmentDoc> {
  await departmentRepository.findByIdOrThrow(id, 'Department');
  const updated = await departmentRepository.update(id, {
    name: input.name,
    description: input.description ?? null,
    headId: input.headId ?? null,
  });
  await recordAudit({
    action: 'department.updated',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'department',
    targetId: id,
    description: `Updated department "${updated.name}"`,
  });
  return updated;
}

export async function deleteDepartment(id: string, actor: AccessTokenPayload): Promise<void> {
  const dept = await departmentRepository.findByIdOrThrow(id, 'Department');
  // Check no employees are still assigned
  const hasEmployees = await employeeRepository.existsInDepartment(id);
  if (hasEmployees) {
    throw new ConflictError(
      `Cannot delete "${dept.name}" — employees are still assigned to it. Reassign them first.`,
    );
  }
  await departmentRepository.delete(id);
  await recordAudit({
    action: 'department.deleted',
    severity: 'warning',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'department',
    targetId: id,
    description: `Deleted department "${dept.name}"`,
  });
}
