// Courses & repas : liste de courses, ce qu'il y a à la maison, repas de la semaine (dîner = midi, souper = soir),
// ce qu'il manque pour les repas prévus et idées de repas. Données partagées avec la famille (Supabase, même compte que Nubi).
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cfg = window.BEBE_CONFIG;
const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const SLOTS = [{ id: 'diner', label: 'Dîner', when: 'midi' }, { id: 'souper', label: 'Souper', when: 'soir' }];
const slotLabel = id => (SLOTS.find(s => s.id === id) || { label: 'Les deux' }).label;
const S = {
  user: null, fams: [], fid: null, tab: 'repas', weekOff: 0,
  items: [], meals: [], recipes: [], trips: [],
  ideeSlot: 'souper', ideeQ: '', ideeF: '', channel: null
};
const HORIZON = () => +(localStorage.getItem('cr:horizon') || 7);

/* ---------- noms d'ingrédients : « Œufs » et « oeuf » sont le même article ---------- */
const norm = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').map(w => w.length > 3 && /[sx]$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w).join(' ');
const cap = s => { s = String(s || '').trim().replace(/\s+/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1) };
const BASE = new Set(window.BASE.map(norm));
const RAYON = {}; for (const [r, names] of Object.entries(window.RAYON_DE)) for (const n of names) if (!RAYON[norm(n)]) RAYON[norm(n)] = r;
const rayonOf = name => RAYON[norm(name)] || 'autre';
const rayonLabel = id => (window.RAYONS.find(r => r.id === id) || { label: 'Autre' }).label;
const itemOf = name => S.items.find(i => i.key === norm(name));
const hasHome = name => BASE.has(norm(name)) || !!(itemOf(name) || {}).home;

/* ---------- dates ---------- */
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayAt = o => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o); return d };
const today = () => ymd(dayAt(0));
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) };
const diffDays = s => Math.round((parseDay(s) - dayAt(0)) / 864e5);
const dayName = s => { const o = diffDays(s); if (o === 0) return "Aujourd'hui"; if (o === 1) return 'Demain'; if (o === -1) return 'Hier'; return cap(parseDay(s).toLocaleDateString('fr-BE', { weekday: 'long' })) };
const dayShort = s => parseDay(s).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' });
const dayTiny = s => { const o = diffDays(s); if (o === 0) return "aujourd'hui"; if (o === 1) return 'demain'; return parseDay(s).toLocaleDateString('fr-BE', { weekday: 'short' }) };

/* ---------- messages ---------- */
let toastT;
function toast(text, action, fn) {
  const t = $('#toast'); t.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button type="button">' + esc(action) + '</button>' : '');
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, action ? 5000 : 2600);
  if (action) t.querySelector('button').onclick = () => { t.hidden = true; fn() };
}
function frErr(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Adresse e-mail pas encore confirmée : cliquez sur le lien reçu par e-mail.';
  if (/rate limit/i.test(m)) return 'Trop de tentatives, réessayez dans quelques minutes.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Pas de connexion internet.';
  return m;
}
// Chaque écriture : l'écran est mis à jour tout de suite, la base ensuite ; en cas d'échec on recharge.
async function save(p) {
  try { const { error } = await p; if (error) throw error }
  catch (e) { toast(frErr(e)); load() }
}

/* ---------- écrans ---------- */
function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id }
$('#authForm').onsubmit = async e => {
  e.preventDefault(); $('#authBtn').disabled = true; $('#authMsg').textContent = '';
  try { const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#pw').value }); if (error) throw error; await route() }
  catch (err) { $('#authMsg').textContent = frErr(err); $('#authMsg').className = 'msg err' }
  $('#authBtn').disabled = false;
};
document.addEventListener('click', async e => { if (e.target.closest('[data-logout]')) { await sb.auth.signOut(); location.reload() } });

async function route() {
  const { data } = await sb.auth.getSession();
  S.user = data.session && data.session.user;
  if (!S.user) return show('auth');
  let offline = false;
  try {
    const { data: fams, error } = await sb.from('family').select('id,name,kind').order('id');
    if (error) throw error;
    S.fams = (fams || []).filter(f => f.kind !== 'creche');
  } catch (e) {
    offline = true;
    if (!readCache()) { show('auth'); $('#authMsg').textContent = frErr(e); $('#authMsg').className = 'msg err'; return }
  }
  if (!offline && !S.fams.length) return show('nofam');
  const want = +localStorage.getItem('cr:fid');
  S.fid = (S.fams.find(f => f.id === want) || S.fams[0] || { id: want }).id;
  show('app'); readCache(); render(); await load(); listen();
  sb.rpc('touch_seen').then(() => { }, () => { });
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') show('auth') });

/* ---------- données ---------- */
function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem('cr:data:' + (S.fid || localStorage.getItem('cr:fid'))) || 'null');
    if (c) { Object.assign(S, { items: c.items, meals: c.meals, recipes: c.recipes, trips: c.trips }); return true }
  } catch { }
  return false;
}
function writeCache() {
  try { localStorage.setItem('cr:fid', S.fid); localStorage.setItem('cr:data:' + S.fid, JSON.stringify({ items: S.items, meals: S.meals, recipes: S.recipes, trips: S.trips })) } catch { }
}
async function load() {
  const f = S.fid, since = ymd(dayAt(-35));
  try {
    const [a, b, c, d] = await Promise.all([
      sb.from('cuisine_items').select('*').eq('family_id', f),
      sb.from('cuisine_meals').select('*').eq('family_id', f).gte('day', since),
      sb.from('cuisine_recipes').select('*').eq('family_id', f).order('title'),
      sb.from('cuisine_trips').select('*').eq('family_id', f).order('done_at', { ascending: false }).limit(60)
    ]);
    for (const r of [a, b, c, d]) if (r.error) throw r.error;
    S.items = a.data || []; S.meals = b.data || []; S.recipes = c.data || []; S.trips = d.data || [];
    $('#offline').hidden = true; writeCache();
  } catch (e) { if (/fetch|network|load failed/i.test(String(e && e.message))) $('#offline').hidden = false; else toast(frErr(e)) }
  render();
}
let reloadT;
const reloadSoon = () => { clearTimeout(reloadT); reloadT = setTimeout(() => { if (!$('#dlg').open) load(); else reloadSoon() }, 400) };
function listen() {
  if (S.channel) sb.removeChannel && sb.removeChannel(S.channel);
  let ch = sb.channel('cuisine-' + S.fid);
  for (const t of ['cuisine_items', 'cuisine_meals', 'cuisine_recipes', 'cuisine_trips'])
    ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: 'family_id=eq.' + S.fid }, reloadSoon);
  S.channel = ch.subscribe();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.fid && !$('#app').hidden) load() });
