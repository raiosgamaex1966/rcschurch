import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "O modo demonstração está desativado. Faça login com suas credenciais." },
    { status: 403 }
  );
}
