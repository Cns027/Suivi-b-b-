// Faux client Supabase en mémoire pour les tests visuels.
(function(){
const H=3600e3,now=Date.now(),day=o=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+o);return d.getTime()};
const me='u1',her='u2';const db={family:[{id:1,code:'3FA9C21B',settings:{name:'Eli',interval:3,tz:'Europe/Brussels',reminders:[{id:'vitd',name:'Vitamine D',time:'09:00'}]},profile:{sex:'M',dueDate:'2026-12-05',birthDate:'2026-11-29',birthTime:'14:32',weight:'3250',length:'49.5',head:'34',blood:'O+'}}],members:[{user_id:me,family_id:1,initial:'P',joined_at:'2026-11-29T10:00:00Z',last_seen:new Date().toISOString()},{user_id:her,family_id:1,initial:'M',joined_at:'2026-11-30T10:00:00Z',last_seen:new Date(Date.now()-3*864e5).toISOString()}],events:[],push_subs:[],appointments:[],questions:[{id:'q1',text:'Combien de ml à 1 mois ?',done:false}],milestones:[{id:'m1',on_date:'2026-12-01',title:'Premier bain',note:null}],growth:[{id:'g1',measured_on:'2026-11-28',weight_g:3080,length_cm:null,head_cm:null,place:'Maternité'},{id:'g2',measured_on:'2026-12-01',weight_g:3190,length_cm:50.5,head_cm:34.5,place:'Sage-femme'}],vaccines:[{id:'v1',given_on:'2026-11-26',name:'Hépatite B',dose:'1re dose',place:'Maternité',lot:null,note:null}]};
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
db.events.push({id:id(),type:'bai',t:iso(day(-3)+19.5*H),note:'avec shampoing',created_by:me});
db.babies=[{id:'b1',family_id:1,name:'Eli',sort:0,created_at:'2026-11-29',profile:db.family[0].profile,settings:{interval:3,reminders:db.family[0].settings.reminders}}];
if(window.__ms)db.milestones.push({id:'m2',on_date:'2026-12-08',title:'Chute du cordon',note:null},{id:'m3',on_date:'2026-12-14',title:'Premier sourire',note:'En regardant papa, après le biberon du matin.'},{id:'m4',on_date:'2026-12-18',title:'Première balade au parc',note:'Emmitouflé dans la poussette, il a dormi tout le long.'});
for(const t of ['events','appointments','questions','milestones','growth','vaccines'])db[t].forEach(r=>r.baby_id='b1');
db.consents=window.__noconsent?[]:[{user_id:me,policy_version:'2026-12-06',accepted_at:'2026-12-06T10:00:00Z',source:'inscription'}];window.__db=db;
// Plusieurs familles : __multi='B' (une 2e famille avec Léo) ou 'A' (une 2e famille avec 5 enfants).
const addFam=(fid,code,name,kids,ini)=>{db.family.push({id:fid,code,name,settings:{tz:'Europe/Brussels'},profile:{}});db.members.push({user_id:me,family_id:fid,initial:'P',joined_at:'2026-12-02T10:00:00Z',last_seen:new Date().toISOString()},...ini.map((x,i)=>({user_id:'u'+fid+i,family_id:fid,initial:x,joined_at:'2026-11-0'+(i+1)+'T10:00:00Z',last_seen:new Date().toISOString()})));kids.forEach((k,i)=>db.babies.push({id:'b'+fid+i,family_id:fid,name:k,sort:i,created_at:'2026-11-2'+i,profile:{birthDate:'2025-0'+(i+3)+'-12',sex:i%2?'F':'M'},settings:{interval:3,reminders:[],feeding:'bib'}}))};
if(window.__multi){db.family[0].name='Famille Martin';if(window.__multi==='A')db.babies.push({id:'b1b',family_id:1,name:'Julia',sort:1,created_at:'2026-11-30',profile:{birthDate:'2024-05-02',sex:'F'},settings:{interval:3,reminders:[],feeding:'bib'}});addFam(2,'DUP0NT2026','Famille Dupont',window.__multi==='A'?['Léo','Inès','Tom','Lina','Noé']:['Léo'],['S','A'])}
// Espace crèche : __creche='C' (parent + personnel de la crèche) ou 'seule' (compte du personnel uniquement).
db.menus=[];
if(window.__creche){const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const m=new Date();m.setHours(12,0,0,0);const wd=m.getDay();m.setDate(m.getDate()-((wd+6)%7)+(wd===6?2:wd===0?1:0));
 if(window.__creche==='seule'){db.family=[];db.members=[];db.babies=[];for(const t of ['events','appointments','questions','milestones','growth','vaccines'])db[t]=[]}
 db.family.push({id:5,code:'LAPINS2026',name:'Les Lapins',kind:'creche',settings:{tz:'Europe/Brussels'},profile:{}});
 db.members.push({user_id:me,family_id:5,initial:'P',joined_at:'2026-12-01T10:00:00Z',last_seen:new Date().toISOString()},{user_id:'u51',family_id:5,initial:'S',joined_at:'2026-11-01T10:00:00Z',last_seen:new Date().toISOString()});
 [['Inès',['poisson']],['Noah',['lait']],['Lina',[]],['Tom',[]],['Julia',['oeuf','gluten']]].forEach(([n,a],i)=>db.babies.push({id:'c'+i,family_id:5,name:n,sort:i,created_at:'2026-11-2'+i,profile:{allergens:a,birthDate:'2025-0'+(i+2)+'-10'},settings:{interval:0,reminders:[]}}));
 const wk=[{'collation.fruit':{n:'Pomme et poire',a:[],alt:''},'diner.potage':{n:'Potage carottes',a:['celeri'],alt:'Potage carottes sans céleri'},'diner.plat':{n:'Purée brocolis et cabillaud',a:['poisson','lait'],alt:'Purée brocolis et poulet'},'diner.dessert':{n:'Yaourt nature',a:['lait'],alt:'Compote de pommes'},'gouter.gouter':{n:'Pain et fromage frais',a:['gluten','lait'],alt:''}}];
 for(let i=0;i<5;i++){const d=new Date(m);d.setDate(d.getDate()+i);db.menus.push({family_id:5,day:ymd(d),items:JSON.parse(JSON.stringify(wk[0]))})}
 const p=new Date(m);p.setDate(p.getDate()-7);db.menus.push({family_id:5,day:ymd(p),items:{'diner.plat':{n:'Lasagnes',a:['gluten','lait'],alt:'Riz aux légumes'}}});
}
// Transmissions : __clink='code' (Eli inscrit à la crèche avec un code parents) ou 'lie' (déjà relié à Eli de la famille).
db.creche_codes=[];db.creche_links=[];db.transmissions=[];
if(window.__pickup)db.babies[0].profile={...db.babies[0].profile,pickup:[{name:'Marie Dupont',rel:'grand-mère',phone:'0470 12 34 56'}]};
if(window.__creche&&window.__clink){db.babies.push({id:'c5',family_id:5,name:'Eli',sort:5,created_at:'2026-11-30',profile:{allergens:window.__eliallerg||[],birthDate:'2026-11-29'},settings:{interval:0,reminders:[]}});db.creche_codes.push({creche_baby:'c5',code:'ELI-TEST23'});if(window.__clink==='lie')db.creche_links.push({creche_baby:'c5',baby_id:'b1',linked_at:'2026-12-02T10:00:00Z'})}
// Accueil : __groups répartit les enfants en groupes ; Julia n'est pas prévue aujourd'hui.
if(window.__creche&&window.__groups){const G={c0:'Bébés',c1:'Bébés',c4:'Bébés',c2:'Moyens',c3:'Moyens'};db.babies.forEach(b=>{if(G[b.id])b.profile.group=G[b.id]});const j=db.babies.find(b=>b.id==='c4');if(j)j.profile.days=[1,2,3,4,5].filter(d=>d!==new Date().getDay()).slice(0,2)}
if(window.__newmember)db.members.filter(m=>m.user_id===me).forEach(m=>m.joined_at=new Date().toISOString());
const FAM=db.family;if(window.__nofam)db.family=[];window.__rpc=[];
if(window.__noslp)db.events=db.events.filter(e=>e.type!=='slp');
// Administration : __admin=true donne le rôle d'administrateur ; __annonce met une annonce en ligne.
db.annonce=[{id:1,text:window.__annonce||'',updated_at:'2026-12-08T09:00:00Z'}];
const AD={creches:[{id:5,name:'Les Lapins',created_at:'2026-12-01T10:00:00Z',enfants:12,personnel:4,activite:new Date().toISOString(),status:'pilote',dpa:true},{id:6,name:"Les P'tits Loups",created_at:'2026-11-24T10:00:00Z',enfants:5,personnel:1,activite:new Date(Date.now()-3*864e5).toISOString(),status:'essai',dpa:false}],journal:[{at:'2026-12-08T08:12:00Z',action:'creche',detail:{family:5,status:'pilote'}}]};window.__ad=AD;
const adminRpc=(n,a)=>{if(!window.__admin)return{data:null,error:{message:"Réservé à l'administration"}};const log=(action,detail)=>AD.journal.unshift({at:new Date().toISOString(),action,detail});
 if(n==='admin_stats'){const w=[4,6,5,9,8,11,10,12],d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)-49);return{data:{comptes:184,comptes_7j:12,familles:97,familles_7j:6,bebes:131,creches:2,actifs_7j:142,notes_7j:1908,notifs_24h:38,telephones:61,rappels_http:200,rappels_dernier:new Date(Date.now()-3*60e3).toISOString(),purge_derniere:'2026-12-01T03:17:00Z',inscriptions:w.map((n,i)=>({n,semaine:new Date(d.getTime()+i*7*864e5).toISOString().slice(0,10)}))}}}
 if(n==='admin_backup')return{data:{dernier:new Date(Date.now()-6*36e5).toISOString(),familles:97,copiees:97,jours:14,taille:3984588}};
 if(n==='admin_creches')return{data:JSON.parse(JSON.stringify(AD.creches))};
 if(n==='admin_journal')return{data:AD.journal.slice(0,10)};
 if(n==='admin_set_creche'){const c=AD.creches.find(x=>x.id===a.p_family);if(!c)return{data:null,error:{message:'Crèche introuvable'}};if(a.p_status)c.status=a.p_status;if(a.p_dpa!=null)c.dpa=a.p_dpa;log('creche',{family:a.p_family,status:a.p_status,dpa:a.p_dpa});return{data:null}}
 if(n==='admin_set_annonce'){db.annonce[0].text=a.p_text.trim();db.annonce[0].updated_at=new Date().toISOString();log('annonce',{vide:!a.p_text.trim()});return{data:null}}
 if(n==='admin_purge_preview')return{data:{comptes:0,familles:0,essai:true}};
 if(n==='admin_delete_account'){const e=a.p_email.trim().toLowerCase();if(e==='papa@example.com')return{data:null,error:{message:"C'est votre propre compte : utilisez Réglages › Compte et données"}};if(e!=='parent@exemple.be')return{data:{trouve:false}};if(!a.p_dry)log('suppression_rgpd',{familles:1});return{data:{trouve:true,familles:1,supprime:!a.p_dry}}}
 return{data:null,error:{message:'inconnu'}}};
