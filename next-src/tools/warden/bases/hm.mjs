import {readFileSync,writeFileSync} from 'fs';
let s=readFileSync('/tmp/main/next-src/src/explore/land.js','utf8').replace(/^import .*$/gm,'const SCARS=[];const scarAt=()=>0;');writeFileSync('/tmp/land.mjs',s);
const L=await import('/tmp/land.mjs');const N=900,A=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(L.X0+(i+.5)/N*L.SPAN)*L.T,z=(L.X0+(j+.5)/N*L.SPAN)*L.T;A[j*N+i]=L.heightM(x,z)}
writeFileSync('/tmp/hm.bin',Buffer.from(A.buffer));console.log(Math.min(...A.slice(0,9e4)),L.WATER,L.BEACONS.length,Object.keys(L).join());
let w=new Uint8Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=L.X0+(i+.5)/N*L.SPAN,y=L.X0+(j+.5)/N*L.SPAN;w[j*N+i]=(L.forestK(x,y)*120|0)+(L.roadD(x,y)<1?130:0)}writeFileSync('/tmp/wm.bin',Buffer.from(w));
