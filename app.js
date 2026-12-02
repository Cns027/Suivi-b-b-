/* Suivi de bébé — app installable (iPhone) synchronisée avec Supabase. */
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) };
const COL = { bib: 'var(--coral)', cou: 'var(--sage)', vit: 'var(--vit)', tmp: 'var(--tmp)', slp: 'var(--slp)' };
const DIAPER = { pipi: 'Pipi', caca: 'Caca', both: 'Pipi + caca' };
const fmtT = v => (+v).toFixed(1).replace('.', ',') + ' °C';
const FEVER = 38;
const FEVER_MSG = 'avant 3 mois, appelez votre médecin, le médecin de garde (1733) ou le 112 sans attendre.';

const cfg = window.BEBE_CONFIG;
const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const APP_URL = location.origin + location.pathname;

const S = { offset: 0, list: [], week: [], tab: 'day', members: {}, settings: { name: '', interval: 3, tz: 'Europe/Brussels', reminders: [] }, code: '', user: null, channel: null };
const dayDate = o => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o); return d };
const startOf = o => { const d = dayDate(o); d.setHours(0, 0, 0, 0); return d };

/* ---------- écrans ---------- */
function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id }
const msg = (el, text, kind = 'err') => { const m = $(el); m.textContent = text || ''; m.className = 'msg ' + kind };
function frErr(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Adresse e-mail pas encore confirmée : cliquez sur le lien reçu par e-mail, puis reconnectez-vous.';
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cette adresse : connectez-vous.';
  if (/Password should be/i.test(m)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/rate limit/i.test(m)) return 'Trop de tentatives, réessayez dans quelques minutes.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Pas de connexion internet.';
  return m;
}

/* ---------- connexion ---------- */
let signup = false;
function setMode(s) {
  signup = s;
  $('#authTitle').textContent = s ? 'Créer un compte' : 'Connexion';
  $('#authBtn').textContent = s ? 'Créer mon compte' : 'Se connecter';
  $('#toggleMode').textContent = s ? 'Déjà un compte ? Se connecter' : 'Pas encore de compte ? Créer un compte';
  $('#pw').autocomplete = s ? 'new-password' : 'current-password';
  msg('#authMsg', '');
}
$('#toggleMode').onclick = () => setMode(!signup);
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), password = $('#pw').value;
  $('#authBtn').disabled = true;
  try {
    if (signup) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: APP_URL } });
      if (error) throw error;
      if (!data.session) { setMode(false); msg('#authMsg', 'Compte créé. Ouvrez l\'e-mail de confirmation et cliquez sur le lien, puis revenez ici pour vous connecter.', 'info') }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (err) { msg('#authMsg', frErr(err)) }
  $('#authBtn').disabled = false;
};
$('#forgot').onclick = async () => {
  const email = $('#email').value.trim();
  if (!email) return msg('#authMsg', 'Entrez d\'abord votre adresse e-mail ci-dessus.');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
  msg('#authMsg', error ? frErr(error) : 'E-mail envoyé : ouvrez le lien pour choisir un nouveau mot de passe.', error ? 'err' : 'info');
};
$('#resetForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.auth.updateUser({ password: $('#newPw').value });
  if (error) return msg('#resetMsg', frErr(error));
  msg('#resetMsg', 'Mot de passe changé. Vous pouvez maintenant vous connecter dans l\'app.', 'info');
  setTimeout(route, 1500);
};
document.addEventListener('click', async e => { if (e.target.closest('[data-logout]')) { await sb.auth.signOut(); location.reload() } });

/* ---------- famille ---------- */
async function loadFamily() {
  const { data, error } = await sb.from('family').select('code,settings').maybeSingle();
  if (error) throw error;
  if (!data) return false;
  S.code = data.code; S.settings = { ...S.settings, ...data.settings };
  return true;
}
$('#joinForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.rpc('join_family', { p_code: $('#code').value });
  if (error) return msg('#famMsg', /incorrect/i.test(error.message) ? 'Code famille incorrect.' : frErr(error));
  route();
};
$('#createFam').onclick = async () => {
  const { error } = await sb.rpc('create_family');
  if (error) return msg('#famMsg', frErr(error));
  route();
};

