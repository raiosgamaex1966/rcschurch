import { NextResponse } from "next/server";
import { ensureSeeded } from "@/db/ensure-seed";
import { getCurrentUserFromDb, getSession, isExplicitlyLoggedOut } from "@/lib/auth";

export async function GET() {
  try {
    await ensureSeeded();
    const session = await getSession();
    const user = await getCurrentUserFromDb(session);
    const loggedOut = await isExplicitlyLoggedOut();
    return NextResponse.json({ user, loggedOut });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json({ user: null, loggedOut: false }, { status: 200 });
  }
}
