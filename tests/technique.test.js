// silhouettes de synthèse : on connaît les angles, on vérifie que l'analyse les retrouve
const fs=require('fs'),assert=require('assert');global.window={};eval(fs.readFileSync(__dirname+'/../technique.js','utf8'));const T=window.Technique;
const rad=d=>d*Math.PI/180;let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647-.5;
const add=(p,d,l)=>[p[0]+Math.sin(rad(d))*l,p[1]-Math.cos(rad(d))*l,.9]; // d : direction depuis la verticale
function img(j){ // j: tronc, genou, coude, bras (angle hanche-épaule-coude), tibia
 const P=Array.from({length:33},()=>[0,0,.9]);const ch=[300,560,.9],ge=add(ch,j.tibia||0,110),ha=add(ge,(j.tibia||0)-(180-j.genou),110),ep=add(ha,j.tronc,130);
 const co=add(ep,j.tronc+180-j.bras,75),po=add(co,j.tronc+180-j.bras-(180-j.coude),70);
 const set=(k,p)=>{P[k]=p.map((v,i)=>i<2?v+rnd()*(j.bruit??3):v);P[k+1]=P[k].map((v,i)=>i<2?v+rnd()*8:v)};set(11,ep);set(13,co);set(15,po);set(23,ha);set(25,ge);set(27,ch);set(29,[285,570-(j.talon||0),.9]);set(31,[330,572,.9]);return P}
const mk=(n,f,per=3)=>{const o=[];for(let i=0;i<(n*per+1.5)*12;i++){const t=i/12,u=t<.75||t>n*per+.75?0:(1-Math.cos(2*Math.PI*(t-.75)/per))/2;o.push({t,h:640,p:img(f(u))})}return o};
const go=(id,n,f,per)=>{const r=T.analyse(mk(n,f,per),id);if(r.erreur)return r.erreur;return{n:r.reps.length,ok:r.reps.filter(x=>x.ok).length,ko:[...new Set(r.reps.flatMap(x=>x.ck.map((c,i)=>c.ok?0:T.EXOS[id].ck[i].nom)).filter(Boolean))].join()}};
const B={genou:176,coude:170,bras:10,tronc:3};
const eq=(a,n,ok,ko)=>{assert.deepEqual(a,{n,ok,ko},JSON.stringify(a));console.log('ok',JSON.stringify(a))};
eq(go('squat',5,u=>({...B,genou:176-86*u,tibia:25*u,tronc:3+35*u})),5,5,'');
eq(go('squat',4,u=>({...B,genou:176-55*u,tibia:20*u,tronc:3+25*u})),4,0,'Profondeur');
eq(go('squat',4,u=>({...B,genou:176-86*u,tibia:25*u,tronc:3+35*u,talon:25*u})),4,0,'Talons au sol');
eq(go('squat',4,u=>({...B,genou:176-86*u,tibia:25*u,tronc:3+35*u}),1.3),4,0,'Mouvement contrôlé');
eq(go('fente',3,u=>({...B,genou:176-86*u,tronc:3+42*u})),3,0,'Buste droit');
eq(go('terre',3,u=>({...B,genou:176-25*u,tronc:3+65*u})),3,3,'');
eq(go('biceps',6,u=>({...B,coude:170-125*u})),6,6,'');
eq(go('biceps',4,u=>({...B,coude:170-125*u,bras:10+45*u})),4,0,'Coudes fixes');
eq(go('tirage',4,u=>({...B,coude:165-95*u,bras:60-60*u,tronc:5-0*u})),4,4,'');
eq(go('tirage',4,u=>({...B,coude:165-95*u,bras:60-60*u,tronc:3+25*u})),4,0,'Buste stable');
eq(go('epaules',4,u=>({...B,coude:60+110*u,bras:60+110*u})),4,4,'');
eq(go('epaules',4,u=>({...B,coude:60+80*u,bras:60+100*u})),4,0,'Bras tendus en haut');
console.log(go('squat',0,u=>B));console.log(T.analyse([{t:0,p:null}],'squat').erreur);

// note, vitesse et trajectoire
{const f=u=>({...B,genou:176-86*u,tibia:25*u,tronc:3+35*u}),r=T.analyse(mk(5,f),'squat');assert.equal(r.note,100);assert(Math.abs(r.perte)<10,'vitesse stable '+r.perte);assert(r.reps.every(x=>x.trace.length>10));
const m=T.analyse(mk(4,u=>({...f(u),genou:176-61*u})),'squat');assert(m.note<100&&m.note>70,'note partielle '+m.note);
// répétitions de plus en plus lentes : durées 2,4 à 4 s
const o=[];let t0=.75;for(const per of[2.4,2.4,3,3.5,4]){for(let k=0;k<per*12;k++)o.push([t0+k/12,(1-Math.cos(2*Math.PI*k/12/per))/2]);t0+=per}for(let k=0;k<9;k++)o.push([t0+k/12,0]);
const z=T.analyse(o.map(([t,u])=>({t,h:640,p:img(f(u))})),'squat');assert.equal(z.reps.length,5);assert(z.perte>32&&z.perte<48,'attendu 40, obtenu '+z.perte);console.log('ok note',m.note,'perte stable',r.perte,'perte 40 % ->',z.perte)}

// comptage en direct : images reçues une par une
{const vif=(id,n,f,per=3,o={})=>{const K=T.compteur(id);let reps=[],courts=0;mk(n,f,per).forEach((x,i)=>{if(o.trou&&i>50&&i<50+o.trou)x.p=null;const q=o.tourne&&x.p?x.p.map(p=>[600-p[1],p[0],p[2]]):x.p,r=K.pousser(q,x.t);if(r.rep)reps.push(r.rep);if(r.court)courts++});return{n:reps.length,ok:reps.filter(r=>r.ok).length,courts,cue:reps.find(r=>r.cue)?.cue}};
const v=(a,b)=>{for(const k in b)assert.equal(a[k],b[k],k+' '+JSON.stringify(a));console.log('ok direct',JSON.stringify(a))};
const sq=u=>({...B,genou:176-86*u,tibia:25*u,tronc:3+35*u});
v(vif('squat',5,sq),{n:5,ok:5,courts:0});v(vif('squat',5,sq,3,{trou:4}),{n:5});
v(vif('squat',4,u=>({...sq(u),genou:176-45*u})),{n:0,courts:4});v(vif('squat',4,u=>({...sq(u),genou:176-64*u})),{n:4,ok:0});
v(vif('squat',0,u=>B),{n:0,courts:0});v(vif('biceps',6,u=>({...B,coude:170-125*u})),{n:6,ok:6});
v(vif('epaules',4,u=>({...B,coude:60+110*u,bras:60+110*u})),{n:4,ok:4});v(vif('tirage',4,u=>({...B,coude:165-95*u,bras:60-60*u})),{n:4,ok:4});
v(vif('pompes',5,u=>({...B,coude:172-90*u,bras:75-45*u,tronc:3}),3,{tourne:1}),{n:5,ok:5});
v(vif('pompes',3,u=>({...B,genou:140,coude:172-90*u,bras:75-45*u,tronc:10}),3,{tourne:1}),{n:3,ok:0});
v(vif('pompes',3,u=>({...B,coude:172-90*u,bras:75-45*u,tronc:3})),{n:0}); // debout : ne compte pas
v(vif('jack',6,u=>({...B,bras:15+140*u}),1.2),{n:6});v(vif('terre',3,u=>({...B,genou:176-25*u,tronc:3+65*u})),{n:3,ok:3});}
