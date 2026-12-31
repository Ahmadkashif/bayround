"""Draws docs/demand.svg. The points are our own guesses, and the picture says so."""
P=[(19,34),(29,28),(49,17),(79,9),(129,4)]
X=lambda p:70+(p-10)*4.6; Y=lambda b:300-b*6.2
o=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 380" font-family="Barlow, Arial, sans-serif" fill="#132b1e" role="img" aria-labelledby="t"><title id="t">Buyers out of 100 trial growers at five monthly prices, our estimate</title><rect width="680" height="380" fill="#fff"/><text x="20" y="28" font-size="18" font-weight="600">Buyers out of 100 growers who finish a trial</text><text x="20" y="48" font-size="13">Our estimate, not a survey. Under each point: monthly income from those 100.</text>']
for b in (0,10,20,30): o.append(f'<path d="M70 {Y(b)}H650" stroke="#d5dfd7"/><text x="60" y="{Y(b)+4}" font-size="12" text-anchor="end">{b}</text>')
o.append('<polyline fill="none" stroke="#1b5e39" stroke-width="2" points="'+' '.join(f'{X(p):.1f},{Y(b):.1f}' for p,b in P)+'"/>')
for p,b in P: o.append(f'<circle cx="{X(p):.1f}" cy="{Y(b):.1f}" r="5" fill="#1b5e39" stroke="#fff" stroke-width="2"/><text x="{X(p)+9:.1f}" y="{Y(b)-7:.1f}" font-size="13" font-weight="600">{b}</text><text x="{X(p):.1f}" y="322" font-size="13" text-anchor="middle">${p}</text><text x="{X(p):.1f}" y="342" font-size="12" text-anchor="middle">${p*b}</text>')
o.append('<text x="360" y="368" font-size="13" text-anchor="middle">Price a month</text></svg>')
open('docs/demand.svg','w').write(''.join(o))
