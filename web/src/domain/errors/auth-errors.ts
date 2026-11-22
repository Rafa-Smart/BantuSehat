export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Penyedia login tidak dapat dihubungi / merespons error server. */
export class AuthUnavailable extends AuthError {
  constructor(message: string) {
    super(message);
    this.name = 'AuthUnavailable';
  }
}

/** Refresh token ditolak (kedaluwarsa/dicabut): sesi harus dibersihkan. */
export class InvalidRefreshSession extends AuthError {
  constructor() {
    super('Sesi login tidak valid atau telah berakhir.');
    this.name = 'InvalidRefreshSession';
  }
}
