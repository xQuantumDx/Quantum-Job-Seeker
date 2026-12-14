export const qualifies = (score: number) => score > 7;
export async function send(j: {
  title: string;
  company: string;
  location: string;
  score: number | null;
  url: string;
}) {
  const r = await fetch(
    `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_CHAT_ID,
        disable_web_page_preview: true,
        text: `🚀 New Job Match\n${j.title.slice(0, 250)}\nCompany: ${j.company.slice(0, 250)}\nMatch Score: ${j.score}/10\nLocation: ${j.location.slice(0, 250)}\nApply:\n${j.url}`,
      }),
    },
  );
  if (!r.ok || !(await r.json()).ok) throw Error("Send failed");
}
