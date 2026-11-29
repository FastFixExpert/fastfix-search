#!/usr/bin/env python3
"""Face pagina de probă a asistentului (fără server): configuratorul + API-ul ffxPC + chatul.
Folosire: python3 build-proba.py <ffx-configurator.html> <ieșire.html>
Pagina citește indexul (ffx-cfg-index.json) din fișierul alăturat, cu același nume ca în configurator."""
import sys, re, json, pathlib
here = pathlib.Path(__file__).parent
cfg = pathlib.Path(sys.argv[1]).read_text()
api = (here / 'ffx-pc-api.snippet.js').read_text()
widget = (here / 'ffx-asistent.js').read_text()
rules = (here / 'worker' / 'reguli.js').read_text()
mark = "root.innerHTML='<div class=\"load\">'+T('load')+'</div>';"
if 'window.ffxPC' not in cfg:  # configuratorul vechi, fără API: îl adăugăm
    assert cfg.count(mark) == 1, 'nu găsesc locul pentru API în configurator'
    cfg = cfg.replace(mark, api + '\n' + mark)
m = re.search(r'data-index="([^"]*)"', cfg)
index_name = m.group(1).rsplit('/', 1)[-1]
cfg = cfg.replace(m.group(0), f'data-index="{index_name}"')
rules_js = rules.replace('export const ', 'const ')
boot = """<script>
(function(){
%s
window.FFX_AI={rules:SYSTEM,tools:TOOLS,sample:function(turns,opts){
  if(!window.claude||!claude.use)return Promise.reject({code:'unavailable'});
  return claude.use('sample').then(function(s){if(!s)throw {code:'unavailable'};return s(turns,opts)})}};
})();
</script>""" % rules_js
banner = """<div style="background:#111;color:#fff;font:600 13.5px/1.4 Manrope,system-ui,sans-serif;padding:9px 16px;text-align:center">Probă FastFix: configuratorul + consultantul AI (butonul roșu din dreapta jos). Nu este site-ul live; comanda și coșul nu funcționează aici.
 <a href="?lang=ru" style="color:#ffb4a8;margin-left:8px">RU</a> · <a href="?" style="color:#ffb4a8">RO</a></div>"""
html = f"""<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Consultant AI FastFix</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>:root{{color-scheme:light}}body{{margin:0;background:#F5F6F8}}</style>
{banner}
{cfg}
{boot}
<script>
{widget}
</script>
"""
pathlib.Path(sys.argv[2]).write_text(html)
print('ok', len(html))
