import { ROLE_LABELS, type Role } from '@/store/useAuthStore';
import type { PaymentApproval } from '@/store/useDataStore';

export interface ApprovalActor {
  name: string;
  email?: string;
  role?: Role;
  roleLabel?: string;
  at?: string;
}

/**
 * Who gave the final, binding approval on a manual payment request.
 *
 * New approvals are recorded with the generic `approved*` fields (name, account
 * email, role and time). Requests approved under the old two-stage workflow are
 * read from their legacy accountant/staff sign-off fields; `reviewedBy` is the
 * last fallback for older records.
 */
export function approvalActor(approval: PaymentApproval): ApprovalActor | null {
  let role = approval.approvedByRole ?? approval.staffApprovedRole;
  if (
    !role &&
    (approval.accountantApprovedBy || approval.accountantApprovedAt || approval.accountantApprovedEmail)
  ) {
    role = 'ACCOUNTANT';
  }
  let name = approval.approvedBy ?? approval.staffApprovedBy ?? approval.accountantApprovedBy;
  const email = approval.approvedByEmail ?? approval.staffApprovedEmail ?? approval.accountantApprovedEmail;
  let at = approval.approvedAt ?? approval.staffApprovedAt ?? approval.accountantApprovedAt;
  if (!name && !email && !at) {
    name = approval.reviewedBy;
    at = approval.reviewedAt;
  }
  if (!name && !email && !at) return null;
  return {
    name: name || 'School office',
    email: email || undefined,
    role,
    roleLabel: role ? ROLE_LABELS[role] : undefined,
    at: at || undefined,
  };
}

export function approvalActorSummary(actor: ApprovalActor | null): string {
  if (!actor) return 'School office';
  return [actor.name, actor.roleLabel, actor.email].filter(Boolean).join(' · ');
}
