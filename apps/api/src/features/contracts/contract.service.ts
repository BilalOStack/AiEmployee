import {
  COLLECTIONS,
  ROLES,
  roleHasPermission,
  type AccessTokenPayload,
  type ContractDoc,
  type ContractListQuery,
  type ContractRiskAssessment,
  type CreateContractInput,
  type PaginationMeta,
  type RenewContractInput,
  type UpdateContractInput,
  PERMISSIONS,
} from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { notify, notifyMany } from '../../services/notification.service.js';
import { BaseRepository } from '../../repositories/baseRepository.js';
import { contractRepository } from './contract.repository.js';
import { computeStatus, nextContractNumber } from './contract.logic.js';
import { buildRiskAssessments } from './contract.risk.js';
import type { EmployeeDoc, UserDoc } from '@worksphere/shared';

class EmployeeLookup extends BaseRepository<EmployeeDoc> {
  constructor() { super(COLLECTIONS.EMPLOYEES); }
  override async findById(id: string) { return super.findById(id); }
}
class UserLookup extends BaseRepository<UserDoc> {
  constructor() { super(COLLECTIONS.USERS); }
  async findByRole(role: string): Promise<UserDoc[]> {
    return this.runQuery(this.collection.where('role', '==', role));
  }
}

const employeeLookup = new EmployeeLookup();
const userLookup = new UserLookup();

export async function listContracts(
  query: ContractListQuery,
  actor: AccessTokenPayload,
): Promise<{ items: ContractDoc[]; meta: PaginationMeta }> {
  const scope =
    !roleHasPermission(actor.role, PERMISSIONS.CONTRACT_READ_ALL) && actor.employeeId
      ? { employeeId: actor.employeeId }
      : undefined;
  const result = await contractRepository.list(query, scope);
  return {
    items: result.items,
    meta: {
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(result.total / query.pageSize),
    },
  };
}

export async function getContract(id: string, actor: AccessTokenPayload): Promise<ContractDoc> {
  const contract = await contractRepository.findByIdOrThrow(id, 'Contract');
  if (
    !roleHasPermission(actor.role, PERMISSIONS.CONTRACT_READ_ALL) &&
    contract.employeeId !== actor.employeeId
  ) {
    throw new ForbiddenError();
  }
  return contract;
}

export async function createContract(
  input: CreateContractInput,
  actor: AccessTokenPayload,
): Promise<ContractDoc> {
  const employee = await employeeLookup.findByIdOrThrow(input.employeeId, 'Employee');
  const year = new Date().getFullYear();
  const seq = await contractRepository.nextSeq(year);
  const contractNumber = nextContractNumber(year, seq);
  const now = new Date().toISOString();
  const status = computeStatus(input.endDate ?? null, input.reminderDays ?? 30, now);

  // Mark any existing active contract as renewed
  const existingActive = await contractRepository.findActiveForEmployee(input.employeeId);

  const contract = await contractRepository.create({
    employeeId: input.employeeId,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    contractNumber,
    type: input.type,
    status,
    title: input.title,
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    salary: input.salary,
    reminderDays: input.reminderDays ?? 30,
    reminderSentAt: null,
    renewedFromId: existingActive?.id ?? null,
    renewedToId: null,
    documentStoragePath: null,
    documentUrl: null,
    terms: input.terms ?? null,
    createdBy: actor.sub,
  });

  if (existingActive) {
    await contractRepository.update(existingActive.id, {
      status: 'renewed',
      renewedToId: contract.id,
    });
  }

  if (employee.userId) {
    await notify({
      userId: employee.userId,
      type: 'employee_onboarded',
      title: 'New contract created',
      body: `Your contract "${input.title}" is now active.`,
      link: `/contracts/${contract.id}`,
    });
  }

  await recordAudit({
    action: 'contract.created',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'contract',
    targetId: contract.id,
    description: `Created contract ${contractNumber} for ${employee.firstName} ${employee.lastName}`,
  });

  return contract;
}

export async function updateContract(
  id: string,
  input: UpdateContractInput,
  actor: AccessTokenPayload,
): Promise<ContractDoc> {
  const existing = await contractRepository.findByIdOrThrow(id, 'Contract');
  const now = new Date().toISOString();

  const endDate = input.endDate !== undefined ? input.endDate : existing.endDate;
  const reminderDays = input.reminderDays ?? existing.reminderDays;
  const newStatus = input.status ?? computeStatus(endDate, reminderDays, now);

  // If end date was extended, reset reminder
  const reminderSentAt =
    input.endDate && input.endDate !== existing.endDate ? null : existing.reminderSentAt;

  const updated = await contractRepository.update(id, {
    ...input,
    status: newStatus,
    reminderSentAt,
  });

  await recordAudit({
    action: 'contract.updated',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'contract',
    targetId: id,
    description: `Updated contract ${existing.contractNumber}`,
  });

  return updated;
}

export async function renewContract(
  id: string,
  input: RenewContractInput,
  actor: AccessTokenPayload,
): Promise<ContractDoc> {
  const source = await contractRepository.findByIdOrThrow(id, 'Contract');
  if (!['active', 'expiring_soon', 'expired'].includes(source.status)) {
    const { ConflictError } = await import('../../lib/errors.js');
    throw new ConflictError(`Cannot renew a contract with status "${source.status}".`);
  }

  const employee = await employeeLookup.findByIdOrThrow(source.employeeId, 'Employee');
  const year = new Date().getFullYear();
  const seq = await contractRepository.nextSeq(year);
  const contractNumber = nextContractNumber(year, seq);
  const now = new Date().toISOString();

  const newContract = await contractRepository.create({
    employeeId: source.employeeId,
    employeeName: source.employeeName,
    contractNumber,
    type: source.type,
    status: computeStatus(input.endDate ?? null, input.reminderDays ?? source.reminderDays, now),
    title: source.title,
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    salary: input.salary ?? source.salary,
    reminderDays: input.reminderDays ?? source.reminderDays,
    reminderSentAt: null,
    renewedFromId: id,
    renewedToId: null,
    documentStoragePath: null,
    documentUrl: null,
    terms: input.terms ?? source.terms,
    createdBy: actor.sub,
  });

  await contractRepository.update(id, { status: 'renewed', renewedToId: newContract.id });

  if (employee.userId) {
    await notify({
      userId: employee.userId,
      type: 'employee_onboarded',
      title: 'Contract renewed',
      body: `Your contract has been renewed as "${source.title}".`,
      link: `/contracts/${newContract.id}`,
    });
  }

  await recordAudit({
    action: 'contract.renewed',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'contract',
    targetId: newContract.id,
    description: `Renewed contract ${source.contractNumber} -> ${contractNumber}`,
  });

  return newContract;
}

export async function deleteContract(id: string, actor: AccessTokenPayload): Promise<void> {
  const contract = await contractRepository.findByIdOrThrow(id, 'Contract');
  if (contract.status !== 'draft') {
    const { ConflictError } = await import('../../lib/errors.js');
    throw new ConflictError('Only draft contracts can be deleted.');
  }
  await contractRepository.delete(id);
  await recordAudit({
    action: 'contract.deleted',
    severity: 'warning',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'contract',
    targetId: id,
    description: `Deleted draft contract ${contract.contractNumber}`,
  });
}

export async function getRiskAssessments(actor: AccessTokenPayload): Promise<ContractRiskAssessment[]> {
  const contracts = await contractRepository.listNeedingStatusSweep();
  return buildRiskAssessments(contracts);
}