let recovering = false;
async function route() {
  if (recovering) return show('scrReset');
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { show('scrAuth'); return }
  S.user = session.user;
  try {
    if (!(await loadFamily())) {
      const { data: exists } = await sb.rpc('family_exists');
      $('#createWrap').hidden = !!exists;
      $('#famIntro').textContent = exists ? 'Entrez le code famille affiché dans les réglages de l\'app de votre partenaire.' : 'Créez la famille, puis donnez le code à votre partenaire pour qu\'il ou elle vous rejoigne.';
      $('#joinForm').hidden = !exists;
      show('scrFamily'); return;
    }
  } catch (err) { show('scrFamily'); msg('#famMsg', frErr(err)); return }
  show('scrApp'); await loadMembers(); startApp();
}
async function loadMembers() {
  const { data } = await sb.from('members').select('user_id, initial');
  S.members = Object.fromEntries((data || []).map(m => [m.user_id, m.initial]));
  if (!S.members[S.user.id]) {
    const ini = (S.user.email || '?')[0].toUpperCase();
    const { error } = await sb.from('members').update({ initial: ini }).eq('user_id', S.user.id);
    if (!error) S.members[S.user.id] = ini;
  }
}
sb.auth.onAuthStateChange((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { recovering = true; show('scrReset') }
  if (ev === 'SIGNED_IN' && !recovering) setTimeout(route, 0);
});

/* ---------- données ---------- */
const rowToEv = r => ({ ...r, t: Date.parse(r.t), t_end: r.t_end ? Date.parse(r.t_end) : null });
async function loadEvents() {
  const from = startOf(Math.min(S.offset, 0) - 1), to = startOf(S.offset + 1);
  const { data, error } = await sb.from('events').select('*').gte('t', from.toISOString()).lt('t', to.toISOString()).order('t');
  if (error) { setSync('Erreur de chargement : ' + frErr(error)); return }
  S.list = data.map(rowToEv); setSync('Synchronisé ✓'); render();
  if (S.tab === 'week') loadWeek();
}
async function loadWeek() {
  const { data, error } = await sb.from('events').select('*').gte('t', startOf(-7).toISOString()).lt('t', startOf(1).toISOString()).order('t');
  if (error) { $('#wkCharts').textContent = 'Chargement impossible : ' + frErr(error); return }
  S.week = data.map(rowToEv); renderWeek();
}
let rt;
const reload = () => { clearTimeout(rt); rt = setTimeout(loadEvents, 250) };
let started = false;
function startApp() {
  if (started) { loadEvents(); return } started = true;
  S.channel = sb.channel('bebe')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, reload)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => loadMembers().then(render))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'family' }, p => { S.settings = { ...S.settings, ...p.new.settings }; render() })
    .subscribe();
  loadEvents(); updateNotifUI();
  $('#who').textContent = 'Connecté avec ' + (S.user.email || '');
  setInterval(() => { render(); if (S.tab === 'week') renderWeek() }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadFamily().then(render).catch(() => { }); loadEvents() } });
}
const evs = k => S.list.filter(e => key(new Date(e.t)) === k).sort((a, b) => a.t - b.t);
async function addEvent(ev) {
  const row = { ...ev, t: new Date(ev.t).toISOString(), t_end: ev.t_end ? new Date(ev.t_end).toISOString() : null };
  const { error } = await sb.from('events').insert(row);
  if (error) { toast('Échec de l\'enregistrement : ' + frErr(error)); return }
  reload();
}
async function delEvent(ev) {
  const { error } = await sb.from('events').delete().eq('id', ev.id);
  if (error) { toast('Suppression impossible'); return }
  S.list = S.list.filter(x => x.id !== ev.id); render();
  const { created_at, ...back } = ev;
  toast('Entrée supprimée', async () => { await sb.from('events').insert({ ...back, t: new Date(ev.t).toISOString(), t_end: ev.t_end ? new Date(ev.t_end).toISOString() : null }); reload() });
}
let saving = Promise.resolve();
function saveSettings() {
  const v = JSON.parse(JSON.stringify(S.settings));
  saving = saving.then(async () => { const { error } = await sb.from('family').update({ settings: v }).eq('id', 1); if (error) toast('Réglages non enregistrés') });
  render();
}
const setSync = t => { $('#sync').textContent = t };

