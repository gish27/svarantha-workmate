import { AppConfigError } from "@/lib/config";
import { SarvamAIError, SarvamAITimeoutError } from "sarvamai";

export interface PublicApiError {
  error: string;
  messageKn: string;
  code: string;
  status: number;
}

export function toPublicApiError(err: unknown): PublicApiError {
  if (err instanceof AppConfigError) {
    return {
      error: err.message,
      messageKn: err.userMessageKn,
      code: err.code,
      status: 503,
    };
  }

  if (err instanceof SarvamAITimeoutError) {
    return {
      error: "Sarvam AI request timed out. Please try again.",
      messageKn: "Sarvam AI ಸೇವೆಯಿಂದ ಉತ್ತರ ಬರಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      code: "SARVAM_TIMEOUT",
      status: 504,
    };
  }

  if (err instanceof SarvamAIError) {
    const status = typeof err.statusCode === "number" ? err.statusCode : 502;
    console.error("[SVARANTHA] SarvamAIError", {
      statusCode: status,
      message: err.message,
    });
    if (status === 401 || status === 403) {
      return {
        error: "Invalid or unauthorized Sarvam API key.",
        messageKn: "Sarvam API ಕೀ ಅಮಾನ್ಯವಾಗಿದೆ. ದಯವಿಟ್ಟು .env.local ಪರಿಶೀಲಿಸಿ.",
        code: "SARVAM_AUTH_ERROR",
        status: 502,
      };
    }
    if (status === 429) {
      return {
        error: "Sarvam AI rate limit exceeded. Please wait and retry.",
        messageKn: "Sarvam AI ವಿನಂತಿ ಮಿತಿ ತಲುಪಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
        code: "SARVAM_RATE_LIMIT",
        status: 429,
      };
    }
    return {
      error: "Sarvam AI service returned an error.",
      messageKn: "Sarvam AI ಸೇವೆಯಲ್ಲಿ ದೋಷ ಕಂಡುಬಂದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      code: "SARVAM_API_ERROR",
      status: status >= 400 && status < 600 ? status : 502,
    };
  }

  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    if (
      lower.includes("econnrefused") ||
      lower.includes("connection terminated") ||
      lower.includes("does not exist") ||
      lower.includes("can't reach database")
    ) {
      return {
        error: "Unable to connect to PostgreSQL database.",
        messageKn: "PostgreSQL ಡೇಟಾಬೇಸ್‌ಗೆ ಸಂಪರ್ಕ ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು DATABASE_URL ಮತ್ತು ಮೈಗ್ರೇಷನ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
        code: "DATABASE_UNAVAILABLE",
        status: 503,
      };
    }

    if (lower.includes("record to update not found") || lower.includes("record to delete does not exist")) {
      return {
        error: "Requested record was not found.",
        messageKn: "ಕೇಳಿದ ದಾಖಲೆ ಸಿಗಲಿಲ್ಲ.",
        code: "NOT_FOUND",
        status: 404,
      };
    }
  }

  return {
    error: "An unexpected server error occurred.",
    messageKn: "ಅನಿರೀಕ್ಷಿತ ಸರ್ವರ್ ದೋಷ ಸಂಭವಿಸಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    code: "INTERNAL_ERROR",
    status: 500,
  };
}
