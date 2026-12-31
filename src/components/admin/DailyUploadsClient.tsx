"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, FileImage, RefreshCw, Trash2 } from "lucide-react";

interface UploadedFileItem {
  filename: string;
  url: string;
  size: number;
  uploadedAt: string;
  dateKey: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function DailyUploadsClient() {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/uploads", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load uploaded files.");
      }
      setFiles(Array.isArray(data?.files) ? data.files : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load uploaded files.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const handleDelete = async (filename: string) => {
    if (!confirm(`Delete "${filename}" permanently?`)) return;
    setDeleting(filename);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/uploads?filename=${encodeURIComponent(filename)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to delete file.");
      }
      setFiles((prev) => prev.filter((f) => f.filename !== filename));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file.");
    } finally {
      setDeleting(null);
    }
  };

  const groupedByDay = useMemo(() => {
    const map = new Map<string, UploadedFileItem[]>();
    for (const file of files) {
      const list = map.get(file.dateKey) ?? [];
      list.push(file);
      map.set(file.dateKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [files]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#2b1810]">Daily Uploads</h1>
          <p className="text-sm text-[#6e5544]">
            View and delete receipt images uploaded each day.
          </p>
        </div>
        <button
          type="button"
          onClick={loadFiles}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#e6d5c3] bg-white px-3.5 py-2 text-xs font-semibold text-[#2b1810] shadow-sm transition hover:bg-[#fffaf3] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#e6d5c3] bg-white p-8 text-center text-sm text-[#6e5544]">
          Loading daily uploads...
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="rounded-2xl border border-[#e6d5c3] bg-white p-8 text-center">
          <FileImage className="mx-auto h-8 w-8 text-[#b09784]" />
          <p className="mt-2 text-sm font-semibold text-[#2b1810]">
            No uploaded files yet
          </p>
          <p className="mt-1 text-xs text-[#6e5544]">
            Receipt photos uploaded in Expenses will appear here grouped by day.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDay.map(([dateKey, dayFiles]) => (
            <section
              key={dateKey}
              className="rounded-2xl border border-[#e6d5c3] bg-white p-4 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#f3e6d8] pb-2.5">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#942821]" />
                  <h2 className="text-sm font-bold text-[#2b1810]">
                    {formatDateHeading(dateKey)}
                  </h2>
                </div>
                <span className="rounded-full bg-[#fffaf3] px-2.5 py-0.5 text-xs font-semibold text-[#6e5544]">
                  {dayFiles.length} {dayFiles.length === 1 ? "file" : "files"}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dayFiles.map((file) => (
                  <div
                    key={file.filename}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#f0e3d5] bg-[#fffaf3] p-2.5"
                  >
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 items-center gap-3"
                    >
                      <img
                        src={file.url}
                        alt={file.filename}
                        className="h-12 w-12 shrink-0 rounded-lg border border-[#e6d5c3] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#2b1810]">
                          {file.filename}
                        </p>
                        <p className="text-[11px] text-[#6e5544]">
                          {formatBytes(file.size)} &middot;{" "}
                          {new Date(file.uploadedAt).toLocaleTimeString(
                            "en-IN",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </p>
                      </div>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDelete(file.filename)}
                      disabled={deleting === file.filename}
                      className="shrink-0 rounded-lg p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      title="Delete file"
                      aria-label={`Delete ${file.filename}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
