import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { describeDbError } from "@/lib/db-errors";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format");

const settingsPatchSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  businessNameMl: z.string().trim().min(2).max(120).optional(),
  logoUrl: z.string().trim().max(255).optional(),
  phone: z.string().trim().min(6).max(32).optional(),
  whatsappNumber: z.string().trim().regex(/^\d{10,15}$/, "Enter digits only with country code (e.g. 919656567490)").optional(),
  address: z.string().trim().max(500).nullable().optional(),
  mapEmbedUrl: z.string().trim().max(1000).nullable().optional(),
  openingTime: hhmm.optional(),
  closingTime: hhmm.optional(),
  deliveryAvailable: z.boolean().optional(),
  deliveryFee: z.number().min(0).max(5000).nullable().optional(),
  freeDeliveryMinAmount: z.number().min(0).max(50000).nullable().optional(),
  extraCharge: z.number().min(0).max(1000).optional(),
  minOrderAmount: z.number().min(0).max(50000).optional(),
  orderingPaused: z.boolean().optional(),
  pauseReason: z.string().trim().max(255).nullable().optional(),
  maintenanceMode: z.boolean().optional(),
  heroHeading: z.string().trim().min(2).max(160).optional(),
  heroSubheading: z.string().trim().min(2).max(255).optional(),
  announcementText: z.string().trim().max(255).optional(),
  socialLinks: z.record(z.string(), z.string().max(300)).optional(),
});

export async function GET() {
  const auth = await requireAdminApi("settings:manage");
  if (!auth.ok) return auth.response;

  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { error: "Site settings row not initialized. Run `npm run db:migrate`." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      settings: {
        ...row,
        deliveryFee: row.deliveryFee !== null ? Number(row.deliveryFee) : null,
        freeDeliveryMinAmount:
          row.freeDeliveryMinAmount !== null
            ? Number(row.freeDeliveryMinAmount)
            : null,
        extraCharge: Number(row.extraCharge),
        minOrderAmount: Number(row.minOrderAmount),
      },
    });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("settings:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const [before] = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);

    if (!before) {
      return NextResponse.json(
        { error: "Settings not initialized. Run `npm run db:migrate`." },
        { status: 404 },
      );
    }

    const d = parsed.data;
    const updatePayload: Partial<typeof schema.siteSettings.$inferInsert> = {
      updatedByUserId: auth.user.id,
    };

    if (d.businessName !== undefined) updatePayload.businessName = d.businessName;
    if (d.businessNameMl !== undefined) updatePayload.businessNameMl = d.businessNameMl;
    if (d.logoUrl !== undefined) updatePayload.logoUrl = d.logoUrl;
    if (d.phone !== undefined) updatePayload.phone = d.phone;
    if (d.whatsappNumber !== undefined) updatePayload.whatsappNumber = d.whatsappNumber;
    if (d.address !== undefined) updatePayload.address = d.address;
    if (d.mapEmbedUrl !== undefined) updatePayload.mapEmbedUrl = d.mapEmbedUrl;
    if (d.openingTime !== undefined) updatePayload.openingTime = d.openingTime;
    if (d.closingTime !== undefined) updatePayload.closingTime = d.closingTime;
    if (d.deliveryAvailable !== undefined) updatePayload.deliveryAvailable = d.deliveryAvailable;
    if (d.deliveryFee !== undefined) {
      updatePayload.deliveryFee = d.deliveryFee === null ? null : d.deliveryFee.toFixed(2);
    }
    if (d.freeDeliveryMinAmount !== undefined) {
      updatePayload.freeDeliveryMinAmount =
        d.freeDeliveryMinAmount === null
          ? null
          : d.freeDeliveryMinAmount.toFixed(2);
    }
    if (d.extraCharge !== undefined) updatePayload.extraCharge = d.extraCharge.toFixed(2);
    if (d.minOrderAmount !== undefined) updatePayload.minOrderAmount = d.minOrderAmount.toFixed(2);
    if (d.orderingPaused !== undefined) updatePayload.orderingPaused = d.orderingPaused;
    if (d.pauseReason !== undefined) updatePayload.pauseReason = d.pauseReason;
    if (d.maintenanceMode !== undefined) updatePayload.maintenanceMode = d.maintenanceMode;
    if (d.heroHeading !== undefined) updatePayload.heroHeading = d.heroHeading;
    if (d.heroSubheading !== undefined) updatePayload.heroSubheading = d.heroSubheading;
    if (d.announcementText !== undefined) updatePayload.announcementText = d.announcementText;
    if (d.socialLinks !== undefined) updatePayload.socialLinks = d.socialLinks;

    await db
      .update(schema.siteSettings)
      .set(updatePayload)
      .where(eq(schema.siteSettings.id, 1));

    const [after] = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);

    await recordAuditLog({
      user: auth.user,
      action:
        d.orderingPaused !== undefined && d.orderingPaused !== before.orderingPaused
          ? d.orderingPaused
            ? "settings.ordering_paused"
            : "settings.ordering_resumed"
          : "settings.updated",
      entityType: "site_settings",
      entityId: 1,
      beforeData: {
        orderingPaused: before.orderingPaused,
        maintenanceMode: before.maintenanceMode,
        deliveryFee: before.deliveryFee,
        openingTime: before.openingTime,
        closingTime: before.closingTime,
      },
      afterData: {
        orderingPaused: after?.orderingPaused,
        maintenanceMode: after?.maintenanceMode,
        deliveryFee: after?.deliveryFee,
        openingTime: after?.openingTime,
        closingTime: after?.closingTime,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      settings: after
        ? {
            ...after,
            deliveryFee:
              after.deliveryFee !== null ? Number(after.deliveryFee) : null,
            freeDeliveryMinAmount:
              after.freeDeliveryMinAmount !== null
                ? Number(after.freeDeliveryMinAmount)
                : null,
            extraCharge: Number(after.extraCharge),
            minOrderAmount: Number(after.minOrderAmount),
          }
        : null,
    });
  } catch (err) {
    const info = describeDbError(err);
    return NextResponse.json(
      { error: info.message, hint: info.hint, code: info.code },
      { status: 503 },
    );
  }
}