addEventListener('online', () => S.fid && load());
addEventListener('offline', () => $('#offline').hidden = false);

/* Articles : un seul par nom dans la famille (clé = nom simplifié). */
function setItem(name, patch) {
  name = cap(name); if (!name) return;
  const key = norm(name); let it = S.items.find(i => i.key === key);
  if (it) {
    Object.assign(it, patch, { updated_at: new Date().toISOString() });
    save(sb.from('cuisine_items').update({ ...patch, updated_at: it.updated_at, updated_by: S.user.id }).eq('id', it.id));
  } else {
    it = { id: 'tmp' + Math.random().toString(36).slice(2), family_id: S.fid, key, name, rayon: rayonOf(name), qty: null, home: false, list: false, cart: false, ...patch };
    S.items.push(it);
    const row = { family_id: S.fid, key, name, rayon: it.rayon, qty: it.qty, home: it.home, list: it.list, cart: it.cart };
    sb.from('cuisine_items').insert(row).select().single().then(({ data, error }) => {
      if (error) { if (/duplicate|unique/i.test(error.message)) return load(); toast(frErr(error)); return load() }
      if (data) Object.assign(it, data);
      writeCache();
    }, e => { toast(frErr(e)); load() });
  }
  writeCache(); render();
  return it;
}
function delItem(it) {
  S.items = S.items.filter(x => x !== it); render(); writeCache();
  save(sb.from('cuisine_items').delete().eq('id', it.id));
}

/* Repas prévus */
const mealAt = (day, slot) => S.meals.find(m => m.day === day && m.slot === slot);
function setMeal(day, slot, m) {
  const ex = mealAt(day, slot);
  const row = { family_id: S.fid, day, slot, title: m.title, recipe: m.recipe || null, ingredients: m.ingredients || [], done: !!m.done, updated_at: new Date().toISOString(), updated_by: S.user.id };
  if (ex) Object.assign(ex, row); else S.meals.push(row);
  render(); writeCache();
  return save(sb.from('cuisine_meals').upsert(row, { onConflict: 'family_id,day,slot' }));
}
function delMeal(day, slot) {
  S.meals = S.meals.filter(m => !(m.day === day && m.slot === slot)); render(); writeCache();
  save(sb.from('cuisine_meals').delete().eq('family_id', S.fid).eq('day', day).eq('slot', slot));
}

/* Ce qu'il manque pour les repas prévus des prochains jours (pas encore mangés). */
function missing() {
  const from = today(), to = ymd(dayAt(HORIZON() - 1)), out = new Map();
  const meals = S.meals.filter(m => m.day >= from && m.day <= to && !m.done).sort((a, b) => (a.day + a.slot).localeCompare(b.day + b.slot));
  for (const m of meals) for (const ing of m.ingredients || []) {
    if (hasHome(ing)) continue;
    const k = norm(ing); if (!k) continue;
    if (!out.has(k)) out.set(k, { name: cap(ing), key: k, meals: [], onList: !!(itemOf(ing) || {}).list });
    const e = out.get(k); if (!e.meals.some(x => x.title === m.title && x.day === m.day)) e.meals.push(m);
  }
  return [...out.values()];
}
const needFor = key => { const e = missing().find(x => x.key === key); return e ? e.meals : [] };

/* Idées : catalogue + recettes de la famille, avec ce qu'on a déjà à la maison. */
function allIdeas() {
  const mine = S.recipes.map(r => ({ id: 'r:' + r.id, rid: r.id, title: r.title, slot: r.slot, ing: r.ingredients || [], note: r.note, tags: [], mine: true }));
  return [...mine, ...window.IDEES.map(i => ({ ...i, id: 'i:' + i.id }))];
}
const ideaById = id => allIdeas().find(i => i.id === id);
function scoreOf(idea) { const ing = idea.ing.filter(n => !BASE.has(norm(n))); const have = ing.filter(hasHome).length; return { have, total: ing.length, miss: ing.filter(n => !hasHome(n)), ratio: ing.length ? have / ing.length : 1 } }
// Combien de jours depuis la dernière fois (pour ne pas proposer toujours la même chose).
function lastEaten(title) { const ds = S.meals.filter(m => m.title === title && m.day <= today()).map(m => m.day).sort(); return ds.length ? -diffDays(ds[ds.length - 1]) : 999 }
function rankIdeas(slot) {
  return allIdeas().filter(i => !slot || i.slot === slot || i.slot === 'tous')
    .map(i => ({ i, s: scoreOf(i) }))
    .sort((a, b) => (a.s.miss.length - b.s.miss.length) || (b.s.ratio - a.s.ratio) || (Math.min(lastEaten(b.i.title), 30) - Math.min(lastEaten(a.i.title), 30)) || (!!b.i.mine - !!a.i.mine));
}

/* ---------- rendu ---------- */
function render() {
  if ($('#app').hidden) return;
  const fam = S.fams.find(f => f.id === S.fid);
  $('#famLabel').textContent = fam && S.fams.length > 1 ? (fam.name || 'Famille ' + (S.fams.indexOf(fam) + 1)) : '';
  const n = S.items.filter(i => i.list).length; $('#badge').hidden = !n; $('#badge').textContent = n;
  for (const b of document.querySelectorAll('.tabbar button')) { if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  for (const v of ['repas', 'courses', 'placard', 'idees']) $('#v' + cap(v)).hidden = v !== S.tab;
  $('#title').textContent = { repas: 'Repas', courses: 'Courses', placard: 'À la maison', idees: 'Idées de repas' }[S.tab];
  ({ repas: renderRepas, courses: renderCourses, placard: renderPlacard, idees: renderIdees })[S.tab]();
}
document.querySelector('.tabbar').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; render(); scrollTo(0, 0) };

