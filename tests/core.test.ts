import test from "node:test";
import assert from "node:assert/strict";
import { normalize, listing, belongs } from "../lib/sources";
import { analysis } from "../lib/scoring";
import { qualifies } from "../lib/telegram";
import { day } from "../lib/profile";
const row = {
  title: "AI Engineer",
  company: "Good GmbH",
  description: "Python",
  location: "Hannover",
  url: "https://example.org/jobs/1",
};
test("identity and URL normalization", () => {
  const a = normalize(row),
    b = normalize({
      ...row,
      title: " ai   ENGINEER ",
      url: row.url + "/?utm_source=board",
    });
  assert.equal(a.url, b.url);
  assert.equal(a.identity, b.identity);
  assert.notEqual(a.url, normalize({ ...row, url: row.url + "?id=2" }).url);
});
test("apply links", () => {
  assert.ok(belongs("https://de.linkedin.com/view/1", 0));
  assert.ok(!belongs("https://notlinkedin.com/view/1", 0));
  assert.ok(!listing.safeParse({ ...row, url: "javascript:bad" }).success);
});
test("strict threshold and model validation", () => {
  assert.ok(!qualifies(7));
  assert.ok(qualifies(7.1));
  assert.ok(
    !analysis.safeParse({
      score: 11,
      missing: [],
      reasons: ["AI"],
      skills: [],
      keywords: [],
    }).success,
  );
});
test("Berlin midnight", () =>
  assert.equal(day(new Date("2026-06-01T22:01Z")), "2026-06-02"));
// Requires a separate empty migrated test database. Uses real Prisma transactions but no network providers.
test(
  "two scans: deduplication, one alert, no alert at seven",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    Object.assign(process.env, {
      LINKEDIN_FEED_URL: "https://example.org/feed",
      OPENROUTER_API_KEY: "stub",
      TELEGRAM_CHAT_ID: "stub",
      TELEGRAM_BOT_TOKEN: "stub",
      SERPAPI_KEY: "",
      STEPSTONE_FEED_URL: "",
      BA_FEED_URL: "",
      INDEED_FEED_URL: "",
      HEISE_FEED_URL: "",
    });
    const { db, enqueue } = await import("../lib/db");
    const { consume } = await import("../lib/pipeline");
    const original = global.fetch;
    let calls = 0,
      sent = 0;
    try {
      assert.equal(await db.job.count(), 0);
      global.fetch = async (url) => {
        if (String(url).includes("example.org"))
          return Response.json([
            row,
            { ...row, url: row.url + "?other=1" },
            { ...row, title: "AI Developer" },
            { ...row, title: "Frontend", url: row.url + "2" },
          ]);
        if (String(url).includes("openrouter"))
          return Response.json({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    score: calls++ ? 7 : 9.1,
                    reasons: ["Python"],
                    missing: [],
                    keywords: [],
                    skills: [],
                  }),
                },
              },
            ],
          });
        sent++;
        return Response.json({ ok: true });
      };
      for (let i = 0; i < 2; i++) {
        assert.ok(await enqueue());
        assert.equal(await enqueue(), false);
        await consume();
      }
      assert.equal(await db.job.count(), 2);
      assert.equal(calls, 2);
      assert.equal(sent, 1);
      assert.equal(
        await db.notification.count({ where: { sentAt: { not: null } } }),
        1,
      );
    } finally {
      global.fetch = original;
      await db.$disconnect();
    }
  },
);
