import { NextRequest, NextResponse } from "next/server";
import getDb from "@/lib/db";
import { getCustomerFromRequest } from "@/lib/customerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const customer = getCustomerFromRequest(req);
  if (!customer) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const db = getDb();
  const { rows } = await db.execute({
    sql: `
      SELECT
        COALESCE(b.booking_group_id, b.id) as group_id,
        b.date,
        b.time,
        b.notes,
        MAX(b.status) as status,
        GROUP_CONCAT(s.name, '||') as service_names,
        SUM(s.price) as total,
        MAX(COALESCE(b.discount, 0)) as discount
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      WHERE b.customer_phone = ?
      GROUP BY COALESCE(b.booking_group_id, b.id), b.date, b.time, b.notes
      ORDER BY b.date DESC, b.time DESC
    `,
    args: [customer.phone],
  });

  const data = (rows as Record<string, unknown>[]).map((r) => ({
    group_id: Number(r.group_id),
    date: String(r.date ?? ""),
    time: String(r.time ?? ""),
    notes: r.notes ? String(r.notes) : "",
    status: String(r.status ?? "pending"),
    service_names: String(r.service_names ?? "").replace(/\|\|/g, ", "),
    service_list: String(r.service_names ?? "").split("||").filter(Boolean),
    total: Number(r.total ?? 0),
    discount: Number(r.discount ?? 0),
    final_total: Number(r.total ?? 0) - Number(r.discount ?? 0),
  }));

  return NextResponse.json(data);
}
