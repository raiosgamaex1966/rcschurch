import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  cellGroups,
  cellPostComments,
  cellPostReactions,
  cellPosts,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { getSession, isStaffRole, requireSession } from "@/lib/auth";

const createPostSchema = z.object({
  cellGroupId: z.number().int().positive().nullable().optional(),
  visibility: z.enum(["celula", "igreja"]).default("celula"),
  category: z.enum([
    "licao",
    "aviso",
    "encontro",
    "devocional",
    "oracao",
    "testemunho",
  ]),
  title: z.string().min(3, "Informe um título para a publicação."),
  content: z.string().min(5, "Escreva o conteúdo da publicação."),
  bibleReference: z.string().optional(),
  meetingDate: z.string().optional(),
  meetingTime: z.string().optional(),
  pinned: z.boolean().optional(),
});

const MEMBER_ALLOWED_CATEGORIES = new Set(["testemunho", "oracao"]);

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const session = auth.session;
    const cid = session.churchId;
    const { searchParams } = new URL(req.url);
    const requestedCellId = searchParams.get("cellId");
    const categoryFilter = searchParams.get("category") || "todas";

    const [allPosts, allComments, allCells, userReactions] = await Promise.all([
      cid
        ? db
            .select()
            .from(cellPosts)
            .where(eq(cellPosts.churchId, cid))
            .orderBy(desc(cellPosts.pinned), desc(cellPosts.id))
        : db
            .select()
            .from(cellPosts)
            .orderBy(desc(cellPosts.pinned), desc(cellPosts.id)),
      db.select().from(cellPostComments).orderBy(asc(cellPostComments.id)),
      cid
        ? db
            .select({
              id: cellGroups.id,
              name: cellGroups.name,
              network: cellGroups.network,
              neighborhood: cellGroups.neighborhood,
              leaderName: cellGroups.leaderName,
              dayOfWeek: cellGroups.dayOfWeek,
              meetingTime: cellGroups.meetingTime,
            })
            .from(cellGroups)
            .where(eq(cellGroups.churchId, cid))
        : db
            .select({
              id: cellGroups.id,
              name: cellGroups.name,
              network: cellGroups.network,
              neighborhood: cellGroups.neighborhood,
              leaderName: cellGroups.leaderName,
              dayOfWeek: cellGroups.dayOfWeek,
              meetingTime: cellGroups.meetingTime,
            })
            .from(cellGroups),
      db
        .select()
        .from(cellPostReactions)
        .where(eq(cellPostReactions.userId, session.userId)),
    ]);

    const cellMap = new Map(allCells.map((c) => [c.id, c]));
    const commentsByPost = new Map<number, typeof allComments>();
    for (const c of allComments) {
      const list = commentsByPost.get(c.postId) || [];
      list.push(c);
      commentsByPost.set(c.postId, list);
    }

    const amenSet = new Set(
      userReactions.filter((r) => r.kind === "amen").map((r) => r.postId)
    );
    const rsvpSet = new Set(
      userReactions.filter((r) => r.kind === "rsvp").map((r) => r.postId)
    );

    const isMemberOnly = session?.role === "membro";

    const filtered = allPosts
      .filter((p) => {
        if (isMemberOnly) {
          // Members ONLY see church-wide posts and their own cell's posts
          if (p.visibility === "igreja" || p.cellGroupId === null) return true;
          return session.cellGroupId !== null && p.cellGroupId === session.cellGroupId;
        }
        if (requestedCellId && requestedCellId !== "todas") {
          if (requestedCellId === "igreja") {
            return p.visibility === "igreja" || p.cellGroupId === null;
          }
          const cid = Number(requestedCellId);
          return p.cellGroupId === cid || p.visibility === "igreja" || p.cellGroupId === null;
        }
        return true;
      })
      .filter((p) => {
        if (categoryFilter && categoryFilter !== "todas") {
          return p.category === categoryFilter;
        }
        return true;
      })
      .map((p) => {
        const cell = p.cellGroupId ? cellMap.get(p.cellGroupId) : null;
        return {
          ...p,
          cellName: cell?.name || "Toda a Igreja",
          cellNetwork: cell?.network || "RCS Church",
          comments: commentsByPost.get(p.id) || [],
          userAmened: amenSet.has(p.id),
          userRsvped: rsvpSet.has(p.id),
        };
      });

    return NextResponse.json({
      posts: filtered,
      cells: isMemberOnly
        ? allCells.filter((c) => c.id === session?.cellGroupId)
        : allCells,
    });
  } catch (err) {
    console.error("CellPosts GET error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar publicações da célula." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const staff = isStaffRole(auth.session.role);

    // Members can only post testemunho or oracao inside their own cell
    if (!staff) {
      if (!MEMBER_ALLOWED_CATEGORIES.has(d.category)) {
        return NextResponse.json(
          {
            error:
              "Somente líderes e pastores podem publicar lições, avisos e encontros. Como membro, você pode compartilhar testemunhos e motivos de oração!",
          },
          { status: 403 }
        );
      }
      if (!auth.session.cellGroupId) {
        return NextResponse.json(
          { error: "Sua conta ainda não está vinculada a uma célula." },
          { status: 400 }
        );
      }
    }

    const isChurchWide =
      staff &&
      (d.visibility === "igreja" || !d.cellGroupId) &&
      (auth.session.role === "admin" ||
        auth.session.role === "pastor" ||
        auth.session.role === "secretaria");

    let targetCellId: number | null = null;
    if (!staff) {
      targetCellId = auth.session.cellGroupId;
    } else if (!isChurchWide) {
      targetCellId = d.cellGroupId ?? auth.session.cellGroupId ?? null;
      if (!targetCellId) {
        const [firstCell] = await db
          .select({ id: cellGroups.id })
          .from(cellGroups)
          .limit(1);
        targetCellId = firstCell?.id ?? null;
      }
    }

    const [created] = await db
      .insert(cellPosts)
      .values({
        churchId: auth.session.churchId ?? null,
        cellGroupId: targetCellId,
        visibility: targetCellId === null ? "igreja" : "celula",
        category: d.category,
        title: d.title.trim(),
        content: d.content.trim(),
        bibleReference: d.bibleReference?.trim() || null,
        meetingDate: d.meetingDate || null,
        meetingTime: d.meetingTime || null,
        pinned: staff ? Boolean(d.pinned) : false,
        authorUserId: auth.session.userId,
        authorName: auth.session.name,
        authorRole: auth.session.roleLabel,
      })
      .returning();

    return NextResponse.json({ post: created }, { status: 201 });
  } catch (err) {
    console.error("CellPosts POST error:", err);
    return NextResponse.json(
      { error: "Erro ao publicar no mural." },
      { status: 500 }
    );
  }
}
