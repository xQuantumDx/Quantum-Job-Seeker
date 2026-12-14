"use client";
import { useEffect, useState, useMemo } from "react";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Bookmark,
  ClipboardList,
  ChartNoAxesCombined,
  Settings2,
  Layers,
  Bell,
  ScanLine,
  MapPin,
  CalendarDays,
  ChevronDown,
  Sparkles,
  Send,
  Search,
  SlidersHorizontal,
  X,
  Menu,
  ChevronLeft,
  ChevronRight,
  Radio,
  ExternalLink,
  PlusCircle,
  Atom,
} from "lucide-react";
import { Data, Listing, profile, boards, day, statuses } from "../lib/profile";
const colors = ["#4086ff", "#9767ff", "#23d3af", "#ffac52", "#50c6fa"];
const pages = [
  "Dashboard",
  "All jobs",
  "Saved jobs",
  "Applications",
  "Analytics",
  "Job sources",
  "Preferences",
  "Notifications",
];
const icons = [
  LayoutDashboard,
  BriefcaseBusiness,
  Bookmark,
  ClipboardList,
  ChartNoAxesCombined,
  Layers,
  Settings2,
  Bell,
];
const fmt = (n: number) => n.toLocaleString("en-US");
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Europe/Berlin",
  });
function age(s: string, now: number) {
  const m = Math.max(0, Math.floor((now - Date.parse(s)) / 60000));
  return m < 1
    ? "Just now"
    : m < 60
      ? m + "m ago"
      : m < 1440
        ? Math.floor(m / 60) + "h ago"
        : date(s);
}
function curve(a: number[], h: number, max: number) {
  let y = (v: number) => h - (h * v) / max,
    w = 500 / (a.length - 1);
  return a
    .map((v, i) =>
      i
        ? `C${(i - 0.5) * w} ${y(a[i - 1])} ${(i - 0.5) * w} ${y(v)} ${i * w} ${y(v)}`
        : `M0 ${y(v)}`,
    )
    .join(" ");
}
function Line({
  values,
  color,
  id,
  cap,
}: {
  values: number[];
  color: string;
  id: string;
  cap?: number;
}) {
  const path = curve(values, 100, cap || Math.max(...values, 1));
  return (
    <svg
      aria-hidden
      viewBox="0 0 500 100"
      preserveAspectRatio="none"
      className="line"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".38" />
          <stop offset="1" stopColor={color} stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={path + " L500 100 H0Z"} fill={`url(#${id})`} />
      <path
        d={path}
        fill="none"
        stroke={color}
        vectorEffect="non-scaling-stroke"
        strokeWidth={cap ? 2.7 : 2}
      />
    </svg>
  );
}
function Charts({ jobs, days }: { jobs: Listing[]; days: string[] }) {
  const [range, setRange] = useState(14),
    [hover, setHover] = useState(-1);
  const dates = days.slice(-range),
    values = dates.map(
      (d) => jobs.filter((j) => j.createdAt.slice(0, 10) === d).length,
    ),
    cap = Math.max(4, Math.ceil(Math.max(...values) / 20) * 20);
  let offset = 0;
  const segments = boards.map((name, i) => {
    const count = jobs.filter((j) => j.source === name).length,
      p = (count * 100) / (jobs.length || 1);
    const item = { name, count, p, offset };
    offset += p;
    return item;
  });
  return (
    <div className="charts">
      <section>
        <div className="between">
          <h2>Jobs by day</h2>
          <label className="control small">
            Last {range} days <ChevronDown size={14} />
            <select
              aria-label="Chart date range"
              value={range}
              onChange={(e) => setRange(+e.target.value)}
            >
              {[7, 14, 30].map((r) => (
                <option key={r} value={r}>
                  Last {r} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="plot" onMouseLeave={() => setHover(-1)}>
          {[0, 1, 2, 3, 4].map((n) => (
            <div className="gridline" key={n} style={{ top: n * 25 + "%" }}>
              <span>{cap - (n * cap) / 4}</span>
            </div>
          ))}
          <Line values={values} cap={cap} color={colors[0]} id="daily" />
          {dates.map((d, i) => (
            <div
              key={d}
              className={
                "hit " +
                (i % (range === 14 ? 4 : range === 7 ? 2 : 10)
                  ? "compact-hide"
                  : "")
              }
              onMouseEnter={() => setHover(i)}
              style={{
                left: (i * 100) / (range - 1) + "%",
                width: 100 / range + "%",
              }}
            >
              {(i % (range === 30 ? 5 : range === 14 ? 2 : 1) === 0 ||
                (i === range - 1 && range === 30)) && (
                <span>{date(d + "T12:00Z")}</span>
              )}
              {(i === hover || (hover === -1 && i === range - 1)) && (
                <b style={{ bottom: (values[i] * 100) / cap + "%" }}>
                  {i === hover && (
                    <em>
                      {date(d + "T12:00Z")} · {values[i]}
                    </em>
                  )}
                </b>
              )}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>Jobs by source</h2>
        <div className="sources">
          <div className="donut">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" stroke="#212c40" />
              {segments.map(
                ({ name, p, offset }, i) =>
                  p > 0 && (
                    <circle
                      key={name}
                      cx="60"
                      cy="60"
                      r="50"
                      pathLength="100"
                      stroke={colors[i]}
                      strokeDasharray={`${Math.max(0.1, p - 0.65)} 100`}
                      strokeDashoffset={-offset}
                    />
                  ),
              )}
            </svg>
            <div>
              <strong>{fmt(jobs.length)}</strong>
              <small>Total jobs</small>
            </div>
          </div>
          <div className="legend">
            {segments.map(({ name, p, count }, i) => (
              <div title={`${name}: ${count}`} key={name}>
                <i style={{ background: colors[i] }} />
                {i === 3 ? "Arbeitsagentur" : name}
                <b>{Math.round(p)}%</b>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
function Logo({ name }: { name: string }) {
  return (
    <div className={"logo " + name.split(" ")[0]}>
      {name === "Google" ? (
        <svg viewBox="0 0 24 24" width="24">
          <path
            fill="#4285F4"
            d="M22.6 12.3q0-1-.2-2H12v4.1h6q-.5 2.2-2.3 3.3l3.5 2.7q3.4-3 3.4-8.1"
          />
          <path
            fill="#34A853"
            d="M12 23q4.4 0 7.2-2.6l-3.5-2.7Q14.3 18.8 12 18.8a6.7 6.7 0 0 1-6.3-4.6L2 17a11 11 0 0 0 10 6"
          />
          <path
            fill="#FBBC05"
            d="M5.7 14.2a7 7 0 0 1 0-4.4L2 7a11 11 0 0 0 0 10"
          />
          <path
            fill="#EA4335"
            d="M12 5.2q2.6 0 4.5 1.8l3.1-3A11 11 0 0 0 2 7l3.7 2.8A6.7 6.7 0 0 1 12 5.2"
          />
        </svg>
      ) : name === "Spotify" ? (
        <svg width="26" viewBox="0 0 26 26">
          <circle cx="13" cy="13" r="13" fill="#1ed760" />
          <path
            d="M5 9Q14 6 21 10M6 13Q13 10 20 14M7 17Q13 15 18 18"
            stroke="black"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      ) : name === "Microsoft" ? (
        <span />
      ) : name === "SAP" ? (
        <b>SAP</b>
      ) : (
        name.slice(0, 2)
      )}
    </div>
  );
}
function Analytics({ jobs }: { jobs: Listing[] }) {
  const count = (a: string[]) => {
    const m = new Map<string, number>();
    a.forEach((k) => m.set(k, (m.get(k) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  };
  const salaries = jobs.filter((j) => j.annualEur),
    months = [...new Set(salaries.map((j) => j.createdAt.slice(0, 7)))]
      .sort()
      .slice(-8);
  const groups: [string, [string, number][]][] = [
    [
      "Match score distribution",
      Array.from({ length: 10 }, (_, i) => [
        `${i + 1}`,
        jobs.filter((j) => Math.floor(j.score || 0) === i + 1).length,
      ]),
    ],
    ["Most common skills", count(jobs.flatMap((j) => j.skills))],
    ["Most active companies", count(jobs.map((j) => j.company))],
    [
      "Average annual salary (€)",
      months.map((m) => {
        let a = salaries.filter((j) => j.createdAt.startsWith(m));
        return [
          m,
          Math.round(a.reduce((s, j) => s + j.annualEur!, 0) / a.length),
        ];
      }),
    ],
  ];
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {groups.map(([title, rows], i) => (
        <section key={title}>
          <h2>{title}</h2>
          {!rows.length && <p>No data available</p>}
          {rows.map(([name, n]) => (
            <div className="bar" key={name}>
              {name}
              <span>
                <i
                  style={{
                    width:
                      (n / Math.max(1, ...rows.map((r) => r[1]))) * 100 + "%",
                    background: colors[i],
                  }}
                />
              </span>
              {fmt(n)}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
const empty = {
  search: "",
  location: "",
  source: "",
  min: "",
  since: "",
  status: "",
};
export default function Dashboard({
  initial,
  now,
}: {
  initial: Data;
  now: number;
}) {
  const [jobs, setJobs] = useState(initial.jobs),
    [page, setPage] = useState(0),
    [menu, setMenu] = useState(false),
    [filters, setFilters] = useState(false),
    [f, set] = useState(empty),
    [top, setTop] = useState(false),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(["Scanning", "Queued"].includes(initial.result)),
    [last, setLast] = useState(initial.last);
  const demo = initial.demo,
    job = jobs.find((j) => j.id === selected);
  useEffect(() => {
    if (!selected || demo || job?.description) return;
    const controller = new AbortController();
    fetch("/api/jobs?id=" + encodeURIComponent(selected), {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const details = await res.json();
        setJobs((list) =>
          list.map((j) => (j.id === selected ? { ...j, ...details } : j)),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSelected("");
          setMessage("Unable to load details. Please retry.");
        }
      });
    return () => controller.abort();
  }, [selected, demo, job?.description]);
  useEffect(() => {
    if (demo) {
      const changes = JSON.parse(localStorage.quantumJobs || "{}");
      setJobs((js) => js.map((j) => ({ ...j, ...changes[j.id] })));
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected("");
        setMenu(false);
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [demo]);
  useEffect(() => {
    if (message) {
      let t = setTimeout(() => setMessage(""), 4500);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => {
    if (!busy || demo) return;
    const t = setInterval(async () => {
      try {
        const res = await fetch("/api/scan");
        if (!res.ok) throw Error();
        const scan = await res.json();
        if (!scan.active) location.reload();
        else if (Date.now() - Date.parse(scan.heartbeat) > 300000) {
          setBusy(false);
          setMessage("Worker timed out. Check worker and run again.");
        }
      } catch {
        setBusy(false);
        setMessage("Unable to check scan");
      }
    }, 4000);
    return () => clearInterval(t);
  }, [busy, demo]);
  function go(i: number) {
    setPage(i);
    setMenu(false);
    setOffset(0);
    set(empty);
    setFilters(false);
    setTop(false);
    window.scrollTo(0, 0);
  }
  async function scan() {
    setBusy(true);
    if (demo) {
      setTimeout(() => {
        setBusy(false);
        setLast(new Date().toISOString());
        setMessage("Demo scan complete · 5 simulated sources · no new jobs");
      }, 1200);
      return;
    }
    try {
      if (
        !(
          await fetch("/api/scan", {
            method: "POST",
            headers: { "x-quantum": "1" },
          })
        ).ok
      )
        throw Error();
      setMessage("Scan queued for the worker");
    } catch {
      setBusy(false);
      setMessage("Failed to queue scan");
    }
  }
  async function change(
    j: Listing,
    patch: { saved?: boolean; status?: string },
  ) {
    try {
      if (demo) {
        const changes = JSON.parse(localStorage.quantumJobs || "{}");
        changes[j.id] = { ...changes[j.id], ...patch };
        localStorage.quantumJobs = JSON.stringify(changes);
      } else if (
        !(
          await fetch("/api/jobs", {
            method: "PATCH",
            headers: { "Content-Type": "application/json", "x-quantum": "1" },
            body: JSON.stringify({ id: j.id, ...patch }),
          })
        ).ok
      )
        throw Error();
      setJobs((js) => js.map((x) => (x.id === j.id ? { ...x, ...patch } : x)));
      setMessage(
        patch.status || (patch.saved ? "Job saved" : "Removed from saved jobs"),
      );
    } catch {
      setMessage("Unable to update job");
    }
  }
  const days = Array.from({ length: 30 }, (_, i) =>
    new Date(Date.parse(day(new Date(now)) + "T12:00Z") - (29 - i) * 86400000)
      .toISOString()
      .slice(0, 10),
  );
  const daily = useMemo(
    () => jobs.map((j) => ({ ...j, createdAt: day(new Date(j.createdAt)) })),
    [jobs],
  );
  const today = days[29];
  const sets = [
    daily,
    daily.filter((j) => j.createdAt === today),
    daily.filter((j) => Number(j.score) > 7),
    daily
      .filter((j) => j.sentAt)
      .map((j) => ({ ...j, createdAt: day(new Date(j.sentAt!)) })),
  ];
  const filtered = jobs.filter(
    (j) =>
      (page === 2
        ? j.saved
        : page === 3
          ? !["Ignored", "New"].includes(j.status)
          : page === 7
            ? j.sentAt
            : f.status || j.status !== "Ignored") &&
      (!f.status || f.status === j.status) &&
      (!f.source || f.source === j.source) &&
      (!f.min || Number(j.score) >= +f.min) &&
      (!f.since || day(new Date(j.createdAt)) >= f.since) &&
      j.location.toLowerCase().includes(f.location.toLowerCase()) &&
      [j.title, j.company, ...j.skills]
        .join(" ")
        .toLowerCase()
        .includes(f.search.toLowerCase()),
  );
  if (top) filtered.sort((a, b) => Number(b.score) - Number(a.score));
  else if (page === 7)
    filtered.sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const start = Math.min(
    offset,
    Math.max(0, Math.floor((filtered.length - 1) / 10) * 10),
  );
  function field(k: keyof typeof f) {
    return {
      value: f[k],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
      ) => {
        set({ ...f, [k]: e.target.value });
        setOffset(0);
      },
    };
  }
  return (
    <>
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <div>
            <Atom size={36} strokeWidth={2} />
          </div>
          <div>
            Quantum<small>Job Hunter AI</small>
          </div>
        </div>
        <nav>
          {pages.slice(0, 7).map((name, i) => {
            const Icon = icons[i];
            return (
              <div key={name}>
                {(i === 0 || i === 5) && <h4>{i ? "System" : "Workspace"}</h4>}
                <button
                  className={page === i ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Icon size={18} />
                  {name}
                  {i === 2 && (
                    <small>{jobs.filter((j) => j.saved).length}</small>
                  )}
                </button>
              </div>
            );
          })}
        </nav>
        <button className="monitor" onClick={() => go(5)}>
          <div className="flex items-center gap-2">
            <Radio size={17} />
            {demo ? "Demo mode" : "Daily scanner"}
          </div>
          <small>
            {busy
              ? "Scan in progress…"
              : `Last scan: ${last ? age(last, now) : "Never"}`}
          </small>
          <svg viewBox="0 0 180 60" preserveAspectRatio="none">
            {Array.from({ length: 17 }, (_, i) => (
              <path
                key={i}
                d={`M-4 ${20 + i * 2} Q40 ${80 - i * 4} 90 ${32 + i} T188 ${14 + i * 3}`}
                stroke={`rgba(49,129,255,${0.85 - i * 0.04})`}
                fill="none"
              />
            ))}
          </svg>
        </button>
        <button className="profile" onClick={() => go(6)}>
          <span>DE</span>
          <div>
            My profile<small>Hannover, DE</small>
          </div>
          <ChevronRight size={16} />
        </button>
      </aside>
      {menu && <div className="shade" onClick={() => setMenu(false)} />}
      <main>
        <header className="between">
          <div>
            <h1>
              <button
                className="hamb"
                aria-label="Menu"
                onClick={() => setMenu(true)}
              >
                <Menu />
              </button>
              {pages[page]}
            </h1>
            <div className="subtitle">
              <MapPin size={14} />
              Hannover, Germany <i /> <CalendarDays size={14} />
              {new Date(now).toLocaleDateString("en-US", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "Europe/Berlin",
              })}
            </div>
          </div>
          <div className="flex gap-3">
            <button
              className="control bell"
              aria-label="Notifications"
              onClick={() => go(7)}
            >
              <Bell size={18} />
              {sets[3].length > 0 && <i />}
            </button>
            <button className="primary" disabled={busy} onClick={scan}>
              <ScanLine size={18} />
              {busy ? "Scanning…" : "Run scan"}
            </button>
          </div>
        </header>
        {page === 0 && (
          <>
            <div className="stats">
              {sets.map((list, i) => {
                const Icon = [BriefcaseBusiness, PlusCircle, Sparkles, Send][i],
                  color = colors[[0, 2, 1, 3][i]],
                  counts = days
                    .slice(-14)
                    .map(
                      (d) =>
                        (i === 1 ? daily : list).filter(
                          (j) => j.createdAt === d,
                        ).length,
                    ),
                  diff =
                    i === 1
                      ? counts[13] - counts[12]
                      : counts.slice(-7).reduce((a, b) => a + b, 0);
                return (
                  <section key={i}>
                    <div className="statlabel">
                      <span style={{ color, background: color + "21" }}>
                        <Icon size={17} />
                      </span>
                      {
                        [
                          "Total jobs found",
                          "New jobs today",
                          "High-score jobs",
                          "Notifications sent",
                        ][i]
                      }
                    </div>
                    <strong>{fmt(list.length)}</strong>
                    <small>
                      <b className={diff < 0 ? "negative" : ""}>
                        {diff >= 0 ? "+" : ""}
                        {diff}
                      </b>{" "}
                      {i === 1 ? "vs yesterday" : "last 7 days"}
                    </small>
                    <div className="spark">
                      <Line values={counts} color={color} id={"s" + i} />
                    </div>
                  </section>
                );
              })}
            </div>
            <Charts days={days} jobs={daily} />
          </>
        )}
        {page === 4 ? (
          <Analytics jobs={jobs} />
        ) : page === 5 ? (
          <section className="details">
            <h2>Source activity</h2>
            <p>{initial.result}</p>
            {initial.sources.map((s) => (
              <p className="between" key={s.name}>
                {s.name}
                <b>{s.status}</b>
              </p>
            ))}
            <p>
              Scheduled daily at 07:00 Europe/Berlin.{" "}
              {demo
                ? "Switch off DEMO_MODE and configure feeds to start monitoring."
                : "Source configuration is managed on the server."}
            </p>
          </section>
        ) : page === 6 ? (
          <section className="details">
            <h2>Matching preferences</h2>
            <p>Profile configured in lib/profile.ts · {profile.location}</p>
            {[profile.roles, profile.locations, profile.technologies].map(
              (arr, i) => (
                <div key={i}>
                  <h3>
                    {
                      [
                        "Target roles",
                        "Preferred locations",
                        "Preferred technologies",
                      ][i]
                    }
                  </h3>
                  {arr.map((s) => (
                    <span className="tag" key={s}>
                      {s}
                    </span>
                  ))}
                </div>
              ),
            )}
            <h3>Telegram alerts</h3>
            <p>
              New jobs scoring above 7/10 ·{" "}
              {demo ? "Demo only" : "Managed via environment variables"}
            </p>
          </section>
        ) : (
          <section className="tablecard">
            <div className="between toolbar">
              <div className="tabs">
                {[
                  page === 7 ? "Sent alerts" : "Recent jobs",
                  "Top matches",
                ].map((label, i) => (
                  <button
                    key={label}
                    className={top === !!i ? "chosen" : ""}
                    onClick={() => {
                      setTop(!!i);
                      setOffset(0);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <label className="control search">
                  <Search size={16} />
                  <input placeholder="Search jobs..." {...field("search")} />
                </label>
                <button
                  className="control"
                  onClick={() => setFilters(!filters)}
                >
                  <SlidersHorizontal size={15} />
                  Filters
                  {Object.values({ ...f, search: "" }).some(Boolean) && " •"}
                </button>
              </div>
            </div>
            {filters && (
              <div className="filters">
                <input placeholder="Location" {...field("location")} />
                <select {...field("source")}>
                  <option value="">All sources</option>
                  {boards.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="10"
                  step="0.1"
                  placeholder="Min. score"
                  {...field("min")}
                />
                <label>
                  Found since <input type="date" {...field("since")} />
                </label>
                <select {...field("status")}>
                  <option value="">Status</option>
                  {statuses.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    set(empty);
                    setOffset(0);
                  }}
                >
                  Reset
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    {[
                      "Job title",
                      "Location",
                      "Source",
                      "Match score",
                      page === 3 ? "Status" : page === 7 ? "Sent" : "Posted",
                      "",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(start, start + 10).map((j) => (
                    <tr key={j.id} onClick={() => setSelected(j.id)}>
                      <td>
                        <button className="job">
                          <Logo name={j.company} />
                          <div>
                            {j.title}
                            <small>{j.company}</small>
                          </div>
                        </button>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <MapPin size={14} />
                          {j.location}
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <i
                            className="dot"
                            style={{
                              background: colors[boards.indexOf(j.source)],
                            }}
                          />
                          {j.source === boards[3] ? "Arbeitsagentur" : j.source}
                        </div>
                      </td>
                      <td>
                        <span
                          className={
                            "score " + (Number(j.score) > 7 ? "good" : "")
                          }
                        >
                          <Sparkles size={13} />
                          {j.score?.toFixed(1) ?? "—"}
                        </span>
                      </td>
                      <td>
                        {page === 3
                          ? j.status
                          : page === 7
                            ? age(j.sentAt!, now)
                            : j.posted
                              ? age(j.posted, now)
                              : "—"}
                      </td>
                      <td>
                        <button
                          aria-label={j.saved ? "Unsave" : "Save"}
                          onClick={(e) => {
                            e.stopPropagation();
                            change(j, { saved: !j.saved });
                          }}
                        >
                          <Bookmark
                            size={17}
                            fill={j.saved ? colors[0] : "none"}
                            color={j.saved ? colors[0] : undefined}
                          />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && (
              <p className="p-10 text-center">No jobs to show here.</p>
            )}
            <footer className="between">
              {filtered.length
                ? `${start + 1}–${Math.min(start + 10, filtered.length)} of ${fmt(filtered.length)}`
                : "0 jobs"}
              <div className="flex gap-5">
                <button
                  aria-label="Previous"
                  disabled={!start}
                  onClick={() => setOffset(start - 10)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  aria-label="Next"
                  disabled={start + 10 >= filtered.length}
                  onClick={() => setOffset(start + 10)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </footer>
          </section>
        )}
      </main>
      {job && (
        <div className="shade modal" onClick={() => setSelected("")}>
          <section
            role="dialog"
            aria-modal="true"
            className="details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <Logo name={job.company} />
              <button aria-label="Close" onClick={() => setSelected("")}>
                <X />
              </button>
            </div>
            <h1>{job.title}</h1>
            <p>
              {job.company} · {job.location} ·{" "}
              {job.salary || "Salary not listed"} · {job.source}
            </p>
            <h3>AI match · {job.score ?? "Pending"} / 10</h3>
            {job.reasons.map((s, i) => (
              <p key={i}>✓ {s}</p>
            ))}
            <h3>Missing skills</h3>
            <p>{job.missing.join(", ") || "None listed"}</p>
            <h3>Resume keywords</h3>
            {job.keywords.map((s, i) => (
              <span key={i} className="tag">
                {s}
              </span>
            ))}
            <h3>Description</h3>
            <p className="whitespace-pre-line">
              {job.description || "Loading…"}
            </p>
            <div className="flex gap-3 flex-wrap">
              <button
                className="control"
                onClick={() => change(job, { saved: !job.saved })}
              >
                {job.saved ? "Unsave" : "Save"}
              </button>
              <select
                aria-label="Application status"
                className="control"
                value={job.status}
                onChange={(e) => change(job, { status: e.target.value })}
              >
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {job.url && (
                <a
                  className="primary"
                  href={job.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Apply <ExternalLink size={14} />
                </a>
              )}
            </div>
          </section>
        </div>
      )}
      {message && <div role="status">{message}</div>}
    </>
  );
}
