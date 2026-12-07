import { count } from "drizzle-orm";
import { db } from "./index";
import { cellPosts, churchSettings } from "./schema";
import { ensureMemberPortalSeed, runSeed } from "./seed";

let seedPromise: Promise<void> | null = null;
let verified = false;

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
      verified = true;
    } catch (err) {
      seedPromise = null;
      throw err;
    }
  })();

  return seedPromise;
}
