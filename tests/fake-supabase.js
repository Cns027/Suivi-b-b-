// Faux client Supabase en mémoire pour les tests visuels.
(function(){
const H=3600e3,now=Date.now(),day=o=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+o);return d.getTime()};
const me='u1',her='u2';const db={family:[{id:1,code:'3FA9C21B',settings:{name:'Eli',interval:3,tz:'Europe/Brussels',reminders:[{id:'vitd',name:'Vitamine D',time:'09:00'}]},profile:{sex:'M',dueDate:'2026-12-05',birthDate:'2026-11-29',birthTime:'14:32',weight:'3250',length:'49.5',head:'34',blood:'O+'}}],members:[{user_id:me,initial:'P',joined_at:'2026-11-29T10:00:00Z',last_seen:new Date().toISOString()},{user_id:her,initial:'M',joined_at:'2026-11-30T10:00:00Z',last_seen:new Date(Date.now()-3*864e5).toISOString()}],events:[],push_subs:[],appointments:[],questions:[{id:'q1',text:'Combien de ml à 1 mois ?',done:false}],milestones:[{id:'m1',on_date:'2026-12-01',title:'Premier bain',note:null}],growth:[{id:'g1',measured_on:'2026-11-28',weight_g:3080,length_cm:null,head_cm:null,place:'Maternité'},{id:'g2',measured_on:'2026-12-01',weight_g:3190,length_cm:50.5,head_cm:34.5,place:'Sage-femme'}],vaccines:[{id:'v1',given_on:'2026-11-26',name:'Hépatite B',dose:'1re dose',place:'Maternité',lot:null,note:null}]};
let n=0;const id=()=>'e'+(++n);const iso=t=>new Date(t).toISOString();
for(let o=-6;o<=0;o++){const b=day(o);
 for(let i=0;i<7;i++){const t=b+(1+i*3.2)*H;if(t<now)db.events.push({id:id(),type:'bib',t:iso(t),ml:60+((o+i)%4)*15+o*-2,created_by:i%2?me:her});}
 for(let i=0;i<6;i++){const t=b+(2+i*3.5)*H;if(t<now)db.events.push({id:id(),type:'cou',t:iso(t),kind:['pipi','both','pipi','caca','pipi','both'][i],created_by:i%2?her:me});}
 [[0,5.5],[7,2],[11,1.5],[15,2.5],[20,4]].forEach(([s,d])=>{const t=b+s*H,te=t+d*H;if(te<now)db.events.push({id:id(),type:'slp',t:iso(t),t_end:iso(te),created_by:me});});
 if(o===-3){db.events.push({id:id(),type:'tmp',t:iso(b+10*H),c:37.4,created_by:her},{id:id(),type:'tmp',t:iso(b+18*H),c:38.2,created_by:me});}
 if(o<0)db.events.push({id:id(),type:'vit',t:iso(b+9.2*H),name:'Vitamine D',rid:'vitd',created_by:her});
}
db.appointments.push({id:'a1',at:iso(day(1)+10.5*H),kind:'pediatre',title:'Dr Dupont',place:'Cabinet, Uccle'},{id:'a2',at:iso(day(6)+14*H),kind:'osteo',title:null,place:null},{id:'a3',at:iso(day(6)+16*H),kind:'one',title:'Pesée',place:'Consultation ONE'},{id:'a4',at:iso(day(-5)+9*H),kind:'vaccin',title:'8 semaines'});
db.events.push({id:id(),type:'slp',t:iso(now-0.8*H),t_end:null,created_by:her});
db.babies=[{id:'b1',name:'Eli',sort:0,created_at:'2026-11-29',profile:db.family[0].profile,settings:{interval:3,reminders:db.family[0].settings.reminders}}];
for(const t of ['events','appointments','questions','milestones','growth','vaccines'])db[t].forEach(r=>r.baby_id='b1');
db.consents=window.__noconsent?[]:[{user_id:me,policy_version:'2026-12-06',accepted_at:'2026-12-06T10:00:00Z',source:'inscription'}];window.__db=db;const FAM=db.family;if(window.__nofam)db.family=[];window.__rpc=[];
function q(table){let rows=db[table].slice(),op='select',payload=null,single=false;const f=[];
 const api={select(){return api},gte(c,v){f.push(r=>r[c]>=v);return api},lt(c,v){f.push(r=>r[c]<v);return api},eq(c,v){f.push(r=>r[c]==v);return api},in(c,v){f.push(r=>v.includes(r[c]));return api},order(){return api},range(a,b){f.push(()=>true);api._r=[a,b];return api},
 maybeSingle(){single=true;return api},single(){single=true;return api},insert(p){op='insert';payload=p;return api},update(p){op='update';payload=p;return api},delete(){op='delete';return api},upsert(p){op='insert';payload=p;return api},
 then(res,rej){let data=null,error=null;const m=r=>f.every(fn=>fn(r));
  if(op==='select'){data=db[table].filter(m).sort((a,b)=>(a.t||a.at||a.given_on||a.measured_on)<(b.t||b.at||b.given_on||b.measured_on)?-1:1);if(api._r)data=data.slice(api._r[0],api._r[1]+1);if(single)data=data[0]||null}
  if(op==="insert"){const out=[];(Array.isArray(payload)?payload:[payload]).forEach(p=>{const r={id:id(),created_by:me,...p};if(table!=='babies'&&'baby_id' in (db.events[0]||{baby_id:1})&&!r.baby_id&&db.babies)r.baby_id=db.babies[0].id;db[table].push(r);out.push(r)});data=single?out[0]:out}
  if(op==='update'){db[table].filter(m).forEach(r=>Object.assign(r,payload))}
  if(op==='delete'){db[table]=db[table].filter(r=>!m(r))}
  return Promise.resolve({data,error}).then(res,rej)}};return api}
window.supabase={createClient(){return{
 auth:{getSession:async()=>({data:{session:window.__nosession?null:{user:{id:me,email:'papa@example.com'},access_token:'x'}}}),onAuthStateChange(){},signOut:async()=>{}},
 from:q,rpc:async(n,a)=>{window.__rpc.push([n,a]);if(n==='create_family'){db.family=FAM;return{data:'ABC'}}if(n==='new_family_code'){return{data:'NOUVEAU123'}}if(n==='remove_member'){db.members=db.members.filter(m=>m.user_id!==a.p_user);return{data:true}}return{data:true}},channel(){const c={on(){return c},subscribe(){return c}};return c}}}};
})();
