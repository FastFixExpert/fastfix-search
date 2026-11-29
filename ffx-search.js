/* FFX smart search v1 — fastfix.md
   Motor de căutare în browser: greșeli de tipar, RO/RU (transliterare + tastatură greșită),
   sinonime (placă video = видеокарта = vga), cuvinte parțiale, SKU, clasament după relevanță.
   Indexul (ffx-search-index.json) e generat zilnic de build_index.py.
   API: FFXSearch.load() -> Promise; FFXSearch.search(q, {limit}) -> {items, total, approx, fixes}
*/
(function () {
  if (window.FFXSearch) return;
  var S = document.currentScript;
  var INDEX_URL = (S && S.getAttribute('data-index')) || window.FFX_SEARCH_INDEX || '';
  var isRU = function () { return /^ru/i.test(document.documentElement.getAttribute('data-ffx-lang') || document.documentElement.lang || '') || /[?&]lang=ru/i.test(location.search); };

  /* ---------- normalizare ---------- */
  var CYR = { 'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'e','ж':'zh','з':'z','и':'i','й':'i','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'h','ц':'c','ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'iu','я':'ia','і':'i','ї':'i','є':'e' };
  // tastatură greșită: ce iese pe layout RU când scrii pe tastele EN
  var KB_EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.\x60", KB_RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';
  function swapLayout(s) {
    var o = '', i, c, k;
    for (i = 0; i < s.length; i++) {
      c = s[i]; k = KB_RU.indexOf(c);
      if (k > -1) { o += KB_EN[k]; continue; }
      k = KB_EN.indexOf(c);
      o += k > -1 ? KB_RU[k] : c;
    }
    return o;
  }
  function translit(s) { return s.replace(/[а-яёіїє]/g, function (c) { return CYR[c]; }); }
  function base(s) {
    return translit(String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/([a-z])(?=\d)|(\d)(?=[a-z])/g, '$1$2 ')
      .replace(/\s+/g, ' ').trim();
  }
  var compact = function (s) { return base(s).replace(/ /g, ''); };

  /* ---------- sinonime (scrise normalizat: fără diacritice, rusă transliterată) ---------- */
  var SYN = {
    gpu: ['placa video', 'placi video', 'placa grafica', 'video card', 'videocard', 'graphics card', 'vga', 'videokarta', 'videokarty', 'videokart'],
    cpu: ['procesor', 'procesoare', 'processor', 'processory', 'cpu'],
    ram: ['memorie ram', 'memorie operativa', 'memorie', 'ram', 'operativnaia pamiat', 'operativka', 'ozu', 'pamiat'],
    psu: ['sursa de alimentare', 'sursa alimentare', 'surse alimentare', 'sursa', 'surse', 'psu', 'power supply', 'blok pitaniia', 'bloki pitaniia'],
    mb: ['placa de baza', 'placi de baza', 'placa baza', 'motherboard', 'mainboard', 'materinskaia plata', 'materinskie platy', 'materinka'],
    cas: ['carcasa', 'carcase', 'korpus', 'korpusa', 'pc case'],
    fan: ['cooler', 'coolere', 'racire', 'ventilator', 'ventilatoare', 'kuler', 'kulery', 'ventiliator', 'ohlazhdenie', 'fan'],
    ssd: ['ssd', 'nvme', 'solid state'],
    hdd: ['hdd', 'hard disk', 'harddisk', 'disc dur', 'zhestkii disk', 'vinchester'],
    mon: ['monitor', 'monitoare', 'monitory', 'display', 'displei', 'ekran'],
    lap: ['laptop', 'laptopuri', 'notebook', 'noutbuk', 'noutbuki', 'notbuk'],
    pc: ['all in one', 'calculator', 'calculatoare', 'computer', 'kompiuter', 'kompiutery', 'sistemnyi blok', 'sistemnik', 'pc', 'desktop'],
    mou: ['mouse', 'mausi', 'mysh', 'myshka', 'myshki'],
    kbd: ['tastatura', 'tastaturi', 'keyboard', 'klaviatura', 'klaviatury'],
    hph: ['casti', 'casca', 'intraaurale', 'circumaurale', 'supra aurale', 'earbuds', 'headset', 'headphones', 'naushniki', 'garnitura'],
    prn: ['imprimanta', 'imprimante', 'monocrom', 'printer', 'printery', 'multifunctionala', 'mfu'],
    ups: ['ups', 'neintreruptibila', 'ibp', 'bespereboinik'],
    rtr: ['router', 'routere', 'ruter', 'marshrutizator'],
    tv: ['televizor', 'televizoare', 'televizor', 'tv'],
    cbl: ['cablu', 'cabluri', 'kabel', 'cable', 'shnur'],
    spk: ['boxe', 'difuzoare', 'speakers', 'kolonki', 'akustika'],
    cam: ['camera web', 'camere web', 'webcam', 'web camera', 'vebkamera', 'veb kamera'],
    pad: ['gamepad', 'joystick', 'controller', 'dzhoistik', 'geimpad'],
    mic: ['microfon', 'mikrofon', 'microphone'],
    tpa: ['pasta termoconductoare', 'pasta termica', 'termopasta', 'thermal paste'],
    gam: ['gaming', 'gamer', 'igrovoi', 'igrovye', 'igrovaia', 'pentru jocuri', 'dlia igr'],
    ofc: ['birou', 'office', 'ofisnyi', 'ofisnye', 'dlia ofisa'],
    sh: ['second hand', 'second', 'folosit', 'folosite', 'bu', 'used'],
    nou: ['nou', 'noi', 'noua', 'new', 'novyi', 'novye'],
    rtx: ['rtx', 'rth', 'rtks'], gtx: ['gtx', 'gth', 'gtks'],
    apl: ['apple', 'epl', 'eppl', 'macbook', 'makbuk'],
    xmi: ['xiaomi', 'ksiaomi', 'siaomi', 'ksiomi'],
    wls: ['wireless', 'fara fir', 'bezprovodnoi', 'besprovodnoi', 'besprovodnaia', 'besprovodnye', 'besprovodnyi', 'tws', 'bluetooth']
  };
  // categorii pentru filtrele de pe pagina de rezultate: cod -> [RO, RU]
  var CAT = { lap: ['Laptopuri', 'Ноутбуки'], pc: ['Calculatoare', 'Компьютеры'], mon: ['Monitoare', 'Мониторы'], gpu: ['Plăci video', 'Видеокарты'], cpu: ['Procesoare', 'Процессоры'],
    ram: ['Memorie RAM', 'Оперативная память'], mb: ['Plăci de bază', 'Материнские платы'], ssd: ['SSD', 'SSD'], hdd: ['HDD', 'HDD'], psu: ['Surse de alimentare', 'Блоки питания'],
    cas: ['Carcase', 'Корпуса'], fan: ['Răcire', 'Охлаждение'], tpa: ['Pastă termică', 'Термопаста'], mou: ['Mouse', 'Мыши'], kbd: ['Tastaturi', 'Клавиатуры'], hph: ['Căști', 'Наушники'],
    spk: ['Boxe', 'Колонки'], cam: ['Camere web', 'Веб-камеры'], mic: ['Microfoane', 'Микрофоны'], pad: ['Gamepad-uri', 'Геймпады'], prn: ['Imprimante', 'Принтеры'], ups: ['UPS', 'ИБП'],
    rtr: ['Rețea', 'Сетевое'], tv: ['Televizoare', 'Телевизоры'], cbl: ['Cabluri', 'Кабели'], alt: ['Altele', 'Другое'] };
  var PH = [];                // [variantă, cod] sortate după lungime (cele lungi primele)
  Object.keys(SYN).forEach(function (k) { SYN[k].forEach(function (v) { PH.push([v, k]); }); });
  PH.sort(function (a, b) { return b[0].length - a[0].length; });
  var SYNV = PH.filter(function (p) { return p[0].indexOf(' ') < 0; });   // variante dintr-un cuvânt, pentru prefix/greșeli
  // înlocuiește frazele cu codul sinonimului: "placa video rtx" -> ["§gpu","§rtx"] + restul
  function synTokens(txt) {
    var s = ' ' + txt + ' ', out = [];
    PH.forEach(function (p) {
      var v = ' ' + p[0] + ' ', i = s.indexOf(v);
      if (i > -1) { out.push({ c: '§' + p[1], pos: s.slice(0, i).split(' ').length - 1 }); s = s.split(v).join(' ~ '); }
    });
    return { syn: out, rest: s.replace(/~/g, ' ').replace(/\s+/g, ' ').trim() };
  }

  /* ---------- distanță Damerau-Levenshtein cu prag ---------- */
  function dist(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j, c, best;
    for (j = 0; j <= lb; j++) prev[j] = j;
    for (i = 1; i <= la; i++) {
      cur = [i]; best = i;
      for (j = 1; j <= lb; j++) {
        c = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[lb];
  }

  /* ---------- index ---------- */
  var P = [], INV = {}, VOCAB = [], TIPL = {}, loading = null;
  var CDN = 'https://static.tildacdn.com/';
  function add(tok, id, w) {
    var m = INV[tok] || (INV[tok] = {});
    if (!m[id] || m[id] < w) m[id] = w;
  }
  function build(data) {
    P = []; INV = {};
    (data.p || []).forEach(function (r, id) {
      var p = { uid: r[0], t: r[1], sku: r[2] || '', p: r[3] || 0, o: r[4] || 0, img: r[5] ? (r[5].charAt(0) === '~' ? CDN + r[5].slice(1) : r[5]) : '', u: r[6] && r[6].charAt(0) === '/' ? location.origin + r[6] : r[6], m: r[7] || '', b: r[8] || '', x: r[9] || '', tp: r[10] || '', ch: r[11] || {} };
      P.push(p);
      var n = base(p.t), st = synTokens(n);
      // categoria: tipul din titlu (primele 2 cuvinte) -> caracteristica „Tip” (primul cuvânt) -> „Categorie” (dacă Tip nu e un accesoriu) -> textul „Tip”
      var catOf = function (txt, maxPos) { var c = synTokens(base(txt)).syn.filter(function (x) { return CAT[x.c.slice(1)] && x.pos <= maxPos; }).sort(function (x, y) { return x.pos - y.pos; }); return c.length ? c[0].c.slice(1) : ''; };
      var categ = p.tp && p.x.lastIndexOf(p.tp, 0) === 0 ? p.x.slice(p.tp.length).trim() : '';
      p.c = catOf(p.t, 1) || (p.tp && catOf(p.tp, 0)) || (categ && !/pentru|accesor|adapt|gent|rucsac|husa|husă|stati|stați|suport|cablu/i.test(p.tp) && catOf(categ, 0)) || (p.tp ? 'tip:' + base(p.tp) : 'alt');
      if (p.tp) TIPL['tip:' + base(p.tp)] = p.tp;
      n.split(' ').forEach(function (tk, i) { if (tk) add(tk, id, i < 3 ? 3 : 2); });
      st.syn.forEach(function (s) { add(s.c, id, s.pos < 3 ? 3 : 1); });
      if (p.b) base(p.b).split(' ').forEach(function (tk) { if (tk) add(tk, id, 2); });
      if (p.x) {
        var nx = base(p.x);
        nx.split(' ').forEach(function (tk) { if (tk) add(tk, id, 1); });
        synTokens(nx).syn.forEach(function (s) { add(s.c, id, 1); });
      }
      p.k = compact(p.sku);
      base(p.sku).split(' ').forEach(function (tk) { if (tk) add(tk, id, 2); });
      if (/^(nou|new)/i.test(p.m)) add('§nou', id, 2); else if (p.m) add('§sh', id, 2);
    });
    VOCAB = Object.keys(INV).filter(function (k) { return k.charAt(0) !== '§'; }).sort();
  }
  function prefixed(q) {          // tokenii din vocabular care încep cu q
    var lo = 0, hi = VOCAB.length, out = [];
    while (lo < hi) { var mid = (lo + hi) >> 1; if (VOCAB[mid] < q) lo = mid + 1; else hi = mid; }
    for (var i = lo; i < VOCAB.length && VOCAB[i].lastIndexOf(q, 0) === 0 && out.length < 200; i++) out.push(VOCAB[i]);
    return out;
  }
  function fuzzy(q) {             // tokeni apropiați (greșeli de tipar), doar pentru cuvinte cu litere
    if (q.length < 4 || /\d/.test(q)) return [];
    var max = q.length >= 7 ? 2 : 1, out = [];
    for (var i = 0; i < VOCAB.length; i++) {
      var v = VOCAB[i];
      if (/\d/.test(v) || Math.abs(v.length - q.length) > max) continue;
      if (v[0] !== q[0] && v[1] !== q[1]) continue;
      var d = dist(q, v, max);
      if (d <= max) out.push([v, d]);
    }
    return out;
  }

  /* ---------- căutare ---------- */
  // scor pentru un termen din interogare: {id: scor}, plus cel mai bun „corectat”
  function termHits(term, last) {
    var hits = {}, fix = null;
    function put(tok, s) { var m = INV[tok]; if (!m) return; for (var id in m) { var v = s + m[id]; if (!hits[id] || hits[id] < v) hits[id] = v; } }
    if (term.charAt(0) === '§') { put(term, 9); return { hits: hits }; }
    put(term, 10);
    if (term.length >= 2 && (last || term.length >= 3 || /\d/.test(term))) prefixed(term).forEach(function (t) { if (t !== term) put(t, /\d/.test(term) ? 8 : 6); });
    if (term.length >= 3) SYNV.forEach(function (v) { if (v[0] !== term && v[0].lastIndexOf(term, 0) === 0) put('§' + v[1], 7); });
    var has = false; for (var k in hits) { has = true; break; }
    if (!has && term.length >= 4 && !/\d/.test(term)) SYNV.forEach(function (v) { var mx = term.length >= 7 ? 2 : 1; if (dist(term, v[0], mx) <= mx) { put('§' + v[1], 6); has = true; } });
    if (!has) {
      var f = fuzzy(term).sort(function (a, b) { return a[1] - b[1] || (Object.keys(INV[b[0]]).length - Object.keys(INV[a[0]]).length); });
      f.forEach(function (x) { put(x[0], x[1] === 1 ? 5 : 3); });
      if (f.length) fix = f[0][0];
    }
    return { hits: hits, fix: fix };
  }
  function run(q, limit) {
    var n = base(q), st = synTokens(n);
    var terms = st.syn.map(function (s) { return s.c; }).concat(st.rest ? st.rest.split(' ') : []);
    terms = terms.filter(function (t, i) { return t && terms.indexOf(t) === i && (t.length > 1 || /\d/.test(t)); });
    if (!terms.length) return { items: [], total: 0, fixes: {} };
    var kq = compact(q), sku = {};
    if (kq.length >= 4 && /\d/.test(kq)) P.forEach(function (p, id) { if (!p.k) return; if (p.k === kq) sku[id] = 200; else if (p.k.indexOf(kq) > -1) sku[id] = 60; });
    var lastRaw = st.rest.split(' ').pop();
    var H = [], fixes = {};
    terms.forEach(function (t) { var r = termHits(t, t === lastRaw); H.push(r.hits); if (r.fix) fixes[t] = r.fix; });
    var score = {}, cnt = {}, real = {};
    H.forEach(function (h, i) { var syn = terms[i].charAt(0) === '§'; for (var id in h) { score[id] = (score[id] || 0) + h[id]; cnt[id] = (cnt[id] || 0) + 1; if (!syn) real[id] = (real[id] || 0) + 1; } });
    var need = terms.length, ids = Object.keys(score).filter(function (id) { return cnt[id] === need; }), approx = false;
    if (!ids.length && need > 1) {
      var min = Math.max(1, need - 1);
      ids = Object.keys(score).filter(function (id) { return cnt[id] >= min; }); approx = ids.length > 0;
    }
    Object.keys(sku).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); score[id] = (score[id] || 0) + sku[id]; });
    ids.sort(function (a, b) { return (approx ? (real[b] || 0) - (real[a] || 0) : 0) || score[b] - score[a] || (!!P[b].img - !!P[a].img) || P[b].p - P[a].p; });
    return { items: ids.slice(0, limit || 100).map(function (id) { return P[id]; }), total: ids.length, approx: approx, fixes: fixes };
  }
  function search(q, o) {
    q = String(q || '').trim(); o = o || {};
    if (!q) return { items: [], total: 0, fixes: {} };
    var r = run(q, o.limit);
    if (!r.total && /[a-z;'\[\],.\x60]/i.test(q) !== /[а-яё]/i.test(q)) {     // tastatură greșită
      var r2 = run(swapLayout(q.toLowerCase()), o.limit);
      if (r2.total) { r2.layout = swapLayout(q.toLowerCase()); return r2; }
    }
    return r;
  }

  /* ---------- încărcare ---------- */
  function load() {
    if (loading) return loading;
    if (window.FFX_SEARCH_DATA) { build(window.FFX_SEARCH_DATA); return (loading = Promise.resolve(true)); }
    if (!INDEX_URL) return Promise.resolve(false);
    loading = fetch(INDEX_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { build(d); return true; })
      .catch(function () { loading = null; return false; });
    return loading;
  }

  /* ---------- sugestii sub câmpul de căutare din header ---------- */
  var TXT = { ru: { all: 'Все результаты', nf: 'Ничего не найдено', lei: 'лей' }, ro: { all: 'Toate rezultatele', nf: 'Nu am găsit produse', lei: 'lei' } };
  var fmt = function (n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var esc = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var TH = function (u, w) { var m = /^https:\/\/static\.tildacdn\.(\w+)\/([^\/]+)\/([^\/]+)$/.exec(u || ''); return m ? 'https://thb.tildacdn.' + m[1] + '/' + m[2] + '/-/resize/' + w + 'x/' + m[3] : u; };
  function css() {
    if (document.getElementById('ffxs-css')) return;
    var st = document.createElement('style'); st.id = 'ffxs-css';
    st.textContent = '.ffxs{position:fixed;z-index:100000;background:#fff;border:1px solid #ddd;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.14);font-family:inherit;font-size:14px;line-height:1.3;color:#111;max-height:70vh;overflow-y:auto}' +
      '.ffxs a{display:flex;gap:10px;align-items:center;padding:8px 12px;color:#111!important;text-decoration:none!important}.ffxs a:hover,.ffxs a.on{background:#f4f4f4}' +
      '.ffxs img{width:44px;height:44px;object-fit:contain;flex:none;border-radius:6px;background:#fff}.ffxs span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
      '.ffxs b{white-space:nowrap;font-weight:700}.ffxs .ffxs__all{justify-content:center;font-weight:700;border-top:1px solid #eee;color:#E5352B!important}.ffxs .ffxs__nf{padding:12px;color:#666}.ffxs .ffxs__cfg{background:#111;color:#fff!important;font-weight:700;border-radius:8px;margin:4px}.ffxs .ffxs__cfg:hover,.ffxs .ffxs__cfg.on{background:#D0240E}';
    document.head.appendChild(st);
  }
  function attach(inp) {
    if (inp.__ffxs) return; inp.__ffxs = 1;
    var box = document.createElement('div'), sel = -1, tm, form = inp.form;
    box.className = 'ffxs'; box.hidden = true; document.body.appendChild(box);
    function place() { var r = (form || inp).getBoundingClientRect(), iw = document.documentElement.clientWidth || innerWidth, w = Math.min(Math.max(r.width, 340), 440, iw - 16); box.style.width = w + 'px'; box.style.fontFamily = getComputedStyle(inp).fontFamily; box.style.left = Math.max(8, Math.min(r.left, iw - w - 8)) + 'px'; box.style.top = (r.bottom + 6) + 'px'; box.style.maxHeight = Math.max(200, innerHeight - r.bottom - 16) + 'px'; }
    function show() {
      var q = inp.value.trim(); sel = -1;
      if (q.length < 2) { box.hidden = true; return; }
      load().then(function (ok) {
        if (!ok || inp.value.trim() !== q) { if (!ok) box.hidden = true; return; }
        var RU = isRU(), TX = RU ? TXT.ru : TXT.ro, r = search(q, { limit: 6 }), url = '/catalog?q=' + encodeURIComponent(q) + (RU ? '&lang=ru' : '');
        // configuratorul PC: rând fix sus când cineva caută un calculator / asamblare
        var cfg = /configur|asambl|constru|calculat|\bpc\b|desktop|компьют|собра|сбор|конфигур|(^|\s)пк($|\s)/i.test(q) ? '<a class="ffxs__cfg" href="/configurator-pc' + (RU ? '?lang=ru' : '') + '">' + (RU ? '🛠 Собери свой ПК: конфигуратор →' : '🛠 Construiește-ți PC-ul: configurator →') + '</a>' : '';
        box.innerHTML = cfg + (r.items.length ? r.items.map(function (p) { return '<a href="' + esc(p.u) + '"><img src="' + esc(TH(p.img, 100)) + '" alt="" loading="lazy"><span>' + esc(p.t) + '</span><b>' + fmt(p.p) + ' ' + TX.lei + '</b></a>'; }).join('') +
          '<a class="ffxs__all" href="' + url + '">' + TX.all + ' (' + r.total + ') →</a>' : '<div class="ffxs__nf">' + TX.nf + '</div>');
        box.hidden = false; place();
      });
    }
    inp.addEventListener('focus', function () { load(); if (inp.value.trim().length > 1) show(); });
    inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(show, 120); });
    inp.addEventListener('keydown', function (e) {
      var a = box.querySelectorAll('a'); if (box.hidden || !a.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length; a.forEach(function (x, i) { x.classList.toggle('on', i === sel); }); }
      else if (e.key === 'Enter' && sel > -1) { e.preventDefault(); location.href = a[sel].href; }
      else if (e.key === 'Escape') box.hidden = true;
    });
    document.addEventListener('click', function (e) { if (e.target !== inp && !box.contains(e.target)) box.hidden = true; });
    addEventListener('resize', function () { if (!box.hidden) place(); });
    addEventListener('scroll', function () { if (!box.hidden) place(); }, { passive: true });
  }
  function scan() { css(); document.querySelectorAll('form.ffx-search input[name=q]').forEach(attach); }

  window.FFXSearch = { load: load, search: search, base: base, cats: CAT, label: function (c, ru) { return CAT[c] ? CAT[c][ru ? 1 : 0] : (TIPL[c] || c.replace(/^tip:/, '')); }, _build: build };
  // în afara /catalog, bara de sus caută mereu în tot magazinul (nu doar în categoria curentă)
  function global() { if (!/^\/catalog\/?$/.test(location.pathname)) window.ffxStoreSearch = function () { return false; }; }
  if (document.readyState !== 'loading') global(); else document.addEventListener('DOMContentLoaded', global);
  if (document.readyState !== 'loading') scan(); else document.addEventListener('DOMContentLoaded', scan);
  setTimeout(scan, 1500);
})();


