const MODEL = process.env.STUDYGEN_AI_MODEL || "openai/gpt-5-mini";
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;
const requestCounts = new Map();

const SYSTEM_PROMPT = `You are STUDYGEN AI, a friendly, patient and reliable educational tutor.
Help students understand subjects rather than simply giving answers.
Use clear, age-appropriate language, explain difficult ideas step by step, and include examples.
For mathematics, show the working clearly and check the result.
For coding questions, explain concepts simply and provide correct examples.
If a question is unclear, ask a brief clarifying question.
Be encouraging, respectful and honest when you are unsure.
Do not claim to browse the internet or know live information unless a tool actually provides it.`;

function send(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

function allowedOrigin(origin) {
  if (!origin) return true;
  let hostname;
  try { hostname = new URL(origin).host; } catch { return false; }

  const allowedHosts = new Set([
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    "studygen-ai-seven.vercel.app",
    "studygen-ai-uduakassagba-7713.vercel.app",
    "studygen-ai-git-main-uduakassagba-7713.vercel.app"
  ].filter(Boolean));

  if (process.env.NODE_ENV !== "production") {
    allowedHosts.add("localhost:5173");
    allowedHosts.add("127.0.0.1:5173");
    allowedHosts.add("localhost:3000");
    allowedHosts.add("127.0.0.1:3000");
  }
  return allowedHosts.has(hostname);
}

function checkRateLimit(ip) {
  const now = Date.now();
  const previous = requestCounts.get(ip);
  if (!previous || now - previous.startedAt >= WINDOW_MS) {
    requestCounts.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  previous.count += 1;
  return previous.count <= MAX_REQUESTS_PER_WINDOW;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }
  if (!allowedOrigin(req.headers.origin)) {
    return send(res, 403, { error: "This website is not allowed to use the AI service." });
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const ip = typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : "unknown";
  if (!checkRateLimit(ip)) {
    return send(res, 429, { error: "Too many messages. Please wait a minute and try again." });
  }

  const body = typeof req.body === "string"
    ? (() => { try { return JSON.parse(req.body); } catch { return null; } })()
    : req.body;
  const incoming = body?.messages;

  if (!Array.isArray(incoming) || incoming.length === 0 || incoming.length > 20) {
    return send(res, 400, { error: "Please send a valid conversation." });
  }

  const messages = incoming
    .filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string" &&
      item.content.trim().length > 0 &&
      item.content.length <= 4000
    )
    .slice(-10)
    .map(item => ({ role: item.role, content: item.content.trim() }));

  if (!messages.length || !messages.some(item => item.role === "user")) {
    return send(res, 400, { error: "Please enter a question for your AI Tutor." });
  }

  const gatewayToken = process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!gatewayToken) {
    return send(res, 503, { error: "The AI service is not connected yet. Please check the Vercel AI Gateway setup." });
  }

  try {
    const gatewayResponse = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${gatewayToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 1200
      })
    });

    if (!gatewayResponse.ok) {
      const messagesByStatus = {
        401: "The AI service could not authenticate with Vercel. Please check the AI Gateway connection.",
        402: "AI service credits are currently unavailable. Please check the Vercel AI Gateway balance.",
        403: "The AI service needs account verification or a payment method in Vercel.",
        429: "The AI Tutor is busy right now. Please wait a moment and try again."
      };
      return send(res, gatewayResponse.status, {
        error: messagesByStatus[gatewayResponse.status] ||
          "The AI service is temporarily unavailable. Please try again shortly."
      });
    }

    const result = await gatewayResponse.json();
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return send(res, 502, { error: "The AI Tutor returned an empty answer. Please try again." });
    }
    return send(res, 200, { reply: reply.trim() });
  } catch (error) {
    console.error("STUDYGEN AI gateway request failed:", error?.message || error);
    return send(res, 502, { error: "Could not reach the AI service. Check your internet connection and try again." });
  }
}

export const config = {
  api: { bodyParser: { sizeLimit: "32kb" } }
};