/* ---------- affichage ---------- */
function lastOf(type) { const all = [...evs(key(dayDate(-1))), ...evs(key(dayDate(0)))].filter(e => e.type === type); return all[all.length - 1] }
function dur(ms) { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad(m % 60) }
// Sommeil : durée passée à dormir pendant une journée donnée (siestes à cheval sur minuit comptées pour leur part).
function sleepMs(list, o) {
  const a = startOf(o).getTime(), b = startOf(o + 1).getTime();
  return list.filter(e => e.type === 'slp').reduce((s, e) => s + Math.max(0, Math.min(e.t_end || Date.now(), b) - Math.max(e.t, a)), 0);
}
const hmDur = ms => { const m = Math.round(ms / 60000); return Math.floor(m / 60) + ' h ' + pad(m % 60) };
const sleeping = () => S.list.filter(e => e.type === 'slp' && !e.t_end).sort((a, b) => b.t - a.t)[0];
function render() {
  const k = key(dayDate(S.offset)), list = evs(k);
  $('#sSlp').textContent = hmDur(sleepMs(S.list, S.offset));
  const zz = sleeping();
  $('#sleepBar').hidden = !zz;
  if (zz) $('#sleepTxt').textContent = 'Dort depuis ' + dur(Date.now() - zz.t) + ' (' + hm(zz.t) + ')';
  $('#actSlp span').textContent = zz ? 'Réveil' : 'Sommeil';
  $('#title').textContent = S.settings.name ? 'Suivi de ' + S.settings.name : 'Suivi de bébé';
  $('#day').textContent = S.offset === 0 ? 'Aujourd\'hui' : S.offset === -1 ? 'Hier' : dayDate(S.offset).toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' });
  $('#next').disabled = S.offset >= 0; $('#next').style.opacity = S.offset >= 0 ? .35 : 1;
  const bibs = list.filter(e => e.type === 'bib'), cou = list.filter(e => e.type === 'cou');
  $('#sMl').textContent = bibs.reduce((s, e) => s + (+e.ml || 0), 0) + ' ml';
  $('#sBib').textContent = bibs.length;
  $('#sPipi').textContent = cou.filter(e => e.kind !== 'caca').length;
  $('#sCaca').textContent = cou.filter(e => e.kind !== 'pipi').length;
  const lb = lastOf('bib'), iv = +S.settings.interval;
  if (lb) { $('#since').textContent = dur(Date.now() - lb.t); $('#sinceTxt').textContent = 'depuis le dernier biberon (' + lb.ml + ' ml à ' + hm(lb.t) + ')' + (iv ? ' · prochain vers ' + hm(lb.t + iv * 3600000) : '') }
  else { $('#since').textContent = '—'; $('#sinceTxt').textContent = 'Aucun biberon noté pour l\'instant' }
  const lt = lastOf('tmp'), te = $('#temp');
  if (lt) { te.hidden = false; const hot = +lt.c >= FEVER; te.className = 'temp' + (hot ? ' hot' : ''); te.textContent = (hot ? 'Fièvre : ' : 'Dernière température : ') + fmtT(lt.c) + ' à ' + hm(lt.t) + (hot ? ' — ' + FEVER_MSG : '') }
  else te.hidden = true;
  $('#log').innerHTML = list.length ? list.slice().reverse().map(e => {
    const d = e.type === 'slp' ? (e.t_end ? hmDur(e.t_end - e.t) + ' (jusqu\'à ' + hm(e.t_end) + ')' : 'en cours') : e.type === 'bib' ? esc(e.ml) + ' ml' : e.type === 'cou' ? esc(DIAPER[e.kind] || 'Couche') : e.type === 'tmp' ? fmtT(e.c) + (+e.c >= FEVER ? ' · fièvre' : '') : esc(e.name || 'Vitamine');
    const lbl = e.type === 'bib' ? 'Biberon' : e.type === 'cou' ? 'Change' : e.type === 'tmp' ? 'Température' : e.type === 'slp' ? 'Sommeil' : 'Vitamine';
    const ini = S.members[e.created_by];
    return `<li><time>${hm(e.t)}</time><span class="dot" style="background:${COL[e.type]}"><svg><use href="#i-${e.type}"/></svg></span><div><div class="d">${lbl} · ${d}${ini ? `<span class="who" title="Noté par ${esc(ini)}">${esc(ini)}</span>` : ''}</div>${e.note ? `<div class="n">${esc(e.note)}</div>` : ''}</div><button class="del" data-del="${esc(e.id)}" aria-label="Supprimer">×</button></li>`
  }).join('') : '<li class="empty" style="display:block">Rien de noté ce jour-là. Utilisez les boutons ci-dessus.</li>';
  renderRems(); checkAlerts();
  if (document.activeElement !== $('#name')) $('#name').value = S.settings.name || '';
  $('#interval').value = String(S.settings.interval);
  $('#famCode').textContent = S.code || '—';
  if (document.activeElement !== $('#myInit')) $('#myInit').value = S.members[S.user && S.user.id] || '';
}
function remState(r) {
  const today = evs(key(dayDate(0))).filter(e => e.type === 'vit' && e.rid === r.id);
  if (today.length) return { cls: 'ok', txt: 'Donnée à ' + hm(today[0].t) };
  const [h, m] = r.time.split(':').map(Number), due = new Date(); due.setHours(h, m, 0, 0);
  const diff = Date.now() - due;
  if (diff < 0) return { cls: 'wait', txt: 'À venir' };
  return diff > 3600000 ? { cls: 'late', txt: 'En retard', due: 1 } : { cls: 'due', txt: 'À donner', due: 1 };
}
function renderRems() {
  const rs = (S.settings.reminders || []).slice().sort((a, b) => a.time.localeCompare(b.time));
  $('#rems').innerHTML = rs.length ? rs.map(r => {
    const st = remState(r);
    return `<div class="rem"><time>${esc(r.time)}</time><b>${esc(r.name)}</b><span class="tag ${st.cls}">${st.txt}</span><button class="del" data-rdel="${esc(r.id)}" aria-label="Supprimer le rappel">×</button></div>`
  }).join('') : '<div class="empty">Aucun rappel. Ajoutez la vitamine D, K… avec son heure.</div>';
}
function checkAlerts() {
  const out = [];
  for (const r of S.settings.reminders || []) {
    if (remState(r).due) out.push(`<div class="alert"><span>${esc(r.name)} · prévue à ${esc(r.time)}</span><button data-give="${esc(r.id)}">C'est donné</button></div>`)
  }
  const lb = lastOf('bib'), iv = +S.settings.interval;
  if (lb && iv && Date.now() - lb.t > iv * 3600000) out.push(`<div class="alert"><span>Biberon prévu vers ${hm(lb.t + iv * 3600000)}</span><button data-open="bib">Noter</button></div>`);
  $('#alerts').innerHTML = out.join('');
}