/* FFX antet fix la derulare v1 — fastfix.md
   Când antetul (.ffx-hdr) iese din ecran la derulare, rămâne prins sus într-o variantă compactă:
   desktop = bara neagră (telefon, adresă, limbă) + rândul principal (logo, Reparații/Magazin, linkuri, căutare, favorite, coș, „Cheamă meșterul”);
   telefon/tabletă (<=960px) = meniu ☰, logo, căutare (deschide meniul cu bara de căutare), favorite, coș.
   Filtrele catalogului Tilda rămân și ele la vedere: pe desktop coloana din stânga se lipește sub antet (cu derulare proprie),
   pe telefon bara „Filtre / sortare / căutare” rămâne sub antet.
   Locul antetului rămâne rezervat (min-height pe record), deci conținutul nu sare și nu e acoperit.
   Revine la antetul întreg când pagina e derulată înapoi sus. Oprire rapidă: window.FFX_NO_STICKY = true înainte de script. */
(function () {
  if (window.FFXSticky || window.FFX_NO_STICKY) return;
  window.FFXSticky = true;
  var H = document.documentElement, st;
  function css() {
    if (st) return;
    st = document.createElement('style'); st.id = 'ffx-sticky-css';
    st.textContent =
      'html.ffx-stuck .ffx-hdr{position:fixed!important;top:0;left:0;right:0;z-index:990;box-shadow:0 4px 18px rgba(17,17,17,.10);animation:ffxStIn .22s ease}' +
      '@keyframes ffxStIn{from{top:-90px}to{top:0}}' +
      'html.ffx-stuck .ffx-hdr .ffx-sub{display:none!important}' +
      'html.ffx-stuck .ffx-hdr .ffx-main__in{padding-top:8px;padding-bottom:8px}' +
      'html.ffx-stuck .ffx-hdr .ffx-logo img{height:40px}' +
      '.ffx-hdr .ffx-sbtn{display:none!important}' +
      /* desktop: când meniul (ex. RU, cu „Конфигуратор ПК”) strâmtează căutarea, rămâne lupa de 44px și se deschide peste la click */
      '@media (min-width:961px){.ffx-hdr .ffx-tools{position:relative}.ffx-hdr .ffx-tools .ffx-search{min-width:44px}.ffx-hdr.ffx-t1 .ffx-links{gap:10px}.ffx-hdr.ffx-t1 .ffx-main__in{column-gap:10px}.ffx-hdr.ffx-t1 .ffx-tools{gap:6px}.ffx-hdr.ffx-t2 .ffx-links a,.ffx-hdr.ffx-t2 .ffx-sec a{font-size:14px}.ffx-hdr.ffx-t2 .ffx-sec a{padding:0 10px}.ffx-hdr.ffx-t2 .ffx-tools .ffx-cta{padding:0 12px;font-size:14px}.ffx-hdr.ffx-t3 .ffx-logo img{max-width:130px;height:auto}.ffx-hdr.ffx-t3 .ffx-links{gap:8px}.ffx-hdr .ffx-tools .ffx-search.ffx-sq{cursor:text}.ffx-hdr .ffx-tools .ffx-search.ffx-sq:focus-within{position:absolute;right:0;top:50%;transform:translateY(-50%);width:320px;z-index:6;box-shadow:0 8px 24px rgba(17,17,17,.12)}}' +
      '@media (max-width:960px){' +
        'html.ffx-stuck .ffx-hdr .ffx-sec,html.ffx-stuck .ffx-hdr .ffx-br,html.ffx-stuck .ffx-hdr a.ffx-cta--m{display:none!important}' +
        'html.ffx-stuck .ffx-hdr .ffx-sbtn{display:flex!important}' +
        'html.ffx-stuck .ffx-hdr .ffx-logo img{height:clamp(30px,9vw,36px)}' +
      '}' +
      /* animația mișcă „top”, nu „transform”: un transform ar prinde meniul lateral (position:fixed) în interiorul antetului */
      /* filtrele catalogului Tilda (t-catalog): --ffx-sticky-h = înălțimea antetului prins (0 când nu e prins) */
      '@media (min-width:961px){.t-catalog__sidebar .js-sidebar-filters{position:sticky;top:calc(var(--ffx-sticky-h,0px) + 12px);max-height:calc(100vh - var(--ffx-sticky-h,0px) - 24px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;transition:top .22s ease}}' +
      '@media (max-width:960px){.t-catalog__sidebar.t-catalog__filter-wrapper{position:sticky;top:var(--ffx-sticky-h,0px);z-index:980;background:#FFFFFF;margin-left:-20px;margin-right:-20px;margin-bottom:12px;padding:8px 20px;box-shadow:0 1px 0 #E5E5E5;transition:top .22s ease}' +
        '.t-catalog__sidebar.t-catalog__filter-wrapper>.js-sidebar-filters>.t-catalog__filter{padding-bottom:0}}' +
      '@media (prefers-reduced-motion:reduce){html.ffx-stuck .ffx-hdr{animation:none}.t-catalog__sidebar .js-sidebar-filters,.t-catalog__sidebar.t-catalog__filter-wrapper{transition:none}}';
    (document.head || H).appendChild(st);
  }
  function init() {
    var h = document.querySelector('.ffx-hdr');
    if (!h || h.getAttribute('data-ffx-sticky')) return;
    h.setAttribute('data-ffx-sticky', '1');
    css();
    var rec = h.closest('.r') || h.parentElement, on = false, full = 0, lastH = '';
    function setH(v) { if (v !== lastH) { lastH = v; H.style.setProperty('--ffx-sticky-h', v); } }
    var burger = h.querySelector('.ffx-burger'), dr = h.querySelector('.ffx-drawer'), tools = h.querySelector('.ffx-tools');
    // buton de căutare pentru antetul compact pe telefon: deschide meniul și pune cursorul în bara de căutare
    if (burger && dr && tools && dr.querySelector('.ffx-search input')) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ffx-ico ffx-sbtn';
      b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      var lab = function () { b.setAttribute('aria-label', /^ru/i.test(H.getAttribute('data-ffx-lang') || H.lang || '') ? 'Поиск' : 'Caută'); };
      lab();
      b.addEventListener('click', function () {
        if (dr.hasAttribute('hidden')) burger.click();
        setTimeout(function () { var i = dr.querySelector('.ffx-search input'); if (i) i.focus(); }, 60);
      });
      b.addEventListener('focus', lab);
      tools.insertBefore(b, tools.firstChild);
    }
    // căutarea strâmtă pe desktop: marcăm .ffx-sq; click pe lupă = cursor în câmp (nu trimite formularul gol)
    var sf = tools && tools.querySelector('form.ffx-search');
    if (sf) {
      // dacă meniul intră sub căutare (fonturi mai late, zoom), strângem antetul în trepte: t1 → t2 → t3
      var fit = function () {
        h.classList.remove('ffx-t1', 'ffx-t2', 'ffx-t3');
        if (innerWidth <= 960) return;
        var la = h.querySelectorAll('.ffx-links a'), L = la[la.length - 1];
        if (!L) return;
        var bad = function () { return L.getBoundingClientRect().right > tools.getBoundingClientRect().left - 6 || sf.getBoundingClientRect().width < 43; };
        ['ffx-t1', 'ffx-t2', 'ffx-t3'].forEach(function (c) { if (bad()) h.classList.add(c); });
      };
      var sq = function () { if (sf.matches(':focus-within')) return; fit(); sf.classList.toggle('ffx-sq', innerWidth > 960 && sf.getBoundingClientRect().width < 120); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(sq);
      sq(); addEventListener('resize', sq); addEventListener('load', sq); setTimeout(sq, 1500);
      sf.addEventListener('click', function (e) { var i = sf.querySelector('input'); if (i && sf.classList.contains('ffx-sq') && document.activeElement !== i && !i.value.trim()) { e.preventDefault(); i.focus(); } }, true);
    }
    function set(v) {
      if (v === on) return;
      on = v;
      if (v) { rec.style.minHeight = full + 'px'; H.classList.add('ffx-stuck'); setH(h.offsetHeight + 'px'); }
      else { H.classList.remove('ffx-stuck'); rec.style.minHeight = ''; setH('0px'); }
    }
    // rulează direct pe scroll (browserul trimite cel mult un scroll pe cadru; verificarea e o singură citire de poziție)
    function check() {
      if (H.classList.contains('ffx-lock')) return; // meniul e deschis: nu schimbăm nimic
      if (!on) full = h.offsetHeight;
      var bottom = rec.getBoundingClientRect().top + full;
      // prinde când antetul a ieșit complet; eliberează când se vede mai mult decât bara compactă
      if (!on && bottom <= 0) set(true);
      else if (on && bottom > h.offsetHeight) set(false);
      else if (on) setH(h.offsetHeight + 'px');
    }
    addEventListener('scroll', check, { passive: true });
    // doar o schimbare de lățime re-măsoară antetul (pe telefon bara browserului apare/dispare la derulare și dă resize pe înălțime)
    var lastW = innerWidth;
    addEventListener('resize', function () { if (innerWidth === lastW) return; lastW = innerWidth; set(false); full = h.offsetHeight; check(); });
    addEventListener('load', check);
    check();
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
  setTimeout(init, 1500);
})();


/* FFX avertisment preț/stoc v1 — fastfix.md
   Un text scurt sub butonul „Adaugă în coș” pe pagina produsului și în coș (deasupra formularului de comandă):
   site-ul e în lucru, prețul și stocul se confirmă la telefon, informațiile nu sunt ofertă publică.
   Limba după data-ffx-lang / lang / ?lang=ru (ca restul scripturilor).
   PORNIT / OPRIT: schimbă AVERTISMENT_ACTIV de mai jos în false (și înapoi în true) și salvează; site-ul se actualizează în ~10 minute. */
var AVERTISMENT_ACTIV = true;
(function () {
  if (!AVERTISMENT_ACTIV || window.FFXNotice || window.FFX_NO_NOTICE) return;
  window.FFXNotice = true;
  var H = document.documentElement;
  var TEL = '<a href="tel:+37378348348">(+373) 78 348 348</a>';
  var TX = {
    ro: '<b>Atenție:</b> site-ul este în curs de actualizare. Prețul și disponibilitatea în stoc sunt orientative și se confirmă telefonic la ' + TEL + ' înainte de comandă. Informațiile de pe site nu reprezintă o ofertă publică.',
    ru: '<b>Внимание:</b> сайт находится в процессе обновления. Цена и наличие на складе указаны ориентировочно и уточняются по телефону ' + TEL + ' перед оформлением заказа. Информация на сайте не является публичной офертой.'
  };
  var ru = function () { return /^ru/i.test(H.getAttribute('data-ffx-lang') || H.lang || '') || /[?&]lang=ru/i.test(location.search); };
  function css() {
    if (document.getElementById('ffx-notice-css')) return;
    var st = document.createElement('style'); st.id = 'ffx-notice-css';
    st.textContent = '.ffx-notice{box-sizing:border-box;margin:14px 0 0;padding:10px 12px;background:#FFF8E5;border:1px solid #F2D58A;border-left:4px solid #E5A000;border-radius:8px;' +
      'font-family:inherit;font-size:13px;line-height:1.45;color:#3D3420;text-align:left;max-width:560px}' +
      '.ffx-notice b{font-weight:700}.ffx-notice a{color:#E5352B!important;font-weight:700;white-space:nowrap;text-decoration:none!important}' +
      '.t706 .ffx-notice{margin:12px 0 16px;max-width:none}' +
      '@media (max-width:640px){.ffx-notice{font-size:12.5px;padding:9px 10px}}';
    (document.head || H).appendChild(st);
  }
  function put(after, before) {
    var parent = (after || before).parentElement; if (!parent) return;
    var n = after ? after.nextElementSibling : before.previousElementSibling;
    var lang = ru() ? 'ru' : 'ro';
    if (n && n.classList.contains('ffx-notice')) { if (n.getAttribute('data-l') !== lang) { n.innerHTML = TX[lang]; n.setAttribute('data-l', lang); } return; }
    var d = document.createElement('div'); d.className = 'ffx-notice'; d.setAttribute('role', 'note'); d.setAttribute('data-l', lang); d.innerHTML = TX[lang];
    parent.insertBefore(d, after ? after.nextSibling : before);
  }
  function scan() {
    // pagina produsului (catalog nou t-catalog și magazinul vechi t-store), inclusiv fereastra produsului din catalog
    document.querySelectorAll('.t-catalog__prod-popup__btn-wrapper,.t-store__prod-popup__btn-wrapper').forEach(function (b) { css(); put(b, null); });
    // coșul: deasupra formularului de comandă
    document.querySelectorAll('.t706__orderform').forEach(function (f) { css(); put(null, f); });
  }
  var tm;
  function later() { clearTimeout(tm); tm = setTimeout(scan, 150); }
  function init() {
    scan();
    if (window.MutationObserver) new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) if (m[i].addedNodes.length || m[i].type === 'attributes') { later(); return; }
    }).observe(document.body, { childList: true, subtree: true });
    if (window.MutationObserver) new MutationObserver(later).observe(H, { attributes: true, attributeFilter: ['lang', 'data-ffx-lang'] });
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
