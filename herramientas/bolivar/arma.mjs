// une plantilla, paños y malla en js/bolivar.js y comprueba la ida y vuelta
import fs from 'node:fs';import vm from 'node:vm';import {PANOS} from './velas.mjs';
const m=JSON.parse(fs.readFileSync('bronce.meta.json')),B=fs.readFileSync('bronce.bin'),n=v=>String(+v.toFixed(2)).replace(/^(-?)0\./,'$1.');
const panos=PANOS.map(q=>'    { a: ['+q.a.map(p=>'['+p.map(n).join(', ')+']').join(', ')+'],\n      b: ['+q.b.map(p=>'['+p.map(n).join(', ')+']').join(', ')+'],\n      panza: '+n(q.panza)+', n: '+q.n+', onda: '+n(q.onda)+' }').join(',\n');
const s=fs.readFileSync('plantilla.js','utf8').replace('/*MIN*/',m.min.join(', ')).replace('/*PASO*/',String(m.q).replace(/^0/,'')).replace('/*PANOS*/',panos).replace('/*DATOS*/',B.toString('base64'));
const sal=process.argv[2];fs.writeFileSync(sal,s);
const x=vm.createContext({atob:t=>Buffer.from(t,'base64').toString('latin1')});vm.runInContext(s+';globalThis.B=BolivarDesnudo',x);let t=performance.now();const r=x.B.malla();t=performance.now()-t;
const j=JSON.parse(fs.readFileSync('corta.json')),K=v=>v.map(q=>Math.round(q*100)).join();const A=new Set();for(let i=0;i<j.I.length;i+=3)A.add([0,1,2].map(e=>K(j.P.slice(j.I[i+e]*3,j.I[i+e]*3+3))).sort().join('|'));let mal=0;for(let i=0;i<r.I.length;i+=3){if(!A.has([0,1,2].map(e=>K([...r.P.slice(r.I[i+e]*3,r.I[i+e]*3+3)])).sort().join('|')))mal++}
console.log('bytes js',s.length,'ms',t.toFixed(1),'vert',r.P.length/3,'tri',r.I.length/3,'triángulos distintos (redondeo)',mal);
