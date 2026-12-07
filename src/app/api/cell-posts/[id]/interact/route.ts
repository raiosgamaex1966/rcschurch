import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellPostComments, cellPostReactions, cellPosts } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const interactSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_reaction"),
    kind: z.enum(["amen", "rsvp"]),
  }),
  z.object({
    action: z.literal("comment"),
    body: z.string().min(1, "Digite um comentário.").max(800),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const postId = Number(id);
    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json({ error: "Publicação inválida." }, { status: 400 });
    }

    const [post] = await db
      .select()
      .from(cellPosts)
      .where(eq(cellPosts.id, postId))
      .limit(1);
    if (!post) {
      return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
    }

    // Members can only interact with church-wide posts or posts in their own cell
    if (
      auth.session.role === "membro" &&
      post.visibility !== "igreja" &&
      post.cellGroupId !== null &&
      post.cellGroupId !== auth.session.cellGroupId
    ) {
      return NextResponse.json(
        { error: "Você não participa desta célula." },
        { status: 403 }
      );
    }

    const raw = await req.json();
    const parsed = interactSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Ação inválida." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "toggle_reaction") {
      const kind = parsed.data.kind;
      const [existing] = await db
        .select()
        .from(cellPostReactions)
        .where(
          and(
            eq(cellPostReactions.postId, postId),
            eq(cellPostReactions.userId, auth.session.userId),
            eq(cellPostReactions.kind, kind)
          )
        )
        .limit(1);

      if (existing) {
        await db
          .delete(cellPostReactions)
          .where(eq(cellPostReactions.id, existing.id));
        const [updated] = await db
          .update(cellPosts)
          .set(
            kind === "amen"
              ? { amenCount: sql`GREATEST(0, ${cellPosts.amenCount} - 1)` }
              : { rsvpCount: sql`GREATEST(0, ${cellPosts.rsvpCount} - 1)` }
          )
          .where(eq(cellPosts.id, postId))
          .returning();
        return NextResponse.json({ active: false, post: updated });
      }

      await db.insert(cellPostReactions).values({
        postId,
        userId: auth.session.userId,
        kind,
      });
      const [updated] = await db
        .update(cellPosts)
        .set(
          kind === "amen"
            ? { amenCount: sql`${cellPosts.amenCount} + 1` }
            : { rsvpCount: sql`${cellPosts.rsvpCount} + 1` }
        )
        .where(eq(cellPosts.id, postId))
        .returning();
      return NextResponse.json({ active: true, post: updated });
    }

    // Comment
    const [comment] = await db
      .insert(cellPostComments)
      .values({
        postId,
        userId: auth.session.userId,
        authorName: auth.session.name,
        authorRole: auth.session.roleLabel,
        body: parsed.data.body.trim(),
      })
      .returning();

    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    console.error("CellPost interact error:", err);
    return NextResponse.json({ error: "Erro ao registrar interação." }, { status: 500 });
  }
}
