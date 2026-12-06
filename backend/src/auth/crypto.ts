/** Password, token and second-factor primitives, using only Node's own crypto. */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:${salt.toString("base64")}:${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const sha256 = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");

export const randomToken = (bytes = 32) =>
  randomBytes(bytes).toString("base64url");

const cipherKey = (secret: string) =>
  createHash("sha256").update(secret).digest();

export function encrypt(value: string, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(secret), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data]
    .map((b) => b.toString("base64"))
    .join(":");
}

export function decrypt(value: string, secret: string) {
  const [iv, tag, data] = value.split(":").map((p) => Buffer.from(p, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", cipherKey(secret), iv!);
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(data!), decipher.final()]).toString(
    "utf8",
  );
}

// --- Time-based one-time passwords (RFC 6238) -------------------------------

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newTotpSecret() {
  return Array.from(randomBytes(32), (b) => alphabet[b % 32]).join("");
}

function fromBase32(text: string) {
  let bits = "";
  for (const char of text)
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((b) => Number.parseInt(b, 2)));
}

export function totp(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", fromBase32(secret))
    .update(counter)
    .digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}

export const totpStep = (at = Date.now()) => Math.floor(at / 30_000);

/** The matching time step, or null. A step at or before `after` is refused. */
export function matchTotp(secret: string, code: string, after?: number | null) {
  const current = totpStep();
  for (const step of [current - 1, current, current + 1]) {
    if (after != null && step <= after) continue;
    if (totp(secret, step) === code) return step;
  }
  return null;
}
