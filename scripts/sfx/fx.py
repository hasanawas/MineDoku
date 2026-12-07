import numpy as np, wave, subprocess
exec(open(__file__.replace('fx.py','find.py')).read().split('# A sparkle chime')[0])
rng=np.random.default_rng(11)
def bp(x,lo_a,hi_a): return lp(x,lo_a)-lp(x,hi_a)
def env_ad(n,a,d): t=np.arange(n)/SR; return (1-np.exp(-t/a))*np.exp(-t/d)
def crumble(dur=0.6,density=60,dark=0.6):
    n=int(SR*dur); x=np.zeros(n)
    for _ in range(int(density*dur)):
        i=int(rng.random()**1.6*n*0.9); m=int(SR*0.012)
        g=np.exp(-np.arange(m)/SR/0.003)*noise(m)*(0.3+rng.random()*0.7); x[i:i+m]+=g[:n-i]
    return lp(x,dark)*np.exp(-np.arange(n)/SR/(dur*0.5))
def savefx(name,b,rev=True,peak=0.89):
    if rev: b=reverb(b)
    b=b/np.max(np.abs(b))*peak
    w=wave.open(name+'.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((b*32767).astype(np.int16).tobytes()); w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',name+'.wav','-ac','1','-c:a','libmp3lame','-b:a','96k',__file__.replace('scripts/sfx/fx.py','src/assets/sfx/')+name+'.mp3'],check=True)
# click: wooden button
n=int(SR*0.09); t=np.arange(n)/SR
x=np.sin(2*np.pi*900*t)*np.exp(-t/0.012)*0.6+np.sin(2*np.pi*1900*t)*np.exp(-t/0.006)*0.3+bp(noise(n),0.3,0.9)*np.exp(-t/0.004)*0.8
savefx('sfx-click',x,rev=False,peak=0.6)
# dig: pickaxe into earth + soil spray
b=buf(0.7); put(b,0,thud(0.35,80)); put(b,0.005,clink(1700,0.4),0.35); put(b,0.03,crumble(0.5,90,0.75),1.6)
savefx('sfx-dig',b,peak=0.75)
# wrong: hollow dud, rocks collapse, two low falling tones
b=buf(1.3); put(b,0,thud(0.5,60),1.2); put(b,0.05,crumble(0.9,70,0.8),2.0)
for k,(f0,f1) in enumerate([(330,300),(247,200)]):
    n=int(SR*0.35); t=np.arange(n)/SR; f=np.linspace(f0,f1,n)
    put(b,0.18+k*0.22,np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/0.15)*0.35*(1-np.exp(-t/0.01)))
savefx('sfx-wrong',b,peak=0.8)
# heart: glassy crack + whoosh up + soft sparkle
b=buf(1.1)
n=int(SR*0.25); t=np.arange(n)/SR
put(b,0,(bp(noise(n),0.2,0.7)*np.exp(-t/0.02)+sum(np.sin(2*np.pi*f*t)*np.exp(-t/0.05) for f in [2900,4100,5300])*0.3),0.9)
n=int(SR*0.7); t=np.arange(n)/SR; w=bp(noise(n),0.5,0.95)*np.sin(np.pi*t/0.7)**2*0.5
put(b,0.12,w); glitter(0.3,b,0.5,6,4000,8000,0.05)
savefx('sfx-heart',b,peak=0.7)
# level start: deep drum + gong shimmer + rising sparkle
b=buf(2.2); put(b,0,thud(0.8,55),1.4)
n=int(SR*2.0); t=np.arange(n)/SR
gong=sum(a*np.sin(2*np.pi*f*t)*np.exp(-t/d) for f,a,d in [(110,.5,1.2),(165.3,.35,.9),(247,.25,.7),(371,.15,.5)])
put(b,0.02,gong*0.6)
for k,s in enumerate([-2,2,5,10,14]): put(b,0.35+k*0.07,bell(N(s+12),0.8,0.12,0.3))
savefx('sfx-level',b,peak=0.85)
# compass: mystic whoosh + needle ticks + settle ding
b=buf(1.2); n=int(SR*0.6); t=np.arange(n)/SR
put(b,0,bp(noise(n),0.6,0.97)*np.sin(np.pi*t/0.6)**2*0.6)
for k in range(5): put(b,0.15+k*0.07*(1+k*0.25),tick(2600-k*150) if 'tick' in dir() else np.sin(2*np.pi*2600*np.arange(int(SR*.05))/SR)*np.exp(-np.arange(int(SR*.05))/SR/0.008)*0.3)
put(b,0.62,bell(N(26),0.6,0.2,0.25)); put(b,0.62,bell(N(31),0.6,0.12,0.25))
savefx('sfx-compass',b,peak=0.7)
# map: parchment unroll rustle
b=buf(0.8)
for k in range(9):
    n=int(SR*(0.05+rng.random()*0.06)); t=np.arange(n)/SR
    put(b,k*0.06+rng.random()*0.03,bp(noise(n),0.15,0.6)*np.sin(np.pi*t/(n/SR))*(0.4+rng.random()*0.4))