/* ---------- résumé 7 jours ---------- */
function weekDays() {
  const out = [];
  for (let o = -6; o <= 0; o++) {
    const k = key(dayDate(o)), l = S.week.filter(e => key(new Date(e.t)) === k);
    const bib = l.filter(e => e.type === 'bib'), cou = l.filter(e => e.type === 'cou'), tmp = l.filter(e => e.type === 'tmp').map(e => +e.c);
    out.push({
      o, k, today: o === 0, any: l.length > 0,
      lab: o === 0 ? 'Aujourd\'hui' : dayDate(o).toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric' }),
      ml: bib.reduce((s, e) => s + (+e.ml || 0), 0), nb: bib.length, slp: sleepMs(S.week, o),
      pipi: cou.filter(e => e.kind !== 'caca').length, caca: cou.filter(e => e.kind !== 'pipi').length,
      tmin: tmp.length ? Math.min(...tmp) : null, tmax: tmp.length ? Math.max(...tmp) : null, tn: tmp.length,
    });
  }
  return out;
}
function bars(title, days, val, txt, wide) {
  const max = Math.max(1, ...days.map(val));
  return `<div class="chart"><h3>${title}</h3><div class="bars">${days.map(d => {
    const v = val(d);
    return `<div class="bar"${wide ? ' style="grid-template-columns:var(--lw,76px) minmax(0,1fr) 140px"' : ''} title="${esc(d.lab)} : ${esc(txt(d))}"><span class="lab${d.today ? ' now' : ''}">${esc(d.lab)}</span><div class="track"><div class="fill${d.today ? ' part' : ''}" style="width:${v ? Math.max(2, v / max * 100) : 0}%"></div></div><span class="val">${txt(d)}</span></div>`
  }).join('')}</div></div>`;
}
function renderWeek() {
  const days = weekDays(), full = days.filter(d => !d.today && d.any), n = full.length;
  const avg = f => n ? full.reduce((s, d) => s + f(d), 0) / n : null;
  const a = { ml: avg(d => d.ml), nb: avg(d => d.nb), slp: avg(d => d.slp), cou: avg(d => d.pipi + d.caca) };
  $('#wkAvg').innerHTML = n ? [
    [Math.round(a.ml) + ' ml', 'bus par jour'], [a.nb.toFixed(1).replace('.', ','), 'biberons par jour'],
    [hmDur(a.slp), 'de sommeil par jour'], [a.cou.toFixed(1).replace('.', ','), 'couches par jour'],
  ].map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('') : '';
  if (!days.some(d => d.any)) { $('#wkCharts').innerHTML = '<div class="empty" style="margin-top:14px">Pas encore de données sur ces 7 jours.</div>'; return }
  const temps = days.filter(d => d.tn);
  $('#wkCharts').innerHTML =
    bars('Lait bu par jour', days, d => d.ml, d => d.ml ? `${d.ml} ml <small>· ${d.nb} bib.</small>` : '—') +
    bars('Sommeil par jour', days, d => d.slp, d => d.slp ? hmDur(d.slp) : '—') +
    bars('Couches par jour', days, d => d.pipi + d.caca, d => d.pipi + d.caca ? `${d.pipi} pipi${d.pipi > 1 ? 's' : ''} · ${d.caca} caca${d.caca > 1 ? 's' : ''}` : '—', true) +
    `<div class="chart"><h3>Température</h3>${temps.length ? `<ul class="temps">${temps.map(d => `<li><span>${esc(d.lab)}</span><span class="${d.tmax >= FEVER ? 'hot' : ''}">${d.tn > 1 ? fmtT(d.tmin) + ' – ' : ''}${fmtT(d.tmax)}${d.tmax >= FEVER ? ' · fièvre' : ''} <small>(${d.tn} relevé${d.tn > 1 ? 's' : ''})</small></span></li>`).join('')}</ul>` : '<p class="note">Aucune température notée cette semaine.</p>'}</div>`;
}
function weekText() {
  const days = weekDays(), name = S.settings.name || 'bébé';
  const lines = [`Résumé des 7 derniers jours — ${name}`, ''];
  for (const d of days) {
    if (!d.any) { lines.push(`${d.lab} : rien de noté`); continue }
    const p = [`${d.ml} ml en ${d.nb} biberon${d.nb > 1 ? 's' : ''}`, `sommeil ${hmDur(d.slp)}`, `${d.pipi} pipi${d.pipi > 1 ? 's' : ''}, ${d.caca} caca${d.caca > 1 ? 's' : ''}`];
    if (d.tn) p.push(`température ${d.tn > 1 ? fmtT(d.tmin) + ' à ' : ''}${fmtT(d.tmax)}`);
    lines.push(`${d.lab}${d.today ? ' (en cours)' : ''} : ${p.join(' · ')}`);
  }
  return lines.join('\n');
}
$('#copyWeek').onclick = async () => { try { await navigator.clipboard.writeText(weekText()); toast('Résumé copié : collez-le dans un message ou une note.') } catch { toast('Copie impossible sur cet appareil') } };