function missingCard(compact) {
  const ms = missing(), todo = ms.filter(m => !m.onList), planned = S.meals.some(m => m.day >= today() && m.day <= ymd(dayAt(HORIZON() - 1)) && !m.done);
  if (!planned) return compact ? '' : '<div class="alert ok"><h3>Rien de prévu pour les prochains jours</h3><p class="note">Choisissez vos dîners et soupers ci-dessous, ou laissez l\'app proposer des repas avec ce que vous avez.</p><button class="btn small" data-fill>Proposer des repas</button></div>';
  if (!ms.length) return '<div class="alert ok"><h3><svg><use href="#i-check"/></svg>Tout est là pour les ' + HORIZON() + ' prochains jours</h3></div>';
  const onList = ms.length - todo.length;
  return '<div class="alert"><h3>Il manque ' + ms.length + ' ingrédient' + (ms.length > 1 ? 's' : '') + ' pour les repas prévus</h3>'
    + '<div class="chips">' + ms.map(m => '<span class="chip ' + (m.onList ? 'list' : 'miss') + '" title="' + esc(m.meals.map(x => x.title).join(', ')) + '">' + esc(m.name) + (m.onList ? ' ✓' : '') + '</span>').join('') + '</div>'
    + (onList ? '<p class="note">✓ = déjà sur la liste de courses</p>' : '')
    + (todo.length ? '<button class="btn small" data-addmissing>Ajouter à la liste (' + todo.length + ')</button>' : '') + '</div>';
}
function addMissing() {
  const todo = missing().filter(m => !m.onList);
  for (const m of todo) setItem(m.name, { list: true, cart: false });
  toast(todo.length + ' article' + (todo.length > 1 ? 's' : '') + ' ajouté' + (todo.length > 1 ? 's' : '') + ' à la liste');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-addmissing]')) addMissing();
  if (e.target.closest('[data-fill]')) fillWeek();
});

