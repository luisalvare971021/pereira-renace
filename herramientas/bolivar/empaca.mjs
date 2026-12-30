// Empaca la malla recorriéndola por aristas: banderas en bits, referencias en medios bytes, posiciones por paralelogramo, normales octaédricas y oclusión de 5 bits
import fs from 'node:fs';import zlib from 'node:zlib';
const j=JSON.parse(fs.readFileSync('corta.json')),P=j.P,At=j.At,I=j.I,nv=P.length/3,nt=I.length/3,q=.0014,min=[1e9,1e9,1e9];for(let i=0;i<P.length;i++)min[i%3]=Math.min(min[i%3],P[i]);for(let k=0;k<3;k++)min[k]=Math.floor(min[k]*100)/100;
const Q=P.map((v,i)=>Math.round((v-min[i%3])/q));
const oct=(x,y,z)=>{const s=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let a=x/s,b=y/s;if(z<0){const c=(1-Math.abs(b))*(a>=0?1:-1),d=(1-Math.abs(a))*(b>=0?1:-1);a=c;b=d}return[Math.round((a*.5+.5)*254),Math.round((b*.5+.5)*254)]};
const ar=new Map(),k=(a,b)=>a*nv+b;for(let t=0;t<nt;t++)for(let e=0;e<3;e++)ar.set(k(I[t*3+e],I[t*3+(e+1)%3]),t);
const hecho=new Uint8Array(nt),id=new Int32Array(nv).fill(-1),orden=[],F=[],M=[],R=[],N8=[],Os=[];let expl=0,semillas=0;
const nib=v=>{if(v<14)M.push(v);else if(v<14+128){M.push(14);v-=14;M.push(v&15,v>>4)}else{expl++;M.push(15);v-=142;do{M.push(v&7|(v>7?8:0));v>>=3}while(v)}};
const corto=v=>{v=v<0?-v*2-1:v*2;while(v>127){R.push(v&127|128);v>>>=7}R.push(v)};
const nuevoV=(v,pred)=>{id[v]=orden.length;orden.push(v);for(let i=0;i<3;i++)corto(Q[v*3+i]-pred[i]);N8.push(...oct(At[v*4],At[v*4+1],At[v*4+2]));Os.push(Math.max(0,Math.min(31,Math.round(At[v*4+3]*31))))};
const pila=[],p3=v=>[Q[v*3],Q[v*3+1],Q[v*3+2]];
for(let s=0;s<nt;s++){if(hecho[s])continue;semillas++;const tri=[I[s*3],I[s*3+1],I[s*3+2]];let ant=orden.length?p3(orden[orden.length-1]):[0,0,0];for(const v of tri){if(id[v]<0){F.push(1);nuevoV(v,ant)}else{F.push(0);nib(orden.length-1-id[v])}ant=p3(v)}hecho[s]=1;for(let e=2;e>=0;e--)pila.push([tri[e],tri[(e+1)%3],tri[(e+2)%3]]);
 while(pila.length){const[a,b,c]=pila.pop(),t=ar.get(k(b,a));if(t===undefined||hecho[t]){F.push(0);continue}F.push(1);hecho[t]=1;const v=[I[t*3],I[t*3+1],I[t*3+2]].find(x=>x!==a&&x!==b);
  if(id[v]<0){F.push(1);const A=p3(a),B=p3(b),C=p3(c);nuevoV(v,A.map((x,i)=>x+B[i]-C[i]))}else{F.push(0);let f=-1;for(let z=0;z<142&&z<pila.length;z++){const p=pila[pila.length-1-z];if(p[0]===v||p[1]===v){f=z*2+(p[0]===v?0:1);break}}if(f>=0&&f<142)nib(f);else nib(142+orden.length-1-id[v])}
  pila.push([v,b,a],[a,v,b])}}
const B1=Buffer.alloc(Math.ceil(F.length/8));F.forEach((b,i)=>{if(b)B1[i>>3]|=1<<(i&7)});const B2=Buffer.alloc(Math.ceil(M.length/2));M.forEach((b,i)=>{B2[i>>1]|=b<<(i&1)*4});const O8=[];for(let i=0;i<Os.length;i+=3){const w=Os[i]|(Os[i+1]||0)<<5|(Os[i+2]||0)<<10;O8.push(w&255,w>>8)}
const cab=Buffer.alloc(16);[nv,nt,B1.length,B2.length].forEach((v,i)=>cab.writeUInt32LE(v,i*4));const B=Buffer.concat([cab,B1,B2,Buffer.from(N8),Buffer.from(O8),Buffer.from(R)]);
console.log('vert',nv,'tri',nt,'semillas',semillas,'bits',B1.length,'medios',B2.length,'pos',R.length,'explicitas',expl,'total',B.length,'base64',Math.ceil(B.length*4/3),'gzip',zlib.gzipSync(B).length);
fs.writeFileSync('bronce.bin',B);fs.writeFileSync('bronce.meta.json',JSON.stringify({min,q}));
