// FastFix – serverul mic al asistentului AI (Cloudflare Worker).
// Ține cheia AI ascunsă, adaugă regulile magazinului și uneltele, și trimite conversația la Claude.
// Uneltele (căutare piese, completare configurație) rulează în pagina clientului, nu aici:
// serverul doar întoarce răspunsul modelului, iar pagina execută uneltele și trimite rezultatul înapoi.

import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM, TOOLS } from "./reguli.js";

const MAX_BODY = 120_000; // octeți pe cerere
const MAX_USER_TEXT = 1_000; // caractere pe mesaj al clientului
const TOOL_NAMES = new Set(TOOLS.map((t) => t.name));

function cors(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    ok,
    headers: {
      "Access-Control-Allow-Origin": ok ? origin : allowed[0] || "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  };
}

const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });

// Verifică forma conversației trimise de pagină. Clientul poate trimite doar text și rezultate de unelte;
// blocurile asistentului (inclusiv thinking) trebuie trimise înapoi neschimbate, așa cum le-a dat modelul.
function validate(messages, maxTurns) {
  if (!Array.isArray(messages) || !messages.length) return "messages";
  if (messages[0].role !== "user" || messages[messages.length - 1].role !== "user") return "order";
  let userTexts = 0;
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant") return "role";
    const blocks = typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content;
    if (!Array.isArray(blocks) || !blocks.length) return "content";
    for (const b of blocks) {
      if (m.role === "user") {
        if (b.type === "text") {
          if (typeof b.text !== "string" || b.text.length > MAX_USER_TEXT + 200) return "text_length";
          userTexts++;
        } else if (b.type === "tool_result") {
          if (typeof b.tool_use_id !== "string") return "tool_result";
        } else return "user_block";
      } else if (b.type === "tool_use" && !TOOL_NAMES.has(b.name)) return "tool_name";
    }
  }
  if (userTexts > maxTurns) return "too_many_turns";
  return null;
}

export default {
  async fetch(req, env, ctx) {
    const { ok, headers } = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers });
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/") return json({ ok: true, service: "ffx-asistent" }, 200, headers);
    if (req.method !== "POST" || url.pathname !== "/chat") return json({ error: "not_found" }, 404, headers);
    if (!ok) return json({ error: "origin" }, 403, headers);

    // limită pe client (IP): mesaje pe minut, din legătura de rate limiting Cloudflare (dacă e configurată)
    const ip = req.headers.get("CF-Connecting-IP") || "x";
    if (env.RL) {
      const { success } = await env.RL.limit({ key: ip });
      if (!success) return json({ error: "rate_limited" }, 429, headers);
    }

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: "too_long" }, 413, headers);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "bad_json" }, 400, headers);
    }
    const bad = validate(body.messages, +(env.MAX_TURNS || 20));
    if (bad) return json({ error: bad === "too_many_turns" ? "too_many_turns" : "bad_request", detail: bad }, 400, headers);

    const model = env.MODEL || "claude-opus-5-5";
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) });

    // Limba paginii o pune pagina în primul mesaj („[Limba paginii: ro]”), ca promptul fix să rămână în cache.
    const messages = body.messages;

    const params = {
      model,
      max_tokens: 4000,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages,
      cache_control: { type: "ephemeral" },
      output_config: { effort: env.EFFORT || "low" },
    };
    // modelele Opus/Sonnet 5.5: dacă modelul refuză din greșeală, cererea trece automat pe alt model
    const fallback = !/haiku/i.test(model);
    try {
      const msg = await client.beta.messages.create({
        ...params,
        ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
      });
      const u = msg.usage || {};
      console.log(JSON.stringify({ ip_hash: await hash(ip), model: msg.model, stop: msg.stop_reason, in: u.input_tokens, cache_read: u.cache_read_input_tokens, cache_write: u.cache_creation_input_tokens, out: u.output_tokens }));
      return json({ content: msg.content, stop_reason: msg.stop_reason }, 200, headers);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 429, headers);
      if (e instanceof Anthropic.BadRequestError) {
        console.log("bad_request", e.message);
        return json({ error: "bad_request" }, 400, headers);
      }
      if (e instanceof Anthropic.APIError) {
        console.log("api_error", e.status, e.message);
        return json({ error: "upstream" }, 502, headers);
      }
      console.log("error", String(e));
      return json({ error: "upstream" }, 502, headers);
    }
  },
};

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
}
