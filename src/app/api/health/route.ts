import { NextResponse } from "next/server";
import {
  getAppTimezone,
  isDatabaseConfigured,
  isSarvamConfigured,
} from "@/lib/config";
import { checkDatabaseConnection } from "@/lib/db";
import { formatIsoInTimezone } from "@/lib/time";

export async function GET() {
  const sarvamConfigured = isSarvamConfigured();
  const databaseConfigured = isDatabaseConfigured();
  const dbHealth = databaseConfigured
    ? await checkDatabaseConnection()
    : { connected: false, error: "DATABASE_URL is not configured yet." };

  const timezone = getAppTimezone();

  return NextResponse.json({
    ok: sarvamConfigured && dbHealth.connected,
    timezone,
    serverTime: formatIsoInTimezone(new Date(), timezone),
    services: {
      sarvam: { configured: sarvamConfigured },
      database: {
        configured: databaseConfigured,
        connected: dbHealth.connected,
      },
    },
  });
}
