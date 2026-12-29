import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = IV_BYTES + TAG_BYTES;

/** What a sealed value is for. A value sealed for one purpose cannot be opened for another. */
export enum SealPurpose {
  Session = "session",
  Login = "login",
}

const keyFor = (secret: string, purpose: SealPurpose) => createHash("sha256").update(`${purpose}\0${secret}`).digest();

/** Encrypts a value for a cookie, so the browser can hold it but not read or change it. */
export function seal(value: unknown, secret: string, purpose: SealPurpose): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, keyFor(secret, purpose), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(sealed: string, secret: string, purpose: SealPurpose): unknown {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length <= HEADER_BYTES) return null;
    const decipher = createDecipheriv(ALGORITHM, keyFor(secret, purpose), raw.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES });
    decipher.setAuthTag(raw.subarray(IV_BYTES, HEADER_BYTES));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(HEADER_BYTES)), decipher.final()]).toString("utf8"));
  } catch {
    return null;
  }
}
