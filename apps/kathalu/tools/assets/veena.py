"""How tools/assets/veena.mp3, the channel's sound signature, was made
(2026-12-19): three Karplus-Strong plucks, Sa Pa Sa (D3 A3 D4) over a low Sa,
2.2 s. Not run by anything; kept so the sound can be made again or changed.
    python3 tools/assets/veena.py /tmp/out && ffmpeg -i /tmp/out/1-veena.wav -ac 1 -b:a 128k tools/assets/veena.mp3
"""
import numpy as np, wave, random, sys
SR=44100; D=2.2; N=int(SR*D)
out=sys.argv[1]
def save(x,name):
    x=x/np.max(np.abs(x))*0.5
    fade=int(0.25*SR); x[-fade:]*=np.linspace(1,0,fade)
    x[:64]*=np.linspace(0,1,64)
    s=np.stack([x,x],1)
    with wave.open(f"{out}/{name}.wav","wb") as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((s*32767).astype(np.int16).tobytes())
def ks(f,dur,bright=0.996):
    n=int(SR/f); buf=np.random.uniform(-1,1,n); buf=np.convolve(buf,np.ones(3)/3,'same')
    y=np.zeros(int(SR*dur))
    for i in range(len(y)):
        y[i]=buf[i%n]; buf[i%n]=bright*0.5*(buf[i%n]+buf[(i+1)%n])
    return y
np.random.seed(7)
# 1 veena: Sa Pa Sa' with a soft low Sa underneath, a little sympathetic shimmer
v=np.zeros(N)
for t,f,a in [(0,146.83,1.0),(0.0,73.42,0.35),(0.42,220.0,0.8),(0.84,293.66,0.9)]:
    y=ks(f,D-t,0.9975)*a; i=int(t*SR); v[i:i+len(y)]+=y
# gentle "meend" colour: slight lowpass
v=np.convolve(v,np.ones(4)/4,'same'); save(v,"1-veena")
