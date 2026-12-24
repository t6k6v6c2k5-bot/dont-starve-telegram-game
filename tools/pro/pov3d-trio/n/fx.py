# sneaky pizzicato in A minor, silent gaps for the jokes
b=60/88;bar=4*b;ch=[(45,[57,60,64,69]),(45,[57,60,65,69]),(41,[57,60,65,68]),(40,[56,59,64,68])];gap=[(3.9,5.2),(28.7,31.9),(41.0,43.2),(49.4,50.9)]
free=lambda t:not any(a<=t<=c for a,c in gap)
for k in range(int(D/bar)):
    bs,c=ch[k%4];t0=k*bar
    for q,o in((0,0),(1,12),(2,7),(3,12)):
        if free(t0+q*b):add(mus,bass(bs+o,.35),t0+q*b,.42)
    for j,q in enumerate((0.5,1.5,2,2.5,3.5) if k%2 else (.5,1.5,3.5)):
        if free(t0+q*b):add(mus,pluck(c[(j*2+k)%4]+12,.5,.6),t0+q*b,.26,(-.4,.4)[j%2])
    if k%4==3 and free(t0+3*b):add(mus,bell(81,1.),t0+3*b,.05,.3)
cr=np.sin(2*np.pi*4150*tt)*(np.sin(2*np.pi*17*tt)>0)*(np.sin(2*np.pi*.9*tt)>-.2);cr=lp(cr,6000);q=hump(0,D,.4)*(1-.9*hump(28.7,32.2,.25))*(1-.7*hump(49.4,51,.2));fx+=np.stack([cr*.8,np.roll(cr,sr//3)],1)*(q*.010)[:,None];fx+=noise(250,900)*((.6+.4*np.sin(2*np.pi*.17*tt))*hump(0,D)*.012)[:,None]
for t0 in(2.2,9.4,18.2,37.5,46.):
    for j in(0,.45):d=T(.38);add(fx,np.sin(2*np.pi*(390-30*d)*d)*np.sin(np.pi*d/.38)**1.2,t0+j,.035,.7)   # owl
whoosh(4.02,.10);whoosh(4.7,.12);poof(4.45,.10);click(10.6,.35);
for t0 in(12.6,13.,13.4,16.2,16.6,17.8):step(t0,.12)
for t0 in np.arange(21.9,25.1,.32):step(t0,.05)
for t0 in(28.9,29.35,29.9,30.45):click(t0,.22,1400)
beep(28.95,95,.12,.12);beep(29.9,95,.18,.12);click(31.15,.4,900)
d=T(1.6);add(fx,np.sin(2*np.pi*(46+3*np.sin(2*np.pi*11*d))*d)*np.sin(np.pi*d/1.6),31.35,.30);add(fx,bp(rng.standard_normal(len(d)),90,420)*(np.sin(2*np.pi*19*d)>0)*np.sin(np.pi*d/1.6),31.35,.16)
poof(35.45,.28);
for t0 in np.arange(37.3,39.4,.4):step(t0,.10)
nibble(40.7,41.1,.22);poof(41.15,.2);ooh(41.9,.05,430,1);nibble(44.6,46.0,.12);whoosh(49.5,.12);whoosh(50.2,.12);poof(49.95,.12);ooh(50.7,.07,560,4)
setmus(-31)
