# Builds ../calendar-manager-mockup.html from mockup.src.html, with the live calendar page (from this same repo) and its pictures put inside it.
# Run: python3 -I build.py
import os,base64,re,json
S=os.path.dirname(os.path.abspath(__file__))+'/'; C=os.path.join(S,'..','..','')
rd=lambda f:open(f,encoding='utf-8').read()
def uri(name):
    m='image/svg+xml' if name.endswith('svg') else 'image/png'
    return f'data:{m};base64,'+base64.b64encode(open(C+'img/'+name,'rb').read()).decode()
s=rd(S+'mockup.src.html')
# The calendar page, in one piece
p=rd(C+'index.html')
def q(a,b,n=1):
    global p
    assert p.count(a)==n,(p.count(a),a); p=p.replace(a,b)
q('<link rel="icon" type="image/png" href="img/calendar-icon.png">','<base target="_blank">')
q('<link rel="stylesheet" href="css/app.css">','<style>'+rd(C+'css/app.css')+'</style>')
q('<a class="visually-hidden-focusable skip-link" href="#Main">Skip to the calendar</a>\n','')
q('img/wikitree-logo.png',uri('wikitree-logo.png'))
i=p.index('<script>\n  // WikiTree\'s Apps server'); j=p.index('</script>',i)+9; p=p[:i]+p[j:]
app=rd(C+'js/app.js')
for n in ['PFWC-6.png','PFWC-11.png','DBE_Admin-13.png','add-to-calendar.svg']:
    assert app.count('img/'+n)==1; app=app.replace('img/'+n,uri(n))
q('<script src="js/calendar.js"></script>','<script>window.fetch = async () => new Response(JSON.stringify(parent.mockupFeed()));</script>\n<script>'+rd(C+'js/calendar.js')+'</script>')
q('<script src="js/app.js"></script>','<script>'+app+'</script>')
assert 'src="js' not in p and '"img/' not in p
out=s.replace('@@LOGO@@',uri('wikitree-logo.png')).replace('@@FRAME@@',json.dumps(p).replace('<','\\u003c'))
o=os.path.join(S,'..','calendar-manager-mockup.html'); open(o,'w',encoding='utf-8').write(out); print(len(out))
