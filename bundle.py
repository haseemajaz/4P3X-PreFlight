from pathlib import Path
import hashlib,base64,re,zipfile
w=Path('web')
html=(w/'index.html').read_text()
css=(w/'style.css').read_text()
js="(()=>{\n"+'\n'.join(re.sub('^import .*$', '',(w/p).read_text(),flags=re.M).replace('export function','function').replace('export const','const').replace('export async function','async function') for p in ['archive.mjs','workbench.mjs','read.mjs','direct.mjs','core.mjs','policy.mjs','app.mjs'])+"\n})();"
assert '</script' not in js.lower()
h=lambda s:base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
csp=f"default-src 'none'; script-src 'sha256-{h(js)}'; style-src 'sha256-{h(css)}'; img-src blob:; connect-src https: https://api.github.com https://gitlab.com https://api.bitbucket.org https://api.vercel.com https://api.netlify.com https://api.cloudflare.com https://api.render.com https://backboard.railway.com; base-uri 'none'; form-action 'none'"
html=re.sub('<link .*?</head>',f'<meta http-equiv="Content-Security-Policy" content="{csp}"><style>{css}</style></head>',html).replace('</body>','<script>'+js+'</script></body>')
html=html.replace('</body>', '<!--\n'+Path('LICENSE').read_text()+'-->\n</body>')
Path('../RepoCleaner-v4.0.0-Offline.html').write_text(html)
with zipfile.ZipFile('../RepoCleaner-v4.0.0-PWA.zip','w',8) as z:
 for p in w.iterdir():z.write(p,p.name)
with zipfile.ZipFile('../RepoCleaner-v4.0.0-PWA.zip','a',8) as z:z.write('LICENSE')