/* ---------- saisie ---------- */
const dlg = $('#dlg'), sheet = $('#sheet');
const timeField = () => `<label class="f">Heure<input type="time" name="t" value="${hm(Date.now())}" required></label>`;
function stampFrom(v) { const d = dayDate(S.offset); const [h, m] = v.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime() }
const foot = `<div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
function open(kind) {
  if (kind === 'slp') {
    const zz = sleeping();
    if (zz) return wake(zz);
    sheet.innerHTML = `<h2>Sommeil</h2>
    <label class="f">Endormi à<input type="time" name="t" value="${hm(Date.now())}" required></label>
    <label class="f">Réveillé à (laisser vide s'il dort encore)<input type="time" name="te"></label>
    <label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. dans le cosy, en voiture"></label>${foot}`;
    sheet.onclick = null; sheet.dataset.kind = 'slp'; sheet.get = () => ({});
    return dlg.showModal();
  }
  if (kind === 'bib') {
    const lb = lastOf('bib'); let ml = lb ? +lb.ml : 90;
    sheet.innerHTML = `<h2>Biberon</h2><div class="qty"><button type="button" data-d="-10" aria-label="Moins 10 ml">−</button><output id="ml">${ml} ml</output><button type="button" data-d="10" aria-label="Plus 10 ml">+</button></div>
    <div class="chips">${[30, 60, 90, 120, 150, 180].map(v => `<button type="button" class="chip" data-ml="${v}" aria-pressed="${v === ml}">${v} ml</button>`).join('')}</div>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. a régurgité un peu"></label>${foot}`;
    const set = v => { ml = Math.max(0, Math.min(400, v)); $('#ml').textContent = ml + ' ml'; sheet.querySelectorAll('[data-ml]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ml === ml)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(ml + +b.dataset.d); if (b.dataset.ml) set(+b.dataset.ml) };
    sheet.dataset.kind = 'bib'; sheet.get = () => ({ ml });
  } else if (kind === 'cou') {
    let k = 'pipi';
    sheet.innerHTML = `<h2>Change de couche</h2><div class="chips">${Object.entries(DIAPER).map(([v, l]) => `<button type="button" class="chip" data-k="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. selles jaunes, liquides"></label>${foot}`;
    sheet.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; k = b.dataset.k; sheet.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    sheet.dataset.kind = 'cou'; sheet.get = () => ({ kind: k });
  } else if (kind === 'tmp') {
    const lt = lastOf('tmp'); let c = lt ? Math.round(+lt.c * 10) / 10 : 37;
    sheet.innerHTML = `<h2>Température</h2><div class="qty"><button type="button" data-d="-1" aria-label="Moins 0,1 degré">−</button><output id="cv">${fmtT(c)}</output><button type="button" data-d="1" aria-label="Plus 0,1 degré">+</button></div>
    <div class="chips">${[36.5, 37, 37.5, 38, 38.5, 39].map(v => `<button type="button" class="chip" data-c="${v}" aria-pressed="${v === c}">${fmtT(v)}</button>`).join('')}</div>
    <p class="note" id="cw" style="margin:0"></p>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. rectale, après le bain"></label>${foot}`;
    const set = v => { c = Math.round(Math.max(34, Math.min(42, v)) * 10) / 10; $('#cv').textContent = fmtT(c); $('#cw').textContent = c >= FEVER ? 'Fièvre (38 °C ou plus) : ' + FEVER_MSG : ''; sheet.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === c)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(c + +b.dataset.d / 10); if (b.dataset.c) set(+b.dataset.c) };
    sheet.dataset.kind = 'tmp'; sheet.get = () => ({ c }); set(c);
  } else {
    const rs = S.settings.reminders || []; let rid = (rs.find(r => remState(r).due) || rs[0] || {}).id || '';
    sheet.innerHTML = `<h2>Vitamine donnée</h2>${rs.length ? `<div class="chips">${rs.map(r => `<button type="button" class="chip" data-r="${esc(r.id)}" aria-pressed="${r.id === rid}">${esc(r.name)}</button>`).join('')}</div>` : ''}
    <label class="f">Autre (facultatif)<input name="other" maxlength="100" placeholder="Nom si ce n'est pas un rappel"></label>${timeField()}${foot}`;
    sheet.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; rid = b.dataset.r; sheet.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    sheet.dataset.kind = 'vit'; sheet.get = () => ({ rid });
  }
  dlg.showModal();
}
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'ok') return;
  const f = new FormData(sheet), t = stampFrom(f.get('t')), k = sheet.dataset.kind, note = (f.get('note') || '').trim() || null, v = sheet.get();
  if (k === 'slp') {
    let te = f.get('te') ? stampFrom(f.get('te')) : null;
    if (te !== null && te < t) te += 86400000;
    if (te !== null && te > Date.now() + 60000) return toast('L\'heure de réveil est dans le futur.');
    addEvent({ type: 'slp', t, t_end: te, note });
  } else if (k === 'vit') {
    const other = (f.get('other') || '').trim(), r = (S.settings.reminders || []).find(x => x.id === v.rid);
    if (other) addEvent({ type: 'vit', t, name: other }); else if (r) addEvent({ type: 'vit', t, name: r.name, rid: r.id });
  } else addEvent({ type: k, t, note, ...v });
  dlg.returnValue = '';
});

