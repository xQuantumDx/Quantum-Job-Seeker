import { db, demo } from "../../../lib/db";
import { statuses } from "../../../lib/profile";
import { z } from "zod";
export async function PATCH(req: Request) {
  if (demo) return new Response(null, { status: 403 });
  const parsed = z
    .object({
      id: z.string().cuid(),
      saved: z.boolean().optional(),
      status: z.enum(statuses).optional(),
    })
    .refine((v) => v.saved !== undefined || !!v.status)
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { id: jobId, saved, status } = parsed.data,
    key = { userId: "owner", jobId },
    where = { userId_jobId: key };
  if (
    !(await db.job.findUnique({ where: { id: jobId }, select: { id: true } }))
  )
    return new Response(null, { status: 404 });
  await db.$transaction(async (tx) => {
    if (status)
      await tx.application.upsert({
        where,
        create: { ...key, status },
        update: { status },
      });
    if (saved === true)
      await tx.savedJob.upsert({ where, create: key, update: {} });
    if (saved === false) await tx.savedJob.deleteMany({ where: key });
  });
  return Response.json({ ok: true });
}
export async function GET(req: Request) {
  if (demo) return new Response(null, { status: 403 });
  const id = z
    .string()
    .cuid()
    .safeParse(new URL(req.url).searchParams.get("id"));
  if (!id.success) return new Response(null, { status: 400 });
  const details = await db.job.findUnique({
    where: { id: id.data },
    select: { description: true, missing: true, reasons: true, keywords: true },
  });
  return details
    ? Response.json(details, {
        headers: { "Cache-Control": "private, no-store" },
      })
    : new Response(null, { status: 404 });
}
