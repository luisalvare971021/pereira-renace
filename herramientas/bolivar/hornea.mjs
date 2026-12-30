import fs from 'node:fs';import {malla,oclusion,simplifica} from './motor.mjs';
const h=+process.argv[2],meta=+process.argv[3];let t=Date.now();
const m=await malla(new URL('./bolivar.mjs',import.meta.url).href,'grupos',h,[-2.9,3.6,-1.5],[6.2,8.6,1.5],7);console.log('fina',m.I.length/3,Date.now()-t);t=Date.now();
oclusion(m,.045,40,1.3);console.log('ao',Date.now()-t);t=Date.now();
const nv=m.P.length/3;m.At=new Float32Array(nv*4);for(let i=0;i<nv;i++){for(let q=0;q<3;q++)m.At[i*4+q]=m.N[i*3+q];m.At[i*4+3]=m.A[i]}
fs.writeFileSync('fina.bin',Buffer.concat([Buffer.from(new Uint32Array([nv,m.I.length]).buffer),Buffer.from(m.P.buffer),Buffer.from(m.At.buffer),Buffer.from(m.I.buffer)]));
console.log('guardada',Date.now()-t);
