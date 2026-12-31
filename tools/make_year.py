"""트랙 한 바퀴를 12달로 나눈 그림(layouts/_partials/zh-year.svg)을 만든다: py tools/make_year.py"""
import json,math
t=json.load(open('static/home/track.json'));L=t['line'];n=len(L);START=332                 # 1월이 시작하는 곳
P=lambda f:L[(START+round(f*n))%n]
xy=lambda p:f'{p[0]:.2f} {-p[1]:.2f}'
d=lambda p,z='':'M'+'L'.join(map(xy,p))+z
seg=lambda a,b:d([L[(START+i)%n] for i in range(round(a/12*n),round(b/12*n)+1)])
o=['<svg class="ab-map" viewBox="-11 -4.15 22 8.3" role="img" aria-label="트랙 한 바퀴를 1월부터 12월까지로 나눈 그림. 방학은 1, 2, 7, 8월이고 1월과 5월에 대회가 있다.">',
 f'<path class="w" fill-rule="evenodd" d="{d(t["outer"],"Z")}{"".join(d(p,"Z") for p in t["inner"])}"/>']
for a,b,c in [(2,6,'s'),(8,12,'s'),(0,2,'v'),(6,8,'v')]: o.append(f'<path class="{c}" d="{seg(a,b)}"/>')
for m in range(12):
    x,y=P((m+.5)/12);e=' e' if m in(0,4) else ''
    if e:o.append(f'<circle class="p" cx="{x:.2f}" cy="{-y:.2f}" r=".5"/>')
    o.append(f'<text class="m{e}" x="{x:.2f}" y="{-y+.13:.2f}">{m+1}</text>')
q=[P(i/200) for i in range(201)]
o.append(f'<g class="c"><path d="M-.34-.17H.2L.36-.08V.08L.2.17H-.34Z"/><animateMotion dur="24s" repeatCount="indefinite" rotate="auto" path="{d(q)}"/></g></svg>')
open('layouts/_partials/zh-year.svg','w',encoding='utf8',newline='\n').write('\n'.join(o)+'\n')