function q(table){let rows=db[table].slice(),op='select',payload=null,single=false;const f=[];
 const api={select(){return api},gte(c,v){f.push(r=>r[c]>=v);return api},lt(c,v){f.push(r=>r[c]<v);return api},eq(c,v){f.push(r=>r[c]==v);return api},lte(c,v){f.push(r=>r[c]<=v);return api},in(c,v){f.push(r=>v.includes(r[c]));return api},order(){return api},limit(){return api},range(a,b){f.push(()=>true);api._r=[a,b];return api},
 maybeSingle(){single=true;return api},single(){single=true;return api},insert(p){op='insert';payload=p;return api},update(p){op='update';payload=p;return api},delete(){op='delete';return api},upsert(p,o){op=o&&o.onConflict?'upsert':'insert';payload=p;api._oc=o&&o.onConflict;return api},
 then(res,rej){let data=null,error=null;const m=r=>f.every(fn=>fn(r));
  const mine=fid=>fid==null||db.members.some(x=>x.user_id===me&&x.family_id===fid);
  if(op==='select'){data=db[table].filter(m).filter(r=>table==='family'?mine(r.id):table==='babies'||table==='members'||table==='menus'?mine(r.family_id):true).sort((a,b)=>(a.t||a.at||a.given_on||a.measured_on)<(b.t||b.at||b.given_on||b.measured_on)?-1:1);if(api._r)data=data.slice(api._r[0],api._r[1]+1);if(single)data=data[0]||null}
  if(op==="insert"){const out=[];(Array.isArray(payload)?payload:[payload]).forEach(p=>{const r={id:id(),created_by:me,created_at:new Date().toISOString(),...p};if(table!=='babies'&&'baby_id' in (db.events[0]||{baby_id:1})&&!r.baby_id&&db.babies)r.baby_id=db.babies[0].id;db[table].push(r);out.push(r)});data=single?out[0]:out}
  if(op==='upsert'){const ks=api._oc.split(',');(Array.isArray(payload)?payload:[payload]).forEach(p=>{const ex=db[table].find(r=>ks.every(k=>r[k]===p[k]));if(ex)Object.assign(ex,p);else db[table].push({...p})})}
  if(op==='update'){db[table].filter(m).forEach(r=>Object.assign(r,payload))}
  if(op==='delete'){db[table]=db[table].filter(r=>!m(r))}
  return Promise.resolve({data,error}).then(res,rej)}};return api}
