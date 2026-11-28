import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(req, async () => {
    const session = await getSession(req);
    return { csrfToken: session?.csrfToken ?? null };
  });
}