/* ----- Repas ----- */
function renderRepas() {
  const start = S.weekOff * 7, days = Array.from({ length: 7 }, (_, i) => ymd(dayAt(start + i)));
  const label = S.weekOff === 0 ? 'Les 7 prochains jours' : S.weekOff === 1 ? 'La semaine suivante' : S.weekOff === -1 ? 'Les 7 jours d\'avant' : dayShort(days[0]) + ' – ' + dayShort(days[6]);
  const empties = days.filter(d => diffDays(d) >= 0).reduce((n, d) => n + SLOTS.filter(s => !mealAt(d, s.id)).length, 0);
  let h = (S.weekOff === 0 ? missingCard() : '')
    + '<div class="weeknav"><button class="icon" data-wk="-1" aria-label="Jours précédents"><svg><use href="#i-left"/></svg></button><b>' + label + '</b><button class="icon" data-wk="1" aria-label="Jours suivants"><svg><use href="#i-right"/></svg></button></div>';
  for (const d of days) {
    const o = diffDays(d);
    h += '<section class="day' + (o === 0 ? ' today' : '') + '"><h3>' + dayName(d) + ' <small>' + dayShort(d) + '</small></h3>';
    for (const s of SLOTS) {
      const m = mealAt(d, s.id);
      h += '<div class="slot' + (m && m.done ? ' done' : '') + '"><span class="lbl">' + s.label + '<small>' + s.when + '</small></span>';
      if (m) {
        const miss = (m.ingredients || []).filter(n => !hasHome(n)), st = m.done ? 'Mangé' : !m.ingredients || !m.ingredients.length ? '' : miss.length ? 'Il manque : ' + miss.slice(0, 3).join(', ') + (miss.length > 3 ? '…' : '') : 'Tout est à la maison';
        h += '<button class="meal" data-meal="' + d + '|' + s.id + '"><span class="nm">' + esc(m.title) + '</span>' + (st ? '<span class="st' + (miss.length && !m.done ? ' miss' : '') + '">' + esc(st) + '</span>' : '') + '</button>'
          + '<button class="eat" data-eat="' + d + '|' + s.id + '" aria-pressed="' + !!m.done + '" aria-label="Mangé"><svg><use href="#i-check"/></svg>' + (m.done ? 'Mangé' : '') + '</button>';
      } else if (o >= -1) h += '<button class="meal add" data-meal="' + d + '|' + s.id + '"><svg><use href="#i-plus"/></svg>Choisir</button>';
      else h += '<span class="meal note">—</span>';
      h += '</div>';
    }
    h += '</section>';
  }
  if (S.weekOff >= 0 && empties) h += '<button class="btn ghost wide" data-fill>Proposer des repas pour les ' + empties + ' cases vides</button>';
  $('#vRepas').innerHTML = h;
}
$('#vRepas').onclick = e => {
  const w = e.target.closest('[data-wk]'); if (w) { S.weekOff += +w.dataset.wk; return renderRepas() }
  const eat = e.target.closest('[data-eat]'); if (eat) { const [d, s] = eat.dataset.eat.split('|'), m = mealAt(d, s), was = m.done; setMeal(d, s, { ...m, done: !was }); if (!was) askFinished(m); return }
  const b = e.target.closest('[data-meal]'); if (b) { const [d, s] = b.dataset.meal.split('|'); mealAt(d, s) ? mealSheet(d, s) : pickSheet(d, s) }
};
// Après un repas : proposer de noter ce qui est fini (passe sur la liste de courses).
function askFinished(m) {
  const used = (m.ingredients || []).filter(n => !BASE.has(norm(n)) && (itemOf(n) || {}).home);
  if (!used.length) return;
  openSheet('<h2>Bon appétit !</h2><p class="note">Quelque chose est fini après ' + esc(m.title) + ' ? Cochez-le : il passe sur la liste de courses.</p>'
    + '<div class="chips">' + used.map(n => '<button type="button" class="chip" aria-pressed="false" data-fin="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>'
    + '<div class="foot"><button class="btn ghost" value="cancel">Rien n\'est fini</button><button class="btn" value="ok">Valider</button></div>', {
    click: e => { const c = e.target.closest('[data-fin]'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true') },
    ok: f => { const fin = [...f.querySelectorAll('[data-fin][aria-pressed=true]')].map(c => c.dataset.fin); for (const n of fin) setItem(n, { home: false, list: true, cart: false }); if (fin.length) toast('Ajouté à la liste de courses') }
  });
}

/* Remplir les cases vides avec des idées : d'abord ce qu'on peut cuisiner avec ce qu'on a, sans répéter. */
function fillWeek() {
  const start = Math.max(S.weekOff, 0) * 7, used = new Set(S.meals.filter(m => diffDays(m.day) > -7).map(m => m.title)), plan = [];
  for (let i = 0; i < 7; i++) {
    const d = ymd(dayAt(start + i));
    for (const s of SLOTS) {
      if (mealAt(d, s.id)) continue;
      if (start + i === 0 && s.id === 'diner' && new Date().getHours() >= 14) continue;
      const r = rankIdeas(s.id).filter(x => !used.has(x.i.title));
      // Un peu de variété : on tire parmi les meilleures.
      const top = r.slice(0, Math.min(4, r.length)); const pick = top[Math.floor(Math.random() * top.length)];
      if (!pick) continue; used.add(pick.i.title); plan.push({ d, s: s.id, i: pick.i });
    }
  }
  if (!plan.length) return toast('Toutes les cases sont déjà remplies');
  openSheet('<h2>Proposition de repas</h2><p class="note">Avec ce que vous avez à la maison en priorité. Décochez ce qui ne vous tente pas.</p><div class="pick">'
    + plan.map((p, k) => '<button type="button" data-k="' + k + '" aria-pressed="true"><span><b>' + esc(p.i.title) + '</b><span>' + dayName(p.d) + ' · ' + slotLabel(p.s) + ' · ' + scoreOf(p.i).have + '/' + scoreOf(p.i).total + ' à la maison</span></span><span class="box"><svg><use href="#i-check"/></svg></span></button>').join('')
    + '</div><div class="foot"><button class="btn ghost" value="cancel">Annuler</button><button class="btn" value="ok">Ajouter</button></div>', {
    click: e => { const b = e.target.closest('[data-k]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true') },
    ok: f => { const ks = [...f.querySelectorAll('[data-k][aria-pressed=true]')].map(b => +b.dataset.k); for (const k of ks) { const p = plan[k]; setMeal(p.d, p.s, { title: p.i.title, recipe: p.i.id, ingredients: p.i.ing }) } if (ks.length) toast(ks.length + ' repas ajouté' + (ks.length > 1 ? 's' : '')) }
  });
}

/* ----- Courses ----- */
function itemRow(it, mode) {
  const need = mode === 'list' ? needFor(it.key) : [];
  const meta = [it.qty, need.length ? 'pour ' + need.slice(0, 2).map(m => m.title + ' (' + dayTiny(m.day) + ')').join(', ') : ''].filter(Boolean).join(' · ');
  if (mode === 'list') return '<li class="row"><button class="tick" data-cart="' + it.id + '" aria-pressed="' + !!it.cart + '"><span class="box"><svg><use href="#i-check"/></svg></span><span><span class="nm">' + esc(it.name) + '</span>' + (meta ? '<span class="meta">' + esc(meta) + '</span>' : '') + '</span></button><button class="icon act" data-edit="' + it.id + '" aria-label="Modifier ' + esc(it.name) + '"><svg><use href="#i-more"/></svg></button></li>';
  return '<li class="row"><span class="tick" style="cursor:default"><span><span class="nm">' + esc(it.name) + '</span>' + (it.qty ? '<span class="meta">' + esc(it.qty) + '</span>' : '') + '</span></span><button class="btn small ghost" data-fini="' + it.id + '" style="background:var(--paper)">Fini</button><button class="icon act" data-edit="' + it.id + '" aria-label="Modifier ' + esc(it.name) + '"><svg><use href="#i-more"/></svg></button></li>';
}
function groups(items, mode) {
  let h = '';
  for (const r of window.RAYONS) {
    const g = items.filter(i => (i.rayon || 'autre') === r.id).sort((a, b) => (a.cart - b.cart) || a.name.localeCompare(b.name, 'fr'));
    if (g.length) h += '<section class="group"><h3>' + esc(r.label) + '</h3><ul class="rows">' + g.map(i => itemRow(i, mode)).join('') + '</ul></section>';
  }
  return h;
}
const suggestions = () => [...new Set([...S.items.map(i => i.name), ...Object.values(window.RAYON_DE).flat(), ...allIdeas().flatMap(i => i.ing)])].sort((a, b) => a.localeCompare(b, 'fr'));
const datalist = () => '<datalist id="sugg">' + suggestions().map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>';
function renderCourses() {
  const list = S.items.filter(i => i.list), inCart = list.filter(i => i.cart).length;
  let h = '<form class="addrow" id="addList"><input id="addListIn" list="sugg" placeholder="Ajouter un article…" autocomplete="off" enterkeyhint="done" aria-label="Article à ajouter"><button class="btn" aria-label="Ajouter"><svg><use href="#i-plus"/></svg></button></form>' + datalist();
  h += missingCard(true);
  if (!list.length) h += '<div class="empty card"><b>La liste est vide</b>Ajoutez des articles ci-dessus, ou depuis vos repas prévus et « À la maison ».</div>';
  else h += '<p class="note">Touchez un article quand il est dans le caddie.</p>' + groups(list, 'list');
  h += tripsHtml();
  if (inCart) h += '<div class="spacer"></div><div class="done-bar"><button class="btn" id="finish">Terminer les courses (' + inCart + ' dans le caddie)</button></div>';
  $('#vCourses').innerHTML = h;
  $('#addList').onsubmit = e => { e.preventDefault(); const v = $('#addListIn').value.trim(); if (!v) return; setItem(v, { list: true, cart: false }); $('#addListIn').value = ''; $('#addListIn').focus() };
  const fb = $('#finish'); if (fb) fb.onclick = finishSheet;
}
function tripsHtml() {
  if (!S.trips.length) return '';
  const now = new Date(), mk = d => d.getFullYear() + '-' + d.getMonth();
  const month = S.trips.filter(t => mk(new Date(t.done_at)) === mk(now)), sum = month.reduce((a, t) => a + (+t.total || 0), 0);
  const money = v => (+v).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' });
  return '<details class="group" id="trips"><summary><span>Courses faites<span class="meta">' + month.length + ' ce mois-ci' + (sum ? ' · ' + money(sum) : '') + '</span></span></summary>'
    + S.trips.slice(0, 20).map(t => { const d = new Date(t.done_at); return '<div class="trip"><span><b>' + cap(d.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })) + (t.store ? ' · ' + esc(t.store) : '') + '</b><span class="meta">' + (t.items || []).length + ' article' + ((t.items || []).length > 1 ? 's' : '') + ' : ' + esc((t.items || []).slice(0, 6).join(', ')) + ((t.items || []).length > 6 ? '…' : '') + '</span></span><span class="tot">' + (t.total != null ? money(t.total) : '') + '</span></div>' }).join('')
    + '</details>';
}
$('#vCourses').onclick = e => {
  const c = e.target.closest('[data-cart]'); if (c) { const it = S.items.find(i => i.id === c.dataset.cart); if (it) setItem(it.name, { cart: !it.cart }); return }
  const ed = e.target.closest('[data-edit]'); if (ed) itemSheet(S.items.find(i => i.id === ed.dataset.edit));
};
function finishSheet() {
  const cart = S.items.filter(i => i.list && i.cart), left = S.items.filter(i => i.list && !i.cart).length;
  openSheet('<h2>Courses terminées</h2><p class="note">' + cart.length + ' article' + (cart.length > 1 ? 's' : '') + ' passe' + (cart.length > 1 ? 'nt' : '') + ' dans « À la maison ».' + (left ? ' Les ' + left + ' autres restent sur la liste.' : '') + '</p>'
    + '<label>Magasin <input name="store" list="stores" placeholder="Delhaize, Colruyt, marché…" value="' + esc(localStorage.getItem('cr:store') || '') + '"></label><datalist id="stores">' + [...new Set(S.trips.map(t => t.store).filter(Boolean))].map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>'
    + '<label>Montant du ticket (facultatif) <input name="total" inputmode="decimal" placeholder="0,00 €"></label>'
    + '<div class="foot"><button class="btn ghost" value="cancel">Pas encore</button><button class="btn" value="ok">C\'est fait</button></div>', {
    ok: f => {
      const store = f.store.value.trim(), tv = parseFloat(f.total.value.replace(',', '.').replace(/[^0-9.]/g, ''));
      localStorage.setItem('cr:store', store);
      const trip = { family_id: S.fid, store: store || null, total: isFinite(tv) ? Math.round(tv * 100) / 100 : null, items: cart.map(i => i.name), done_at: new Date().toISOString() };
      S.trips.unshift({ id: 'tmp', ...trip });
      for (const it of cart) setItem(it.name, { list: false, cart: false, home: true });
      save(sb.from('cuisine_trips').insert(trip)); toast('Courses enregistrées');
    }
  });
}

/* ----- À la maison ----- */
const STAPLES = ['Pâtes', 'Riz', 'Œufs', 'Lait', 'Pommes de terre', 'Oignon', 'Ail', 'Fromage râpé', 'Coulis de tomates', 'Farine', 'Bouillon', 'Pain', 'Carottes', 'Crème fraîche', 'Moutarde', 'Thon en boîte'];
function renderPlacard() {
  const home = S.items.filter(i => i.home);
  let h = '<form class="addrow" id="addHome"><input id="addHomeIn" list="sugg" placeholder="J\'ai à la maison…" autocomplete="off" enterkeyhint="done" aria-label="Article à la maison"><button class="btn" aria-label="Ajouter"><svg><use href="#i-plus"/></svg></button></form>' + datalist();
  const quick = STAPLES.filter(n => !hasHome(n));
  if (quick.length) h += '<div class="card"><p class="note" style="margin-bottom:8px">Vous en avez ? Touchez pour l\'ajouter :</p><div class="chips">' + quick.map(n => '<button class="chip" data-have="' + esc(n) + '">+ ' + esc(n) + '</button>').join('') + '</div></div>';
  if (!home.length) h += '<div class="empty card"><b>Rien encore</b>Notez ce que vous avez dans le frigo et les armoires : l\'app saura ce qui manque pour vos repas et quelles idées sont faisables tout de suite.</div>';
  else h += '<p class="note">« Fini » met l\'article sur la liste de courses.</p>' + groups(home, 'home');
  $('#vPlacard').innerHTML = h;
  $('#addHome').onsubmit = e => { e.preventDefault(); const v = $('#addHomeIn').value.trim(); if (!v) return; setItem(v, { home: true }); $('#addHomeIn').value = ''; $('#addHomeIn').focus() };
}
$('#vPlacard').onclick = e => {
  const hv = e.target.closest('[data-have]'); if (hv) return setItem(hv.dataset.have, { home: true });
  const fi = e.target.closest('[data-fini]'); if (fi) { const it = S.items.find(i => i.id === fi.dataset.fini); if (!it) return; setItem(it.name, { home: false, list: true, cart: false }); toast(it.name + ' : ajouté à la liste', 'Annuler', () => setItem(it.name, { home: true, list: false })); return }
  const ed = e.target.closest('[data-edit]'); if (ed) itemSheet(S.items.find(i => i.id === ed.dataset.edit));
};
function itemSheet(it) {
  if (!it) return;
  openSheet('<h2>' + esc(it.name) + '</h2>'
    + '<label>Quantité <input name="qty" value="' + esc(it.qty || '') + '" placeholder="ex. 500 g, 2 paquets" maxlength="40"></label>'
    + '<label>Rayon <select name="rayon">' + window.RAYONS.map(r => '<option value="' + r.id + '"' + (r.id === (it.rayon || 'autre') ? ' selected' : '') + '>' + esc(r.label) + '</option>').join('') + '</select></label>'
    + '<div class="chips"><button type="button" class="chip" data-t="home" aria-pressed="' + !!it.home + '">À la maison</button><button type="button" class="chip" data-t="list" aria-pressed="' + !!it.list + '">Sur la liste</button></div>'
    + '<div class="foot"><button class="btn ghost danger" value="del">Supprimer</button><button class="btn" value="ok">Enregistrer</button></div>', {
    click: e => { const c = e.target.closest('[data-t]'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true') },
    ok: f => { const p = { qty: f.qty.value.trim() || null, rayon: f.rayon.value, home: f.querySelector('[data-t=home]').getAttribute('aria-pressed') === 'true', list: f.querySelector('[data-t=list]').getAttribute('aria-pressed') === 'true' }; if (!p.list) p.cart = false; setItem(it.name, p) },
    del: () => delItem(it)
  });
}

/* ----- Idées ----- */
function ideaCard(x, ctx) {
  const { i, s } = x;
  const info = [i.t ? i.t + ' min' : '', slotLabel(i.slot === 'tous' ? 'tous' : i.slot)].filter(Boolean).join(' · ');
  return '<article class="idea"><div class="hd"><div><h3>' + esc(i.title) + (i.mine ? '<span class="tag mine">maison</span>' : '') + (i.tags || []).map(t => '<span class="tag">' + t + '</span>').join('') + '</h3><div class="info">' + esc(info) + '</div></div>'
    + '<span class="score' + (s.ratio === 1 ? ' full' : '') + '">' + (s.ratio === 1 ? 'Tout est là' : s.have + '/' + s.total) + '</span></div>'
    + '<div class="chips">' + i.ing.map(n => '<span class="chip ' + (hasHome(n) ? 'have' : 'miss') + '">' + esc(n) + '</span>').join('') + '</div>'
    + (i.note ? '<p class="note">' + esc(i.note) + '</p>' : '')
    + '<div class="btns"><button class="btn small" data-plan="' + esc(i.id) + '">Planifier</button>' + (s.miss.length ? '<button class="btn small ghost" style="background:var(--paper)" data-shop="' + esc(i.id) + '">Ajouter ce qui manque (' + s.miss.length + ')</button>' : '') + (i.mine ? '<button class="btn small ghost" style="background:var(--paper)" data-rec="' + esc(i.rid) + '">Modifier</button>' : '') + '</div></article>';
}
function renderIdees() {
  const q = norm(S.ideeQ), f = S.ideeF;
  let list = rankIdeas(S.ideeSlot === 'tous' ? null : S.ideeSlot).filter(x => !q || norm(x.i.title + ' ' + x.i.ing.join(' ')).includes(q));
  if (f === 'ok') list = list.filter(x => x.s.ratio >= .75); else if (f === 'mine') list = list.filter(x => x.i.mine); else if (f) list = list.filter(x => (x.i.tags || []).includes(f));
  const F = [['', 'Toutes'], ['ok', 'Presque tout à la maison'], ['rapide', 'Rapide'], ['congélo', 'Se congèle'], ['végé', 'Végé'], ['mine', 'Nos recettes']];
  let h = '<div class="seg" role="group" aria-label="Moment">' + [['souper', 'Souper · soir'], ['diner', 'Dîner · midi'], ['tous', 'Tout']].map(([k, l]) => '<button data-is="' + k + '" aria-pressed="' + (S.ideeSlot === k) + '">' + l + '</button>').join('') + '</div>'
    + '<input id="ideeQ" type="search" placeholder="Chercher un plat, un ingrédient…" value="' + esc(S.ideeQ) + '" aria-label="Chercher">'
    + '<div class="filters">' + F.map(([k, l]) => '<button class="chip" data-if="' + k + '" aria-pressed="' + (f === k) + '">' + l + '</button>').join('') + '</div>'
    + '<button class="btn ghost wide" data-newrec><svg><use href="#i-plus"/></svg>Ajouter une recette à nous</button>';
  h += list.length ? list.map(x => ideaCard(x)).join('') : '<div class="empty card"><b>Aucune idée trouvée</b>Essayez un autre mot ou un autre filtre.</div>';
  $('#vIdees').innerHTML = h;
  const qi = $('#ideeQ'); qi.oninput = () => { S.ideeQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { const p = qi.selectionStart; renderIdees(); const n = $('#ideeQ'); n.focus(); n.setSelectionRange(p, p) }, 250) };
}
$('#vIdees').onclick = e => {
  const s = e.target.closest('[data-is]'); if (s) { S.ideeSlot = s.dataset.is; return renderIdees() }
  const f = e.target.closest('[data-if]'); if (f) { S.ideeF = f.dataset.if; return renderIdees() }
  const p = e.target.closest('[data-plan]'); if (p) return planSheet(ideaById(p.dataset.plan));
  const sh = e.target.closest('[data-shop]'); if (sh) { const i = ideaById(sh.dataset.shop), miss = scoreOf(i).miss; for (const n of miss) setItem(n, { list: true, cart: false }); return toast(miss.length + ' article' + (miss.length > 1 ? 's' : '') + ' ajouté' + (miss.length > 1 ? 's' : '') + ' à la liste') }
  if (e.target.closest('[data-newrec]')) return recipeSheet();
  const r = e.target.closest('[data-rec]'); if (r) recipeSheet(S.recipes.find(x => x.id === r.dataset.rec));
};
// Choisir le jour et le moment pour une idée.
function planSheet(idea) {
  if (!idea) return;
  const days = Array.from({ length: 14 }, (_, i) => ymd(dayAt(i)));
  const pref = idea.slot === 'diner' ? 'diner' : 'souper';
  const first = days.find(d => !mealAt(d, pref)) || days[0];
  openSheet('<h2>' + esc(idea.title) + '</h2>'
    + '<label>Jour <select name="day">' + days.map(d => '<option value="' + d + '"' + (d === first ? ' selected' : '') + '>' + dayName(d) + ' ' + dayShort(d) + (mealAt(d, pref) ? ' (' + esc(mealAt(d, pref).title) + ')' : '') + '</option>').join('') + '</select></label>'
    + '<div class="seg" role="group" aria-label="Moment">' + SLOTS.map(s => '<button type="button" data-ps="' + s.id + '" aria-pressed="' + (s.id === pref) + '">' + s.label + ' · ' + s.when + '</button>').join('') + '</div>'
    + '<label class="note" style="display:flex;gap:10px;align-items:center;font-weight:700"><input type="checkbox" name="shop" checked style="width:22px;min-height:22px"> Mettre ce qui manque sur la liste de courses</label>'
    + '<div class="foot"><button class="btn ghost" value="cancel">Annuler</button><button class="btn" value="ok">Planifier</button></div>', {
    click: e => { const b = e.target.closest('[data-ps]'); if (b) for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b) },
    ok: f => {
      const slot = f.querySelector('[data-ps][aria-pressed=true]').dataset.ps, day = f.day.value;
      setMeal(day, slot, { title: idea.title, recipe: idea.id, ingredients: idea.ing });
      if (f.shop.checked) for (const n of scoreOf(idea).miss) if (!(itemOf(n) || {}).list) setItem(n, { list: true, cart: false });
      toast(slotLabel(slot) + ' de ' + dayName(day).toLowerCase() + ' : ' + idea.title);
    }
  });
}
function recipeSheet(r) {
  openSheet('<h2>' + (r ? 'Modifier la recette' : 'Nouvelle recette') + '</h2>'
    + '<label>Nom du plat <input name="title" required maxlength="120" value="' + esc(r ? r.title : '') + '" placeholder="ex. Lasagnes de mamie"></label>'
    + '<div class="seg" role="group" aria-label="Moment">' + [['souper', 'Souper'], ['diner', 'Dîner'], ['tous', 'Les deux']].map(([k, l]) => '<button type="button" data-rs="' + k + '" aria-pressed="' + ((r ? r.slot : 'souper') === k) + '">' + l + '</button>').join('') + '</div>'
    + '<label>Ingrédients (un par ligne) <textarea name="ing" placeholder="Haché&#10;Coulis de tomates&#10;Feuilles de lasagne">' + esc(r ? (r.ingredients || []).join('\n') : '') + '</textarea></label>'
    + '<label>Note (facultatif) <textarea name="note" style="min-height:70px" placeholder="Astuce, temps de cuisson, lien…">' + esc(r ? r.note || '' : '') + '</textarea></label>'
    + '<div class="foot">' + (r ? '<button class="btn ghost danger" value="del">Supprimer</button>' : '<button class="btn ghost" value="cancel">Annuler</button>') + '<button class="btn" value="ok">Enregistrer</button></div>', {
    click: e => { const b = e.target.closest('[data-rs]'); if (b) for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b) },
    ok: f => {
      const row = { family_id: S.fid, title: cap(f.title.value), slot: f.querySelector('[data-rs][aria-pressed=true]').dataset.rs, ingredients: [...new Set(f.ing.value.split(/[\n,;]+/).map(cap).filter(Boolean))].slice(0, 40), note: f.note.value.trim() || null };
      if (!row.title) return;
      if (r) { Object.assign(r, row); save(sb.from('cuisine_recipes').update(row).eq('id', r.id)) }
      else { const t = { id: 'tmp' + Date.now(), ...row }; S.recipes.push(t); sb.from('cuisine_recipes').insert(row).select().single().then(({ data, error }) => { if (error) { toast(frErr(error)); return load() } Object.assign(t, data); writeCache() }) }
      S.ideeF = 'mine'; S.ideeSlot = 'tous'; writeCache(); render(); toast('Recette enregistrée');
    },
    del: () => { S.recipes = S.recipes.filter(x => x !== r); save(sb.from('cuisine_recipes').delete().eq('id', r.id)); render() }
  });
}

