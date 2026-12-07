import numpy as np, wave, subprocess, sys
sys.path.insert(0,'/tmp/snd')
SR=44100; rng=np.random.default_rng(3)
def buf(T): return np.zeros(int(SR*T))
def put(b,t,x,g=1.0):
    i=int(t*SR); n=min(len(x),len(b)-i); b[i:i+n]+=x[:n]*g
def noise(n): return rng.standard_normal(n)
def lp(x,a):
    y=np.zeros_like(x); s=0
    for i,v in enumerate(x): s=s*a+v*(1-a); y[i]=s
    return y
def bell(f,dur=0.6,g=0.2,dec=0.25):
    n=int(SR*dur); t=np.arange(n)/SR
    return (np.sin(2*np.pi*f*t)+0.35*np.sin(2*np.pi*f*2.01*t)*np.exp(-t/0.08))*np.exp(-t/dec)*g*(1-np.exp(-t/0.002))
def coin(f=None):
    f=f or 3200+rng.random()*1800; n=int(SR*0.35); t=np.arange(n)/SR
    parts=[(1,.5,.12),(1.53,.35,.09),(2.43,.25,.06),(3.6,.15,.04)]
    x=sum(a*np.sin(2*np.pi*f*r*t+rng.random()*6)*np.exp(-t/d) for r,a,d in parts)
    return x*0.35 + noise(n)*np.exp(-t/0.002)*0.15
def clink(f0=2350,dur=0.9):
    n=int(SR*dur); t=np.arange(n)/SR
    parts=[(1,1,.35),(2.76,.6,.22),(5.4,.35,.12),(8.9,.2,.07)]
    return 0.5*(sum(a*np.sin(2*np.pi*f0*r*t+rng.random()*6)*np.exp(-t/(d*0.9)) for r,a,d in parts)+noise(n)*np.exp(-t/0.006)*0.9)
def thud(dur=0.4,f=90):
    n=int(SR*dur); t=np.arange(n)/SR
    return np.sin(2*np.pi*f*t*(1+0.6*np.exp(-t/0.03)))*np.exp(-t/0.08)*0.8+lp(noise(n),0.85)*np.exp(-t/0.04)*1.0
def glitter(t0,b,dur=0.7,count=14,lo=3500,hi=7500,g=0.08):
    for k in range(count):
        tt=t0+rng.random()**1.3*dur
        put(b,tt,bell(lo+rng.random()*(hi-lo),0.3,g*(0.5+rng.random()*0.5),0.08))
def shimmer_whoosh(n):
    t=np.arange(n)/SR; x=noise(n)-lp(noise(n),0.6)
    return x*np.sin(np.pi*np.minimum(t/(n/SR),1))**2*0.06
def reverb(x):
    y=x.copy()
    for d,g in [(0.031,.35),(0.047,.3),(0.071,.25),(0.113,.2),(0.167,.15),(0.241,.1)]:
        s=int(d*SR); y[s:]+=x[:-s]*g
    return y
def save(name,b):
    b=reverb(b); b=b/np.max(np.abs(b))*0.89
    w=wave.open(name+'.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((b*32767).astype(np.int16).tobytes()); w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',name+'.wav','-b:a','128k',name+'.mp3'],check=True)
N=lambda s: 440*2**(s/12)
# A sparkle chime: rising major arpeggio of bells + glitter
a=buf(1.6); put(a,0,shimmer_whoosh(int(SR*0.5)))
for k,s in enumerate([3,7,10,15,19,22,27]): put(a,0.05+k*0.06,bell(N(s+12),0.9,0.22,0.3))
glitter(0.35,a,0.8,18); save('A-sparkle-chime',a)
# B coin burst: coin cascade + bright ding on top
b=buf(1.6)
for k in range(26): put(b,0.02+rng.random()**1.8*0.55,coin(),0.6+rng.random()*0.5)
put(b,0.0,bell(N(27),1.0,0.3,0.35)); put(b,0.08,bell(N(31),1.0,0.25,0.35)); put(b,0.16,bell(N(34),1.2,0.25,0.45))
glitter(0.4,b,0.7,10); save('B-coin-burst',b)
# C pickaxe clang + shine
c=buf(1.6); put(c,0,thud(0.4),0.8); put(c,0,clink(2100,1.0))
put(c,0.18,shimmer_whoosh(int(SR*0.6)))
for k,s in enumerate([15,19,22,27]): put(c,0.25+k*0.05,bell(N(s+12),0.8,0.18,0.25))
glitter(0.35,c,0.8,16); save('C-pickaxe-shine',c)
# D short fanfare: brassy saw-ish chord stab, triplet + long note
def brass(f,dur,g=0.18):
    n=int(SR*dur); t=np.arange(n)/SR; vib=1+0.004*np.sin(2*np.pi*5.5*t)*np.minimum(t/0.2,1)
    x=sum(np.sin(2*np.pi*f*h*vib*t)/h**1.2 for h in range(1,9))
    e=(1-np.exp(-t/0.02))*np.where(t<dur-0.08,1,np.maximum(0,(dur-t)/0.08))
    return x*e*g
d=buf(1.6)
for t0,ss,du in [(0,[7,11,14],0.11),(0.13,[7,11,14],0.11),(0.26,[7,11,14],0.11),(0.39,[12,16,19],0.75)]:
    for s in ss: put(d,t0,brass(N(s),du))
glitter(0.45,d,0.6,10,g=0.05); save('D-fanfare',d)
# Game versions: A (find) and a bigger A for rare finds / almost / last
a2=buf(1.5); put(a2,0,shimmer_whoosh(int(SR*0.45)))
for k,s in enumerate([3,7,10,15,19,22,27]): put(a2,0.04+k*0.055,bell(N(s+12),0.9,0.22,0.3))
glitter(0.3,a2,0.75,18); save('sfx-find',a2)
a3=buf(2.0); put(a3,0,shimmer_whoosh(int(SR*0.6)),1.4)
put(a3,0,bell(N(3),1.6,0.25,0.6)); put(a3,0,bell(N(15),1.6,0.18,0.6))
for k,s in enumerate([3,7,10,15,19,22,27,31,34]): put(a3,0.04+k*0.05,bell(N(s+12),1.0,0.22,0.35))
glitter(0.25,a3,1.2,34); save('sfx-find-big',a3)
