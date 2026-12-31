import { randomUUID } from "crypto";
import { mkdir, readdir, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";

const RECEIPTS_DIR = path.resolve(process.cwd(), "public", "uploads", "receipts");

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

export async function GET() {
  const auth = await requireAdminApi("expenses:view");
  if (!auth.ok) return auth.response;

  try {
    await mkdir(RECEIPTS_DIR, { recursive: true });
    const entries = await readdir(RECEIPTS_DIR, { withFileTypes: true });
    const files = await Promise.all(
      entries
        .filter((e) => e.isFile())
        .map(async (e) => {
          const fullPath = path.join(RECEIPTS_DIR, e.name);
          const info = await stat(fullPath);
          const uploadedAt = info.mtime.toISOString();
          const dateKey = uploadedAt.slice(0, 10);
          return {
            filename: e.name,
            url: `/uploads/receipts/${e.name}`,
            size: info.size,
            uploadedAt,
            dateKey,
          };
        }),
    );

    files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    return NextResponse.json({ files });
  } catch (err) {
    console.error("List uploads error:", err);
    return NextResponse.json(
      { error: "Failed to list uploaded files." },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi("expenses:manage");
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    let filename = searchParams.get("filename") || "";
    if (!filename) {
      const body = await req.json().catch(() => ({}));
      filename = typeof body?.filename === "string" ? body.filename : "";
    }

    const base = path.basename(filename);
    if (!base || base !== filename || base.includes("..")) {
      return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
    }

    const targetPath = path.join(RECEIPTS_DIR, base);
    await unlink(targetPath);
    return NextResponse.json({ deleted: base });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }
    console.error("Delete upload error:", err);
    return NextResponse.json(
      { error: "Failed to delete file." },
      { status: 500 },
    );
  }
}
