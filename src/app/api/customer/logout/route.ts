import { NextResponse } from "next/server";
import {
  clearCustomerSessionCookie,
  destroyCurrentCustomerSession,
} from "@/lib/customer-auth";

export async function POST() {
  await destroyCurrentCustomerSession();
  const res = NextResponse.json({ ok: true });
  clearCustomerSessionCookie(res);
  return res;
}
