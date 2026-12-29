import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

/** WhatsApp and Messenger, both reached through Meta's Graph API. */
export interface MetaEnv {
  /**
   * Checks that a message really came from Meta. Optional here: it can also be
   * entered on the Configuration page. A value set here wins.
   */
  appSecret: string;
  /** Echoed back once, when the webhook address is registered with Meta. */
  verifyToken: string;
  graphUrl: string;
  graphVersion: string;
}

export interface Env {
  meta: MetaEnv;
  production: boolean;
  port: number;
  corsOrigins: string[];
  swagger: boolean;
  trustProxy: number;
  databaseUrl: string;
  databaseSsl: boolean;
  /** Path to the database provider's certificate, when it uses its own. */
  databaseCa?: string;
  dataDir: string;
  autoMigrate: boolean;
  jwtSecret: string;
  encryptionKey: string;
  /** A Gemini key for AI replies, used until a key is saved on the Configuration page. */
  geminiKey: string;
  /** Only for tests: a pretend AI provider. Empty uses the real ones. */
  aiBaseUrl: string;
  supabaseUrl: string;
  supabaseKey: string;
  supabaseBucket: string;
  baseCurrency: string;
  /** Always on outside the automated tests. */
  rateLimit: boolean;
}

function secret(name: string, production: boolean) {
  const value = process.env[name] ?? "";
  if (value.length >= 32) return value;
  if (production)
    throw new Error(`${name} must be set to at least 32 characters.`);
  // Development only: a new value each start, so sessions end on restart.
  return value || randomBytes(32).toString("hex");
}

export function loadEnv(): Env {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const source = process.env;
  const production = source.NODE_ENV === "production";
  const databaseUrl = source.DATABASE_URL ?? "";
  if (production && !databaseUrl)
    throw new Error("DATABASE_URL must be set in production.");
  return {
    meta: {
      appSecret: source.META_APP_SECRET ?? "",
      verifyToken: source.META_VERIFY_TOKEN ?? "",
      graphUrl: (source.META_GRAPH_URL || "https://graph.facebook.com").replace(
        /\/$/,
        "",
      ),
      graphVersion: source.META_GRAPH_VERSION || "v23.0",
    },
    production,
    port: Number(source.PORT || 4100),
    corsOrigins: (source.CORS_ORIGINS ?? "http://localhost:3100")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    swagger: (source.SWAGGER_ENABLED ?? String(!production)) === "true",
    trustProxy: Number(source.TRUST_PROXY || 0),
    databaseUrl,
    databaseSsl: source.DATABASE_SSL === "true",
    databaseCa: source.DATABASE_CA_FILE || undefined,
    dataDir: resolve(source.DATA_DIR || ".data"),
    autoMigrate: (source.DB_AUTO_MIGRATE ?? "true") === "true",
    jwtSecret: secret("JWT_SECRET", production),
    encryptionKey: secret("ENCRYPTION_KEY", production),
    geminiKey: (source.GEMINI_API_KEY ?? "").trim(),
    aiBaseUrl: (source.AI_BASE_URL ?? "").replace(/\/$/, ""),
    supabaseUrl: (source.SUPABASE_URL ?? "").replace(/\/$/, ""),
    supabaseKey: source.SUPABASE_SERVICE_ROLE_KEY ?? "",
    supabaseBucket: source.SUPABASE_BUCKET || "crm-documents",
    baseCurrency: source.BASE_CURRENCY || "BDT",
    rateLimit: true,
  };
}

/** Injection token for the loaded configuration. */
export const ENV = Symbol("ENV");
