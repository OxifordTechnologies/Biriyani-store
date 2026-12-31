export function describeDbError(err: unknown): {
  code: string;
  message: string;
  hint: string;
} {
  const msg = err instanceof Error ? err.message : String(err);
  const causeCode =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  if (
    causeCode === "ECONNREFUSED" ||
    causeCode === "ENOTFOUND" ||
    msg.includes("ECONNREFUSED") ||
    causeCode === "ETIMEDOUT"
  ) {
    return {
      code: "DB_UNREACHABLE",
      message: "Unable to connect to the PostgreSQL database.",
      hint: "Check DATABASE_URL (Supabase pooler URL on Vercel) or leave DATABASE_URL blank on localhost to use local offline Postgres.",
    };
  }
  if (causeCode === "28P01" || msg.includes("password authentication failed")) {
    return {
      code: "DB_ACCESS_DENIED",
      message: "Database rejected the configured password.",
      hint: "Verify your Supabase database password in DATABASE_URL (percent-encode special characters like @, #, /).",
    };
  }
  if (causeCode === "3D000" || msg.includes("does not exist") && msg.includes("database")) {
    return {
      code: "DB_MISSING",
      message: "Configured database does not exist.",
      hint: "Verify the database name at the end of DATABASE_URL.",
    };
  }
  if (causeCode === "42P01" || msg.includes("relation") && msg.includes("does not exist")) {
    return {
      code: "DB_UNMIGRATED",
      message: "Database tables have not been initialized yet.",
      hint: "Run `npm run db:migrate` (local) or `npm run db:migrate:supabase` (live Supabase).",
    };
  }

  return {
    code: causeCode || "DB_ERROR",
    message: "Database operation failed.",
    hint: "Verify database connectivity and check server logs.",
  };
}
