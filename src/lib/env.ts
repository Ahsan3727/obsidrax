import crypto from "crypto";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().optional(),
  OBSIDRAX_ALLOW_SHARED_DB: z.string().optional(),
  NEXTAUTH_SECRET: z.string().optional(),
  NEXTAUTH_URL: z.string().optional(),
  ADMIN_EMAIL: z.string().email().or(z.literal("")).optional(),
  ADMIN_USERNAME: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().optional(),
});

const BLOCKED_SHARED_DBS = new Set(["gss_collection", "jewellerycalc"]);

export interface AppEnvStatus {
  nodeEnv: "development" | "test" | "production";
  mongoConfigured: boolean;
  mongoDbName: string | null;
  dbBlockedReason: string | null;
  storageMode: "mongodb" | "sandbox";
  cloudinaryConfigured: boolean;
  adminBootstrapConfigured: boolean;
}

/** Extract the database name segment from a MongoDB connection URI without exposing credentials. */
export function extractMongoDbName(uri?: string): string | null {
  if (!uri) return null;
  const noQuery = uri.split("?")[0] ?? "";
  const schemeIdx = noQuery.indexOf("://");
  if (schemeIdx === -1) return null;
  const afterHosts = noQuery.slice(schemeIdx + 3);
  const slashIdx = afterHosts.indexOf("/");
  if (slashIdx === -1) return null;
  const dbName = afterHosts.slice(slashIdx + 1).trim();
  return dbName || null;
}

const devEphemeralSecret = (() => {
  const g = globalThis as { __obsidraxDevSecret?: string };
  if (!g.__obsidraxDevSecret) {
    g.__obsidraxDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return g.__obsidraxDevSecret;
})();

export function getRawEnv() {
  const parsed = EnvSchema.safeParse(process.env);
  return parsed.success ? parsed.data : ({ NODE_ENV: "development" } as z.infer<typeof EnvSchema>);
}

/** Return validated NextAuth signing secret; production runtime requires an explicit 32+ char secret. */
export function getAuthSecret(): string {
  const rawEnv = getRawEnv();
  const secret = rawEnv.NEXTAUTH_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  const isNextBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (rawEnv.NODE_ENV === "production" && !isNextBuildPhase) {
    throw new Error("NEXTAUTH_SECRET must be at least 32 characters in production.");
  }
  return devEphemeralSecret;
}

export function getEnvStatus(): AppEnvStatus {
  const rawEnv = getRawEnv();
  const uri = rawEnv.MONGODB_URI?.trim() || "";
  const dbName = extractMongoDbName(uri);
  const allowShared = rawEnv.OBSIDRAX_ALLOW_SHARED_DB === "true";

  let dbBlockedReason: string | null = null;
  if (!uri) {
    dbBlockedReason = "MONGODB_URI is not configured; running in local deterministic sandbox mode.";
  } else if (dbName && BLOCKED_SHARED_DBS.has(dbName.toLowerCase()) && !allowShared) {
    // Prevent accidental writes or seeds into an unrelated store database from a copied .env.local.
    dbBlockedReason = `MONGODB_URI points to "${dbName}" (another project's database). Update it to "/obsidrax" to enable live MongoDB persistence.`;
  }

  const storageMode: "mongodb" | "sandbox" = uri && !dbBlockedReason ? "mongodb" : "sandbox";
  const cloudinaryConfigured = Boolean(
    rawEnv.CLOUDINARY_CLOUD_NAME && rawEnv.CLOUDINARY_API_KEY && rawEnv.CLOUDINARY_API_SECRET
  );

  return {
    nodeEnv: rawEnv.NODE_ENV,
    mongoConfigured: Boolean(uri),
    mongoDbName: dbName,
    dbBlockedReason,
    storageMode,
    cloudinaryConfigured,
    adminBootstrapConfigured: Boolean(rawEnv.ADMIN_EMAIL && rawEnv.ADMIN_PASSWORD),
  };
}
