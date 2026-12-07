import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { churchSettings, transactions } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";
import { buildPixBrCode, generatePixQrDataUrl } from "@/lib/pix";
import { todayISO } from "@/lib/format";

const pixSchema = z.object({
  amountCents: z.number().int().min(0).default(0),
  category: z.enum(["dizimo", "oferta", "oferta_celula", "missoes", "primicias", "evento"]).default("dizimo"),
  memberName: z.string().optional(),
  memberId: z.number().int().positive().nullable().optional(),
  description: z.string().optional(),
  saveAsPending: z.boolean().default(false),
  existingPayload: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = pixSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Parâmetros PIX inválidos." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.existingPayload) {
      const qrDataUrl = await generatePixQrDataUrl(d.existingPayload);
      return NextResponse.json({ payload: d.existingPayload, qrDataUrl });
    }

    const [settings] = await db.select().from(churchSettings).limit(1);
    const stamp = Date.now().toString().slice(-6);
    const txid = `RCSPIX${stamp}`;
    const desc = d.description?.trim() || `${d.category.toUpperCase()} RCS CHURCH`;

    const payload = buildPixBrCode({
      pixKey: settings?.pixKey || "18492731000154",
      merchantName: settings?.pixBeneficiary || "RCS CHURCH SEDE",
      merchantCity: settings?.city || "SAO PAULO",
      amountCents: d.amountCents > 0 ? d.amountCents : undefined,
      txid,
      description: desc,
    });

    const qrDataUrl = await generatePixQrDataUrl(payload);

    let savedTx = null;
    if (d.saveAsPending && d.amountCents > 0) {
      const auth = await requireSession();
      if (auth.error) return auth.error;
      const [created] = await db
        .insert(transactions)
        .values({
          code: `FIN-${new Date().getFullYear()}-${stamp}`,
          type: "entrada",
          category: d.category,
          description: d.description?.trim() || `Cobrança PIX — ${d.memberName || "Contribuição"}`,
          amountCents: d.amountCents,
          paymentMethod: "pix",
          status: "pendente",
          transactionDate: todayISO(),
          memberId: d.memberId ?? null,
          memberName: d.memberName?.trim() || "Contribuinte PIX",
          costCenter: d.category === "missoes" ? "Missões" : "Sede Central",
          pixTxid: txid,
          pixPayload: payload,
        })
        .returning();
      savedTx = created;
    }

    return NextResponse.json({
      txid,
      payload,
      qrDataUrl,
      pixKey: settings?.pixKey || "18492731000154",
      pixBeneficiary: settings?.pixBeneficiary || "RCS CHURCH SEDE",
      transaction: savedTx,
    });
  } catch (err) {
    console.error("PIX generate error:", err);
    return NextResponse.json({ error: "Erro ao gerar QR Code PIX." }, { status: 500 });
  }
}
