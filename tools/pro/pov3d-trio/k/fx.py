b=60/92
w=[(48,[60,64,67,71]),(45,[60,64,67,69]),(41,[57,60,64,69]),(43,[59,62,67,71])]
for k in range(int(D/(3*b))):                      # weightless waltz; quiet before launch, drops out in the alarm
    t0=k*3*b;bs,c=w[(k//2)%4]
    if 4.6<t0<9.5 or 49.2<t0<51.6:continue
    al=27.8<t0<39
    add(mus,bass(bs,.9),t0,.4 if not al else .3)
    if not al:
        for q in(1,2):add(mus,pluck(c[(q+k)%4],.9,.4),t0+q*b,.20,(-.4,.4)[q-1])
        if k%2==0:add(mus,bell(c[(k//2)%4]+24,2.4),t0,.10,.3);add(mus,bell(c[(k//2+2)%4]+24,2.),t0+1.5*b,.06,-.4)
        if k%2==0 and 9.5<t0<27:[add(mus,pad(m,6*b+.8),t0,.10,(m%5-2)*.2) for m in c[:3]]
    else:add(mus,pluck(c[0]-12,.4,.6),t0+b,.2)
fx+=noise(120,420)*(hump(9.9,49.6,.4)*.020)[:,None];fx+=noise(400,3000)*(hump(0,6,.4)*.007+hump(51.9,D,.3)*.014)[:,None]
for t0 in(1.7,1.95,3.3):chirp(t0,.06,2900)
click(4.68,.4,500);poof(4.7,.25);chik(4.95,.09)
for j,t0 in enumerate((5.1,5.45,5.8)):beep(t0,[880,880,1320][j],.14 if j<2 else .4,.05)
def rumble(a,b_,g):
    d=T(b_-a);u=d/(b_-a);e=np.minimum(u*3,1)*np.minimum((1-u)*9,1);add(fx,(bp(rng.standard_normal(len(d)),35,160)*1.6+bp(rng.standard_normal(len(d)),160,900)*.35)*e,a,g)
rumble(5.9,9.8,.42);swell(8.2,9.8,300,3000,.10)
whoosh(15.2,.06);poof(15.35,.16);nibble(15.5,16.1,.10)
for t0 in(16.4,18.6):whoosh(t0,.04,1.2,200,900)
knock(23.5,.5,330);knock(23.85,.5,330)
for t0 in np.arange(28.0,39.0,1.05):
    f=np.minimum(1,(39.2-t0));beep(t0,620,.42,.030*f);beep(t0+.45,470,.42,.030*f)
whoosh(33.8,.09,.9);ooh(34.9,.06,520,2);poof(35.2,.10);nibble(35.7,37.7,.20);ooh(38.1,.05,430,1)
chirp(41.0,.05,2600);chirp(46.9,.05,3000)
click(49.38,.4,500);poof(49.4,.25)
for j,t0 in enumerate((49.6,49.75,49.9)):beep(t0,[660,880,1175][j],.12,.04)
rumble(49.8,51.85,.46);swell(50.2,51.8,300,4000,.16);poof(51.85,.4);d=T(.9);add(fx,bp(rng.standard_normal(len(d)),80,600)*np.exp(-d*6),51.85,.5)
nibble(52.7,53.8,.18);nibble(56.7,57.6,.14)
for t0 in(52.6,54.0,55.4,57.):chirp(t0,.030,3300,.5);chirp(t0+.2,.025,3700,.5)
setmus(-31)
