import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
  return derived === hash;
}

export interface CustomerPayload {
  customerId: number;
  phone: string;
  name: string;
}

export function createCustomerToken(payload: CustomerPayload): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payloadB64).digest("hex");
  return `${payloadB64}.${sig}`;
}

export function verifyCustomerToken(token: string): CustomerPayload | null {
  const dot = token.lastIndexOf(".");
  if (dot === -1) return null;
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac("sha256", SECRET).update(payloadB64).digest("hex");
  if (expected !== sig) return null;
  try {
    return JSON.parse(Buffer.from(payloadB64, "base64url").toString()) as CustomerPayload;
  } catch {
    return null;
  }
}

export function getCustomerFromRequest(req: NextRequest): CustomerPayload | null {
  const token = req.cookies.get("customer_token")?.value;
  if (!token) return null;
  return verifyCustomerToken(token);
}

export function setCustomerCookie(res: NextResponse, token: string): void {
  res.cookies.set("customer_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });
}

export function clearCustomerCookie(res: NextResponse): void {
  res.cookies.set("customer_token", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
  });
}
