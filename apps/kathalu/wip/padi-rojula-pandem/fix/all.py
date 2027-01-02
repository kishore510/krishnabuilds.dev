exec(open('/root/kathalu-work/padi-rojula-pandem/fix/hard.py').read())
B=cut(src(40),(556,356,814,712),fgs=[[(645,370),(745,370),(780,640),(600,640)]],bgs=[[(556,356),(620,356),(590,470),(556,640)],[(760,356),(814,356),(814,640),(790,640)]])
# 14: the right king
a=cv2.imread(O+'s14.png');a=paste(a,*K,1083,300,122,182,tint=(150,175,190,.10));cv2.imwrite(O+'s14k.png',a)
# 41: the right king, dusk in the windows
a=rd(41);m=poly(a,R(628,246,818,488))
cl=np.ones(a.shape[:2],bool);cl&=~poly(a,[(818,360),(850,330),(850,500),(800,500),(812,440)])&True
a=paste(a,*K,616,176,210,314,clip=cl)
h,s,v=hsv(rd(41));w=(v>225)&(s<95)&poly(a,R(95,180,210,400),R(470,200,570,330),R(655,200,785,330),R(845,195,960,330),R(1160,150,1300,400))
w&=(np.abs(a.astype(int)-rd(41)).sum(2)<30)
g=np.zeros_like(a,float);yy=np.linspace(0,1,768)[:,None]
top=np.array([150,92,70.]);bot=np.array([70,140,235.]);t=np.clip((np.arange(768)-190)/150.,0,1)[:,None,None];g[:]=top*(1-t)+bot*t
wm=cv2.GaussianBlur(cv2.morphologyEx(w.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))).astype(np.float32),(0,0),1)[...,None]
a=(a*(1-wm)+(g*.85+a*.15)*wm);a=(a*np.array([.86,.91,.97])).astype(np.uint8);cv2.imwrite(O+'s41.png',a)
# 45: the right king, far off and soft
a=rd(45);hands=poly(a,[(690,340),(920,340),(920,400),(800,412),(760,400),(690,398)])
a2=paste(a,*K,691,400,86,136,clip=~hands,tint=(95,150,195,.36));cv2.imwrite(O+'s45.png',a2)
# 26: a palace soldier, not a policeman; the king's red stole
a=rd(26);h,s,v=hsv(a);t=poly(a,[(95,345),(150,330),(200,395),(205,455),(165,455),(150,480),(170,540),(150,565),(40,560),(25,545),(70,470),(60,400)])
cl9=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((13,13)));cl9=cv2.GaussianBlur(cl9,(0,0),3)
pw=cv2.GaussianBlur(poly(a,[(112,410),(168,408),(169,454),(112,454)],[(174,406),(196,404),(196,442),(174,442)]).astype(np.float32),(0,0),1.5)[...,None]
a=(a*(1-pw)+cl9*pw).astype(np.uint8);h,s,v=hsv(a)
k=poly(a,[(135,360),(103,368),(64,416),(99,437),(106,436),(113,456),(150,470),(160,455),(173,442),(194,440),(189,396),(174,369),(159,392)],[(62,478),(33,537),(51,545),(50,559),(108,567),(166,545),(155,503),(141,503),(105,499)])
k&=(v>70)|(pw[...,0]>.3);k&=~((h<14)&(s>110)&(v>70)&(pw[...,0]<.3)&(np.mgrid[:768,:1376][1]>150)&(np.mgrid[:768,:1376][0]>470))
a=put(a,np.full_like(h,17),np.minimum(s*.28,42),np.clip(v*1.22+14,0,250),k,.6)
h,s,v=hsv(a);r=poly(a,[(1089,338),(1102,335),(1105,380),(1097,441),(1073,441),(1080,392)],[(1029,445),(1110,441),(1098,458),(1084,471),(1029,466)])&(v>90)
a=put(a,np.full_like(h,177),np.full_like(s,205),v*.8,r,.7)
cv2.imwrite(O+'s26.png',a)
# 32: clay paint pots; 38, 50: no second full moon; 7: no string lights
a=rd(32);h,s,v=hsv(a);p=poly(a,R(360,672,415,752),R(403,645,458,722),R(440,615,492,700),R(500,630,552,692))&(s<70);a=put(a,np.full_like(h,9),np.full_like(s,150),v*.78,p,.8);cv2.imwrite(O+'s32.png',a)
a=rd(50);yy,xx=np.mgrid[:768,:1376];a=inp(a,(xx-1020)**2+(yy-93)**2<62**2,9)
f=cv2.GaussianBlur(a,(0,0),9);w=np.clip((66-np.hypot(xx-1020,yy-93))/14,0,1)[...,None];a=(a*(1-w)+f*w).astype(np.uint8);cv2.imwrite(O+'s50.png',a)
a=rd(7);h,s,v=hsv(a);L=poly(a,R(60,278,170,322),R(300,300,390,340),R(880,310,1010,360))&(v>150);a=inp(a,cv2.dilate(L.astype(np.uint8),np.ones((7,7)))>0,3);cv2.imwrite(O+'s7.png',a)
# 43, 39: palm-leaf books
def mirror(a,x0,x1,y0,y1,ax):
  o=a.copy()
  for x in range(x0,x1):o[y0:y1,x]=a[y0:y1,2*ax-x]
  return o
