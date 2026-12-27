"""Fit a small self-play motion predictor with Adam and disjoint validation maps."""
import os
for k in ['OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS']: os.environ[k]='1'
from pathlib import Path
import numpy as np
import json,time,sys
home=Path(__file__).resolve().parent
def read(n):
 d=np.fromfile(home/'samples'/(n+'.f32'),dtype='<f4').reshape(-1,54)
 assert len(d)>500 and np.isfinite(d).all()
 return d[:,:52].copy(),d[:,52:].copy()
X,y=read('experience');V,t=read('validation')
rng=np.random.default_rng(12319)
layers=[52,64,32,2]
P=[]
for a,b in zip(layers,layers[1:]):
 P.extend([rng.normal(0,np.sqrt(2/a),size=(a,b)).astype('f4'),np.zeros(b,'f4')])
P[-2]*=.15
M=[np.zeros_like(w) for w in P];Z=[np.zeros_like(w) for w in P]
def pass1(x):
 A,a,B,b,C,c=P
 h=np.maximum(x@A+a,0)
 g=np.maximum(h@B+b,0)
 return h,g,g@C+c
def score(o):
 err=np.sqrt(((o-t)**2).sum(axis=1))*146/12
 return (round(float(err.mean()),5),round(float(np.sqrt((err**2).mean())),5),round(float(np.quantile(err,.9)),5))
print('rows',len(y),len(t),'velocity guess',score(V[:,:2]),'hold guess',score(0),flush=True)
best=np.inf; steps=0;bs=512;start=time.time()
trial=[]
for epoch in range(44):
 ids=rng.permutation(len(y))
 lr=.0022*(.17+.83*.5*(1+np.cos(np.pi*epoch/44)))
 for i in range(0,len(ids),bs):
  sub=ids[i:i+bs];x=X[sub];Y=y[sub]
  h,g,p=pass1(x)
  dy=(p-Y)/len(sub)
  dg=(dy@P[-2].T)*(g>0)
  dh=(dg@P[2].T)*(h>0)
  grads=[x.T@dh,dh.sum(0),h.T@dg,dg.sum(0),g.T@dy,dy.sum(0)]
  steps+=1
  for j,(v,G,m,z) in enumerate(zip(P,grads,M,Z)):
   if j%2==0:G=G+v*1.7e-5
   m*=.9;m+=.1*G
   z*=.999;z+=.001*G*G
   v-=lr/(1-.9**steps)*m/(np.sqrt(z/(1-.999**steps))+1e-7)
 p=pass1(V)[2]
 scores=score(p)
 trial.append([epoch+1,*scores])
 if scores[1]<best:
  best=scores[1];stored=[v.copy() for v in P];best_epoch=epoch+1
 if not epoch or (epoch+1)%8==0: print(epoch+1,scores,round(time.time()-start,1),flush=True)
P=stored
res={'width':64,'hidden':32}
for k,v in zip(['W1','b1','W2','b2','W3','b3'],P):
 res[k]=[float(f'{x:.7g}') for x in v.T.ravel()]
out=home.parent/'reports'
(out/'movement.json').write_text(json.dumps(res,separators=(',',':')),encoding='utf8')
summary=dict(trainRows=len(y),validationRows=len(t),layers=layers,parameters=sum(v.size for v in P),bestEpoch=best_epoch,
 baselineVelocity=score(V[:,:2]),baselineStationary=score(0),predicted=score(pass1(V)[2]),fields=['mean error px','RMS px','90th percentile px'],windowSeconds=5/60,training=trial)
(out/'movement-fit.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
print('BEST',best_epoch,summary['predicted'],flush=True)
