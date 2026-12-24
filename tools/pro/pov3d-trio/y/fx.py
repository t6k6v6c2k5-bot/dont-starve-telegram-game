# original music-box tune in G over soft plucks, tick-tock of the clock
b=60/100;bar=3*b;ch=[(43,[67,71,74]),(40,[64,67,71]),(36,[64,67,72]),(38,[66,69,74])]
mel=[79,None,83, 86,None,83, 81,79,None, 76,None,79, 84,None,83, 81,None,79, 78,None,81, 74,None,None]
for k in range(int(D/bar)):
    t0=k*bar;bs,c=ch[(k//2)%4]
    if 41.8<t0<47.2:continue
    soft=.6 if t0>47 else 1
    add(mus,bass(bs,.8),t0,.34*soft)
    for q in(1,2):add(mus,pluck(c[(q+k)%3],1.,.35),t0+q*b,.18,(-.4,.4)[q-1])
    for q in range(3):
        m=mel[(k*3+q)%24]
        if m:add(mus,bell(m,2.2),t0+q*b,.13*soft,.2)
        if q!=1 and 12.8<t0<35:x=bp(rng.standard_normal(int(.07*sr)),7000,14000)*np.exp(-T(.07)*45);add(mus,x,t0+q*b,.07,.4)
for j,m in enumerate((79,76,71,67)):add(mus,bell(m,2.8),42.0+j*.95,.12,.1)      # lullaby slows down
def tk(t0,g,f):d=T(.05);add(fx,np.sin(2*np.pi*f*d)*np.exp(-d*160)+bp(rng.standard_normal(len(d)),1500,5000)*np.exp(-d*260)*.6,t0,g,.05)
for j in range(int(D)):
    g=.05 if not 35.6<j<46 else .13
    if j>46:g=.05
    tk(j+.02,g,1500 if j%2 else 1150)
fx+=noise(250,1000)*((.6+.4*np.sin(2*np.pi*.13*tt))*hump(0,46,.5)*.008)[:,None]
for t0 in rng.uniform(0,46,60):d=T(.03);add(fx,bp(rng.standard_normal(len(d)),1200,6000)*np.exp(-d*200),t0,rng.uniform(.02,.07),-.6)   # fire
def snore(t0,g,f=70):d=T(1.1);add(fx,bp(rng.standard_normal(len(d)),120,700)*(.5+.5*np.sin(2*np.pi*f*.4*d))*np.sin(np.pi*d/1.1)**1.5,t0,g)
snore(6.75,.10);click(7.36,.1,600);snore(41.1,.10)
chik(15.35,.10);chik(16.25,.06);ooh(19.2,.05,520,2)
for t0 in(23.05,23.35,23.65):knock(t0,.55)
for j in range(7):add(fx,bell([91,95,98][j%3],.8),24.6+j*.16,.022,.4)
d=T(1.);add(fx,np.sin(2*np.pi*(58+3*np.sin(2*np.pi*11*d))*d)*np.sin(np.pi*d),26.0,.16)
whoosh(28.5,.09,.6);poof(29.05,.2);whoosh(30.95,.09,.5);[add(fx,bell(m,1.6),31.3+j*.09,.06,0) for j,m in enumerate((79,83,86,91))]
for i in range(8):                                  # midnight strikes behind closed eyes
    if 46.05+i*.0>0 and i<3:add(fx,bell(55,2.6)+.5*bell(62,2.6),45.55+i*.62,.16*(1-.2*i))
for i in range(5):t0=45.9+i*.27;poof(t0,.07);add(fx,bp(rng.standard_normal(int(.5*sr)),1500,7000)*np.exp(-T(.5)*9),t0+.05,.025,rng.uniform(-.7,.7))
for j in range(5):snore(47.6+j*2.3,.055,60+7*j);snore(48.6+j*2.3,.04,88)
chirp(48.9,.035,3300,-.5);chirp(49.1,.03,3700,-.5)
for t0 in np.arange(52.2,57.6,.42):step(t0,.06)
setmus(-31)