a=rd(43);a=mirror(a,774,802,396,500,773);a=paste(a,*B,722,378,296,386);cv2.imwrite(O+'s43.png',a)
a=rd(39);o=a.copy();sky=cv2.GaussianBlur(a[:,225:262],(0,0),3).mean(1,keepdims=True);sky[338:]=sky[330:338].mean(0)
o[290:400,262:335]=np.where((np.arange(290,400)[:,None]<345)|(np.arange(262,335)[None]>272),1,0)[...,None]*sky[290:400]+np.where((np.arange(290,400)[:,None]<345)|(np.arange(262,335)[None]>272),0,1)[...,None]*a[290:400,262:335]
o[290:366,418:464]=mirror(a,418,464,290,366,464)[290:366,418:464]
a=o.astype(np.uint8);rail=~poly(a,R(0,493,1376,768),[(385,470),(425,470),(425,500),(385,500)],[(530,300),(700,300),(700,520),(530,520)])
im,m=B;q=int(356*.60);a=paste(a,im[:q],m[:q],416,358,122,136,clip=rail);a=paste(a,im[:q],m[:q],262,286,226,208,clip=rail);cv2.imwrite(O+'s39.png',a)
# 50, 38: plain sky; 5: no clouds
a=rd(50);yy,xx=np.mgrid[:768,:1376];l=a[:,925:945].astype(float).mean(1,keepdims=True);r=a[:,1095:1115].astype(float).mean(1,keepdims=True)
t_=((np.clip(xx,935,1105)-935)/170.)[...,None];f=l*(1-t_)+r*t_;f=cv2.GaussianBlur(f,(0,0),4);f+=np.random.default_rng(1).normal(0,1.2,f.shape[:2])[...,None]
w=np.clip((92-np.hypot(xx-1020,yy-93))/18,0,1)[...,None];a=(a*(1-w)+f*w).astype(np.uint8);cv2.imwrite(O+'s50.png',a)
a=rd(38);h,s,v=hsv(a);d=np.hypot(xx-173,yy-247);m=(d<25)&(v>125)&~poly(a,[(184,258),(215,240),(215,290),(184,290)])
m=cv2.dilate(m.astype(np.uint8),np.ones((3,3)))>0;m&=~((xx>=166)&(xx<=175))
c=a[222:232,203:205].reshape(-1,3).mean(0) if 0 else np.median(a[215:225,178:196].reshape(-1,3),0);w=cv2.GaussianBlur(m.astype(np.float32),(0,0),.8)[...,None];a=(a*(1-w)+c*w).astype(np.uint8);cv2.imwrite(O+'s38.png',a)
a=rd(5);b=a[:130].astype(float);g=b.mean(2);sk=poly(a,R(0,0,1376,128))[:130]
base=np.stack([np.percentile(b[y,100:900],35,axis=0) for y in range(130)]);base=cv2.GaussianBlur(base[:,None],(1,31),0)[:,0]
ex=(g-base.mean(1)[:,None]>7)&(np.hypot(xx[:130]-459,yy[:130]-77)>110)&(xx[:130]>150)&(xx[:130]<1010)&(yy[:130]>12)&(b[...,0]>b[...,1]-5)
ex=cv2.dilate(ex.astype(np.uint8),np.ones((9,9)));ex[:, 690:1000][96:]=0
glow=np.exp(-((np.hypot(xx[:130]-459,yy[:130]-77)-60)/60.).clip(0))[...,None]*18
w=cv2.GaussianBlur(ex.astype(np.float32),(0,0),3)[...,None];b=b*(1-w)+(base[:,None]+glow)*w;a[:130]=b.clip(0,255).astype(np.uint8);cv2.imwrite(O+'s5.png',a)
# 44: dry sesame sticks with their little empty pods, not wheat
a=rd(44);h,s,v=hsv(a);o=a.astype(float)
reg=poly(a,[(806,410),(800,330),(830,265),(940,240),(1010,255),(1046,310),(1046,420),(1000,470),(930,470),(905,425),(870,440),(850,420)])
for x in range(800,1048):
  ys=np.where(reg[:,x])[0]
  if len(ys):
    y0,y1=ys[0]-3,ys[-1]+3;T=np.linspace(0,1,y1-y0+1)[:,None]
    o[y0:y1+1,x]=o[y0-4:y0+1,x].mean(0)*(1-T)+o[y1:y1+5,x].mean(0)*T
