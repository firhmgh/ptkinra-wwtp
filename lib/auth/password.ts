import crypto from "node:crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(plain, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P })
    .toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, KEY_LEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
    });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function validateNewPassword(newPassword: string): string | null {
  const defaultPw = process.env.INITIAL_DEFAULT_PASSWORD || "@Kinra2026";
  if (newPassword === defaultPw) {
    return "Kata sandi baru tidak boleh sama dengan kata sandi awal (@Kinra2026).";
  }
  if (newPassword.length < 8) {
    return "Kata sandi minimal 8 karakter.";
  }
  if (!/[A-Z]/.test(newPassword)) {
    return "Kata sandi harus mengandung minimal 1 huruf besar.";
  }
  if (!/[a-z]/.test(newPassword)) {
    return "Kata sandi harus mengandung minimal 1 huruf kecil.";
  }
  if (!/[0-9]/.test(newPassword)) {
    return "Kata sandi harus mengandung minimal 1 angka.";
  }
  if (!/[^A-Za-z0-9]/.test(newPassword)) {
    return "Kata sandi harus mengandung minimal 1 simbol.";
  }
  return null;
}
