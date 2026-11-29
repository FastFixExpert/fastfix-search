# Consultant AI în configuratorul de PC (2026-11-29) – NEPUBLICAT pe site

Chat în pagina /configurator-pc: clientul scrie ce vrea (scop, buget, întrebări de compatibilitate), în română sau rusă, iar asistentul răspunde și completează configurația direct pe ecran.

## Cum e făcut
- `ffx-pc-api.snippet.js` – API mic `window.ffxPC`, lipit în configurator (deja în `configurator/ffx-configurator.html`, înainte de `root.innerHTML='<div class="load">…`). Nu schimbă nimic vizibil. Funcții: `config()`, `find({category,query,max_price,include_incompatible})`, `setPart({id,second_hand,replace_incompatible})`, `removePart`, `auto({purpose,style})`, `budget({budget_lei,purpose,new_only})` (folosește `bySum` al configuratorului: ~60 variante complete; întoarce `upgrade_option` = până la +20% peste buget din `UPG` și `second_hand_option` din `ALT`), `applyUpgrade({which:'upgrade'|'second_hand'})`, `reset()`.
  - Variabilele configuratorului `ALT`, `UPG`, `BUD`, `PUR`, `STY` NU se redeclară în API (API-ul are `MYALT` pentru varianta lui de rezervă).
- `ffx-asistent.js` – fereastra de chat (buton roșu „Consultant AI” dreapta jos; pe telefon ecran întreg). Apare singur (bulă animată) când configurația e completă și stă neschimbată ~3 s: descriere într-o propoziție + max 2 sugestii, ≤45 de cuvinte; max 4 ori pe sesiune, se oprește dacă clientul o închide de 2 ori, RO/RU după limba paginii, istoricul în sessionStorage, limită 20 de mesaje pe conversație. Uneltele AI-ului rulează în pagină, pe `ffxPC`.
- `worker/` – serverul mic (Cloudflare Worker): ține cheia AI, adaugă regulile (`worker/reguli.js` = promptul de sistem + uneltele) și trimite conversația la Claude. Acceptă doar originile din `ALLOWED_ORIGINS`, max 20 cereri/minut/IP, max `MAX_TURNS` mesaje, doar unelte cunoscute. Model în `wrangler.toml` (`MODEL`), implicit `claude-opus-5-5`, efort `low`; prompt caching pe reguli + conversație; fallback automat la refuz (Opus/Sonnet).
- `build-proba.py` – face pagina de probă (configurator + chat) care folosește contul claude.ai al celui care o deschide în loc de server: `python3 asistent/build-proba.py configurator/ffx-configurator.html <out>/index.html` + `ffx-cfg-index.json` alături.

## Regulile magazinului (în `worker/reguli.js`)
Nou 24 luni garanție; second-hand 6 luni, „de la”, preț = min(SHK: −25% CPU/GPU/placă, −50% rest; prețul de piață shMkt), calculat de configurator (shOf(v,c,p), pp(c)), la comandă; asamblare de la 750 lei; rate 0% doar cu toate piesele noi; comanda din configurator sau la +373 78 348 348; nu cere date personale; prețuri doar din unelte.

## Ce trebuie pentru lansare (de la ION)
1. Cont la Anthropic (console.anthropic.com), card, limită lunară de cheltuieli, cheie API.
2. Cont gratuit Cloudflare. Apoi, din `asistent/worker`: `npm install`, `npx wrangler login`, `npx wrangler secret put ANTHROPIC_API_KEY`, `npx wrangler deploy` → adresa `https://ffx-asistent.<cont>.workers.dev`.
3. Pe pagina /configurator-pc (Tilda 427547303), un bloc T123 după configurator:
   `<script>window.FFX_AI={endpoint:'https://ffx-asistent.<cont>.workers.dev/chat'};</script><script src="https://fastfixexpert.github.io/fastfix-search/asistent/ffx-asistent.js" defer></script>`
   și configuratorul actualizat (cu API-ul) în rec 6333933803.

## Testat
- `ffxPC` pe configuratorul de pe main (2f575da): buget 15/25/40 mii gaming, 8 mii birou, 30 mii lucru, upgrade aplicat fără probleme de compatibilitate.
- Fereastra de chat cu răspunsuri simulate (RO desktop, RU telefon): unealta build_for_budget completează configurația pe ecran.
- Worker cu server Anthropic simulat: CORS, origine străină 403, unealtă necunoscută 400, limită de mesaje 400, `wrangler deploy --dry-run` OK.
- NU a fost testat încă cu un model real prin worker (lipsește cheia).