bg=cv2.GaussianBlur(o,(0,0),1.5);w=cv2.GaussianBlur(reg.astype(np.float32),(0,0),2)[...,None];bg=a*(1-w)+bg*w
Z=4;L=cv2.resize(bg.clip(0,255).astype(np.uint8)[200:500,780:1080],None,fx=Z,fy=Z,interpolation=cv2.INTER_CUBIC);rng=np.random.default_rng(7)
pt=lambda x,y:(int((x-780)*Z),int((y-200)*Z))
n=52;order=rng.permutation(n)
for i in order:
  f=i/(n-1);ang=np.deg2rad(-(108-86*f)+rng.normal(0,2.5));r=rng.uniform(165,218);sx,sy=848+34*f+rng.normal(0,2),438+12*f
  ex_,ey=sx+np.cos(ang)*r,sy+np.sin(ang)*r;bx,by=rng.normal(0,5,2);P_=[]
  for q in np.linspace(0,1,12):P_.append(pt(sx+(ex_-sx)*q+bx*np.sin(np.pi*q),sy+(ey-sy)*q+by*np.sin(np.pi*q)))
  c=np.array([72,122,172])*rng.uniform(.78,1.12);sh=(22,38,66)
  pods=[]
  for q in np.arange(.5,.98,.085):
    k_=int(q*11);x_,y_=P_[k_];sd=1 if rng.random()<.5 else -1;an=ang+sd*.55;pods.append(((x_,y_),(int(x_+np.cos(an)*30),int(y_+np.sin(an)*30))))
  for A,B_ in pods:cv2.line(L,A,B_,sh,13,cv2.LINE_AA)
  cv2.polylines(L,[np.array(P_)],False,sh,18,cv2.LINE_AA)
  for A,B_ in pods:cv2.line(L,A,B_,tuple(map(float,c*.95)),6,cv2.LINE_AA)
  cv2.polylines(L,[np.array(P_)],False,tuple(map(float,c)),10,cv2.LINE_AA)
  cv2.polylines(L,[np.array(P_)-[2,2]],False,tuple(map(float,np.minimum(c*1.3,255))),3,cv2.LINE_AA)
L=cv2.resize(L,(300,300),interpolation=cv2.INTER_AREA);out=bg.copy();out[200:500,780:1080]=L
keep=poly(a,[(893,433),(905,424),(925,430),(930,445),(915,468),(890,480),(872,470)],[(800,470),(845,455),(900,478),(900,520),(800,520)],R(780,480,1080,500))
w=cv2.GaussianBlur(keep.astype(np.float32),(0,0),.8)[...,None];out=out*(1-w)+a*w;cv2.imwrite(O+'s44.png',out.clip(0,255).astype(np.uint8))
# 8b: Bujji awake and wet
a=rd(8);b=src(12);M,_=cv2.estimateAffinePartial2D(np.float32([[683,428],[714,428],[699,450]]),np.float32([[738,659],[751,622],[776,655]]))
m=np.zeros((768,1376),np.uint8);cv2.ellipse(m,(699,434),(29,25),0,0,360,255,-1)
W_=cv2.warpAffine(b,M,(1376,768),flags=cv2.INTER_CUBIC);mm=cv2.warpAffine(m,M,(1376,768));mw=cv2.GaussianBlur(mm,(0,0),2).astype(float)[...,None]/255
ring=(cv2.dilate(mm,np.ones((9,9)))>0)&(mm==0);sel=mm>0
W_=W_*(np.median(a[ring],0)/np.median(W_[sel],0))
a=(a*(1-mw)+W_.clip(0,255)*mw).astype(np.uint8)
for x,y in [(716,612),(733,690),(790,612),(820,628),(700,640),(865,650),(905,655)]:cv2.ellipse(a,(x,y),(2,4),0,0,360,(235,215,180),-1,cv2.LINE_AA)
cv2.imwrite(O+'8b.png',a)