let undoFn = null, tt;
function toast(m, undo) { $('#toastTxt').textContent = m; undoFn = undo; $('#undo').hidden = !undo; $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('#toast').hidden = true, 5000) }
$('#undo').onclick = () => { undoFn && undoFn(); $('#toast').hidden = true };

document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) return open(o.dataset.open);
  const d = e.target.closest('[data-del]'); if (d) { const ev = S.list.find(x => x.id === d.dataset.del); if (ev) delEvent(ev); return }
  const g = e.target.closest('[data-give]'); if (g) { const r = S.settings.reminders.find(x => x.id === g.dataset.give); if (r) addEvent({ type: 'vit', t: Date.now(), name: r.name, rid: r.id }); return }
  const rd = e.target.closest('[data-rdel]'); if (rd) { S.settings.reminders = S.settings.reminders.filter(r => r.id !== rd.dataset.rdel); saveSettings() }
});
async function wake(e) {
  const { error } = await sb.from('events').update({ t_end: new Date().toISOString() }).eq('id', e.id);
  if (error) return toast('Échec : ' + frErr(error));
  toast('Réveil noté après ' + hmDur(Date.now() - e.t)); reload();
}
$('#wake').onclick = () => { const z = sleeping(); if (z) wake(z) };
let it; $('#myInit').oninput = () => { clearTimeout(it); it = setTimeout(async () => {
  const v = $('#myInit').value.trim().toUpperCase().slice(0, 2); if (!v) return;
  const { error } = await sb.from('members').update({ initial: v }).eq('user_id', S.user.id);
  if (error) toast('Initiale non enregistrée'); else { S.members[S.user.id] = v; render() } }, 700) };
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
function setTab(t) {
  S.tab = t;
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === t);
  $('#viewDay').hidden = t !== 'day'; $('#viewWeek').hidden = t !== 'week';
  if (t === 'week') { $('#wkCharts').textContent = 'Chargement…'; loadWeek() }
}
$('#prev').onclick = () => { S.offset--; render(); loadEvents() };
$('#next').onclick = () => { if (S.offset < 0) { S.offset++; render(); loadEvents() } };
$('#addRem').onsubmit = e => { e.preventDefault(); S.settings.reminders = [...(S.settings.reminders || []), { id: 'r' + Date.now().toString(36), name: $('#rName').value.trim(), time: $('#rTime').value }]; $('#rName').value = ''; saveSettings() };
let nt; $('#name').oninput = () => { clearTimeout(nt); nt = setTimeout(() => { S.settings.name = $('#name').value.trim(); saveSettings() }, 700) };
$('#interval').onchange = () => { S.settings.interval = +$('#interval').value; saveSettings() };
$('#copyCode').onclick = async () => { try { await navigator.clipboard.writeText(S.code); toast('Code copié') } catch { toast('Code : ' + S.code) } };

