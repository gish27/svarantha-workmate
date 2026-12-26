import { SarvamAIClient } from "sarvamai";
import { getSarvamApiKey } from "@/lib/config";

const globalForSarvam = globalThis as unknown as {
  sarvamClient?: SarvamAIClient;
  sarvamClientKey?: string;
};

export function getSarvamClient(): SarvamAIClient {
  const apiSubscriptionKey = getSarvamApiKey();

  if (
    globalForSarvam.sarvamClient &&
    globalForSarvam.sarvamClientKey === apiSubscriptionKey
  ) {
    return globalForSarvam.sarvamClient;
  }

  const client = new SarvamAIClient({
    apiSubscriptionKey,
    timeoutInSeconds: 45,
    maxRetries: 2,
  });

  if (process.env.NODE_ENV !== "production") {
    globalForSarvam.sarvamClient = client;
    globalForSarvam.sarvamClientKey = apiSubscriptionKey;
  }

  return client;
}
