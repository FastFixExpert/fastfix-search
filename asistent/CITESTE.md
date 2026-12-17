# Consultant FastFix EXPERT în configuratorul de PC

Chat pe tot site-ul. Pe orice pagină caută în toate produsele din stoc (prin căutarea site-ului, `window.FFXSearch`) și dă linkuri. În pagina /configurator-pc: clientul scrie ce vrea (scop, buget, întrebări de compatibilitate), în română sau rusă, iar consultantul răspunde și completează configurația pe ecran. La „Denumire proprie” (butonul de la fiecare componentă) clientul scrie singur modelul, iar consultantul îl analizează și îl adaugă în configurație, cu prețul după analiză. Când configurația e completă, apare singur cu o descriere scurtă și cel mult două sugestii.

## Fișiere
- `ffx-pc-api.snippet.js` – API `window.ffxPC`, se lipește în configurator, înainte de rândul care pune mesajul de încărcare (`root.innerHTML = … T('load') …`). Nu schimbă nimic vizibil. Funcții: `config()`, `find()`, `setPart()` (cu `extra_drive` pentru discuri în plus), `setCustom()` (denumire proprie: piesa scrisă de client, cu specificațiile găsite de consultant), `removePart()`, `auto()`, `budget()` (folosește generarea „Suma mea”: `bySum`, `UPG`, `ALT`), `applyUpgrade()`, `reset()`. Prețurile second-hand vin din configurator (`pp(c)`, `shOf(v,c,p)`).
- `ffx-asistent.js` – fereastra de chat și bula care apare singură (max 4 ori pe vizită; se oprește dacă clientul o închide de 2 ori). RO/RU după limba paginii, max 20 de mesaje pe conversație.
- `worker/` – serverul (Cloudflare Worker): implicit Google Gemini (`PROVIDER`, `MODEL`, secretul `GEMINI_API_KEY`), sau Claude cu `PROVIDER = "anthropic"`; ține cheia API, regulile magazinului (`worker/reguli.js`) și uneltele; acceptă doar originile din `ALLOWED_ORIGINS`, max 20 cereri/minut/IP.
- Conversațiile (doar textul, cu data și un cod aleator al conversației; fără IP) se păstrează în baza Cloudflare D1 `ffx-conversatii` (Europa de Vest), tabelul `mesaje`, și se șterg singure după `RETAIN_DAYS` zile (implicit 365). În chat clientul vede termenul și linkul spre politica de confidențialitate.

## Lansare
1. Cont Anthropic (console.anthropic.com): card, limită lunară de cheltuieli, cheie API.
2. Cont Cloudflare (gratuit). Din `asistent/worker`: `npm install`, `npx wrangler login`, `npx wrangler secret put ANTHROPIC_API_KEY`, `npx wrangler deploy`.
3. Pe /configurator-pc: configuratorul cu API-ul lipit, apoi un bloc T123 cu
   `window.FFX_AI={endpoint:'https://ffx-asistent.<cont>.workers.dev/chat'}` și scriptul `https://fastfixexpert.github.io/fastfix-search/asistent/ffx-asistent.js`.
