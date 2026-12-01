/* FastFix Expert – Consultant FastFix EXPERT în configuratorul de PC.
   Se pune pe pagina /configurator-pc după blocul configuratorului (vezi CITESTE.md):
     window.FFX_AI={endpoint:'https://ffx-asistent.CONT.workers.dev/chat'}  și apoi acest fișier.
   Folosește window.ffxPC (API-ul configuratorului) ca să caute piese și să completeze configurația pe ecran.
   Mod local de probă (fără server): window.FFX_AI={sample:<funcție>, rules:<text>, tools:[...], naText:{ro,ru}}. */
(function(){
if(window.__ffxAI)return;window.__ffxAI=1;
var CFG=window.FFX_AI||{},H=document.documentElement,MAXU=+CFG.maxTurns||20,PHONE='+373 78 348 348';
var RU=function(){return /^ru/i.test(H.getAttribute('data-ffx-lang')||H.lang||'')||/[?&]lang=ru/i.test(location.search)};
var TX={ro:{btn:'Consultant FastFix EXPERT',title:'Consultant FastFix EXPERT',sub:'Te ajută să alegi piesele și completează configurația pe ecran',
  hi:'Bună! Spune-mi pentru ce vrei calculatorul și ce buget ai, iar eu îți pun în configurator piesele potrivite. Poți scrie în română sau rusă.',
  ph:'Scrie întrebarea…',send:'Trimite',think:'Mă gândesc…',tools:{search_products:'Caut în magazin…',search_parts:'Caut piese…',build_for_budget:'Fac configurația pentru bugetul tău…',set_part:'Pun piesa în configurator…',auto_complete:'Completez configurația…',apply_upgrade:'Pun varianta mai bună…',remove_part:'Scot piesa…',reset_configuration:'Golesc configurația…',get_configuration:'Mă uit la configurația ta…'},
  sub2:'Te ajută să găsești produsul potrivit din magazin',hi2:'Bună! Spune-mi ce cauți și pentru ce, eventual și bugetul, iar eu îți arăt ce avem potrivit în magazin. Poți scrie în română sau rusă.',
  chips2:['Laptop pentru școală până la 10 000 lei','Monitor bun pentru jocuri','Vreau un calculator asamblat pe piese','Ce garanție aveți?'],
  chips:['Calculator pentru jocuri până la 15 000 lei','Calculator de birou, buget 8 000 lei','Ce placă video merge cu procesorul ales?','Nou sau second-hand: ce merită?'],
  note:'Răspunsurile pot avea greșeli; prețul final îl confirmăm la comandă. Conversația se păstrează '+(+CFG.keepMonths||12)+' luni, nu scrieți date personale.',priv:'Detalii',err:'Nu am putut răspunde acum. Încearcă din nou peste un minut sau sună-ne la '+PHONE+'.',
  busy:'Sunt multe întrebări acum. Încearcă din nou peste un minut.',limit:'Am ajuns la limita de mesaje pentru o conversație. Pentru alte întrebări sună-ne la '+PHONE+' sau apasă „Începe din nou”.',
  wait:'Configuratorul încă se încarcă…',look:'Mă uit la configurația ta…',talk:'Discută cu consultantul',newc:'Începe din nou',close:'Închide',stop:'Oprește'},
 ru:{btn:'Консультант FastFix EXPERT',title:'Консультант FastFix EXPERT',sub:'Поможет подобрать детали и сам заполнит конфигуратор',
  hi:'Здравствуйте! Напишите, для чего нужен компьютер и какой у вас бюджет, а я подберу детали прямо в конфигураторе. Можно писать по-русски или по-румынски.',
  ph:'Напишите вопрос…',send:'Отправить',think:'Думаю…',tools:{search_products:'Ищу в магазине…',search_parts:'Ищу детали…',build_for_budget:'Собираю конфигурацию под ваш бюджет…',set_part:'Ставлю деталь в конфигуратор…',auto_complete:'Заполняю конфигурацию…',apply_upgrade:'Ставлю более мощный вариант…',remove_part:'Убираю деталь…',reset_configuration:'Очищаю конфигурацию…',get_configuration:'Смотрю вашу конфигурацию…'},
  sub2:'Поможет найти подходящий товар в магазине',hi2:'Здравствуйте! Напишите, что ищете и для чего, можно и бюджет, а я покажу подходящие товары из магазина. Можно писать по-русски или по-румынски.',
  chips2:['Ноутбук для учёбы до 10 000 лей','Хороший монитор для игр','Хочу собрать компьютер','Какая у вас гарантия?'],
  chips:['Игровой ПК до 15 000 лей','Офисный ПК за 8 000 лей','Какая видеокарта подойдёт к моему процессору?','Новое или б/у: что выгоднее?'],
  note:'В ответах возможны ошибки, итоговую цену подтвердим при заказе. Переписка хранится '+(+CFG.keepMonths||12)+' мес., не пишите личные данные.',priv:'Подробнее',err:'Не удалось ответить. Попробуйте через минуту или позвоните нам: '+PHONE+'.',
  busy:'Сейчас много вопросов. Попробуйте через минуту.',limit:'Достигнут лимит сообщений в одном разговоре. Позвоните нам: '+PHONE+' или нажмите «Начать заново».',
  wait:'Конфигуратор ещё загружается…',look:'Смотрю вашу конфигурацию…',talk:'Спросить консультанта',newc:'Начать заново',close:'Закрыть',stop:'Стоп'}};
var CFGPAGE=function(){return !!(window.ffxPC||document.getElementById('ffx-pcb'))};
var T=function(k){var o=RU()?TX.ru:TX.ro;if(!CFGPAGE()&&o[k+'2'])return o[k+'2'];return o[k]};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
/* text simplu → HTML sigur: **îngroșat**, liste cu „- ”, rânduri noi */
function md(s){var L=esc(s).split(/\n/),h='',ul=0;L.forEach(function(l){var m=l.match(/^\s*[-•*]\s+(.*)/);
 if(m){if(!ul){h+='<ul>';ul=1}h+='<li>'+m[1]+'</li>'}else{if(ul){h+='</ul>';ul=0}if(l.trim())h+='<p>'+l+'</p>'}});if(ul)h+='</ul>';
 return h.replace(/\[([^\]\n]{1,120})\]\((https:\/\/(?:www\.)?fastfix\.md(?:\/[^\s()<>"]*)?)\)/g,'<a href="$2">$1</a>')
  .replace(/(^|[\s(>])(https:\/\/(?:www\.)?fastfix\.md(?:\/[^\s()<>"]*)?)/g,function(m,a,u){var t=u.replace(/^https:\/\/(www\.)?/,'');return a+'<a href="'+u+'">'+(t.length>40?t.slice(0,38)+'…':t)+'</a>'})
  .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\+373 ?78 ?348 ?348/g,'<a href="tel:+37378348348">$&</a>')}

/* ---------- unelte: rulează în pagină, pe configurator ---------- */
var RUN={search_products:function(a){return products(a)},get_configuration:function(){return pc().config()},search_parts:function(a){return pc().find(a)},set_part:function(a){return pc().setPart(a)},
 remove_part:function(a){return pc().removePart(a)},build_for_budget:function(a){return pc().budget(a)},apply_upgrade:function(a){return pc().applyUpgrade(a)},
 auto_complete:function(a){return pc().auto(a)},reset_configuration:function(){return pc().reset()}};
function pc(){if(!CFGPAGE())throw new Error('Clientul nu e pe pagina configuratorului, aici nu poți completa configurația. Dă-i linkul https://fastfix.md/configurator-pc sau caută produse cu search_products.');
 if(!window.ffxPC||!ffxPC.isReady())throw new Error('Configuratorul nu s-a încărcat încă.');return ffxPC}
/* căutarea în tot magazinul: folosește căutarea site-ului (window.FFXSearch); dacă nu e pe pagină, o încarcă */
var SRCH=null;
function searchReady(){if(window.FFXSearch)return FFXSearch.load();if(SRCH)return SRCH;
 SRCH=new Promise(function(ok){var s=document.createElement('script');s.src=CFG.searchScript||'https://fastfixexpert.github.io/fastfix-search/ffx-search.js';
  s.setAttribute('data-index',CFG.searchIndex||'https://fastfixexpert.github.io/fastfix-search/ffx-search-index.json');
  s.onload=function(){ok(window.FFXSearch?FFXSearch.load():false)};s.onerror=function(){ok(false)};document.head.appendChild(s)});
 SRCH.then(function(r){if(!r)SRCH=null});return SRCH}
function products(a){var q=String(a.query||'').slice(0,100),lim=Math.max(1,Math.min(15,+a.limit||8)),mx=+a.max_price||0,mn=+a.min_price||0;
 return searchReady().then(function(ok){if(!ok||!window.FFXSearch)throw new Error('Căutarea în magazin nu e disponibilă acum. Spune-i clientului să caute pe site sau să sune.');
  var r=FFXSearch.search(q,{limit:200}),L=r.items.filter(function(p){return p.p>0&&(!mx||p.p<=mx)&&(!mn||p.p>=mn)});
  return {query:q,found:L.length,approximate:!!r.approx,note:L.length?'Doar produse în stoc acum. Prețuri în lei.':'Nimic în stoc pentru această căutare'+(mx||mn?' și acest preț':'')+'. Încearcă alte cuvinte (mai puține sau mai generale).',
   products:L.slice(0,lim).map(function(p){var ch={};Object.keys(p.ch||{}).forEach(function(k){if(k!='Subcategorie'&&Object.keys(ch).length<6)ch[k]=p.ch[k]});
    return {name:p.t,price_lei:p.p,old_price_lei:p.o>p.p?p.o:undefined,brand:p.b||undefined,category:(p.tp||(window.FFXSearch.label&&FFXSearch.label(p.c,RU()))||undefined),label:p.m||undefined,specs:ch,link:String(p.u||'').replace(/^https?:\/\/[^\/]+/,'https://fastfix.md')}})}})}
function runTool(name,input){var f=RUN[name];if(!f)return Promise.reject(new Error('Unealtă necunoscută: '+name));
 return Promise.resolve().then(function(){return f(input||{})}).then(function(r){var s=JSON.stringify(r);if(s.length>24000)s=s.slice(0,24000)+'…(tăiat)';return s})}

/* ---------- interfață ---------- */
var css='#ffx-ai{--r:#D0240E;--rd:#B01E0B;--k:#111;--m:#5B5F66;--l:#E6E7EA;--bg:#F5F6F8;font-family:Manrope,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--k)}'+
'#ffx-ai *{box-sizing:border-box}'+
'#ffx-ai .fab{position:fixed;right:18px;bottom:18px;z-index:99980;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:var(--r);color:#fff;font:inherit;font-weight:800;font-size:15px;padding:13px 18px 13px 14px;box-shadow:0 8px 24px rgba(208,36,14,.35);cursor:pointer}'+
'#ffx-ai .fab:hover{background:var(--rd)}#ffx-ai .fab svg{width:22px;height:22px}#ffx-ai .fab i{width:8px;height:8px;border-radius:50%;background:#7CFFA0;box-shadow:0 0 0 0 rgba(124,255,160,.7);animation:ffxp 1.8s infinite}'+
'@keyframes ffxp{70%{box-shadow:0 0 0 8px rgba(124,255,160,0)}100%{box-shadow:0 0 0 0 rgba(124,255,160,0)}}'+
'#ffx-ai .box{position:fixed;right:18px;bottom:18px;z-index:99985;width:400px;max-width:calc(100vw - 24px);height:min(640px,calc(100vh - 36px));background:#fff;border:1px solid var(--l);border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.2);display:none;flex-direction:column;overflow:hidden}'+
'#ffx-ai.open .box{display:flex}#ffx-ai.open .fab{display:none}'+
'#ffx-ai .hd{display:flex;gap:10px;align-items:center;padding:14px 14px 12px;border-bottom:1px solid var(--l)}#ffx-ai .av{width:38px;height:38px;border-radius:50%;background:var(--r);color:#fff;display:flex;align-items:center;justify-content:center;flex:0 0 38px}#ffx-ai .av svg{width:22px;height:22px}'+
'#ffx-ai .hd b{display:block;font-size:15.5px}#ffx-ai .hd small{display:block;color:var(--m);font-size:12.5px;line-height:1.3}#ffx-ai .hd .sp{flex:1;min-width:0}'+
'#ffx-ai .ib{border:0;background:none;color:var(--m);cursor:pointer;padding:6px;border-radius:8px;font:inherit;font-size:12.5px;font-weight:700}#ffx-ai .ib:hover{background:var(--bg);color:var(--k)}#ffx-ai .ib svg{width:20px;height:20px;display:block}'+
'#ffx-ai .ms{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--bg)}'+
'#ffx-ai .m{max-width:88%;padding:10px 13px;border-radius:14px;font-size:14.5px;line-height:1.45;word-wrap:break-word}#ffx-ai .m p{margin:0 0 6px}#ffx-ai .m p:last-child{margin:0}#ffx-ai .m ul{margin:4px 0 6px;padding-left:18px}#ffx-ai .m li{margin:2px 0}#ffx-ai .m a{color:var(--r);font-weight:700}'+
'#ffx-ai .m.a{background:#fff;border:1px solid var(--l);align-self:flex-start;border-bottom-left-radius:4px}#ffx-ai .m.u{background:var(--k);color:#fff;align-self:flex-end;border-bottom-right-radius:4px}'+
'#ffx-ai .m.s{align-self:flex-start;color:var(--m);font-size:13px;background:none;padding:2px 4px;display:flex;align-items:center;gap:8px}#ffx-ai .m.s i{width:14px;height:14px;border:2px solid #ccc;border-top-color:var(--r);border-radius:50%;animation:ffxs .8s linear infinite}@keyframes ffxs{to{transform:rotate(360deg)}}'+
'#ffx-ai .m.e{background:#FDECEA;color:var(--rd);align-self:flex-start}'+
'#ffx-ai .ch{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px;background:var(--bg)}#ffx-ai .ch button{border:1px solid #f3c9c1;background:#fff6f4;color:var(--k);border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;text-align:left}#ffx-ai .ch button:hover{border-color:var(--r)}'+
'#ffx-ai form{display:flex;gap:8px;padding:10px 12px 4px;border-top:1px solid var(--l);background:#fff}#ffx-ai textarea{flex:1;resize:none;border:1px solid var(--l);border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;max-height:120px;min-height:44px;outline:none}#ffx-ai textarea:focus{border-color:var(--r)}'+
'#ffx-ai .go{border:0;border-radius:12px;background:var(--r);color:#fff;width:46px;flex:0 0 46px;cursor:pointer;display:flex;align-items:center;justify-content:center}#ffx-ai .go:disabled{opacity:.4;cursor:default}#ffx-ai .go svg{width:20px;height:20px}#ffx-ai .go.stop{background:var(--k)}'+
'#ffx-ai .nt{font-size:11.5px;color:var(--m);text-align:center;padding:2px 12px 10px;background:#fff}#ffx-ai .nt a{color:inherit;text-decoration:underline}'+
'#ffx-ai .pk{position:fixed;right:18px;bottom:84px;z-index:99982;width:340px;max-width:calc(100vw - 24px);background:#fff;border:1px solid var(--l);border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.18);padding:14px 14px 12px;font-size:14.5px;line-height:1.45}'+
'#ffx-ai .pk.in{animation:ffxin .45s cubic-bezier(.2,.9,.3,1.2) both}@keyframes ffxin{from{opacity:0;transform:translateY(18px) scale(.94)}}'+
'#ffx-ai .pk:after{content:"";position:absolute;right:34px;bottom:-7px;width:12px;height:12px;background:#fff;border-right:1px solid var(--l);border-bottom:1px solid var(--l);transform:rotate(45deg)}'+
'#ffx-ai .pk .ph{display:flex;gap:10px;align-items:center;margin-bottom:6px}#ffx-ai .pk .ph b{flex:1;font-size:14px}#ffx-ai .pk .av{width:32px;height:32px;flex-basis:32px}#ffx-ai .pk .av svg{width:19px;height:19px}'+
'#ffx-ai .pk.in .av{animation:ffxwave 1.2s ease .2s 2}@keyframes ffxwave{0%,100%{transform:rotate(0)}20%{transform:rotate(-14deg)}40%{transform:rotate(12deg)}60%{transform:rotate(-8deg)}80%{transform:rotate(5deg)}}'+
'#ffx-ai .pk .tx p{margin:0 0 6px}#ffx-ai .pk .tx ul{margin:4px 0 4px;padding-left:18px}#ffx-ai .pk .tx li{margin:3px 0}'+
'#ffx-ai .pk.in .tx>*,#ffx-ai .pk.in .tx li{animation:ffxln .4s ease both}#ffx-ai .pk.in .tx>*:nth-child(2),#ffx-ai .pk.in .tx li:nth-child(1){animation-delay:.35s}#ffx-ai .pk.in .tx li:nth-child(2){animation-delay:.7s}#ffx-ai .pk.in .tx li:nth-child(3){animation-delay:1.05s}@keyframes ffxln{from{opacity:0;transform:translateY(6px)}}'+
'#ffx-ai .pk .dots{color:var(--m);display:flex;align-items:center;gap:8px}#ffx-ai .pk .dots i{display:inline-flex;gap:3px}#ffx-ai .pk .dots i b{width:6px;height:6px;border-radius:50%;background:var(--r);animation:ffxdot 1s infinite}#ffx-ai .pk .dots i b:nth-child(2){animation-delay:.15s}#ffx-ai .pk .dots i b:nth-child(3){animation-delay:.3s}@keyframes ffxdot{0%,80%,100%{opacity:.25}40%{opacity:1}}'+
'#ffx-ai .pk .pb{display:flex;gap:8px;margin-top:8px}#ffx-ai .pk .pb button{border:0;border-radius:10px;background:var(--r);color:#fff;font:inherit;font-weight:700;font-size:13.5px;padding:8px 12px;cursor:pointer}#ffx-ai .pk .pb button:hover{background:var(--rd)}'+
'#ffx-ai.open .pk{display:none}@media (prefers-reduced-motion:reduce){#ffx-ai .pk.in,#ffx-ai .pk.in *,#ffx-ai .fab i{animation:none!important}}'+
'@media (max-width:640px){#ffx-ai .pk{right:12px;bottom:142px}#ffx-ai .box{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;height:100dvh;border-radius:0;border:0}#ffx-ai .fab{right:12px;bottom:84px;font-size:14px;padding:12px 16px 12px 12px}}';
var IC={bot:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3"/><rect x="4" y="6" width="16" height="12" rx="4"/><circle cx="9" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="12" r="1.3" fill="currentColor"/><path d="M9 18v3M15 18v3"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
 stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>'};
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var W=document.createElement('div');W.id='ffx-ai';document.body.appendChild(W);

/* starea conversației: ce vede clientul (V) și ce trimitem la AI (API) */
var V=[],API=[],busy=false,ctl=null,KEY='ffx_ai_v1',PEEK=null,SEEN='',AUTO=0,SHUT=0,CID='';
function newId(){try{return crypto.randomUUID()}catch(e){return (Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)).slice(0,32)}}
try{var sv=JSON.parse(sessionStorage.getItem(KEY)||'null');if(sv&&sv.V){V=sv.V;API=sv.API||[];SEEN=sv.SEEN||'';AUTO=sv.AUTO||0;SHUT=sv.SHUT||0;CID=sv.CID||''}}catch(e){}
if(!CID)CID=newId();
function keep(){try{sessionStorage.setItem(KEY,JSON.stringify({V:V,API:API,SEEN:SEEN,AUTO:AUTO,SHUT:SHUT,CID:CID}))}catch(e){}}
var users=function(){return V.filter(function(m){return m.r=='u'}).length};

function render(){var open=W.classList.contains('open');
 W.innerHTML='<button class="fab" type="button" data-open>'+IC.bot+'<span>'+esc(T('btn'))+'</span><i></i></button>'+
 '<div class="box" role="dialog" aria-label="'+esc(T('title'))+'"><div class="hd"><div class="av">'+IC.bot+'</div><div class="sp"><b>'+esc(T('title'))+'</b><small>'+esc(T('sub'))+'</small></div>'+
 (V.length?'<button class="ib" type="button" data-new>'+esc(T('newc'))+'</button>':'')+'<button class="ib" type="button" data-close aria-label="'+esc(T('close'))+'">'+IC.x+'</button></div>'+
 '<div class="ms" aria-live="polite"><div class="m a">'+md(T('hi'))+'</div>'+V.filter(function(m){return m.r!='h'}).map(function(m){return '<div class="m '+m.r+'">'+(m.r=='s'?'<i></i>'+esc(m.t):m.r=='u'?esc(m.t).replace(/\n/g,'<br>'):md(m.t))+'</div>'}).join('')+'</div>'+
 (!V.length?'<div class="ch">'+T('chips').map(function(c){return '<button type="button" data-chip>'+esc(c)+'</button>'}).join('')+'</div>':'')+
 '<form><textarea rows="1" maxlength="1000" placeholder="'+esc(T('ph'))+'"></textarea><button class="go'+(busy?' stop':'')+'" type="submit" aria-label="'+esc(busy?T('stop'):T('send'))+'">'+(busy?IC.stop:IC.send)+'</button></form>'+
 '<div class="nt">'+esc(T('note'))+' <a href="'+esc(CFG.privacy||'https://fastfix.md/politica-de-confidentialitate')+'" target="_blank" rel="noopener">'+esc(T('priv'))+'</a></div></div>'+
 (PEEK?'<div class="pk'+(PEEK.anim?' in':'')+'" role="status" aria-live="polite"><div class="ph"><div class="av">'+IC.bot+'</div><b>'+esc(T('title'))+'</b><button class="ib" type="button" data-pkx aria-label="'+esc(T('close'))+'">'+IC.x+'</button></div>'+
  (PEEK.t?'<div class="tx">'+md(PEEK.t)+'</div><div class="pb"><button type="button" data-open>'+esc(T('talk'))+'</button></div>':'<div class="dots">'+esc(T('look'))+'<i><b></b><b></b><b></b></i></div>')+'</div>':'');
 if(PEEK)PEEK.anim=0;
 if(open)W.classList.add('open');var ms=W.querySelector('.ms');ms.scrollTop=ms.scrollHeight}
function status(t){var last=V[V.length-1];if(last&&last.r=='s'){last.t=t}else V.push({r:'s',t:t});render()}
function unstatus(){V=V.filter(function(m){return m.r!='s'})}
function say(r,t){unstatus();V.push({r:r,t:t});keep();render()}

W.addEventListener('click',function(e){var t=e.target,a;
 if(t.closest('[data-pkx]')){PEEK=null;SHUT++;keep();render();return}
 if(t.closest('[data-open]')){PEEK=null;W.classList.add('open');render();var ta=W.querySelector('textarea');if(ta&&window.innerWidth>640)ta.focus();return}
 if(t.closest('[data-close]')){W.classList.remove('open');render();return}
 if(t.closest('[data-new]')){if(ctl)ctl.abort();V=[];API=[];CID=newId();busy=false;keep();render();return}
 if(a=t.closest('[data-chip]')){ask(a.textContent);return}});
W.addEventListener('submit',function(e){e.preventDefault();if(busy){if(ctl)ctl.abort();return}var ta=W.querySelector('textarea');var v=ta.value.trim();if(v)ask(v)});
W.addEventListener('keydown',function(e){if(e.key=='Enter'&&!e.shiftKey&&e.target.matches('textarea')){e.preventDefault();W.querySelector('form').requestSubmit?W.querySelector('form').requestSubmit():W.querySelector('.go').click()}});
W.addEventListener('input',function(e){if(e.target.matches('textarea')){e.target.style.height='auto';e.target.style.height=Math.min(120,e.target.scrollHeight)+'px'}});

function ask(text,hidden){if(busy)return;CFG=window.FFX_AI||CFG;text=String(text).slice(0,hidden?1600:1000);
 if(!hidden&&users()>=MAXU){say('e',T('limit'));return}
 V.push({r:hidden?'h':'u',t:text});busy=true;keep();if(hidden&&!W.classList.contains('open')){PEEK={anim:1};render()}else status(T('think'));
 var done=function(){busy=false;ctl=null;unstatus();SEEN=sig();keep();render()};
 var go=function(){(CFG.sample?viaSample(text):viaServer(text,hidden)).then(function(ans){if(hidden&&PEEK&&ans){PEEK={t:ans,anim:1}}if(ans)say('a',ans);done()},function(err){
  if(hidden)PEEK=null;unstatus();if(!(err&&err.code=='cancelled'))V.push({r:'e',t:err&&err.code=='busy'?T('busy'):err&&err.code=='limit'?T('limit'):err&&err.code=='na'&&CFG.naText?(RU()?CFG.naText.ru:CFG.naText.ro):T('err')});done()})};
 if(!CFGPAGE()||window.ffxPC&&ffxPC.isReady())go();else{status(T('wait'));(function w(n){if(window.ffxPC&&ffxPC.isReady()){status(T('think'));go()}else if(n>75){unstatus();V.push({r:'e',t:T('err')});done()}else setTimeout(function(){w(n+1)},200)})(0)}}

/* ---------- mod real: serverul nostru (worker) ținе cheia; uneltele rulează aici ---------- */
function viaServer(text,hidden){ctl=new AbortController();var sig=ctl.signal;
 var first=!API.length,blocks=[{type:'text',text:(first?'[Limba paginii: '+(RU()?'ru':'ro')+']\n':'')+'[Pagina: '+(CFGPAGE()?'configurator':location.pathname.slice(0,80))+']\n'+text}];
 var hist=API.concat([{role:'user',content:blocks}]),rounds=0,said=[];
 var post=function(){return fetch(CFG.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:hist,conv:CID,auto:!!hidden,page:CFGPAGE()?'config':'site'}),signal:sig})
  .then(function(r){return r.json().then(function(j){if(!r.ok){throw {code:j.error=='too_many_turns'?'limit':(r.status==429?'busy':'err')}}return j})})};
 var step=function(){return post().then(function(j){var c=j.content||[];hist.push({role:'assistant',content:c});
  c.forEach(function(b){if(b.type=='text'&&b.text.trim())said.push(b.text.trim())});
  var uses=c.filter(function(b){return b.type=='tool_use'});
  if(j.stop_reason=='tool_use'&&uses.length&&rounds++<8){
   status((T('tools')[uses[uses.length-1].name])||T('think'));
   return Promise.all(uses.map(function(u){return runTool(u.name,u.input).then(function(c){return {type:'tool_result',tool_use_id:u.id,content:c}},function(e){return {type:'tool_result',tool_use_id:u.id,content:'Error: '+(e&&e.message||e),is_error:true}})}))
    .then(function(res){if(sig.aborted)throw {code:'cancelled'};hist.push({role:'user',content:res});return step()})}
  API=hist;return said.join('\n\n')||T('err')})};
 return step().catch(function(e){if(sig.aborted)throw {code:'cancelled'};throw e})}

/* ---------- mod local de probă: funcția sample dată de pagină, fără server ---------- */
function viaSample(text){ctl=new AbortController();
 var turns=[{role:'user',content:CFG.rules+'\n\n[Limba paginii: '+(RU()?'ru':'ro')+']\n[Pagina: '+(CFGPAGE()?'configurator':location.pathname.slice(0,80))+']\n\nÎncepe conversația cu clientul. Primul lui mesaj urmează.'},{role:'assistant',content:'Am înțeles.'}];
 V.forEach(function(m){if(m.r=='u'||m.r=='h')turns.push({role:'user',content:m.t});else if(m.r=='a')turns.push({role:'assistant',content:m.t})});
 turns=turns.reduce(function(o,t){var p=o[o.length-1];if(p&&p.role==t.role)p.content+='\n\n'+t.content;else o.push({role:t.role,content:t.content});return o},[]);
 var tools=(CFG.tools||[]).map(function(t){return {name:t.name,description:t.description,inputSchema:t.input_schema,execute:function(input){status((T('tools')[t.name])||T('think'));return runTool(t.name,input)}}});
 return CFG.sample(turns,{tools:tools,signal:ctl.signal}).then(function(r){return r.text},function(e){var c=e&&e.code;if(window.console)console.warn('ffx-ai',e);throw {code:c=='cancelled'?'cancelled':c=='rate_limited'?'busy':/not_granted|unavailable|tools_unavailable/.test(c||'')?'na':'err',raw:e}})}

/* ---------- apare singur: după ce clientul are o configurație completă, o descrie pe scurt ---------- */
function sig(){try{var c=window.ffxPC&&ffxPC.isReady()&&ffxPC.config();return c&&c.complete?c.parts.map(function(p){return (p.id||p.name)+(p.second_hand?'b':'n')}).join('.'):''}catch(e){return ''}}
function brief(c){var ru=RU(),L=c.parts.map(function(p){return p.category_name+': '+p.name+' ('+(p.second_hand?(ru?'б/у':'second-hand'):(ru?'новая':'nouă'))+(p.price?', '+p.price+' lei':'')+')'});
 return (ru?'[Автоматическое сообщение, не от клиента] ':'[Mesaj automat, nu de la client] ')+
  'Clientul tocmai a făcut în configurator această configurație:\n'+L.join('\n')+'\nTotal de la '+c.total_from+' lei cu asamblare.'+(c.problems.length?'\nProbleme: '+c.problems.join(' '):'')+
  '\nScrie-i clientului, în limba paginii ('+(ru?'rusă':'română')+'): o propoziție despre ce fel de calculator e și pentru ce e bun, apoi cel mult 2 sugestii clare, fiecare pe rând nou cu „- ” (de ex. o piesă care merită schimbată și cât costă în plus, o problemă, unde poate economisi). Cel mult 45 de cuvinte, fără salut. Nu schimba nimic pe ecran.'}
var last='',same=0;
setInterval(function(){if(busy||AUTO>=4||SHUT>=2||document.hidden)return;var s=sig();if(!s||s==SEEN){last=s;same=0;return}
 if(s!=last){last=s;same=0;return}if(++same<2)return;/* configurația stă neschimbată ~3 secunde */
 SEEN=s;AUTO++;keep();ask(brief(ffxPC.config()),true)},1200);

render();
window.ffxAI={open:function(q){W.classList.add('open');render();if(q)ask(q)}};
})();
