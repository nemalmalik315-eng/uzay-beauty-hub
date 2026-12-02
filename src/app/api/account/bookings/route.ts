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
        GROUP_CONCAT(s.name, ', ') as service_names,
        SUM(s.price) as total
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      WHERE b.customer_phone = ?
      GROUP BY COALESCE(b.booking_group_id, b.id), b.date, b.time, b.notes
      ORDER BY b.date DESC, b.time DESC
    `,
    args: [customer.phone],
  });

  return NextResponse.json(rows);
}
