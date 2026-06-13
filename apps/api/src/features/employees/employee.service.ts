import { FieldValue } from 'firebase-admin/firestore';
import {
  COLLECTIONS,
  PERMISSIONS,
  ROLES,
  roleHasPermission,
  type CreateEmployeeInput,
  type EmployeeDoc,
  type EmployeeListQuery,
  type UpdateEmployeeInput,
  type UploadDocumentInput,
} from '@worksphere/shared';
import type { AccessTokenPayload } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import { departmentRepository } from './department.repository.js';
import { documentRepository } from './document.repository.js';
import { employeeRepository } from './employee.repository.js';
import { historyRepository } from './history.repository.js';
import { buildHistoryChanges, fullName } from './employee.logic.js';
import { storage } from '../../config/firebase.js';
import { uploadEmployeeDocument, deleteFile } from './storage.service.js';
export type MulterFile = Express.Multer.File;

export async function listEmployees(
  query: EmployeeListQuery,
  actor: AccessTokenPayload,
) {
  const restrictToManagerId =
    actor.role === ROLES.TEAM_LEADER
      ? actor.sub
      : undefined;
  return employeeRepository.list(query, restrictToManagerId);
}

export async function getEmployee(id: string, actor: AccessTokenPayload): Promise<EmployeeDoc> {
  const emp = await employeeRepository.findByIdOrThrow(id, 'Employee');
  enforceReadScope(emp, actor);
  // Strip salary if not allowed
  if (
    !roleHasPermission(actor.role, PERMISSIONS.EMPLOYEE_UPDATE_SALARY) &&
    actor.employeeId !== emp.id &&
    actor.sub !== emp.userId
  ) {
    return { ...emp, salary: null };
  }
  return emp;
}

function enforceReadScope(emp: EmployeeDoc, actor: AccessTokenPayload): void {
  if (roleHasPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_ALL)) return;
  if (actor.role === ROLES.TEAM_LEADER && emp.managerId === actor.sub) return;
  if (emp.userId === actor.sub || emp.id === actor.employeeId) return;
  throw new ForbiddenError();
}

