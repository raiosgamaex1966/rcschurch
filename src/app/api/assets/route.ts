import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const assetCreateSchema = z.object({
  name: z.string().min(2, "Informe o nome do bem."),
  category: z.enum([
    "som_video",
    "instrumentos",
    "mobiliario",
    "informatica",
    "climatizacao",
    "imovel",
    "veiculo",
  ]),
  location: z.string().min(2, "Informe o local."),
  condition: z.enum(["excelente", "bom", "manutencao", "baixado"]).default("bom"),
  acquisitionDate: z.string().min(8).default(todayISO()),
  valueCents: z.number().int().min(0),
  responsibleName: z.string().min(2, "Informe o responsável."),
  serialNumber: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    await ensureSeeded();
    const allAssets = await db.select().from(assets).orderBy(desc(assets.id));
    const activeAssets = allAssets.filter((a) => a.condition !== "baixado");
    return NextResponse.json({
      assets: allAssets,
      stats: {
        totalItems: allAssets.length,
        totalValueCents: activeAssets.reduce((a, b) => a + b.valueCents, 0),
        excellentCount: allAssets.filter((a) => a.condition === "excelente").length,
        maintenanceCount: allAssets.filter((a) => a.condition === "manutencao").length,
      },
    });
  } catch (err) {
    console.error("Assets GET error:", err);
    return NextResponse.json({ error: "Erro ao listar patrimônio." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = assetCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tagCode = `PAT-${String(Math.floor(100 + Math.random() * 899))}`;
    const [created] = await db
      .insert(assets)
      .values({
        tagCode,
        name: d.name.trim(),
        category: d.category,
        location: d.location.trim(),
        condition: d.condition,
        acquisitionDate: d.acquisitionDate,
        valueCents: d.valueCents,
        responsibleName: d.responsibleName.trim(),
        serialNumber: d.serialNumber?.trim() || null,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (err) {
    console.error("Assets POST error:", err);
    return NextResponse.json({ error: "Erro ao cadastrar bem patrimonial." }, { status: 500 });
  }
}