window.supabase={createClient(){return{
 auth:{getSession:async()=>({data:{session:window.__nosession?null:{user:{id:me,email:'papa@example.com'},access_token:'x'}}}),onAuthStateChange(){},signOut:async()=>{}},
 from:q,rpc:async(n,a)=>{window.__rpc.push([n,a]);if(n==='create_family'){if(!db.family.length){db.family=FAM;return{data:'ABC'}}db.family.push({id:3,code:'ABC',name:null,settings:{tz:'Europe/Brussels'},profile:{}});db.members.push({user_id:me,family_id:3,initial:'P',joined_at:new Date().toISOString()});db.babies.push({id:'b3',family_id:3,name:a.p_name,sort:0,created_at:new Date().toISOString(),profile:a.p_birth?{birthDate:a.p_birth}:{},settings:{interval:3,reminders:[],feeding:'bib'}});return{data:'ABC'}}
 if(n==='create_creche'){if(!String(a.p_name||'').trim())return{data:null,error:{message:'Donnez un nom à la crèche'}};db.family.push({id:7,code:'CRECHE777',name:a.p_name,kind:'creche',settings:{},profile:{}});db.members.push({user_id:me,family_id:7,initial:'P',joined_at:new Date().toISOString()});return{data:'CRECHE777'}}
 if(n==='join_family'){if(a.p_code.toUpperCase()!=='DUP0NT2026')return{data:null,error:{message:'Code famille incorrect'}};if(db.members.some(m=>m.user_id===me&&m.family_id===2))return{data:null,error:{message:'Vous faites déjà partie de cette famille'}};addFam(2,'DUP0NT2026','Famille Dupont',['Léo'],['S']);return{data:true}}
 if(n==='leave_family'){db.members=db.members.filter(m=>!(m.user_id===me&&m.family_id===a.p_family));if(!db.members.some(m=>m.family_id===a.p_family)){db.family=db.family.filter(f=>f.id!==a.p_family);db.babies=db.babies.filter(b=>b.family_id!==a.p_family)}return{data:{famille_supprimee:false}}}if(n==='creche_child_code'){let c=db.creche_codes.find(x=>x.creche_baby===a.p_baby);if(!c||a.p_new){const code=((db.babies.find(b=>b.id===a.p_baby)||{}).name||'NUBI').toUpperCase().slice(0,4)+'-'+(a.p_new?'NEW':'ABC')+'234';if(c)c.code=code;else db.creche_codes.push(c={creche_baby:a.p_baby,code})}return{data:c.code}}
 if(n==='link_creche'){const c=db.creche_codes.find(x=>x.code===String(a.p_code).trim().toUpperCase());if(!c)return{data:null,error:{message:'Code crèche incorrect'}};if(!db.creche_links.some(l=>l.creche_baby===c.creche_baby&&l.baby_id===a.p_baby))db.creche_links.push({creche_baby:c.creche_baby,baby_id:a.p_baby,linked_at:new Date().toISOString()});return{data:{creche:'Les Lapins',enfant:'Eli'}}}
 if(n==='my_creche_links'){return{data:db.creche_links.filter(l=>db.babies.some(b=>b.id===l.baby_id&&b.family_id!==5)).map(l=>({...l,creche:'Les Lapins',enfant:(db.babies.find(b=>b.id===l.creche_baby)||{}).name}))}}
 if(n==='parent_menus'){return{data:db.creche_links.filter(l=>l.baby_id===a.p_baby).map(l=>{const cb=db.babies.find(b=>b.id===l.creche_baby)||{};return{creche_baby:l.creche_baby,creche:'Les Lapins',allergens:(cb.profile||{}).allergens||[],menus:db.menus.filter(m=>m.family_id===cb.family_id&&m.day>=a.p_from&&m.day<=a.p_to).map(m=>({day:m.day,items:m.items}))}})}}
 if(n==='creche_pickups'){return{data:db.creche_links.filter(l=>l.creche_baby===a.p_baby).map(l=>({pickup:((db.babies.find(b=>b.id===l.baby_id)||{}).profile||{}).pickup||[]}))}}
 if(n==='parent_transmission'){const cb=db.creche_links.filter(l=>l.baby_id===a.p_baby).map(l=>l.creche_baby);return{data:db.transmissions.filter(t=>cb.includes(t.creche_baby)&&t.day===a.p_day&&t.sent_at).map(t=>({...t,creche:'Les Lapins'}))}}
 if(n==='send_transmission'){let t=db.transmissions.find(x=>x.creche_baby===a.p_baby&&x.day===a.p_day);if(!t)db.transmissions.push(t={creche_baby:a.p_baby,day:a.p_day});t.sent_at=new Date().toISOString();const pre='creche:'+a.p_baby+':'+a.p_day+':';let k=0;
  for(const l of db.creche_links.filter(x=>x.creche_baby===a.p_baby)){db.events=db.events.filter(e=>!(e.baby_id===l.baby_id&&String(e.rid||'').startsWith(pre)));db.events.filter(e=>e.baby_id===a.p_baby&&['rep','slp','cou','tmp','med'].includes(e.type)).forEach(e=>db.events.push({...e,id:id(),baby_id:l.baby_id,rid:pre+e.id,created_by:null}));k++}return{data:k}}
 if(n==='backup_status'){const d=new Date();d.setHours(3,40,0,0);if(d>new Date())d.setDate(d.getDate()-1);return{data:{at:d.toISOString(),n:120}}}
 if(n==='deleted_items')return{data:window.__deleted||[]};
 if(n==='restore_items'){let k=0;for(const x of (window.__deleted||[]).filter(x=>a.p_ids.includes(x.id))){db[x.tbl].push(x.rec);k++}window.__deleted=(window.__deleted||[]).filter(x=>!a.p_ids.includes(x.id));return{data:k}}
 if(n==='is_admin')return{data:!!window.__admin};if(n.startsWith('admin_'))return adminRpc(n,a);if(n==='new_family_code'){return{data:'NOUVEAU123'}}if(n==='remove_member'){db.members=db.members.filter(m=>!(m.user_id===a.p_user&&(a.p_family==null||m.family_id===a.p_family)));return{data:true}}return{data:true}},channel(){const c={on(){return c},subscribe(){return c}};return c}}}};
})();
