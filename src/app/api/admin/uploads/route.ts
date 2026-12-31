import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export async function POST(req: Request) {
  const auth = await requireAdminApi("expenses:manage");
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPG, PNG, or WebP receipt photos are allowed." },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Receipt image must be smaller than 4 MB." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = `receipt-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
    const targetDir = path.resolve(process.cwd(), "public", "uploads", "receipts");
    await mkdir(targetDir, { recursive: true });
    await writeFile(path.join(targetDir, safeName), buffer);

    return NextResponse.json(
      { url: `/uploads/receipts/${safeName}`, size: file.size },
      { status: 201 },
    );
  } catch (err) {
    console.error("Receipt upload error:", err);
    return NextResponse.json(
      { error: "Failed to save receipt image." },
      { status: 500 },
    );
  }
}
