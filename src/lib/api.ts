import { NextRequest, NextResponse } from "next/server";
import { HttpError } from "./auth";

export async function handle(req: NextRequest, fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    const data = await fn();
    if (data instanceof NextResponse) return data;
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    if (err instanceof HttpError) {
      return NextResponse.json({ ok: false, error: { code: err.code, message: err.message } }, { status: err.status });
    }
    console.error("API error", err);
    return NextResponse.json({ ok: false, error: { code: "INTERNAL", message: "Внутренняя ошибка сервера" } }, { status: 500 });
  }
}

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}
