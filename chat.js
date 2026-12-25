const MODELS = ["gemini-3.8-flash", "gemini-3.1-flash-lite"];
const SYSTEM = "You are Slash, a helpful, honest, warm AI assistant. Reply in the user's language (including Bangla). Be clear and accurate, say when you are unsure, and put code in triple backtick blocks. Avoid tables.";

const fail = (error, status) => Response.json({ error }, { status });

export async function POST(request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("GEMINI_API_KEY is missing. Add it in Vercel settings, then redeploy.", 500);

  let messages;
  try { ({ messages } = await request.json()); } catch { return fail("Bad request.", 400); }
  if (!Array.isArray(messages)) return fail("Bad request.", 400);

  // Keep only recent turns so free token limits last longer
  const recent = messages.slice(-8)
    .filter(m => ["user", "assistant"].includes(m?.role) && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));

  let status = 500;
  for (const model of MODELS) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, stream: true, 
        messages: [{ role: "system", content: SYSTEM }, ...recent] })
    });
    if (res.ok) return new Response(res.body, { headers: { "Content-Type": "text/event-stream" } });
    status = res.status;
  }
  return fail(status === 429 ? "Free limit reached. Please wait and try again." : `AI service error (${status}).`, status);
}
