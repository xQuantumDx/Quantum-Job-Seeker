import cron from "node-cron";
import { db, enqueue, demo } from "./lib/db";
import { consume } from "./lib/pipeline";
async function run() {
  await enqueue();
  await consume();
}
if (demo) throw Error("Disable demo mode before starting worker");
if (process.argv.includes("--once"))
  run()
    .catch(() => {
      console.error("Scan failed");
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
else {
  cron.schedule(
    "0 7 * * *",
    async () => {
      await enqueue();
    },
    { timezone: "Europe/Berlin" },
  );
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await consume();
    } catch {
      console.error("Worker error");
    } finally {
      busy = false;
    }
  }, 5000);
}
