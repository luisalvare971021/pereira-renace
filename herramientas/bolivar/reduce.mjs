import fs from 'node:fs';import {simplifica,limpia} from './motor.mjs';
const meta=+process.argv[2],b=fs.readFileSync('fina.bin'),ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),[nv,ni]=new Uint32Array(ab,0,2);let t=Date.now();
let o=8;const P=new Float32Array(ab,o,nv*3);o+=nv*12;const At=new Float32Array(ab,o,nv*4);o+=nv*16;const I=new Uint32Array(ab,o,ni);
const d=(x,y,z,c)=>Math.hypot(x-c[0],y-c[1],z-c[2]);
const peso=(P,v)=>{const x=P[v*3],y=P[v*3+1],z=P[v*3+2];let w=1;if(d(x,y,z,[3.2,7.05,-.05])<.36)w=5;else if(d(x,y,z,[2.72,6.2,-.76])<.24||d(x,y,z,[4.5,7.06,.62])<.26)w=4;else if(x>3.55&&y<6.35&&y>5.4)w=2.5;else if(x<-1.0&&y>4.5&&z<.4&&z>-.4||x>4.6&&y>7)w=.55;return w};
const L=limpia({P,I,At});console.log('limpia',L.I.length/3,L.P.length/3);const r=simplifica(L,meta,{peso,atr:[4e-4,4e-4,4e-4,1e-4]});console.log('reducida',r.I.length/3,'vert',r.P.length/3,Date.now()-t);
fs.writeFileSync('corta.json',JSON.stringify({P:[...r.P].map(v=>+v.toFixed(5)),At:[...r.At].map(v=>+v.toFixed(4)),I:Array.from({length:r.I.length/3},(_,t)=>[r.I[t*3],r.I[t*3+2],r.I[t*3+1]]).flat()}));
