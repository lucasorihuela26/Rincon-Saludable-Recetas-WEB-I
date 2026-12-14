import fs from 'node:fs';
import assert from 'node:assert/strict';
const css=fs.readFileSync(new URL('../frontend/src/styles.css',import.meta.url),'utf8');
const color=name=>css.match(new RegExp('--'+name+':\\s*(#[0-9a-f]{6})','i'))[1];
const luminancia=hex=>{const c=hex.slice(1).match(/../g).map(h=>parseInt(h,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const contraste=(a,b)=>{const x=luminancia(a),y=luminancia(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const casos=[['Placeholder',color('placeholder'),'#ffffff',4.5],['Borde input',color('borde-control'),'#ffffff',3],['Borde sobre papel',color('borde-control'),color('papel'),3],['Borde sobre fondo',color('borde-control'),color('fondo'),3],['Foco sobre papel',color('foco'),color('papel'),3],['Foco sobre fondo',color('foco'),color('fondo'),3]];
for(const [nombre,a,b,minimo]of casos){const valor=contraste(a,b);assert.ok(valor>=minimo,`${nombre}: ${valor} < ${minimo}`);console.log(`${nombre}: ${valor.toFixed(2)}:1 (minimo ${minimo}:1)`);}
console.log('Contrastes de controles verificados.');
