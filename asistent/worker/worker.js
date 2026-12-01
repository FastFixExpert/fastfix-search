// FastFix – serverul mic al asistentului AI (Cloudflare Worker).
// Ține cheia AI ascunsă, adaugă regulile magazinului și uneltele, și trimite conversația la AI
// (implicit Google Gemini; cu PROVIDER = "anthropic", la Claude).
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
          if (typeof b.text !== "string" || b.text.length > MAX_USER_TEXT + 600) return "text_length";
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

    const provider = (env.PROVIDER || "gemini").toLowerCase();
    try {
      // Uneltele sunt aceleași pe toate paginile (conversația merge cu clientul de la o pagină la alta);
      // în afara configuratorului, uneltele lui răspund cu o eroare care îi spune modelului să dea linkul spre configurator.
      const tools = TOOLS;
      const out = provider === "anthropic" ? await viaAnthropic(env, body.messages, tools) : await viaGemini(env, body.messages, tools);
      console.log(JSON.stringify({ ip_hash: await hash(ip), ...out.log }));
      if (env.DB) ctx.waitUntil(store(env, body, out.content).catch((e) => console.log("store_error", String(e))));
      return json({ content: out.content, stop_reason: out.stop_reason }, 200, headers);
    } catch (e) {
      const st = e && e.status;
      console.log("upstream_error", provider, st || "", String((e && e.message) || e).slice(0, 500));
      if (st === 429) return json({ error: "busy" }, 429, headers);
      if (st === 400) return json({ error: "bad_request" }, 400, headers);
      return json({ error: "upstream" }, 502, headers);
    }
  },

  // o dată pe zi (vezi [triggers] în wrangler.toml): șterge conversațiile mai vechi decât termenul
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanup(env));
  },
};

// ---------- AI: Google Gemini (implicit) ----------
// Pagina și serverul vorbesc între ele în același format simplu (blocuri text / tool_use / tool_result).
// Aici îl traducem în formatul Gemini și înapoi. „sig” = semnătura de gândire a modelului, care trebuie
// trimisă înapoi neschimbată la următoarea cerere (o cere Gemini 3).
// Gemini acceptă în „parameters” un subset al schemei JSON: scoatem additionalProperties.
const gSchema = (o) =>
  Array.isArray(o)
    ? o.map(gSchema)
    : o && typeof o === "object"
      ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== "additionalProperties").map(([k, v]) => [k, gSchema(v)]))
      : o;
const geminiTools = (tools) => [
  {
    functionDeclarations: tools.map((t) => {
      const params = gSchema(t.input_schema);
      return { name: t.name, description: t.description, ...(Object.keys(params.properties || {}).length ? { parameters: params } : {}) };
    }),
  },
];

function toGemini(messages, model) {
  // semnătura e valabilă doar pentru modelul care a scris-o; pentru alt model (rezervă) folosim valoarea „sari peste” din documentația Gemini
  const sigFor = (b) => (b.sig ? (b.gm && b.gm !== model ? "skip_thought_signature_validator" : b.sig) : null);
  const names = {}; // id unealtă -> nume
  const gids = {}; // id unealtă -> id-ul dat de Gemini
  const contents = [];
  for (const m of messages) {
    const blocks = typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content;
    const parts = [];
    for (const b of blocks) {
      if (m.role === "assistant") {
        if (b.type === "text" && b.text) parts.push({ text: b.text, ...(b.sig && (!b.gm || b.gm === model) ? { thoughtSignature: b.sig } : {}) });
        else if (b.type === "tool_use") {
          names[b.id] = b.name;
          if (b.gid) gids[b.id] = b.gid;
          parts.push({ functionCall: { ...(b.gid ? { id: b.gid } : {}), name: b.name, args: b.input || {} }, ...(sigFor(b) ? { thoughtSignature: sigFor(b) } : {}) });
        }
      } else if (b.type === "text") parts.push({ text: b.text });
      else if (b.type === "tool_result") {
        let r = typeof b.content === "string" ? b.content : JSON.stringify(b.content);
        try {
          r = JSON.parse(r);
        } catch {}
        parts.push({ functionResponse: { ...(gids[b.tool_use_id] ? { id: gids[b.tool_use_id] } : {}), name: names[b.tool_use_id] || "unknown", response: b.is_error ? { error: r } : { result: r } } });
      }
    }
    if (parts.length) contents.push({ role: m.role === "assistant" ? "model" : "user", parts });
  }
  return contents;
}

// MODEL poate fi o listă: „model1,model2,…”. Dacă primul e supraîncărcat (503/429/500) sau nu mai există (404),
// cererea trece la următorul.
async function viaGemini(env, messages, tools) {
  const models = (env.MODEL || "gemini-3.8-flash").split(",").map((x) => x.trim()).filter(Boolean);
  let last;
  for (const model of models) {
    try {
      return await geminiOnce(env, messages, tools, model);
    } catch (e) {
      last = e;
      if (![404, 429, 500, 503].includes(e && e.status)) throw e;
      console.log("gemini_fallback", model, e.status);
    }
  }
  throw last;
}

