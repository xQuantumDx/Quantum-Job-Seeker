import { db } from "./db";
import { profile, boards } from "./profile";
import { collect, normalize } from "./sources";
import { score } from "./scoring";
import { qualifies, send } from "./telegram";
export async function consume() {
  const task = await db.scan.findUnique({ where: { active: "global" } });
  if (!task || task.result !== "Queued") return;
  const where = { id: task.id, active: "global" };
  if (
    !(
      await db.scan.updateMany({
        where: { ...where, result: "Queued" },
        data: { result: "Scanning", heartbeat: new Date() },
      })
    ).count
  )
    return;
  const beat = setInterval(
    () =>
      void db.scan
        .updateMany({ where, data: { heartbeat: new Date() } })
        .catch(() => console.error("Heartbeat failed")),
    20000,
  );
  let result = "Scan interrupted";
  try {
    await db.user.upsert({
      where: { id: "owner" },
      update: { profile },
      create: { profile },
    });
    let found = 0,
      failed = 0,
      connected = 0;
    for (const name of boards) {
      let status = "Not configured";
      await db.jobSource.upsert({
        where: { name },
        create: { name },
        update: {},
      });
      try {
        const rows = await collect(name);
        if (rows) {
          connected++;
          const { count } = await db.job.createMany({
            data: rows.map((row) => ({ ...normalize(row), source: name })),
            skipDuplicates: true,
          });
          found += count;
          status = `${rows.length} fetched · ${count} new`;
        }
      } catch {
        failed++;
        status = "Import failed";
      }
      await db.jobSource.update({
        where: { name },
        data: { status, lastScan: new Date() },
      });
    }
    if (process.env.OPENROUTER_API_KEY) {
      const pending = await db.job.findMany({
        where: { score: null },
        orderBy: { createdAt: "asc" },
        take: 500,
      });
      for (const j of pending) {
        try {
          const fields = await score(j);
          await db.job.update({
            where: { id: j.id, score: null },
            data: {
              ...fields,
              ...(qualifies(fields.score)
                ? { notifications: { create: { userId: "owner" } } }
                : {}),
            },
          });
        } catch {
          failed++;
        }
      }
    }
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      const queue = await db.notification.findMany({
        where: { sentAt: null, attempts: { lt: 5 } },
        include: { job: true },
      });
      for (const n of queue) {
        const key = { userId: n.userId, jobId: n.jobId };
        if (
          !(
            await db.notification.updateMany({
              where: { ...key, attempts: n.attempts, sentAt: null },
              data: { attempts: { increment: 1 } },
            })
          ).count
        )
          continue;
        try {
          await send(n.job);
          await db.notification.update({
            where: { userId_jobId: key },
            data: { sentAt: new Date() },
          });
        } catch {
          failed++;
        }
        await new Promise((r) => setTimeout(r, 1100));
      }
    }
    const unscored = await db.job.count({ where: { score: null } }),
      unsent = await db.notification.count({ where: { sentAt: null } });
    result = `${connected}/5 sources · ${found} new · ${unscored} unscored · ${unsent} unsent · ${failed} errors`;
  } finally {
    clearInterval(beat);
    console.log(result);
    await db.scan.updateMany({ where, data: { active: null, result } });
  }
}
