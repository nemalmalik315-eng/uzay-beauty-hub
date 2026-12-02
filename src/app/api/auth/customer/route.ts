import { NextRequest, NextResponse } from "next/server";
import getDb from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  createCustomerToken,
  getCustomerFromRequest,
  setCustomerCookie,
  clearCustomerCookie,
} from "@/lib/customerAuth";

export const dynamic = "force-dynamic";

let colsEnsured = false;
async function ensureCols() {
  if (colsEnsured) return;
  const db = getDb();
  try { await db.execute("ALTER TABLE customers ADD COLUMN password_hash TEXT"); } catch { /* exists */ }
  try { await db.execute("ALTER TABLE customers ADD COLUMN email TEXT"); } catch { /* exists */ }
  colsEnsured = true;
}

// GET /api/auth/customer — return current logged-in customer
export async function GET(req: NextRequest) {
  const customer = getCustomerFromRequest(req);
  if (!customer) return NextResponse.json({ customer: null });
  return NextResponse.json({ customer });
}

// POST /api/auth/customer — action: "register" | "login" | "logout"
export async function POST(req: NextRequest) {
  await ensureCols();
  const db = getDb();
  const body = await req.json().catch(() => ({}));
  const { action } = body as { action?: string };

  // --- LOGOUT ---
  if (action === "logout") {
    const res = NextResponse.json({ success: true });
    clearCustomerCookie(res);
    return res;
  }

  // --- LOGIN ---
  if (action === "login") {
    const { phone, password } = body as { phone?: string; password?: string };
    if (!phone || !password) {
      return NextResponse.json({ error: "Phone and password are required" }, { status: 400 });
    }
    const { rows } = await db.execute({
      sql: "SELECT id, name, phone, password_hash FROM customers WHERE phone = ?",
      args: [phone.trim()],
    });
    if (rows.length === 0) {
      return NextResponse.json({ error: "No account found with this phone number" }, { status: 401 });
    }
    const row = rows[0] as unknown as { id: number; name: string; phone: string; password_hash: string | null };
    if (!row.password_hash) {
      return NextResponse.json({ error: "No account set up for this phone. Please register first." }, { status: 401 });
    }
    if (!verifyPassword(password, row.password_hash)) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }
    const token = createCustomerToken({ customerId: row.id, phone: row.phone, name: row.name });
    const res = NextResponse.json({ customer: { customerId: row.id, phone: row.phone, name: row.name } });
    setCustomerCookie(res, token);
    return res;
  }

  // --- REGISTER ---
  if (action === "register") {
    const { name, phone, password } = body as { name?: string; phone?: string; password?: string };
    if (!name || !phone || !password) {
      return NextResponse.json({ error: "Name, phone, and password are required" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }
    const { rows: existing } = await db.execute({
      sql: "SELECT id, name, password_hash FROM customers WHERE phone = ?",
      args: [phone.trim()],
    });

    let customerId: number;
    let customerName: string;

    if (existing.length > 0) {
      const row = existing[0] as unknown as { id: number; name: string; password_hash: string | null };
      if (row.password_hash) {
        return NextResponse.json({ error: "An account with this phone already exists. Please log in." }, { status: 409 });
      }
      // Existing customer (past booking) claiming their account
      await db.execute({
        sql: "UPDATE customers SET password_hash = ?, name = ? WHERE id = ?",
        args: [hashPassword(password), name.trim(), row.id],
      });
      customerId = row.id;
      customerName = name.trim();
    } else {
      // New customer
      const result = await db.execute({
        sql: "INSERT INTO customers (name, phone, password_hash) VALUES (?, ?, ?)",
        args: [name.trim(), phone.trim(), hashPassword(password)],
      });
      customerId = Number(result.lastInsertRowid);
      customerName = name.trim();
    }

    const token = createCustomerToken({ customerId, phone: phone.trim(), name: customerName });
    const res = NextResponse.json({ customer: { customerId, phone: phone.trim(), name: customerName } });
    setCustomerCookie(res, token);
    return res;
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