async function geminiOnce(env, messages, tools, model) {
  const base = env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY || "" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: toGemini(messages, model),
      tools: geminiTools(tools),
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: { maxOutputTokens: 4000, thinkingConfig: { thinkingLevel: env.EFFORT || "low" } },
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: JSON.stringify(j.error || j).slice(0, 500) };
  const cand = (j.candidates || [])[0] || {};
  const content = [];
  let n = 0;
  for (const p of (cand.content && cand.content.parts) || []) {
    if (p.thought) continue; // rezumatul gândirii nu se arată clientului
    if (p.functionCall)
      content.push({
        type: "tool_use",
        id: "g" + Date.now().toString(36) + n++,
        ...(p.functionCall.id ? { gid: String(p.functionCall.id) } : {}),
        name: p.functionCall.name,
        input: p.functionCall.args || {},
        ...(p.thoughtSignature ? { sig: p.thoughtSignature, gm: model } : {}),
      });
    else if (typeof p.text === "string" && p.text.trim()) content.push({ type: "text", text: p.text, ...(p.thoughtSignature ? { sig: p.thoughtSignature, gm: model } : {}) });
  }
  const uses = content.some((b) => b.type === "tool_use");
  const u = j.usageMetadata || {};
  return {
    content,
    stop_reason: uses ? "tool_use" : "end_turn",
    log: { model, finish: cand.finishReason, in: u.promptTokenCount, cached: u.cachedContentTokenCount, out: u.candidatesTokenCount, think: u.thoughtsTokenCount },
  };
}

// ---------- AI: Claude (Anthropic), dacă PROVIDER = "anthropic" ----------
async function viaAnthropic(env, messages, tools) {
  const model = env.MODEL || "claude-haiku-5-5";
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) });
  // „sig” e doar pentru Gemini; Claude nu-l cunoaște
  const msgs = messages.map((m) =>
    m.role === "assistant" && Array.isArray(m.content) ? { ...m, content: m.content.map(({ sig, gid, gm, ...b }) => b) } : m
  );
  const fallback = !/haiku/i.test(model);
  try {
    const msg = await client.beta.messages.create({
      model,
      max_tokens: 4000,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools,
      messages: msgs,
      cache_control: { type: "ephemeral" },
      output_config: { effort: env.EFFORT || "low" },
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    });
    const u = msg.usage || {};
    return {
      content: msg.content,
      stop_reason: msg.stop_reason,
      log: { model: msg.model, stop: msg.stop_reason, in: u.input_tokens, cache_read: u.cache_read_input_tokens, out: u.output_tokens },
    };
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw { status: e.status, message: e.message };
    throw e;
  }
}

// ---------- păstrarea conversațiilor (Cloudflare D1, baza de date „DB”) ----------
// Se păstrează doar textul: ce a scris clientul și ce a răspuns consultantul, cu data și un cod aleator
// al conversației. Fără IP, fără nume. Rândurile mai vechi de RETAIN_DAYS se șterg singure (o dată pe zi).
let tableReady = false;
async function ensureTable(db) {
  if (tableReady) return;
  await db.batch([
    db.prepare(
      "CREATE TABLE IF NOT EXISTS mesaje (id INTEGER PRIMARY KEY AUTOINCREMENT, conversatie TEXT NOT NULL, data TEXT NOT NULL, limba TEXT, cine TEXT NOT NULL, text TEXT NOT NULL)"
    ),
    db.prepare("CREATE INDEX IF NOT EXISTS mesaje_conv ON mesaje (conversatie, id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS mesaje_data ON mesaje (data)"),
  ]);
  tableReady = true;
}

const textOf = (content) =>
  (typeof content === "string" ? [{ type: "text", text: content }] : content || [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join("\n\n");

async function store(env, body, answerBlocks) {
  const conv = typeof body.conv === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.conv) ? body.conv : null;
  if (!conv) return;
  await ensureTable(env.DB);
  const now = new Date().toISOString();
  const rows = [];
  // ultimul mesaj din conversație: textul nou al clientului (sau doar rezultate de unelte, care nu se păstrează)
  const lastUser = body.messages[body.messages.length - 1];
  let userText = textOf(lastUser.content);
  const m = userText.match(/^\[Limba paginii: (ro|ru)\]\n?/);
  const lang = m ? m[1] : null;
  if (m) userText = userText.slice(m[0].length);
  userText = userText.replace(/^\[Pagina: [^\]\n]*\]\n?/, "");
  if (userText) rows.push([body.auto ? "pagina" : "client", userText]);
  const answer = textOf(answerBlocks);
  if (answer) rows.push(["consultant", answer]);
  if (!rows.length) return;
  const st = env.DB.prepare("INSERT INTO mesaje (conversatie, data, limba, cine, text) VALUES (?, ?, ?, ?, ?)");
  await env.DB.batch(rows.map(([cine, text]) => st.bind(conv, now, lang, cine, text.slice(0, 8000))));
}

async function cleanup(env) {
  if (!env.DB) return;
  await ensureTable(env.DB);
  const days = Math.max(1, +(env.RETAIN_DAYS || 365));
  const limit = new Date(Date.now() - days * 86400_000).toISOString();
  const r = await env.DB.prepare("DELETE FROM mesaje WHERE data < ?").bind(limit).run();
  console.log(JSON.stringify({ cleanup: true, deleted: r.meta && r.meta.changes, older_than: limit }));
}

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
}
