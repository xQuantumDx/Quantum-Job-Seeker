import { z } from "zod";
import { boards } from "./profile";
const text = z.string().trim().min(1).max(500);
const https = z
  .string()
  .url()
  .max(3000)
  .refine((v) => new URL(v).protocol === "https:");
export const listing = z.object({
  title: text,
  company: text,
  location: text,
  url: https,
  salary: text.nullish(),
  annualEur: z.number().int().positive().max(10000000).nullish(),
  posted: z.coerce.date().optional().nullable(),
  description: z.string().trim().min(1).max(100000),
});
export function normalize(j: z.infer<typeof listing>) {
  const u = new URL(j.url);
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|trk$|trackingId$|refId$|gclid$)/i.test(key))
      u.searchParams.delete(key);
  u.searchParams.sort();
  u.pathname = u.pathname.replace(/\/$/, "");
  return {
    ...j,
    url: u.href,
    identity: JSON.stringify(
      [j.company, j.title].map((x) =>
        x.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim(),
      ),
    ),
  };
}
const keys = ["LINKEDIN", "STEPSTONE", "INDEED", "BA", "HEISE"];
const domains = [
  ["linkedin.com"],
  ["stepstone.de"],
  ["indeed.com", "indeed.de"],
  ["arbeitsagentur.de"],
  ["heise.de", "heise-jobs.de"],
];
export function belongs(url: string, i: number) {
  try {
    const h = new URL(url).hostname;
    return domains[i].some((d) => h === d || h.endsWith("." + d));
  } catch {
    return false;
  }
}
export async function collect(name: string) {
  const i = boards.indexOf(name),
    feed = process.env[keys[i] + "_FEED_URL"],
    key = process.env.SERPAPI_KEY;
  if (!feed && !key) return null;
  const endpoint = new URL(
    feed ? https.parse(feed) : "https://serpapi.com/search.json",
  );
  if (!feed)
    endpoint.search = new URLSearchParams({
      engine: "google_jobs",
      api_key: key!,
      hl: "de",
      gl: "de",
      location: "Germany",
      q:
        (process.env.JOB_QUERY || "AI Engineer OR Software Developer") +
        " " +
        name,
    }).toString();
  const res = await fetch(endpoint, {
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (!res.ok) throw Error("Source unavailable");
  const body = await res.json();
  if (feed) return z.array(listing).max(1000).parse(body);
  if (body.error) throw Error("Search failed");
  const rows = z
    .array(
      z.object({
        title: text,
        company_name: text,
        location: text,
        description: z.string(),
        apply_options: z.array(z.object({ link: z.string() })).default([]),
        detected_extensions: z
          .object({
            salary: z.string().optional(),
            posted_at: z.string().optional(),
          })
          .optional(),
      }),
    )
    .parse(body.jobs_results ?? []);
  return rows.flatMap((j) => {
    const url = j.apply_options.find((a) => belongs(a.link, i))?.link;
    if (!url) return [];
    const m = j.detected_extensions?.posted_at?.match(
      /(\d+)\s*(minute|stunde|hour|tag|day|woche|week)/i,
    );
    const posted = m
      ? new Date(
          Date.now() -
            Number(m[1]) *
              60000 *
              (/minute/i.test(m[2])
                ? 1
                : /hour|stunde/i.test(m[2])
                  ? 60
                  : /week|woche/i.test(m[2])
                    ? 10080
                    : 1440),
        )
      : null;
    return [
      listing.parse({
        title: j.title,
        company: j.company_name,
        location: j.location,
        description: j.description,
        url,
        salary: j.detected_extensions?.salary,
        posted,
      }),
    ];
  });
}
