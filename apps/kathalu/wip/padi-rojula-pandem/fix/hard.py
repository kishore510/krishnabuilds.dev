import cv2,numpy as np
exec(open('/root/kathalu-work/padi-rojula-pandem/fix/easy.py').read().split("out={}")[0])
src=lambda n:cv2.imread(P+f'paint/s{n}.jpg')
def cut(a,rect,bgs=(),fgs=()):
  g=np.zeros(a.shape[:2],np.uint8);x0,y0,x1,y1=rect
  g[y0:y1,x0:x1]=cv2.GC_PR_FGD
  for p in bgs:cv2.fillPoly(g,[np.array(p,np.int32)],0)
  for p in fgs:cv2.fillPoly(g,[np.array(p,np.int32)],1)
  cv2.grabCut(a,g,None,np.zeros((1,65)),np.zeros((1,65)),7,cv2.GC_INIT_WITH_MASK)
  m=((g==1)|(g==3)).astype(np.uint8)
  n,l,st,_=cv2.connectedComponentsWithStats(m);m=(l==1+np.argmax(st[1:,4])).astype(np.uint8)*255
  m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5)))
  c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);f=np.zeros_like(m);cv2.drawContours(f,c,-1,255,-1)
  return a[y0:y1,x0:x1],f[y0:y1,x0:x1]
def paste(d,im,m,x,y,w,h,clip=None,tint=None,soft=.8):
  im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA).astype(float);m=cv2.GaussianBlur(cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA),(0,0),soft).astype(float)/255
  if tint is not None:im=im*(1-tint[3])+np.array(tint[:3])*tint[3]
  o=d.astype(float)
  c=np.ones(d.shape[:2]) if clip is None else clip.astype(float)
  m=m*c[y:y+h,x:x+w]
  o[y:y+h,x:x+w]=o[y:y+h,x:x+w]*(1-m[...,None])+im*m[...,None];return o.astype(np.uint8)
def inp(a,m,r=4):return cv2.inpaint(a,m.astype(np.uint8)*255,r,cv2.INPAINT_TELEA)
# the king, on his throne, from scene 1
KI,KM=cut(src(1),(558,166,868,665),fgs=[[(640,330),(780,330),(800,560),(630,560)],[(690,190),(700,180),(740,300),(680,300)],[(575,440),(600,440),(600,560),(575,560)],[(830,440),(855,440),(855,560),(830,560)]])
fm=np.zeros((768,1376),np.uint8);fm[166:665,558:868]=KM;KI=src(1)[160:665,548:886]
for q in ([(590,362),(590,338),(597,322),(600,300),(610,282),(620,268),(640,258),(655,250),(672,246),(750,246),(775,264),(790,278),(805,300),(812,320),(819,345),(812,368),(700,420)],
 [(556,455),(562,437),(600,435),(640,440),(640,560),(598,566),(596,600),(600,640),(590,647),(562,646),(566,590),(560,562),(563,515)],
 [(788,440),(840,435),(868,440),(874,456),(868,515),(873,535),(872,562),(862,590),(873,640),(868,647),(840,645),(840,600),(834,566),(790,560)],
 [(624,640),(660,615),(690,620),(690,645),(640,660),(622,658)],[(756,615),(800,620),(816,640),(812,660),(780,655),(754,640)]):cv2.fillPoly(fm,[np.array(q,np.int32)],255)
K=(KI,fm[160:665,548:886]);cv2.imwrite(O+'king.png',np.dstack(K))
