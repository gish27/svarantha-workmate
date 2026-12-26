const SARVAM_PLACEHOLDER = "your_sarvam_api_key";
const DB_PLACEHOLDER = "your_postgresql_connection_string";

export class AppConfigError extends Error {
  public readonly code: "MISSING_SARVAM_KEY" | "MISSING_DATABASE_URL" | "INVALID_TIMEZONE";
  public readonly userMessageKn: string;

  constructor(
    code: "MISSING_SARVAM_KEY" | "MISSING_DATABASE_URL" | "INVALID_TIMEZONE",
    message: string,
    userMessageKn: string,
  ) {
    super(message);
    this.name = "AppConfigError";
    this.code = code;
    this.userMessageKn = userMessageKn;
  }
}

export function getAppTimezone(): string {
  return process.env.APP_TIMEZONE?.trim() || "Asia/Kolkata";
}

export function isSarvamConfigured(): boolean {
  const key = process.env.SARVAM_API_KEY?.trim();
  return Boolean(key && key !== SARVAM_PLACEHOLDER);
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key || key === SARVAM_PLACEHOLDER) {
    throw new AppConfigError(
      "MISSING_SARVAM_KEY",
      "SARVAM_API_KEY is not configured in .env.local.",
      "SARVAM_API_KEY ಸೆಟ್ ಆಗಿಲ್ಲ. ದಯವಿಟ್ಟು .env.local ಫೈಲ್‌ನಲ್ಲಿ ನಿಮ್ಮ Sarvam API ಕೀ ಸೇರಿಸಿ.",
    );
  }
  return key;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(
    url &&
      url !== DB_PLACEHOLDER &&
      (url.startsWith("postgres://") || url.startsWith("postgresql://")),
  );
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (
    !url ||
    url === DB_PLACEHOLDER ||
    (!url.startsWith("postgres://") && !url.startsWith("postgresql://"))
  ) {
    throw new AppConfigError(
      "MISSING_DATABASE_URL",
      "DATABASE_URL must be a valid PostgreSQL connection string in .env.local.",
      "DATABASE_URL ಸರಿಯಾಗಿ ಸೆಟ್ ಆಗಿಲ್ಲ. ದಯವಿಟ್ಟು .env.local ಫೈಲ್‌ನಲ್ಲಿ PostgreSQL ಸಂಪರ್ಕ ವಿಳಾಸವನ್ನು ಸೇರಿಸಿ.",
    );
  }
  return url;
}
