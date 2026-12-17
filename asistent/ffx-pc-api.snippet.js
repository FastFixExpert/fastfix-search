/* ---------- API pentru asistentul AI (asistent/ffx-asistent.js) ----------
   Se lipește ÎN INTERIORUL funcției configuratorului (ffx-configurator.html),
   chiar înainte de rândul care pune mesajul de încărcare (root.innerHTML = ... T('load') ...).
   Nu schimbă nimic din comportamentul configuratorului: doar expune window.ffxPC,
   pe care îl folosește asistentul ca să caute piese și să completeze configurația pe ecran. */
window.ffxPC=(function(){
 var low=function(s){return String(s||'').toLowerCase()};
 var shp=function(c,k,min,p){return shOf(EST[c+'|'+k]||min,c,p)};
 var curPrice=function(c){var p=sel[c];if(!p||p.custom||SH[c])return null;return pp(c)};
 var OWNN='denumire proprie scrisă de client: prețul îl spunem după analiză';
 var SHN='second-hand: disponibilitatea și prețul le spunem după analiză (de obicei cu aproximativ 30% mai ieftin decât nou)';
 var hasSh=function(X){return CATS.some(function(c){return X.SH[c]&&X.sel[c]})};
 var score=function(){return (sel.cpu?cpuS(sel.cpu):0)+(sel.gpu?gpuS(sel.gpu):0)};
 function part(c){var p=sel[c];if(!p)return null;
  return {category:c,category_name:T(c),id:p.uid||null,name:label(c),model:spec(p),second_hand:!!SH[c],
   price:curPrice(c),in_stock:SH[c]?null:!p.x,second_hand_note:SH[c]?SHN:undefined,only_second_hand:!!p.old,written_by_customer:!!p.custom,analyzed:p.custom?!!p.chk:undefined,price_note:p.custom?OWNN:undefined,warranty_months:SH[c]?12:24}}
 function config(){var st=state(),parts=[];CATS.forEach(function(c){var x=part(c);if(x)parts.push(x)});
  return {language:RU()?'ru':'ro',parts:parts,missing:st.miss,problems:errs(),complete:st.done,
   assembly_from:ASM,total_from:ntot(),second_hand_price:anySh()?'după analiză':undefined,power_supply_needed_w:needW(sel),
   note:'total_from = piesele noi + asamblarea. Piesele second-hand nu au preț afișat: prețul îl spunem după analiza pieselor disponibile; de obicei, un calculator second-hand iese cu aproximativ 30% mai ieftin decât unul nou. Piesele noi cu in_stock=false sunt la comandă, cu preț orientativ.'}}
 function snap(){var s={},h={};CATS.forEach(function(c){if(sel[c])s[c]=sel[c];if(SH[c])h[c]=SH[c]});return {sel:s,SH:h,LAST:LAST?{pur:LAST.pur,sty:LAST.sty,cats:LAST.cats.slice()}:null}}
 function restore(z){sel={};SH={};for(var c in z.sel)sel[c]=z.sel[c];for(var d in z.SH)SH[d]=z.SH[d];LAST=z.LAST?{pur:z.LAST.pur,sty:z.LAST.sty,cats:z.LAST.cats.slice()}:null}
 /* rulează fn fără să redeseneze pagina la fiecare pas */
 function quiet(fn){var d0=draw,s0=save;draw=function(){};save=function(){};try{return fn()}finally{draw=d0;save=s0}}
 function find(a){a=a||{};var c=a.category;if(CATS.indexOf(c)<0)throw new Error('category must be one of '+CATS.join(', '));
  var words=low(a.query).split(/[\s,;]+/).filter(Boolean).map(nz),max=+a.max_price||0,out=[];
  models(c).forEach(function(o){var v=o.v.slice(),bad='';
   if(!a.include_incompatible){var okv=v.filter(function(p){return !why(p).length});if(!okv.length)return;v=okv}else{var r=why(v[0]);bad=r.join('; ')}
   var tx=nz(o.n+' '+(o.s||[]).join(' ')+' '+o.k+' '+v.map(function(p){return p.t}).join(' '));
   if(words.length&&!words.every(function(w){return !w||tx.indexOf(w)>-1}))return;
   var nw=v.filter(function(p){return !p.x}),first=nw[0]||v[0],old=!!first.old,
    pn=old?null:(nw[0]?nw[0].p:(EST[c+'|'+o.k]||first.p)),ps=nw.length?shOf(nw[0].p,c,nw[0]):shp(c,o.k,o.min,first);/* în stoc: din prețul real, nu din tabelul orientativ EST */
   if(max&&Math.min(pn||1e12,ps)>max)return;
   out.push({id:first.uid,model:[o.n].concat((o.s||[]).filter(Boolean)).join(' · '),product:nw[0]?clean(nw[0].t):null,
    new_price:pn,new_in_stock:!!nw.length,new_variants_in_stock:nw.length,second_hand_price:'după analiză',only_second_hand:old,
    incompatible_reason:bad||undefined,_s:(pn||ps)})});
  out.sort(function(x,y){return x._s-y._s});var n=out.length;out=out.slice(0,Math.min(+a.limit||25,40));out.forEach(function(x){delete x._s});
  return {category:c,found:n,shown:out.length,items:out,hint:n>out.length?'Sunt mai multe; restrânge cu query sau max_price.':undefined}}
 function setPart(a){var id=String(a.id||''),p=P.filter(function(x){return x.uid==id})[0];if(!p)throw new Error('Nu există piesa cu id '+id+'. Caută din nou cu search_parts.');
  var r=why(p);if(r.length&&!a.replace_incompatible)throw new Error('Incompatibilă cu configurația: '+r.join('; ')+'. Repetă cu replace_incompatible=true ca să înlocuiești piesele care nu se potrivesc.');
  /* disc în plus: îl punem în primul loc liber sto2–sto4 (dacă configuratorul le are) */
  if(a.extra_drive&&p.c=='sto'&&typeof XST!='undefined'){var k=XST.filter(function(x){return !sel[x]})[0];if(!k)throw new Error('Sunt deja 4 discuri.');cur=k}
  choose(p.uid,!!a.second_hand||p.old,!!a.replace_incompatible);return config()}
 function removePart(a){var c=a.category;if(CATS.indexOf(c)<0)throw new Error('category necunoscută');if(!sel[c])return config();if(LAST)LAST.cats=LAST.cats.filter(function(x){return x!=c});delete sel[c];delete SH[c];reveal=0;save();draw();return config()}
 var sockN=function(x){x=String(x||'').toUpperCase().replace(/SOCKET|\s+/g,'');if(!x)return '';x=x.replace(/^(\d{4})/,'LGA$1').replace(/V2$/,' v2');return x};
 var ramN=function(x){var m=String(x||'').match(/DDR\s?(\d)/i);return m?'DDR'+m[1]:''};
 function setCustom(a){var c=a.category;if(CATS.indexOf(c)<0)throw new Error('category necunoscută');var n=String(a.name||'').replace(/\s+/g,' ').trim().slice(0,80);if(n.length<2)throw new Error('name lipsește: scrie modelul piesei.');
  var b=base(c),ok=a.recognized!==false,d=String(a.short_description||'').replace(/\s+/g,' ').trim().slice(0,90),p={c:b,uid:'',custom:1,chk:ok?1:0,x:1,mn:n,mk:'u|'+n,p:0,ms:ok?[d]:[T('ownbad')],w:b=='cpu'?120:b=='gpu'?220:0,ig:false,cool:false,fm:ALLF};
  if(ok){if(b=='cpu'){p.sock=sockN(a.socket);p.ig=!!a.integrated_graphics;p.cool=!!a.cooler_included;if(+a.watts>0)p.w=+a.watts}
   if(b=='mb'){p.sock=sockN(a.socket);p.ram=ramN(a.ram_type);p.fmt=normFmt(a.form_factor)||'ATX';p.chip=String(a.chipset||'').slice(0,20)}
   if(b=='ram'){p.ram=ramN(a.ram_type);p.cap=+a.capacity_gb||0}
   if(b=='gpu'&&+a.watts>0)p.w=+a.watts;
   if(b=='sto')p.cap=+a.capacity_gb||0;
   if(b=='psu')p.watt=+a.watts||0;
   if(b=='cas'){var fm={};(a.supported_form_factors||[]).forEach(function(x){var y=normFmt(x);if(y)fm[y]=1});if(fm['E-ATX'])fm.ATX=1;if(fm.ATX)fm['Micro-ATX']=1;if(fm['Micro-ATX'])fm['Mini-ITX']=1;p.fm=Object.keys(fm).length?fm:ALLF;p.psuin=!!a.psu_included}
   if(b=='coo')p.aio=!!a.liquid_cooling}
  var k=c;if(a.extra_drive&&b=='sto'&&sel.sto&&!(sel.sto.custom&&sel.sto.mn==n)){k=XST.filter(function(x){return !sel[x]||sel[x].custom&&sel[x].mn==n})[0];if(!k)throw new Error('Sunt deja 4 discuri.')}
  if(LAST)LAST.cats=LAST.cats.filter(function(x){return x!=k});UPG=null;ALT=null;sel[k]=p;delete SH[k];reveal=0;save();draw();
  var r=config();r.custom_part_problems=why(p);return r}
 var PURS={game:1,work:1,office:1},STYS={pq:1,prem:1,eco:1};
 function auto(a){var pu=PURS[a.purpose]?a.purpose:PUR,st=STYS[a.style]?a.style:STY;PUR=pu;STY=st;autoFill(pu,st);return config()}
 var MYALT=null;
 /* încearcă mai multe variante generate și o păstrează pe cea mai puternică ce încape în buget;
    reține și o variantă mai bună puțin peste buget, pentru sfat */
 var chg=function(L){return (L||[]).map(function(x){return {category:T(x.c),now:x.o||'—',upgrade:x.n}})};
 function budget(a){var B=+a.budget_lei||0;if(B<2000)throw new Error('budget_lei lipsește sau e prea mic (minim ~2000 lei).');
  /* generarea „Suma mea” a configuratorului (bySum): ~60 de variante complete, cu sursă și răcire potrivite */
  if(typeof bySum=='function'&&!a.style){var pu0=PURS[a.purpose]?a.purpose:PUR;BUD=B;PUR=pu0;STY='sum';MYALT=null;autoFill(pu0,'sum');
   var over=!!(LAST&&LAST.over),r={budget_lei:B,purpose:pu0,fits:!over,configuration:config()};
   if(over)r.note='Nu încape nicio configurație completă în acest buget; am pus cea mai ieftină variantă completă.';
   else if(a.new_only&&anySh())r.note='Doar cu piese noi nu încape o configurație completă în acest buget; am pus nou + second-hand.';
   var sc0=score(),scOf=function(X){return (X.sel.cpu?cpuS(X.sel.cpu):0)+(pu0=='office'?0:(X.sel.gpu?gpuS(X.sel.gpu):0))},perf=function(X){var d=scOf(X)-sc0;return d>=.7?'clar mai puternic':d>=.2?'puțin mai puternic':d>-.2?'cam la fel de puternic':'puțin mai slab'};
   if(UPG)r.upgrade_option={extra_lei:anySh()||hasSh(UPG)?undefined:Math.max(0,B+UPG.d-total()),total_from:anySh()||hasSh(UPG)?undefined:B+UPG.d,all_new:!!UPG.nw,performance:perf(UPG),changes:chg(UPG.ch),how:'Dacă clientul vrea, apelează apply_upgrade cu which=upgrade.'};
   if(ALT)r.second_hand_option={performance:perf(ALT),changes:chg(ALT.ch),note:'Pe aceeași sumă, cu unele piese second-hand (12 luni garanție), mult mai puternic. apply_upgrade cu which=second_hand.'};
   return r}
  var pu=PURS[a.purpose]?a.purpose:PUR,sts=STYS[a.style]?[a.style]:['eco','pq','prem'],start=snap(),fit=[],best=null,up=null,cheap=null;
  var keep={};CATS.forEach(function(c){if(start.sel[c]&&!(start.LAST&&start.LAST.cats.indexOf(c)>-1))keep[c]=1});
  var look=function(st){if(!state().done)return;var t=total(),s=score(),z=snap();z.t=t;z.s=s;z.sty=st;if(!cheap||t<cheap.t)cheap=z;
   if(t<=B){fit.push(z);if(!best||s>best.s+.05||(Math.abs(s-best.s)<=.05&&t>best.t))best=z}
   else if(t<=B*1.25){if(!up||s>up.s+.05||(Math.abs(s-up.s)<=.05&&t<up.t))up=z}};
  /* fiecare variantă generată o evaluăm: cum a ieșit, cu piesele scumpe second-hand și cu toate second-hand
     (piesele alese de client rămân cum le-a ales el) */
  quiet(function(){sts.forEach(function(st){for(var i=0;i<8;i++){restore(start);autoFill(pu,st);var z0=snap();look(st);
   if(a.new_only)continue;
   [/cpu|mb|ram|gpu/,/./].forEach(function(rx){restore(z0);CATS.forEach(function(c){if(sel[c]&&!sel[c].custom&&!keep[c]&&rx.test(c))SH[c]=1});look(st)})}})});
  /* banii rămași: urcăm pe rând placa video, procesorul, memoria și SSD-ul cât încape în buget */
  var grow=function(z){restore(z);var val={gpu:gpuS,cpu:cpuS,ram:function(p){return p.cap||0},sto:function(p){return p.cap||0}},order=pu=='game'?['gpu','cpu','gpu','ram','sto']:pu=='work'?['cpu','gpu','ram','sto','cpu']:['cpu','ram','sto'];
   quiet(function(){order.forEach(function(c){if(!sel[c]||keep[c]||sel[c].custom)return;var cur=sel[c],cs=val[c](cur),bestC=null;
    BY[c].forEach(function(p){if(p.mk==cur.mk||val[c](p)<=cs||why(p).length)return;
     /* echilibru: placa video nu mult peste procesor (și invers), altfel una o frânează pe cealaltă */
     if(pu!='office'&&c=='gpu'&&sel.cpu&&gpuS(p)>cpuS(sel.cpu)+.8)return;if(pu=='game'&&c=='cpu'&&sel.gpu&&cpuS(p)>gpuS(sel.gpu)+1.2)return;[0,1].forEach(function(sh){if(!sh&&(p.old||p.x))return;if(sh&&!SH[c]&&!p.old)return;
     var o=sel[c],o2=SH[c];sel[c]=p;SH[c]=sh||p.old?1:0;var t=total(),okp=state().done;sel[c]=o;SH[c]=o2;
     if(okp&&t<=B&&(!bestC||val[c](p)>bestC.v||(val[c](p)==bestC.v&&t<bestC.t)))bestC={p:p,sh:sh||p.old?1:0,v:val[c](p),t:t}})});
    if(bestC){sel[c]=bestC.p;SH[c]=bestC.sh}})});var r=snap();r.t=total();r.s=score();r.sty=z.sty;return r};
  fit.forEach(function(z){var g=grow(z);if(g.s>best.s+.05||(Math.abs(g.s-best.s)<=.05&&g.t<best.t))best=g});
  var res={budget_lei:B,purpose:pu};
  if(!best){restore(cheap||start);draw();save();res.fits=false;res.cheapest_possible_from=cheap?cheap.t:null;res.configuration=config();res.note='Nu am găsit o configurație completă în acest buget; am pus cea mai ieftină găsită.';return res}
  restore(best);PUR=pu;STY=best.sty;draw();save();res.fits=true;res.style_used=best.sty;res.configuration=config();
  if(up&&up.s>best.s+.2){MYALT=up;var diff=[];CATS.forEach(function(c){var x=best.sel[c],y=up.sel[c];if(y&&(!x||x.mk!=y.mk))diff.push({category:T(c),now:x?spec(x):'—',upgrade:spec(y)+(up.SH[c]?' (second-hand)':'')})});
   res.upgrade_option={extra_lei:hasSh(best)||hasSh(up)?undefined:up.t-best.t,total_from:hasSh(best)||hasSh(up)?undefined:up.t,changes:diff,how:'Dacă clientul vrea, apelează apply_upgrade.'}}else MYALT=null;
  return res}
 function applyUp(a){var w=(a&&a.which)=='second_hand'?'sh':'up';
  if(typeof bySum=='function'){var X=w=='sh'?ALT:UPG;if(X){sel=X.sel;SH=X.SH;if(LAST)LAST.cats=X.f;UPG=null;ALT=null;reveal=0;save();draw();return config()}}
  if(w=='up'&&MYALT){restore(MYALT);MYALT=null;reveal=0;draw();save();return config()}
  throw new Error('Nu există această variantă. Apelează întâi build_for_budget.')}
 function reset(){sel={};SH={};LAST=null;LASTPRE='';reveal=0;save();draw();return config()}
 function show(){reveal=state().done?2:0;draw();try{root.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}return config()}
 return {
  categories:CATS.slice(),
  isReady:function(){return P.length>0},
  ready:function(fn){(function w(){if(P.length)fn();else setTimeout(w,200)})()},
  config:config,find:find,setPart:setPart,setCustom:setCustom,removePart:removePart,auto:auto,budget:budget,applyUpgrade:applyUp,reset:reset,showPrice:show}
})();
