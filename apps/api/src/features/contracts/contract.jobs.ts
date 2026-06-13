import { COLLECTIONS, type UserDoc } from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';
import { logger } from '../../lib/logger.js';
import { emailLayout, sendEmail } from '../../services/email.service.js';
import { notify, notifyMany } from '../../services/notification.service.js';
import { recordSystemAudit } from '../../services/audit.service.js';
import { contractRepository } from './contract.repository.js';
import { computeStatus } from './contract.logic.js';
import type { EmployeeDoc } from '@worksphere/shared';

class UserLookup extends BaseRepository<UserDoc> {
  constructor() { super(COLLECTIONS.USERS); }
  async findByRole(role: string): Promise<UserDoc[]> {
    return this.runQuery(this.collection.where('role', '==', role));
  }
}
class EmployeeLookup extends BaseRepository<EmployeeDoc> {
  constructor() { super(COLLECTIONS.EMPLOYEES); }
}

const userLookup = new UserLookup();
const employeeLookup = new EmployeeLookup();

export async function runContractExpirationJob(): Promise<void> {
  const contracts = await contractRepository.listNeedingStatusSweep();
  const now = new Date().toISOString();
  const hrManagers = await userLookup.findByRole('hr_manager');
  const hrUserIds = hrManagers.map((u) => u.id);

  let swept = 0, markedExpiring = 0, markedExpired = 0;

  await Promise.allSettled(
    contracts.map(async (contract) => {
      swept++;
      const newStatus = computeStatus(contract.endDate, contract.reminderDays, now);

      if (newStatus === contract.status) return;

      await contractRepository.update(contract.id, { status: newStatus });

      if (newStatus === 'expiring_soon' && !contract.reminderSentAt) {
        markedExpiring++;
        await contractRepository.update(contract.id, { reminderSentAt: now });

        const employee = await employeeLookup.findById(contract.employeeId);
        const notifyIds = [...hrUserIds];
        if (employee?.userId) notifyIds.push(employee.userId);

        await notifyMany(notifyIds, {
          type: 'contract_expiring',
          title: `Contract expiring soon: ${contract.contractNumber}`,
          body: `${contract.employeeName}'s contract expires on ${contract.endDate?.slice(0, 10)}.`,
          link: `/contracts/${contract.id}`,
        });

        // Email HR
        await sendEmail({
          to: hrManagers.map((h) => h.email),
          subject: `Contract expiring soon: ${contract.contractNumber}`,
          html: emailLayout(
            'Contract Expiring Soon',
            `<p><strong>${contract.employeeName}</strong>'s contract (<em>${contract.contractNumber}</em>) expires on <strong>${contract.endDate?.slice(0, 10)}</strong>. Please take action.</p>`,
            `/contracts/${contract.id}`,
            'View contract',
          ),
        });
      }

      if (newStatus === 'expired') {
        markedExpired++;
        const employee = await employeeLookup.findById(contract.employeeId);
        if (employee?.userId) {
          await notify({
            userId: employee.userId,
            type: 'contract_expired',
            title: 'Your contract has expired',
            body: `Contract ${contract.contractNumber} expired on ${contract.endDate?.slice(0, 10)}.`,
            link: `/contracts/${contract.id}`,
          });
        }
        await notifyMany(hrUserIds, {
          type: 'contract_expired',
          title: `Contract expired: ${contract.contractNumber}`,
          body: `${contract.employeeName}'s contract expired.`,
          link: `/contracts/${contract.id}`,
        });
      }
    }),
  );

  await recordSystemAudit('contract.updated', 'Contract expiration sweep completed', {
    swept, markedExpiring, markedExpired,
  });

  logger.info('Contract expiration job done', { swept, markedExpiring, markedExpired });
}