/* ---------- notifications push ---------- */
const standalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const FN = cfg.url + '/functions/v1/rappels';
function b64ToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)) }
async function updateNotifUI() {
  const note = $('#notifNote'), btn = $('#notif');
  if (isIOS && !standalone()) { note.textContent = 'Pour recevoir les rappels sur cet iPhone, installez d\'abord l\'app : dans Safari, touchez le bouton Partager puis « Sur l\'écran d\'accueil », et ouvrez l\'app depuis l\'icône.'; btn.hidden = true; return }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) { note.textContent = 'Ce navigateur ne gère pas les notifications. Les rappels restent affichés en haut de l\'app.'; btn.hidden = true; return }
  const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  const on = sub && Notification.permission === 'granted';
  note.textContent = on ? 'Notifications activées sur ce téléphone : rappels vitamines et biberon, même quand l\'app est fermée.' : 'Recevez les rappels vitamines et biberon même quand l\'app est fermée.';
  btn.hidden = !!on; $('#testNotif').hidden = !on;
}
$('#notif').onclick = async () => {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications refusées. Réglages iPhone › Notifications › Bébé pour les autoriser.'); return }
    const r = await fetch(FN + '?vapid=1', { headers: { apikey: cfg.key } }); const { publicKey } = await r.json();
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(publicKey) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, sub: j, user_id: S.user.id });
    if (error) throw error;
    toast('Notifications activées'); updateNotifUI();
  } catch (err) { toast('Activation impossible : ' + frErr(err)) }
};
$('#testNotif').onclick = async () => {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'test' }) });
  toast(r.ok ? 'Test envoyé : la notification arrive dans quelques secondes.' : 'Le test a échoué.');
};

/* ---------- démarrage ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
if (/type=recovery/.test(location.hash)) recovering = true;
route();
}
