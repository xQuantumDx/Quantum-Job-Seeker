import { boards, Data, profile, day } from "./profile";
export function sample(): Data {
  const now = Date.now(),
    jobs: Data["jobs"] = [];
  const counts = [
    62, 43, 54, 31, 38, 24, 47, 36, 29, 39, 19, 26, 15, 18, 30, 24, 39, 27, 32,
    28, 18, 29, 33, 21, 37, 23, 17, 19, 26, 18,
  ];
  const names = [
    "Google",
    "SAP",
    "Spotify",
    "Microsoft",
    "Zalando",
    "TUI",
    "Siemens",
    "DeepL",
    "Continental",
    "HDI",
    "Bosch",
    "Otto",
    "Delivery Hero",
    "Volkswagen",
    "N26",
    "Hellofresh",
    "Personio",
    "Telekom",
    "About You",
    "Bayer",
  ];
  for (let d = 0; d < counts.length; d++)
    for (let i = 0; i < counts[d]; i++) {
      const n = jobs.length,
        company = names[n % names.length],
        title =
          [
            "AI Engineer",
            "Full Stack Developer",
            "Machine Learning Engineer",
            "React Developer",
            "LLM Engineer",
          ][n] ?? profile.roles[(n + Math.floor(n / 20)) % 10],
        location = [
          "Hannover, DE",
          "Remote, Germany",
          "Berlin, DE",
          "Hannover, DE",
          "Hamburg, DE",
          "Niedersachsen, DE",
        ][n % 6];
      const skills = title.match(/Full|React|Type|Next/)
        ? ["React", "TypeScript", "Next.js", n % 2 ? "Node.js" : "PostgreSQL"]
        : [
            "Python",
            "LLMs",
            n % 3 ? "RAG" : "OpenAI",
            n % 4 ? "Docker" : "AI Agents",
          ];
      const noon = Date.parse(day(new Date(now)) + "T12:00Z");
      const candidate = new Date(now - Math.min((n + 1) * 720000, 3600000));
      const createdAt = d
        ? new Date(noon - d * 86400000 - i * 60000).toISOString()
        : (day(candidate) === day(new Date(now))
            ? candidate
            : new Date(now)
          ).toISOString();
      const score = [9.6, 9.2, 8.8, 8.5, 9.1][n] ?? (32 + ((n * 37) % 68)) / 10,
        annualEur = 55000 + ((n * 7) % 44) * 1000;
      const b = (n * 43) % 100,
        source =
          boards[
            [0, 1, 2, 0, 3][n] ??
              (b < 39 ? 0 : b < 64 ? 1 : b < 81 ? 2 : b < 92 ? 3 : 4)
          ];
      jobs.push({
        id: String(n),
        company,
        title,
        location,
        source,
        url: "",
        createdAt,
        posted: createdAt,
        salary: `€${annualEur.toLocaleString("en-US")} / year`,
        annualEur,
        score,
        sentAt: score > 7 && n % 4 ? createdAt : null,
        status: n % 64 === 12 ? "Applied" : "New",
        saved: n % 70 === 6,
        description: `Join the ${company} engineering team to design, ship and maintain production applications using ${skills.join(", ")}. Work closely with product and infrastructure teams. This is a fictional demo listing.`,
        skills,
        missing: ["Azure"],
        keywords: skills,
        reasons: [
          `${skills.slice(0, 2).join(" and ")} are in your preferred stack.`,
          `${title} opportunity in ${location}.`,
        ],
      });
    }
  return {
    demo: true,
    last: new Date(now - 720000).toISOString(),
    jobs,
    result: "Demo data · no external services connected",
    sources: boards.map((name) => ({ name, status: "Simulated" })),
  };
}
