import { db, demo, enqueue } from "../../../lib/db";
export async function POST() {
  if (demo) return new Response(null, { status: 403 });
  return Response.json({ queued: await enqueue() }, { status: 202 });
}
export async function GET() {
  return Response.json(
    demo ? null : await db.scan.findFirst({ orderBy: { started: "desc" } }),
  );
}
