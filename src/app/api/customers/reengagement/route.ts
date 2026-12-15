import { NextResponse } from "next/server";
import getDb from "@/lib/db";
import { isAuthenticated } from "@/lib/requireAuth";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// Billing table stores service names like "Hair Colour~~2500|||Blow Dry~~500" or "Haircut + Color"
function parseBillingService(raw: string): string[] {
  if (raw.includes("|||") || raw.includes("~~")) {
    return raw.split("|||").map((p) => p.split("~~")[0]?.trim()).filter(Boolean);
  }
  return raw.split(" + ").map((s) => s.trim()).filter(Boolean);
}

function mostFrequent(arr: string[]): string {
  const counts: Record<string, number> = {};
  for (const s of arr) if (s) counts[s] = (counts[s] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

function buildMessage(name: string, hasPattern: boolean, commonService: string, daysOverdue: number): string {
  const firstName = name.split(" ")[0];
  const svc = commonService ? commonService.toLowerCase() : null;

  if (hasPattern && svc) {
    if (daysOverdue > 30) {
      return `Hi ${firstName}! 💛 We've really missed you at Uzay Beauty Hub. It's been a while since your last ${svc} — would love to get you back in. Book at uzaybeautyhub.com or just drop us a WhatsApp! 🌸`;
    }
    return `Hi ${firstName}! 🌸 Just a little nudge — it looks like it might be time for your next ${svc}. Book your appointment at uzaybeautyhub.com or reply here and we'll sort it out! 💄`;
  }
  if (svc) {
    return `Hi ${firstName}! 💄 We miss you at Uzay Beauty Hub! It's been a while since your ${svc} and we'd love to see you again. 🌸\n\nBook at uzaybeautyhub.com or just WhatsApp us!`;
  }
  return `Hi ${firstName}! 💛 We haven't seen you in a while at Uzay Beauty Hub and we miss you! Come treat yourself — we have some lovely services waiting. 🌸\n\nBook at uzaybeautyhub.com or reply here!`;
}

export async function GET(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();

  // Pull visit dates from billing (completed transactions)
  const { rows: billingRows } = await db.execute(`
    SELECT c.id, c.name, c.phone, DATE(b.created_at) as visit_date, b.service_name as service_raw
    FROM customers c
    JOIN billing b ON b.customer_id = c.id
    WHERE c.phone IS NOT NULL AND c.phone != ''
  `);

  // Pull visit dates from bookings (confirmed/completed appointments)
  const { rows: bookingRows } = await db.execute(`
    SELECT c.id, c.name, c.phone, bk.date as visit_date, s.name as service_name
    FROM customers c
    JOIN bookings bk ON bk.customer_phone = c.phone
    LEFT JOIN services s ON s.id = bk.service_id
    WHERE c.phone IS NOT NULL AND c.phone != ''
      AND bk.status NOT IN ('cancelled', 'no_show')
  `);

  type CustomerData = {
    id: number; name: string; phone: string;
    visitDates: Set<string>; services: string[];
  };
  const customerMap: Record<number, CustomerData> = {};

  const ensureCustomer = (row: Record<string, unknown>) => {
    const id = Number(row.id);
    if (!customerMap[id]) {
      customerMap[id] = {
        id,
        name: String(row.name ?? ""),
        phone: String(row.phone ?? ""),
        visitDates: new Set(),
        services: [],
      };
    }
    return customerMap[id];
  };

  for (const r of billingRows) {
    const row = r as unknown as Record<string, unknown>;
    const c = ensureCustomer(row);
    const dateStr = String(row.visit_date ?? "").slice(0, 10);
    if (dateStr && dateStr.length === 10 && dateStr !== "null") c.visitDates.add(dateStr);
    const raw = String(row.service_raw ?? "").trim();
    if (raw) c.services.push(...parseBillingService(raw));
  }

  for (const r of bookingRows) {
    const row = r as unknown as Record<string, unknown>;
    const c = ensureCustomer(row);
    const dateStr = String(row.visit_date ?? "").slice(0, 10);
    if (dateStr && dateStr.length === 10 && dateStr !== "null") c.visitDates.add(dateStr);
    const svc = String(row.service_name ?? "").trim();
    if (svc && svc !== "null") c.services.push(svc);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const result = [];

  for (const c of Object.values(customerMap)) {
    const sortedDates = [...c.visitDates].sort();
    if (sortedDates.length === 0) continue;

    const lastVisitDate = sortedDates[sortedDates.length - 1];
    const lastVisit = new Date(lastVisitDate + "T00:00:00");
    const daysSince = Math.floor((today.getTime() - lastVisit.getTime()) / 86400000);

    if (daysSince < 14) continue; // just visited — skip

    let avgGapDays = 0;
    let hasPattern = false;
    let overdueThreshold = 45; // default: flag after 45 days for irregular clients

    if (sortedDates.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < sortedDates.length; i++) {
        const a = new Date(sortedDates[i - 1] + "T00:00:00");
        const b = new Date(sortedDates[i] + "T00:00:00");
        const gap = Math.round((b.getTime() - a.getTime()) / 86400000);
        if (gap > 0) gaps.push(gap);
      }

      if (gaps.length > 0) {
        avgGapDays = Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length);

        if (gaps.length === 1) {
          // 2 unique visit dates: use that gap as the pattern (if it's a realistic salon cadence)
          hasPattern = avgGapDays >= 7 && avgGapDays <= 120;
        } else {
          // 3+ visits: pattern if coefficient of variation < 0.65
          const stdDev = Math.sqrt(gaps.reduce((s, g) => s + Math.pow(g - avgGapDays, 2), 0) / gaps.length);
          const cv = avgGapDays > 0 ? stdDev / avgGapDays : 1;
          hasPattern = cv < 0.65 && avgGapDays <= 120;
        }

        if (hasPattern) {
          // Grace: 30% over their rhythm, but never flag after fewer than 21 days
          overdueThreshold = Math.max(21, Math.round(avgGapDays * 1.3));
        }
      }
    }

    if (daysSince < overdueThreshold) continue;

    const daysOverdue = daysSince - (hasPattern ? avgGapDays : overdueThreshold);
    const commonService = mostFrequent(c.services);

    result.push({
      id: c.id,
      name: c.name,
      phone: c.phone,
      lastVisit: lastVisitDate,
      daysSince,
      daysOverdue: Math.max(0, daysOverdue),
      hasPattern,
      avgGapDays,
      visitCount: sortedDates.length,
      commonService,
      message: buildMessage(c.name, hasPattern, commonService, Math.max(0, daysOverdue)),
    });
  }

  result.sort((a, b) => b.daysOverdue - a.daysOverdue);
  return NextResponse.json(result);
}