/* ----- feuilles des repas ----- */
function pickSheet(day, slot) {
  const ideas = rankIdeas(slot);
  const opt = x => '<button type="button" data-pick="' + esc(x.i.id) + '"><span><b>' + esc(x.i.title) + (x.i.mine ? ' <span class="tag mine">maison</span>' : '') + '</b><span>' + (x.s.ratio === 1 ? 'Tout est à la maison' : x.s.have + '/' + x.s.total + ' à la maison') + (x.i.t ? ' · ' + x.i.t + ' min' : '') + '</span></span></button>';
  openSheet('<h2>' + slotLabel(slot) + ' · ' + dayName(day).toLowerCase() + '</h2>'
    + '<input name="q" type="search" placeholder="Chercher une idée…" aria-label="Chercher une idée" autocomplete="off">'
    + '<div class="chips"><button type="button" class="chip" data-quick="Restes">Restes</button><button type="button" class="chip" data-quick="Resto / à emporter">Resto / à emporter</button><button type="button" class="chip" data-quick="Chez quelqu\'un">Chez quelqu\'un</button></div>'
    + '<div class="pick" id="pickList">' + ideas.map(opt).join('') + '</div>'
    + '<details><summary class="note" style="cursor:pointer;font-weight:700">Autre chose (écrire le plat)</summary><div style="display:grid;gap:10px;margin-top:10px"><input name="free" placeholder="Nom du plat" maxlength="120"><textarea name="fing" placeholder="Ingrédients, un par ligne (facultatif)" style="min-height:70px"></textarea><button class="btn" value="free">Ajouter ce plat</button></div></details>'
    + '<div class="foot"><button class="btn ghost" value="cancel">Fermer</button></div>', {
    init: f => { f.q.oninput = () => { const q = norm(f.q.value); for (const b of f.querySelectorAll('[data-pick]')) { const i = ideaById(b.dataset.pick); b.hidden = q && !norm(i.title + ' ' + i.ing.join(' ')).includes(q) } } },
    click: (e, close) => {
      const p = e.target.closest('[data-pick]'); if (p) { const i = ideaById(p.dataset.pick); setMeal(day, slot, { title: i.title, recipe: i.id, ingredients: i.ing }); close(); return }
      const qk = e.target.closest('[data-quick]'); if (qk) { setMeal(day, slot, { title: qk.dataset.quick, ingredients: [] }); close() }
    },
    free: f => { const t = cap(f.free.value); if (!t) return; setMeal(day, slot, { title: t, ingredients: [...new Set(f.fing.value.split(/[\n,;]+/).map(cap).filter(Boolean))] }) }
  });
}
function mealSheet(day, slot) {
  const m = mealAt(day, slot); if (!m) return;
  const ing = m.ingredients || [];
  const st = n => hasHome(n) ? '<span class="ok">À la maison</span>' : (itemOf(n) || {}).list ? '<span class="on">Sur la liste</span>' : '<span class="no">Manque</span>';
  const miss = ing.filter(n => !hasHome(n) && !(itemOf(n) || {}).list);
  const idea = m.recipe && ideaById(m.recipe);
  openSheet('<h2>' + esc(m.title) + '</h2><p class="note">' + slotLabel(slot) + ' · ' + dayName(day) + ' ' + dayShort(day) + '</p>'
    + (ing.length ? '<ul class="ings">' + ing.map(n => '<li>' + esc(n) + st(n) + '</li>').join('') + '</ul>' : '<p class="note">Pas d\'ingrédients notés pour ce repas.</p>')
    + (idea && idea.note ? '<p class="note">' + esc(idea.note) + '</p>' : '')
    + (miss.length ? '<button class="btn" value="shop">Ajouter ce qui manque à la liste (' + miss.length + ')</button>' : '')
    + '<label>Déplacer au <select name="day">' + Array.from({ length: 14 }, (_, i) => ymd(dayAt(i - 1))).map(d => '<option value="' + d + '"' + (d === day ? ' selected' : '') + '>' + dayName(d) + ' ' + dayShort(d) + '</option>').join('') + '</select></label>'
    + '<div class="seg" role="group" aria-label="Moment">' + SLOTS.map(s => '<button type="button" data-ps="' + s.id + '" aria-pressed="' + (s.id === slot) + '">' + s.label + '</button>').join('') + '</div>'
    + '<div class="foot"><button class="btn ghost danger" value="del">Retirer</button><button class="btn ghost" value="change">Changer de plat</button><button class="btn" value="ok">OK</button></div>', {
    click: e => { const b = e.target.closest('[data-ps]'); if (b) for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b) },
    shop: () => { for (const n of miss) setItem(n, { list: true, cart: false }); toast('Ajouté à la liste de courses') },
    del: () => { delMeal(day, slot); toast(m.title + ' retiré', 'Annuler', () => setMeal(day, slot, m)) },
    change: () => setTimeout(() => pickSheet(day, slot), 50),
    ok: f => {
      const nd = f.day.value, ns = f.querySelector('[data-ps][aria-pressed=true]').dataset.ps;
      if (nd === day && ns === slot) return;
      const o = mealAt(nd, ns), other = o && { ...o }, moved = { ...m };
      if (other) { setMeal(nd, ns, moved); setMeal(day, slot, other) } // échange les deux repas
      else { delMeal(day, slot); setMeal(nd, ns, moved) }
    }
  });
}

