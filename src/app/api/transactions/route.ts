import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, churchSettings, members, transactions } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { buildPixBrCode } from "@/lib/pix";
import { todayISO } from "@/lib/format";

const txCreateSchema = z.object({
  type: z.enum(["entrada", "saida"]),
  category: z.string().min(2),
  description: z.string().min(2, "Informe a descrição."),
  amountCents: z.number().int().positive("Informe um valor maior que zero."),
  paymentMethod: z
    .enum(["pix", "dinheiro", "cartao_credito", "cartao_debito", "transferencia", "boleto"])
    .default("pix"),
  status: z.enum(["confirmado", "pendente", "cancelado"]).default("confirmado"),
  transactionDate: z.string().min(8).default(todayISO()),
  memberId: z.number().int().positive().nullable().optional(),
  memberName: z.string().optional(),
  cellGroupId: z.number().int().positive().nullable().optional(),
  costCenter: z.string().default("Sede Central"),
  notes: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "todos";
    const status = searchParams.get("status") || "todos";
    const method = searchParams.get("method") || "todos";

    const [allTx, allMembers, allCells, [settings]] = await Promise.all([
      db.select().from(transactions).orderBy(desc(transactions.transactionDate), desc(transactions.id)),
      db.select({ id: members.id, fullName: members.fullName }).from(members),
      db.select({ id: cellGroups.id, name: cellGroups.name }).from(cellGroups),
      db.select().from(churchSettings).limit(1),
    ]);

    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const monthConfirmed = allTx.filter(
      (t) => t.transactionDate.startsWith(ym) && t.status === "confirmado"
    );
    const monthEntradas = monthConfirmed
      .filter((t) => t.type === "entrada")
      .reduce((a, b) => a + b.amountCents, 0);
    const monthSaidas = monthConfirmed
      .filter((t) => t.type === "saida")
      .reduce((a, b) => a + b.amountCents, 0);
    const monthPix = monthConfirmed
      .filter((t) => t.type === "entrada" && t.paymentMethod === "pix")
      .reduce((a, b) => a + b.amountCents, 0);
    const pendingEntradas = allTx
      .filter((t) => t.type === "entrada" && t.status === "pendente")
      .reduce((a, b) => a + b.amountCents, 0);
    const totalSaldo = allTx
      .filter((t) => t.status === "confirmado")
      .reduce((a, b) => a + (b.type === "entrada" ? b.amountCents : -b.amountCents), 0);

    // Category summary for current month entradas
    const catMap = new Map<string, number>();
    for (const t of monthConfirmed.filter((x) => x.type === "entrada")) {
      catMap.set(t.category, (catMap.get(t.category) || 0) + t.amountCents);
    }
    const incomeByCategory = Array.from(catMap.entries()).map(([category, cents]) => ({
      category,
      amount: Math.round(cents / 100),
      cents,
    }));

    const filtered = allTx.filter((t) => {
      if (type !== "todos" && t.type !== type) return false;
      if (status !== "todos" && t.status !== status) return false;
      if (method !== "todos" && t.paymentMethod !== method) return false;
      return true;
    });

    return NextResponse.json({
      transactions: filtered,
      members: allMembers,
      cells: allCells,
      pixConfig: {
        pixKey: settings?.pixKey || "18492731000154",
        pixKeyType: settings?.pixKeyType || "cnpj",
        pixBeneficiary: settings?.pixBeneficiary || "RCS CHURCH SEDE",
        city: settings?.city || "São Paulo",
      },
      summary: {
        monthEntradas,
        monthSaidas,
        monthSaldo: monthEntradas - monthSaidas,
        monthPix,
        pixSharePercent: monthEntradas > 0 ? Math.round((monthPix / monthEntradas) * 100) : 0,
        pendingEntradas,
        totalSaldo,
      },
      incomeByCategory,
    });
  } catch (err) {
    console.error("Transactions GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar financeiro." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = txCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [settings] = await db.select().from(churchSettings).limit(1);
    const stamp = Date.now().toString().slice(-6);
    const code = `FIN-${new Date().getFullYear()}-${stamp}`;

    let pixTxid: string | null = null;
    let pixPayload: string | null = null;
    if (d.paymentMethod === "pix" && d.type === "entrada") {
      pixTxid = `RCS${stamp}`;
      pixPayload = buildPixBrCode({
        pixKey: settings?.pixKey || "18492731000154",
        merchantName: settings?.pixBeneficiary || "RCS CHURCH SEDE",
        merchantCity: settings?.city || "SAO PAULO",
        amountCents: d.amountCents,
        txid: pixTxid,
        description: d.description,
      });
    }

    const [created] = await db
      .insert(transactions)
      .values({
        code,
        type: d.type,
        category: d.category,
        description: d.description.trim(),
        amountCents: d.amountCents,
        paymentMethod: d.paymentMethod,
        status: d.status,
        transactionDate: d.transactionDate,
        memberId: d.memberId ?? null,
        memberName: d.memberName?.trim() || null,
        cellGroupId: d.cellGroupId ?? null,
        costCenter: d.costCenter.trim(),
        pixTxid,
        pixPayload,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (err) {
    console.error("Transactions POST error:", err);
    return NextResponse.json({ error: "Erro ao registrar lançamento." }, { status: 500 });
  }
}
