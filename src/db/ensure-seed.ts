import bcrypt from "bcryptjs";
import { and, count, eq, isNull, ne } from "drizzle-orm";
import { db } from "./index";
import {
  assets,
  cellGroups,
  cellPosts,
  cellReports,
  churches,
  churchSettings,
  events,
  families,
  members,
  ministries,
  ministrySchedules,
  secretaryDocuments,
  transactions,
  users,
  whatsappAutomations,
  whatsappMessages,
} from "./schema";
import { ensureMemberPortalSeed, runSeed } from "./seed";

let seedPromise: Promise<void> | null = null;
let verified = false;

async function ensureSaasBootstrap() {
  // 1. Ensure Super Admin user exists
  const existingSuper = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "superadmin"))
    .limit(1);

  if (existingSuper.length === 0) {
    const email = (process.env.SUPERADMIN_EMAIL || "superadmin@rcschurch.com.br").trim().toLowerCase();
    const rawPass = process.env.SUPERADMIN_PASSWORD || "rcs@admin2026";
    const passwordHash = await bcrypt.hash(rawPass, 10);
    await db
      .insert(users)
      .values({
        churchId: null,
        name: "Administrador SaaS",
        email,
        passwordHash,
        role: "superadmin",
        roleLabel: "Super Admin · SaaS",
        avatarInitials: "SA",
        isDemo: false,
        active: true,
      })
      .onConflictDoNothing();
  }

  // 2. Ensure at least one church tenant exists and backfill legacy null churchId rows
  let [defaultChurch] = await db.select().from(churches).limit(1);
  if (!defaultChurch) {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const dueStr = nextMonth.toISOString().slice(0, 10);
    const [created] = await db
      .insert(churches)
      .values({
        name: "RCS Church Sede",
        slug: "rcs-church-sede",
        cnpj: "18.492.731/0001-54",
        pastorName: "Pr. Rafael Costa",
        email: "pastor@rcschurch.com.br",
        phone: "(11) 3842-9100",
        city: "São Paulo",
        state: "SP",
        plan: "pro",
        monthlyPriceCents: 19900,
        status: "ativo",
        billingDueDate: dueStr,
        lastPaymentDate: new Date().toISOString().slice(0, 10),
      })
      .returning();
    defaultChurch = created;
  }

  if (defaultChurch) {
    const cid = defaultChurch.id;
    await Promise.all([
      db.update(churchSettings).set({ churchId: cid }).where(isNull(churchSettings.churchId)),
      db.update(families).set({ churchId: cid }).where(isNull(families.churchId)),
      db.update(cellGroups).set({ churchId: cid }).where(isNull(cellGroups.churchId)),
      db.update(members).set({ churchId: cid }).where(isNull(members.churchId)),
      db.update(cellReports).set({ churchId: cid }).where(isNull(cellReports.churchId)),
      db.update(ministries).set({ churchId: cid }).where(isNull(ministries.churchId)),
      db.update(ministrySchedules).set({ churchId: cid }).where(isNull(ministrySchedules.churchId)),
      db.update(transactions).set({ churchId: cid }).where(isNull(transactions.churchId)),
      db.update(secretaryDocuments).set({ churchId: cid }).where(isNull(secretaryDocuments.churchId)),
      db.update(assets).set({ churchId: cid }).where(isNull(assets.churchId)),
      db.update(events).set({ churchId: cid }).where(isNull(events.churchId)),
      db.update(whatsappAutomations).set({ churchId: cid }).where(isNull(whatsappAutomations.churchId)),
      db.update(whatsappMessages).set({ churchId: cid }).where(isNull(whatsappMessages.churchId)),
      db.update(cellPosts).set({ churchId: cid }).where(isNull(cellPosts.churchId)),
      db
        .update(users)
        .set({ churchId: cid })
        .where(and(isNull(users.churchId), ne(users.role, "superadmin"))),
    ]);
  }
}

export async function ensureSeeded(): Promise<void> {
  if (verified) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const res = await db.select({ total: count() }).from(churchSettings);
      if ((res[0]?.total ?? 0) === 0) {
        await runSeed();
      } else {
        const postsRes = await db.select({ total: count() }).from(cellPosts);
        if ((postsRes[0]?.total ?? 0) === 0) {
          await ensureMemberPortalSeed();
        }
      }
      await ensureSaasBootstrap();
      verified = true;
    } catch (err) {
      seedPromise = null;
      throw err;
    }
  })();

  return seedPromise;
}
