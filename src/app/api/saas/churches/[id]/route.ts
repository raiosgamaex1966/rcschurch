import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { churches } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSuperAdminSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const patchChurchSchema = z.object({
  action: z
    .enum(["registrar_pagamento", "marcar_inadimplente", "suspender", "cancelar", "reativar"])
    .optional(),
  status: z.enum(["ativo", "teste", "inadimplente", "suspenso", "cancelado"]).optional(),
  plan: z.enum(["basico", "pro", "enterprise"]).optional(),
  monthlyPriceCents: z.number().int().min(0).optional(),
  billingDueDate: z.string().optional(),
  suspendedReason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = patchChurchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if (d.action === "registrar_pagamento") {
      const nextDue = new Date();
      nextDue.setMonth(nextDue.getMonth() + 1);
      updates.status = "ativo";
      updates.lastPaymentDate = todayISO();
      updates.billingDueDate = d.billingDueDate || nextDue.toISOString().slice(0, 10);
      updates.suspendedReason = null;
    } else if (d.action === "marcar_inadimplente") {
      updates.status = "inadimplente";
    } else if (d.action === "suspender") {
      updates.status = "suspenso";
      updates.suspendedReason =
        d.suspendedReason?.trim() ||
        "Acesso suspenso por falta de pagamento. Entre em contato com a administração.";
    } else if (d.action === "cancelar") {
      updates.status = "cancelado";
      updates.suspendedReason =
        d.suspendedReason?.trim() ||
        "Assinatura cancelada. Entre em contato com a administração para reativação.";
    } else if (d.action === "reativar") {
      updates.status = "ativo";
      updates.suspendedReason = null;
    }

    if (d.status && !d.action) updates.status = d.status;
    if (d.plan) updates.plan = d.plan;
    if (typeof d.monthlyPriceCents === "number") updates.monthlyPriceCents = d.monthlyPriceCents;
    if (d.billingDueDate && d.action !== "registrar_pagamento") updates.billingDueDate = d.billingDueDate;
    if (d.suspendedReason !== undefined && !d.action) updates.suspendedReason = d.suspendedReason;
    if (d.notes !== undefined) updates.notes = d.notes;

    const [updated] = await db
      .update(churches)
      .set(updates)
      .where(eq(churches.id, numId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Igreja não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ church: updated });
  } catch (err) {
    console.error("SaaS church PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar igreja." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const [deleted] = await db.delete(churches).where(eq(churches.id, numId)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Igreja não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("SaaS church DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir igreja." }, { status: 500 });
  }
}
