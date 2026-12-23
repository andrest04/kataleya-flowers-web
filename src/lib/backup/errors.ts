export type BackupErrorCode =
  | 'CONFIGURATION'
  | 'CORRUPT'
  | 'DATABASE_SHAPE'
  | 'IN_PROGRESS'
  | 'RESTORE'
  | 'STORAGE'
  | 'TIMEOUT';

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}
