// XPBD cloth drape: stretch, shear, bend, body collision (signed distance grid), self collision (hash grid)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
typedef struct{float x,y,z;}V3;
#define F(i,n) for(int i=0;i<(n);i++)
static V3 sub(V3 a,V3 b){return(V3){a.x-b.x,a.y-b.y,a.z-b.z};}static V3 add(V3 a,V3 b){return(V3){a.x+b.x,a.y+b.y,a.z+b.z};}
static V3 mul(V3 a,float s){return(V3){a.x*s,a.y*s,a.z*s};}static float dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static V3 crs(V3 a,V3 b){return(V3){a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}static float len(V3 a){return sqrtf(dot(a,a));}
static V3 closest(V3 p,V3 a,V3 b,V3 c){V3 ab=sub(b,a),ac=sub(c,a),ap=sub(p,a);float d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;V3 bp=sub(p,b);float d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;float vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));V3 cp=sub(p,c);float d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;float vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));float va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0)return add(b,mul(sub(c,b),(d4-d3)/((d4-d3)+(d5-d6))));float dn=1/(va+vb+vc);return add(a,add(mul(ab,vb*dn),mul(ac,vc*dn)));}
#define H .01f
#define BAND 5
int NX,NY,NZ;V3 O0;float*G;
static float sd(V3 p){float x=(p.x-O0.x)/H,y=(p.y-O0.y)/H,z=(p.z-O0.z)/H;int i=floorf(x),j=floorf(y),k=floorf(z);if(i<0||j<0||k<0||i>=NX-1||j>=NY-1||k>=NZ-1)return .05f;x-=i;y-=j;z-=k;
#define A(a,b,c) G[((size_t)(k+c)*NY+(j+b))*NX+i+a]
return (1-z)*((1-y)*((1-x)*A(0,0,0)+x*A(1,0,0))+y*((1-x)*A(0,1,0)+x*A(1,1,0)))+z*((1-y)*((1-x)*A(0,0,1)+x*A(1,0,1))+y*((1-x)*A(0,1,1)+x*A(1,1,1)));}
int main(int c,char**v){FILE*f=fopen(v[1],"rb");int h[7];float g[2];int steps;fread(h,4,7,f);fread(g,4,2,f);fread(&steps,4,1,f);int n=h[0];
V3*x=malloc(n*12),*x0=malloc(n*12),*p=malloc(n*12),*vel=calloc(n,12);float*pin=malloc(4*n);int ne=h[1]+h[2]+h[3]+h[4];int r0=h[1]+h[2]+h[3];h[4]=h[5];h[5]=h[6];int(*e)[2]=malloc(8*ne);V3*tv=malloc(12*h[4]);int(*tt)[3]=malloc(12*h[5]);
fread(x,12,n,f);fread(pin,4,n,f);fread(e,8,ne,f);fread(tv,12,h[4],f);fread(tt,12,h[5],f);V3*tg=malloc(n*12);fread(tg,12,n,f);fclose(f);memcpy(x0,x,12*n);
// body distance grid: nearest triangle within a band, sign by its normal
O0=(V3){-.8,-.35,-.05};NX=160;NY=70;NZ=175;size_t N=(size_t)NX*NY*NZ;G=malloc(4*N);F(i,(int)N)G[i]=.05f;float*gd=malloc(4*N);F(i,(int)N)gd[i]=1;
F(t,h[5]){V3 a=tv[tt[t][0]],b=tv[tt[t][1]],d=tv[tt[t][2]];V3 nn=crs(sub(b,a),sub(d,a));float l=len(nn);if(l<1e-12)continue;nn=mul(nn,1/l);
 int lo[3],hi[3];float mn[3]={fminf(a.x,fminf(b.x,d.x))-O0.x,fminf(a.y,fminf(b.y,d.y))-O0.y,fminf(a.z,fminf(b.z,d.z))-O0.z},mx[3]={fmaxf(a.x,fmaxf(b.x,d.x))-O0.x,fmaxf(a.y,fmaxf(b.y,d.y))-O0.y,fmaxf(a.z,fmaxf(b.z,d.z))-O0.z};int D[3]={NX,NY,NZ};F(q,3){lo[q]=mn[q]/H-BAND;hi[q]=mx[q]/H+BAND+1;if(lo[q]<0)lo[q]=0;if(hi[q]>D[q]-1)hi[q]=D[q]-1;}
 for(int k=lo[2];k<=hi[2];k++)for(int j=lo[1];j<=hi[1];j++)for(int i=lo[0];i<=hi[0];i++){V3 q={O0.x+i*H,O0.y+j*H,O0.z+k*H};V3 cl=closest(q,a,b,d);V3 w=sub(q,cl);float dd=len(w);size_t id=((size_t)k*NY+j)*NX+i;if(dd<gd[id]-1e-5f||(dd<gd[id]+1e-5f&&fabsf(dot(w,nn))>fabsf(G[id]))){gd[id]=dd;float s=dot(w,nn)<0?-1:1;G[id]=s*dd;}}}
// colour the springs so they can be solved in parallel
int nc=0;int*col=malloc(4*ne);{unsigned long long*m=calloc(n,8);F(i,ne){unsigned long long u=m[e[i][0]]|m[e[i][1]];int k=__builtin_ctzll(~u);col[i]=k;m[e[i][0]]|=1ull<<k;m[e[i][1]]|=1ull<<k;if(k+1>nc)nc=k+1;}}
int*st=calloc(nc+1,4),*ord=malloc(4*ne);F(i,ne)st[col[i]+1]++;F(i,nc)st[i+1]+=st[i];{int*q=malloc(4*nc);memcpy(q,st,4*nc);F(i,ne)ord[q[col[i]]++]=i;}
float*L=malloc(4*ne),*L1=malloc(4*ne);F(i,ne)L1[i]=len(sub(x0[e[i][0]],x0[e[i][1]]));
float el=0;F(i,h[1])el+=L1[i];el/=h[1];float SR=fminf(.0065f,el*.75f);printf("n %d edge %.4f self %.4f colours %d\n",n,el,SR,nc);
float dt=1/60.f;int SUB=8;int hs=1<<18;int*hd=malloc(4*hs),*nx=malloc(4*n);
#define HK(a,b,d) (((unsigned)(a)*73856093u^(unsigned)(b)*19349663u^(unsigned)(d)*83492791u)&(hs-1))
F(s,steps){float gr=1+(g[0]-1)*fminf(1,s/(steps*.4f));F(i,ne)L[i]=L1[i]*gr;float sdt=dt/SUB;float aa=fminf(1,s/(steps*.45f));aa=aa*aa*(3-2*aa);
 F(ss,SUB){
 #pragma omp parallel for
 F(i,n){p[i]=x[i];float w=1-pin[i];vel[i].z-=5.f*sdt;float dmp=.994f;vel[i]=mul(vel[i],dmp);float l=len(vel[i]);if(l>2.5f)vel[i]=mul(vel[i],2.5f/l);x[i]=add(x[i],mul(vel[i],sdt*(w>.02f)));}
 F(it,3)F(k,nc){
 #pragma omp parallel for
 for(int q=st[k];q<st[k+1];q++){int i=ord[q],a=e[i][0],b=e[i][1];float wa=1-pin[a],wb=1-pin[b];if(wa+wb<.02f)continue;V3 d=sub(x[b],x[a]);float l=len(d);if(l<1e-7f)continue;float C=l-L[i];if(i>=r0&&C<0)continue;float kk=i<h[1]?(C>0?1:.75f):i<h[1]+h[2]?(C>0?.35f:.18f):i>=r0?1:(C<0?g[1]:g[1]*.4f);V3 m=mul(d,kk*C/l/(wa+wb));x[a]=add(x[a],mul(m,wa));x[b]=sub(x[b],mul(m,wb));}}
 if(ss%4==3){ // self collision
  memset(hd,-1,4*hs);float cs=SR;F(i,n){unsigned k=HK((int)floorf(x[i].x/cs),(int)floorf(x[i].y/cs),(int)floorf(x[i].z/cs));nx[i]=hd[k];hd[k]=i;}
  F(i,n){int a=floorf(x[i].x/cs),b=floorf(x[i].y/cs),d=floorf(x[i].z/cs);for(int u=-1;u<2;u++)for(int q=-1;q<2;q++)for(int r=-1;r<2;r++)for(int j=hd[HK(a+u,b+q,d+r)];j>=0;j=nx[j]){if(j<=i)continue;V3 w=sub(x[j],x[i]);float l=len(w);if(l>=SR||l<1e-7f)continue;if(len(sub(x0[j],x0[i]))<SR*1.7f)continue;float wa=1-pin[i],wb=1-pin[j];if(wa+wb<.02f)continue;V3 m=mul(w,.5f*(SR-l)/l/(wa+wb));x[i]=sub(x[i],mul(m,wa));x[j]=add(x[j],mul(m,wb));}}}
 #pragma omp parallel for
 F(i,n){float w=1-pin[i];if(w<.02f){x[i]=add(x0[i],mul(sub(tg[i],x0[i]),aa));vel[i]=(V3){0,0,0};continue;}float d=sd(x[i]);const float T=.011f;if(d<T){float q=.004f;V3 a=x[i];V3 gg={sd((V3){a.x+q,a.y,a.z})-sd((V3){a.x-q,a.y,a.z}),sd((V3){a.x,a.y+q,a.z})-sd((V3){a.x,a.y-q,a.z}),sd((V3){a.x,a.y,a.z+q})-sd((V3){a.x,a.y,a.z-q})};float l=len(gg);if(l>1e-6f){gg=mul(gg,1/l);float mv=fminf(T-d,.004f);x[i]=add(x[i],mul(gg,mv));V3 t=sub(x[i],p[i]);t=sub(t,mul(gg,dot(t,gg)));x[i]=sub(x[i],mul(t,.6f));}}
  if(pin[i]>.02f)x[i]=add(x[i],mul(sub(add(x0[i],mul(sub(tg[i],x0[i]),aa)),x[i]),pin[i]*pin[i]*.5f));
  vel[i]=mul(sub(x[i],p[i]),1/sdt);}
 }
 if(s>steps*.75)F(i,n)vel[i]=mul(vel[i],.93f);
 if(s%100==99){float m=0;F(i,n)m+=len(vel[i]);printf("step %d v %.4f\n",s,m/n);fflush(stdout);}}
f=fopen(v[2],"wb");fwrite(x,12,n,f);fclose(f);return 0;}