export async function createEmployee(
  input: CreateEmployeeInput,
  actor: AccessTokenPayload,
): Promise<EmployeeDoc> {
  const existing = await employeeRepository.findByEmail(input.email);
  if (existing) throw new ConflictError(`An employee with email ${input.email} already exists.`);

  const employeeCode = await employeeRepository.nextEmployeeCode();

  let departmentName: string | null = null;
  if (input.departmentId) {
    const dept = await departmentRepository.findById(input.departmentId);
    departmentName = dept?.name ?? null;
  }

  const emp = await employeeRepository.create({
    userId: null,
    employeeCode,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email.toLowerCase(),
    phone: input.phone ?? null,
    avatarUrl: null,
    jobTitle: input.jobTitle,
    departmentId: input.departmentId ?? null,
    managerId: input.managerId ?? null,
    employmentType: input.employmentType,
    status: 'active',
    hireDate: input.hireDate,
    terminationDate: null,
    salary: input.salary ?? null,
    address: input.address ?? null,
    dateOfBirth: input.dateOfBirth ?? null,
    emergencyContact: input.emergencyContact ?? null,
    skills: input.skills ?? [],
    departmentName,
  });

  // Seed leave balance for the current year
  const year = new Date().getFullYear();
  const balanceId = `${emp.id}_${year}`;
  const { emptyBalances } = await import('../leave/leave.logic.js');
  await firestore.collection(COLLECTIONS.LEAVE_BALANCES).doc(balanceId).set({
    employeeId: emp.id,
    year,
    balances: emptyBalances(),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  await historyRepository.addEntry(emp.id, {
    type: 'hired',
    title: 'Joined the company',
    description: `${fullName(emp)} was hired as ${emp.jobTitle}`,
    effectiveDate: emp.hireDate,
    recordedBy: actor.sub,
  });

  // Link userId if a user with this email already exists
  const userSnap = await firestore
    .collection(COLLECTIONS.USERS)
    .where('email', '==', emp.email)
    .limit(1)
    .get();
  if (!userSnap.empty) {
    const userDoc = userSnap.docs[0];
    if (userDoc) {
      await Promise.all([
        firestore.collection(COLLECTIONS.USERS).doc(userDoc.id).update({ employeeId: emp.id }),
        employeeRepository.update(emp.id, { userId: userDoc.id }),
      ]);
    }
  }

  // Increment department count
  if (input.departmentId) {
    await firestore
      .collection(COLLECTIONS.DEPARTMENTS)
      .doc(input.departmentId)
      .update({ employeeCount: FieldValue.increment(1) });
  }

  await recordAudit({
    action: 'employee.created',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'employee',
    targetId: emp.id,
    description: `Created employee ${fullName(emp)} (${employeeCode})`,
  });

  return emp;
}

export async function updateEmployee(
  id: string,
  input: UpdateEmployeeInput,
  actor: AccessTokenPayload,
): Promise<EmployeeDoc> {
  const before = await employeeRepository.findByIdOrThrow(id, 'Employee');

  // Salary changes require extra permission
  if (
    input.salary !== undefined &&
    !roleHasPermission(actor.role, PERMISSIONS.EMPLOYEE_UPDATE_SALARY)
  ) {
    throw new ForbiddenError('You do not have permission to update salary information.');
  }

  let departmentName = before.departmentName;
  if (input.departmentId !== undefined && input.departmentId !== before.departmentId) {
    if (input.departmentId) {
      const dept = await departmentRepository.findById(input.departmentId);
      departmentName = dept?.name ?? null;
    } else {
      departmentName = null;
    }
  }

  const after = await employeeRepository.update(id, { ...input, departmentName });

  // Update dept employee counts
  if (input.departmentId !== undefined && input.departmentId !== before.departmentId) {
    const batch = firestore.batch();
    if (before.departmentId) {
      batch.update(firestore.collection(COLLECTIONS.DEPARTMENTS).doc(before.departmentId), {
        employeeCount: FieldValue.increment(-1),
      });
    }
    if (input.departmentId) {
      batch.update(firestore.collection(COLLECTIONS.DEPARTMENTS).doc(input.departmentId), {
        employeeCount: FieldValue.increment(1),
      });
    }
    await batch.commit();
  }

  const changes = buildHistoryChanges(before, after);
  const historyEntries: Promise<unknown>[] = [];

  if (changes['salary']) {
    historyEntries.push(
      historyRepository.addEntry(id, {
        type: 'salary_change',
        title: 'Salary updated',
        description: `Salary was updated by ${actor.email}`,
        effectiveDate: new Date().toISOString(),
        recordedBy: actor.sub,
        changes,
      }),
    );
  }
  if (changes['status']) {
    historyEntries.push(
      historyRepository.addEntry(id, {
        type: 'status_change',
        title: `Status changed to ${input.status}`,
        description: `Employment status changed from ${before.status} to ${input.status}`,
        effectiveDate: new Date().toISOString(),
        recordedBy: actor.sub,
        changes,
      }),
    );
  }
  if (changes['departmentId']) {
    historyEntries.push(
      historyRepository.addEntry(id, {
        type: 'transfer',
        title: 'Department transfer',
        description: `Transferred to ${departmentName ?? 'new department'}`,
        effectiveDate: new Date().toISOString(),
        recordedBy: actor.sub,
        changes,
      }),
    );
  }
  if (changes['jobTitle']) {
    historyEntries.push(
      historyRepository.addEntry(id, {
        type: 'promotion',
        title: `Job title changed to ${input.jobTitle}`,
        description: `Job title updated from ${before.jobTitle} to ${input.jobTitle}`,
        effectiveDate: new Date().toISOString(),
        recordedBy: actor.sub,
        changes,
      }),
    );
  }

  await Promise.all(historyEntries);

  const auditAction =
    changes['salary'] ? 'employee.salary_updated' : 'employee.updated';

  await recordAudit({
    action: auditAction,
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'employee',
    targetId: id,
    description: `Updated employee ${fullName(after)}`,
  });

  return after;
}

export async function deleteEmployee(id: string, actor: AccessTokenPayload): Promise<void> {
  const emp = await employeeRepository.findByIdOrThrow(id, 'Employee');
  await employeeRepository.update(id, {
    status: 'terminated',
    terminationDate: new Date().toISOString(),
  });

  await historyRepository.addEntry(id, {
    type: 'terminated',
    title: 'Employment terminated',
    description: `Employment was terminated by ${actor.email}`,
    effectiveDate: new Date().toISOString(),
    recordedBy: actor.sub,
  });

  if (emp.departmentId) {
    await firestore
      .collection(COLLECTIONS.DEPARTMENTS)
      .doc(emp.departmentId)
      .update({ employeeCount: FieldValue.increment(-1) });
  }

  await recordAudit({
    action: 'employee.deleted',
    severity: 'warning',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'employee',
    targetId: id,
    description: `Terminated employee ${fullName(emp)} (${emp.employeeCode})`,
  });
}

export async function uploadDocument(
  employeeId: string,
  file: MulterFile,
  meta: UploadDocumentInput,
  actor: AccessTokenPayload,
): Promise<import('@worksphere/shared').EmployeeDocument> {
  await employeeRepository.findByIdOrThrow(employeeId, 'Employee');

  const { storagePath, downloadUrl } = await uploadEmployeeDocument(employeeId, {
    buffer: file.buffer,
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
  }, { name: meta.name, category: meta.category });

  const doc = await documentRepository.addDocument(employeeId, {
    name: meta.name,
    category: meta.category,
    storagePath,
    downloadUrl,
    contentType: file.mimetype,
    sizeBytes: file.size,
    uploadedBy: actor.sub,
  });

  // Notify employee if they have a user account
  const emp = await employeeRepository.findById(employeeId);
  if (emp?.userId) {
    await notify({
      userId: emp.userId,
      type: 'document_uploaded',
      title: 'New document added to your profile',
      body: `"${meta.name}" has been uploaded.`,
      link: `/employees/${employeeId}`,
    });
  }

  await recordAudit({
    action: 'employee.document_uploaded',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'employee',
    targetId: employeeId,
    description: `Uploaded document "${meta.name}" (${meta.category})`,
  });

  return doc;
}

export async function deleteDocument(
  employeeId: string,
  docId: string,
  actor: AccessTokenPayload,
): Promise<void> {
  const doc = await documentRepository.findById(employeeId, docId);
  if (!doc) throw new NotFoundError('Document');

  await deleteFile(doc.storagePath).catch(() => null);
  await documentRepository.delete(employeeId, docId);

  await recordAudit({
    action: 'employee.document_deleted',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'employee',
    targetId: employeeId,
    description: `Deleted document "${doc.name}"`,
  });
}
