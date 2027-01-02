import cv2,numpy as np,sys
P='/root/kathalu-work/padi-rojula-pandem/';O=P+'fix/'
rd=lambda n:cv2.imread(P+f'paint/takes/before-fix-s{n}.jpg')
def poly(a,*ps):
  m=np.zeros(a.shape[:2],np.uint8)
  for p in ps:cv2.fillPoly(m,[np.array(p,np.int32)],255)
  return m>0
R=lambda x0,y0,x1,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
def hsv(a):return [c.astype(float) for c in cv2.split(cv2.cvtColor(a,cv2.COLOR_BGR2HSV))]
def put(a,h,s,v,m,soft=1.2):
  b=cv2.cvtColor(cv2.merge([np.clip(x,0,255).astype(np.uint8) for x in(h,s,v)]),cv2.COLOR_HSV2BGR)
  w=cv2.GaussianBlur(m.astype(np.float32),(0,0),soft)[...,None]
  return (a*(1-w)+b*w).astype(np.uint8)
def unripe(n,regs,lo=8,hi=29,smin=125,vmin=120,small=False):
  a=rd(n);h,s,v=hsv(a);m=poly(a,*regs)&(h>=lo)&(h<=hi)&(s>=smin)&(v>=vmin)
  if small:
    gr=cv2.morphologyEx(((h>31)&(h<75)&(s>70)&(v<175)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)));m&=cv2.dilate(gr,np.ones((31,31)))>0
  m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)));m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5)))
  n,l,st,_=cv2.connectedComponentsWithStats(m);keep=np.zeros_like(m)
  for i in range(1,n):
    x,y,w,hh,A=st[i];c,_=cv2.findContours((l[y:y+hh,x:x+w]==i).astype(np.uint8),0,2);hu=cv2.contourArea(cv2.convexHull(max(c,key=cv2.contourArea)))+1
    if small==1 and not(16<A<1500 and w<52 and hh<62 and A/hu>.5 and hh>w*.5):continue
    keep[l==i]=1
  m=cv2.dilate(keep,np.ones((3,3))) if small else keep
  return put(a,np.full_like(h,40),s*.78,v*.66,m>0,.8)
out={}
out[14]=unripe(14,[R(0,0,215,135),R(700,130,960,420),R(980,0,1376,205)])
a=unripe(19,[R(0,0,395,375),R(970,0,1040,110),R(1085,0,1376,255),R(1085,235,1160,400),R(480,230,560,330),R(880,220,965,330),R(1190,385,1290,505)])
h,s,v=hsv(a);roof=poly(a,[(1215,295),(1252,287),(1352,362),(1352,372),(1118,372),(1120,358)],)&(s>70);a=put(a,np.full_like(h,15),s*.55,v*.9,roof,1);out[19]=a
out[21]=unripe(21,[R(110,40,390,212),R(1050,40,1320,215)],smin=110,hi=27,lo=6,small=True)
out[22]=unripe(22,[R(980,0,1376,240)])
out[25]=unripe(25,[R(370,0,660,95),R(845,0,1060,95)],small=True)
out[28]=unripe(28,[R(20,0,395,130),R(20,130,185,300),R(345,60,425,270),R(480,60,560,290),R(1290,190,1325,420)],smin=115,small=True)
out[31]=unripe(31,[R(820,0,1376,180)],lo=4)
for k,v in out.items():cv2.imwrite(O+f's{k}.png',v)
s=[cv2.resize(out[k],(900,502)) for k in out]+[np.zeros((502,900,3),np.uint8)]
cv2.imwrite('/tmp/claude-0/s/737926312875/scratchpad/e.jpg',np.vstack([np.hstack(s[i:i+2]) for i in range(0,8,2)]))
