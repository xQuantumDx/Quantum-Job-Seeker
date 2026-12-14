import Dashboard from "./dashboard";
import { db, demo } from "../lib/db";
import { sample } from "../lib/demo";
import { boards, Data } from "../lib/profile";
export const dynamic = "force-dynamic";
async function load(): Promise<Data> {
  if (demo) return sample();
  const [jobs, sources, scan] = await Promise.all([
    db.job.findMany({
      orderBy: { createdAt: "desc" },
      omit: {
        identity: true,
        description: true,
        missing: true,
        reasons: true,
        keywords: true,
      },
      include: { applications: true, notifications: true, saved: true },
    }),
    db.jobSource.findMany(),
    db.scan.findFirst({ orderBy: { started: "desc" } }),
  ]);
  return {
    demo,
    last: scan?.started.toISOString() ?? null,
    result: scan?.result ?? "No scans yet",
    sources: boards.map((name) => ({
      name,
      status: sources.find((s) => s.name === name)?.status ?? "Not scanned",
    })),
    jobs: jobs.map(({ applications, saved, notifications, ...j }) => ({
      ...j,
      description: "",
      missing: [],
      reasons: [],
      keywords: [],
      status: applications[0]?.status ?? "New",
      saved: !!saved.length,
      sentAt: notifications[0]?.sentAt?.toISOString() ?? null,
      createdAt: j.createdAt.toISOString(),
      posted: j.posted?.toISOString() ?? null,
    })),
  };
}
export default async function Page() {
  return <Dashboard initial={await load()} now={Date.now()} />;
}
