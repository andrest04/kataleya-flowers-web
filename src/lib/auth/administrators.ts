export type AdministratorStatus = 'active' | 'pending';

export interface Administrator {
  id: string;
  name: string;
  email: string;
  status: AdministratorStatus;
}

export type AdministratorErrorCode =
  | 'ALREADY_ACTIVE'
  | 'DUPLICATE_EMAIL'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'OWN_ACCESS';

export class AdministratorError extends Error {
  public readonly code: AdministratorErrorCode;

  constructor(code: AdministratorErrorCode) {
    super(code);
    this.name = 'AdministratorError';
    this.code = code;
  }
}

export interface InvitationDelivery {
  emailSent: boolean;
}

export interface AdministratorDirectory {
  list(): Promise<Administrator[]>;
  invite(input: { name: string; email: string; redirectUrl: string }): Promise<InvitationDelivery>;
  resendInvitation(input: { userId: string; redirectUrl: string }): Promise<InvitationDelivery>;
  removeAccess(input: { actorId: string; userId: string }): Promise<void>;
}