/* ----- réglages ----- */
$('#gear').onclick = () => {
  const fams = S.fams.length > 1 ? '<label>Famille <select name="fam">' + S.fams.map((f, i) => '<option value="' + f.id + '"' + (f.id === S.fid ? ' selected' : '') + '>' + esc(f.name || 'Famille ' + (i + 1)) + '</option>').join('') + '</select></label>' : '';
  openSheet('<h2>Réglages</h2>' + fams
    + '<label>« Ce qui manque » regarde les repas des <select name="hz">' + [3, 5, 7, 10, 14].map(n => '<option' + (n === HORIZON() ? ' selected' : '') + ' value="' + n + '">' + n + ' prochains jours</option>').join('') + '</select></label>'
    + '<p class="note">Toujours considérés comme à la maison : ' + esc(window.BASE.join(', ')) + '.</p>'
    + '<p class="note">La liste, les repas et les recettes sont partagés avec les membres de votre famille Nubi. Les couleurs suivent celles choisies dans Nubi.</p>'
    + '<a class="btn ghost" href="../">Ouvrir Nubi</a><button type="button" class="btn ghost" data-logout>Se déconnecter</button>'
    + '<div class="foot"><button class="btn" value="ok">OK</button></div>', {
    ok: f => {
      localStorage.setItem('cr:horizon', f.hz.value);
      if (f.fam && +f.fam.value !== S.fid) { S.fid = +f.fam.value; localStorage.setItem('cr:fid', S.fid); S.items = []; S.meals = []; S.recipes = []; S.trips = []; readCache(); load(); listen() }
      render();
    }
  });
};