savefx('sfx-map',b,peak=0.55)
# stamp: wax seal thump
b=buf(0.5); put(b,0,thud(0.3,120),1.0); n=int(SR*0.04); put(b,0,bp(noise(n),0.3,0.8)*np.exp(-np.arange(n)/SR/0.006),0.6)
savefx('sfx-stamp',b,peak=0.7)
# blast: dynamite explosion with debris
b=buf(2.4); n=int(SR*2.2); t=np.arange(n)/SR
boom=lp(noise(n),0.985)*30*np.exp(-t/0.5)*(1-np.exp(-t/0.004))+np.sin(2*np.pi*45*t*(1+1.5*np.exp(-t/0.05)))*np.exp(-t/0.35)*1.2
crack=bp(noise(n),0.1,0.7)*np.exp(-t/0.04)*1.5
put(b,0,boom+crack); put(b,0.15,crumble(1.8,140,0.7),3.0)
savefx('sfx-blast',b,peak=0.95)
# coin: single coin clink pair
b=buf(0.4); put(b,0,coin(4200),0.9); put(b,0.06,coin(5100),0.6)
savefx('sfx-coin',b,peak=0.6)
# reward: short coin jingle + ding
b=buf(0.9)
for k in range(9): put(b,rng.random()**1.5*0.3,coin(),0.5+rng.random()*0.4)
put(b,0,bell(N(31),0.7,0.25,0.3)); put(b,0.07,bell(N(34),0.8,0.22,0.35))
savefx('sfx-reward',b,peak=0.7)
# win: the fanfare (option D)
exec(open(__file__.replace('fx.py','find.py')).read().split('# D short fanfare')[1].split('\n',1)[1].split('# Game versions')[0].replace("save('D-fanfare',d)","savefx('sfx-win',d,peak=0.85)"))
# cart: wheels rumbling over rail joints (2.8 s)
T=2.8; n=int(SR*T); t=np.arange(n)/SR
r=lp(noise(n),0.97)*4*(1+0.3*np.sin(2*np.pi*7*t))
cl=np.zeros(n)
for c in np.arange(0.12,T,0.3):
    m=int(SR*0.06); tt=np.arange(m)/SR; k=np.sin(2*np.pi*400*tt)*np.exp(-tt/0.012)*0.5+bp(noise(m),0.3,0.85)*np.exp(-tt/0.006)*0.5
    put(cl,c,k); put(cl,c+0.06,k*0.7)
squeal=np.sin(2*np.pi*(2400+80*np.sin(2*np.pi*3*t))*t)*0.03*np.sin(np.pi*t/T)
fade=np.minimum(1,t/0.3)*np.minimum(1,(T-t)/0.6)
savefx('sfx-cart',(r*0.5+cl+squeal)*fade,peak=0.7)
print('done')
# rain: coins and gems pouring down for the victory treasure rain (2.4 s)
b=buf(2.6)
for k in range(70):
    tt=0.05+rng.random()**1.1*2.0
    put(b,tt,coin(),0.35+rng.random()*0.45)
glitter(0.1,b,2.0,26,4000,8500,0.06)
n=int(SR*2.4); t=np.arange(n)/SR
put(b,0,(noise(n)-lp(noise(n),0.5))*0.03*np.minimum(1,t/0.3)*np.minimum(1,(2.4-t)/0.6))
savefx('sfx-rain',b,peak=0.7)
