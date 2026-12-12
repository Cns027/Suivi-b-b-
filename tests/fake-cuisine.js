// Faux client Supabase en mémoire pour tester « Courses & repas » (aucune donnée réelle).
(function(){
const me='u1',ymd=o=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+o);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
let n=0;const id=()=>'x'+(++n);
const it=(name,key,rayon,o)=>({id:id(),family_id:1,key,name,rayon,qty:null,home:false,list:false,cart:false,...o});
const db={family:window.__nofam?[]:[{id:1,name:'Famille Martin',kind:'famille'},{id:5,name:'Les Lapins',kind:'creche'}],
 cuisine_items:window.__vide?[]:[it('Pâtes','pate','epicerie',{home:true}),it('Œufs','oeuf','frais',{home:true}),it('Oignon','oignon','fruits',{home:true}),it('Lait','lait','frais',{home:true}),it('Pommes de terre','pomme de terre','fruits',{home:true}),it('Fromage râpé','fromage rape','frais',{home:true}),it('Langes','lange','bebe',{list:true,qty:'taille 2'}),it('Bananes','banane','fruits',{list:true})],
 cuisine_meals:window.__vide?[]:[{family_id:1,day:ymd(0),slot:'souper',title:'Spaghetti bolognaise',recipe:'i:bolo',ingredients:['Spaghetti','Haché','Coulis de tomates','Oignon','Carottes','Ail','Fromage râpé'],done:false},{family_id:1,day:ymd(1),slot:'diner',title:'Omelette aux champignons',recipe:'i:omelette',ingredients:['Œufs','Champignons','Fromage râpé','Salade'],done:false},{family_id:1,day:ymd(-1),slot:'souper',title:'Hachis parmentier',recipe:'i:hachis',ingredients:['Haché','Pommes de terre','Oignon','Lait','Fromage râpé'],done:true}],
 cuisine_recipes:[],cuisine_trips:window.__vide?[]:[{id:id(),family_id:1,done_at:new Date(Date.now()-2*864e5).toISOString(),store:'Colruyt',total:84.3,items:['Lait','Pâtes','Œufs']}]};
window.__db=db;window.__ops=[];
function q(t){const f=[];let op='select',payload=null,single=false;
 const api={select(){return api},eq(c,v){f.push(r=>r[c]==v);return api},gte(c,v){f.push(r=>r[c]>=v);return api},order(){return api},limit(){return api},single(){single=true;return api},
  insert(p){op='insert';payload=p;return api},update(p){op='update';payload=p;return api},delete(){op='delete';return api},upsert(p,o){op='upsert';payload=p;api.oc=o.onConflict.split(',');return api},
  then(res,rej){let data=null;const m=r=>f.every(x=>x(r));window.__ops.push([t,op,payload]);
   if(window.__fail)return Promise.reject(new TypeError('Failed to fetch')).then(res,rej);
   if(op==='select')data=db[t].filter(m).filter(r=>t==='family'||r.family_id===1||r.family_id==null);
   if(op==='insert'){const r={id:id(),...payload};db[t].push(r);data=single?r:[r]}
   if(op==='update')db[t].filter(m).forEach(r=>Object.assign(r,payload));
   if(op==='delete')db[t]=db[t].filter(r=>!m(r));
   if(op==='upsert'){const ex=db[t].find(r=>api.oc.every(k=>r[k]===payload[k]));if(ex)Object.assign(ex,payload);else db[t].push({...payload})}
   return Promise.resolve({data,error:null}).then(res,rej)}};return api}
window.supabase={createClient(){return{auth:{getSession:async()=>({data:{session:window.__nosession?null:{user:{id:me}}}}),onAuthStateChange(){},signInWithPassword:async()=>({error:{message:'Invalid login credentials'}}),signOut:async()=>{}},
 from:q,rpc:()=>Promise.resolve({data:null}),channel(){const c={on(){return c},subscribe(){return c}};return c},removeChannel(){}}}};
})();