/* ---------- feuille générique ---------- */
// handlers : init(form), click(event, close), et une fonction par valeur de bouton (ok, del…) appelée avec le formulaire.
function openSheet(html, handlers = {}) {
  const dlg = $('#dlg'), f = $('#sheet');
  if (dlg.open) dlg.close();
  f.innerHTML = '<button type="button" class="icon x" aria-label="Fermer" data-x>✕</button>' + html;
  const close = () => dlg.close();
  f.onclick = e => { if (e.target.closest('[data-x]')) return close(); handlers.click && handlers.click(e, close) };
  const run = v => {
    if (v === 'ok' && !f.checkValidity()) return f.reportValidity();
    close(); if (v !== 'cancel' && handlers[v]) handlers[v](f);
  };
  f.onsubmit = e => { e.preventDefault(); run((e.submitter && e.submitter.value) || 'ok') };
  f.onkeydown = e => {
    if (e.key !== 'Enter' || !e.target.matches('input:not([type=checkbox])')) return;
    e.preventDefault();
    if (e.target.name === 'free') return run('free');
    if (e.target.type !== 'search' && f.querySelector('button[value=ok]')) run('ok');
  };
  dlg.showModal(); handlers.init && handlers.init(f);
  const first = f.querySelector('input:not([type=checkbox]):not([type=search]),textarea'); if (first && !first.value && matchMedia('(hover:hover)').matches) first.focus();
}
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) $('#dlg').close() });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { });
route();
