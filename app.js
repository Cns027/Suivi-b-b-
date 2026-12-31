/* Nubi — suivi de bébé, app installable (iPhone) synchronisée avec Supabase. */
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) };
const COL = { bib: 'var(--coral)', cou: 'var(--sage)', vit: 'var(--vit)', tmp: 'var(--tmp)', med: 'var(--med)', rep: 'var(--rep)', slp: 'var(--slp)', pot: 'var(--pot)', sei: 'var(--sei)', tir: 'var(--tir)', bai: 'var(--bai)', popo: 'var(--rep)', eau: 'var(--eau)', col: 'var(--rep)' };
const SIDE = { g: 'Gauche', d: 'Droit', gd: 'Les deux' };
const SIDE_TXT = { g: 'sein gauche', d: 'sein droit', gd: 'les deux seins' };
const MEAL = { pdj: 'Petit-déjeuner', diner: 'Dîner', gouter: 'Goûter', souper: 'Souper', collation: 'Collation' };
const QTY = { tout: 'Tout mangé', bien: 'Bien mangé', peu: 'Un peu', rien: 'Rien mangé' };
const POT = { pipi: 'Pipi au pot', caca: 'Caca au pot', both: 'Pipi + caca', acc: 'Accident' };
const SLP = { sieste: 'Sieste', nuit: 'Nuit' };
const DIAPER = { pipi: 'Pipi', caca: 'Caca', both: 'Pipi + caca' };
const STOOL = { jaune: { l: 'Jaune', c: '#d9b13b' }, verte: { l: 'Verte', c: '#7d8f3a' }, brune: { l: 'Brune', c: '#8a5a2b' }, pale: { l: 'Pâle', c: '#e9e4d2' } };
const PALE_MSG = 'Selles pâles (blanches, grises ou couleur mastic) : signalez-le rapidement à votre médecin ou à l\'ONE, même si bébé va bien. Cela peut indiquer un problème de foie.';
const fmtT = v => (+v).toFixed(1).replace('.', ',') + ' °C';
const FEVER = 38;
const FEVER_MSG = 'avant 3 mois, appelez votre médecin, le médecin de garde (1733) ou le 112 sans attendre.';

// Numéro de version : toujours le même que CACHE dans sw.js (vérifié par tests/maj.js).
const VERSION = 102;
const cfg = window.BEBE_CONFIG;
// Compte les envois en cours, pour ne jamais recharger l'app avant qu'une note soit enregistrée.
let sending = 0;
const countFetch = async (u, o) => {
  if (!o || !o.method || o.method === 'GET') return fetch(u, o);
  sending++; try { return await fetch(u, o) } finally { sending-- }
};
const sb = window.supabase.createClient(cfg.url, cfg.key, { global: { fetch: countFetch }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const APP_URL = location.origin + location.pathname;
// Politique de confidentialité et conditions : version en vigueur. Si le compte n'a pas accepté cette version, on la redemande.
const POLICY_VERSION = '2026-12-06';

const S = { offset: 0, list: [], week: [], tab: 'home', sub: 'gro', filter: 'all', stampOff: 0, members: {}, settings: { name: '', interval: 3, tz: 'Europe/Brussels', reminders: [] }, code: '', user: null, channel: null };
const dayDate = o => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o); return d };
const startOf = o => { const d = dayDate(o); d.setHours(0, 0, 0, 0); return d };

/* ---------- écrans ---------- */
function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (S.look) applyLook() }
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
  $('#consentWrap').hidden = !s; $('#consent').required = s;
  msg('#authMsg', '');
}
$('#toggleMode').onclick = () => setMode(!signup);
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), password = $('#pw').value;
  $('#authBtn').disabled = true;
  try {
    if (signup) {
      // La version de la politique acceptée est enregistrée avec la date du serveur (preuve du consentement).
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: APP_URL, data: { policy_version: POLICY_VERSION } } });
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
// À la déconnexion, ce téléphone ne reçoit plus les rappels de ce compte (utile si le téléphone change de mains).
async function forgetPush() {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 1500))]);
    const sub = reg && reg.pushManager && await reg.pushManager.getSubscription();
    if (sub) { await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
  } catch { }
}
document.addEventListener('click', async e => { if (e.target.closest('[data-logout]')) { await forgetPush(); localStorage.removeItem('palNow'); await sb.auth.signOut(); location.reload() } });

/* ---------- famille ---------- */
// Un compte peut faire partie de plusieurs familles. La famille affichée est celle du bébé affiché.
async function loadFamily() {
  const { data, error } = await sb.from('family').select('id,code,name,kind,settings,profile').order('id');
  if (error) throw error;
  if (!data || !data.length) return false;
  // Les espaces crèche ont leur propre écran : leurs enfants ne sont pas dans la barre des bébés.
  S.fams = data.filter(f => f.kind !== 'creche'); S.creches = data.filter(f => f.kind === 'creche');
  await loadBabies(S.fams[0]);
  return true;
}
S.fams = []; S.creches = []; S.ckids = []; S.fid = null;
const allFams = () => [...S.fams, ...S.creches];
const famOf = b => (b && allFams().find(f => f.id === b.family_id)) || S.fams[0];
const famCur = () => S.fams.find(f => f.id === S.fid) || S.fams[0];
const famName = f => f ? (f.name || (f.kind === 'creche' ? 'Crèche' : 'Famille ' + (S.fams.indexOf(f) + 1))) : '';
const famShort = f => { const n = famName(f); return n.replace(/^famille\s+(de\s+|d['’]\s*)?/i, '') || n };
const famBabies = f => f && f.kind === 'creche' ? S.ckids.filter(b => b.family_id === f.id) : S.babies.filter(b => famOf(b) === f);
/* ---------- plusieurs bébés ---------- */
S.babies = []; S.bid = localStorage.getItem('bid') || '';
const babyRow = () => S.babies.find(b => b.id === S.bid);
async function loadBabies(fam) {
  const { data, error } = await sb.from('babies').select('*').order('sort').order('created_at');
  if (error) throw error;
  // Les bébés sont rangés famille par famille.
  const fo = b => S.fams.indexOf(famOf(b)), cre = b => S.creches.some(c => c.id === b.family_id);
  S.ckids = data.filter(cre);
  S.babies = data.filter(b => !cre(b)).sort((a, b) => fo(a) - fo(b));
  if (!S.babies.length && fam) {
    const fs = fam.settings || {};
    const { data: b, error: e2 } = await sb.from('babies').insert({ name: fs.name || '', profile: fam.profile || {}, settings: { interval: fs.interval ?? 3, reminders: fs.reminders || [] }, family_id: fam.id }).select().single();
    if (e2) throw e2; S.babies = [b];
  }
  if (!S.babies.length) { renderBabyBar(); return }
  if (!babyRow()) S.bid = (S.babies.find(b => b.id === localStorage.getItem('bid:' + (S.fid || ''))) || S.babies[0]).id;
  applyBaby();
}
function applyBaby() {
  const b = babyRow(); if (!b) return;
  const f = famOf(b);
  if (f) { S.fid = f.id; S.code = f.code; S.fam = f.settings || {}; localStorage.setItem('bid:' + f.id, S.bid) }
  setMemberList();
  localStorage.setItem('bid', S.bid);
  S.settings = { tz: 'Europe/Brussels', ...S.fam, interval: 3, reminders: [], ...(b.settings || {}), name: b.name || '' };
  S.profile = b.profile || {};
  applyLook(); renderBabyBar();
}
// Barre des bébés. Plusieurs familles : chaque prénom porte le nom de sa famille ;
// au-delà de 5 enfants, un bouton « Famille ▾ » choisit la famille et seuls ses bébés sont affichés.
function renderBabyBar() {
  const bar = $('#babyBar'), mf = S.fams.length > 1, pick = mf && S.babies.length > 5, cur = famCur();
  const show = S.babies.length > 1 || mf || S.creches.length > 0;
  bar.hidden = !show; document.body.classList.toggle('multi', show);
  bar.classList.toggle('sub', (mf && !pick) || S.creches.length > 0);
  const chip = b => `<button data-baby="${esc(b.id)}" aria-pressed="${b.id === S.bid}"><span>${palDot(b)}${esc(b.name || 'Bébé')}</span>${mf && !pick ? `<small>${esc(famShort(famOf(b)))}</small>` : ''}</button>`;
  bar.innerHTML = pick
    ? `<button class="fampick" data-fampick aria-haspopup="dialog" aria-label="Changer de famille (${esc(famName(cur))})"><span>${esc(famShort(cur))}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><i class="bsep" aria-hidden="true"></i>` + famBabies(cur).map(chip).join('')
    : S.babies.map(chip).join('');
  bar.innerHTML += S.creches.map(c => `<button data-creche="${c.id}" class="cre"><span>${esc(c.name || 'Crèche')}</span><small>Crèche</small></button>`).join('');
  const sel = bar.querySelector('[aria-pressed=true]'); if (sel && sel.scrollIntoView && bar.scrollWidth > bar.clientWidth) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  const bl = $('#babyList'), mine = mf ? famBabies(cur) : S.babies, many = mine.length > 1;
  const bh = $('#babiesHead'); if (bh) bh.textContent = mf ? 'Bébés · ' + famName(cur) : 'Bébés';
  if (bl) bl.innerHTML = mine.map(b => `<div class="brow"><b>${palDot(b)}${esc(b.name || 'Bébé')}</b><span class="note" style="margin:0">${esc(ageText(b.profile || {}))}</span>${b.id === S.bid ? '<span class="tag ok">Affiché</span>' : `<button class="btn ghost sm" data-baby="${esc(b.id)}">Afficher</button>`}${many ? `<button class="del" data-bdel="${esc(b.id)}" aria-label="Retirer ${esc(b.name || 'ce bébé')}">×</button>` : ''}</div>`).join('');
  renderFams();
}
function switchBaby(id) {
  if (id === S.bid || !S.babies.some(b => b.id === id)) return;
  S.bid = id; applyBaby();
  S.list = []; S.week = []; S.rdv = []; S.vac = []; S.growth = []; S.q = []; S.ms = []; S.popos = [];
  const sp = S.tab === 'set' ? S.sp : '', fp = S.tab === 'fiche' ? S.fp : '';
  render(); setTab(S.tab); if (sp) setPage(sp); if (fp) setFp(fp); // dans les réglages et la fiche, on reste sur la même page
  loadEvents(); loadRdv(); loadVac(); loadGrowth(); loadQ(); loadMs();
  if (S.tab === 'fiche') renderFiche();
}
function openBaby() {
  // Une couleur encore libre est proposée, pour bien distinguer les enfants.
  const free = PALS.find(p => !S.babies.some(x => palOf(x)[0] === p[0])) || PALS[0];
  let pal = free[0];
  sheet.innerHTML = `<h2>Ajouter un bébé</h2>
  <label class="f">Prénom<input name="bname" required maxlength="50" placeholder="Prénom"></label>
  <div class="split"><label class="f">Date de naissance<input type="date" name="birthDate"></label><label class="f">Sexe<select name="sex"><option value="">—</option><option value="F">Fille</option><option value="M">Garçon</option></select></label></div>
  <label class="f">Alimentation<select name="feeding"><option value="bib">Biberon seul</option><option value="sein">Allaitement seul</option><option value="mixte">Allaitement et biberon</option></select></label>
  <div class="palf"><span id="npalL">Couleur</span><div class="pals" id="npals" role="group" aria-labelledby="npalL">${palBtns(free[0])}</div></div>
  <p class="note" style="margin:0">Chaque bébé a son propre journal, ses courbes, son agenda, sa fiche et ses rappels. Les pastilles en haut de l'écran permettent de passer de l'un à l'autre.</p>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Ajouter</button></div>`;
  sheet.onclick = e => { const x = e.target.closest('#npals [data-pal]'); if (x) { pal = x.dataset.pal; $('#npals').innerHTML = palBtns(pal) } };
  sheet.oninput = null; sheet.dataset.kind = 'baby'; sheet.get = () => ({ pal }); showDlg();
}
function openDelBaby(id) {
  const b = S.babies.find(x => x.id === id); if (!b) return;
  const n = b.name || 'Bébé';
  sheet.innerHTML = `<h2>Retirer ${esc(n)} ?</h2>
  <p style="margin:0">Tout ce qui concerne ${esc(n)} sera effacé pour toute la famille : journal, courbes, agenda, questions, fiche, vaccins, premières fois et rappels. La copie de la nuit dernière reste récupérable 14 jours (Réglages › Compte et données).</p>
  <label class="f">Pour confirmer, écrivez le prénom<input name="confirm" autocomplete="off" placeholder="${esc(n)}"></label>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn danger" value="ok" disabled>Retirer</button></div>`;
  const ok = sheet.querySelector('[value=ok]');
  sheet.oninput = () => { ok.disabled = sheet.querySelector('[name=confirm]').value.trim().toLowerCase() !== n.toLowerCase() };
  sheet.onclick = null; sheet.dataset.kind = 'delbaby'; sheet.get = () => ({ id }); showDlg();
}
async function delBaby() {
  const { id } = sheet.get(), b = S.babies.find(x => x.id === id); if (!b || famBabies(famOf(b)).length < 2) return;
  const { error } = await sb.from('babies').delete().eq('id', id);
  if (error) return toast('Suppression impossible : ' + frErr(error));
  S.babies = S.babies.filter(x => x.id !== id);
  toast((b.name || 'Bébé') + ' a été retiré' + (b.profile && b.profile.sex === 'F' ? 'e' : ''));
  if (S.bid === id) { S.bid = ''; switchBaby(famBabies(famOf(b))[0].id) } else renderBabyBar();
}
async function saveBaby() {
  const f = new FormData(sheet), name = String(f.get('bname') || '').trim(); if (!name) return;
  const profile = {}; for (const k of ['birthDate', 'sex']) { const v = String(f.get(k) || ''); if (v) profile[k] = v }
  const { data, error } = await sb.from('babies').insert({ name, profile, settings: { interval: S.settings.interval ?? 3, reminders: [], feeding: String(f.get('feeding') || 'bib'), pal: sheet.get().pal }, sort: famBabies(famCur()).length, family_id: S.fid }).select().single();
  if (error) return toast('Ajout impossible : ' + frErr(error));
  const at = S.babies.lastIndexOf(famBabies(famCur()).pop()); S.babies.splice(at + 1, 0, data); toast(name + (profile.sex === 'F' ? ' a été ajoutée' : profile.sex === 'M' ? ' a été ajouté' : ' : ajout fait')); switchBaby(data.id);
}
$('#joinForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.rpc('join_family', { p_code: $('#code').value });
  if (error) return msg('#famMsg', /incorrect/i.test(error.message) ? 'Code famille incorrect.' : /essais|déjà/i.test(error.message) ? error.message : frErr(error));
  route();
};
$('#createForm').onsubmit = async e => {
  e.preventDefault();
  const btn = $('#createFam'); btn.disabled = true;
  const { error } = await sb.rpc('create_family', { p_name: $('#newName').value.trim(), p_birth: $('#newBirth').value || null });
  btn.disabled = false;
  if (error) return msg('#famMsg', frErr(error));
  S.justCreated = true; route();
};

let recovering = false;
async function route() {
  if (recovering) return show('scrReset');
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { show('scrAuth'); return }
  S.user = session.user;
  try {
    if (!(await loadFamily())) {
      show('scrFamily'); return;
    }
  } catch (err) { show('scrFamily'); msg('#famMsg', frErr(err)); return }
  if (!S.babies.length) {
    if (!S.creches.length) { show('scrFamily'); return }
    await loadMembers(); openCreche(S.creches[0].id);
    sb.rpc('touch_seen').then(() => { }, () => { }); checkConsent(); checkAdmin(); loadAnnonce(); return;
  }
  show('scrApp'); await loadMembers(); startApp(); sayUpdated();
  sb.rpc('touch_seen').then(() => { }, () => { }); // dernière activité (durée de conservation des comptes)
  checkConsent(); checkAdmin(); loadAnnonce(); loadCLinks();
  if (S.justCreated) { S.justCreated = false; localStorage.setItem(tutoKey('fam'), 'createur'); openOnboarding() }
  else maybeTuto('fam', S.fid);
}
// Premier lancement après la création de la famille : alimentation, inviter l'autre parent, rappels.
function openOnboarding() {
  const go = setInterval(() => { if (dlg.open) return; clearInterval(go); onbStep(0) }, 500);
}
function onbStep(i) {
  const n = esc(S.settings.name || 'bébé'), fd = feeding();
  const dots = `<div class="onb-dots">${[0, 1, 2].map(k => `<span${k === i ? ' class="on"' : ''}></span>`).join('')}</div>`;
  const next = i < 2 ? `<button type="button" class="btn" data-onb="${i + 1}">Suivant</button>` : '<button class="btn" value="ok">C\'est parti</button>';
  const body = [
    `<h2>Bienvenue dans Nubi</h2><p style="margin:0">Comment nourrissez-vous ${n} ? Les boutons de l'accueil s'adaptent.</p>
     <div class="chips" role="group" aria-label="Alimentation">${[['bib', 'Biberon'], ['sein', 'Allaitement'], ['mixte', 'Les deux']].map(([v, l]) => `<button type="button" class="chip" data-feed="${v}" aria-pressed="${fd === v}">${l}</button>`).join('')}</div>`,
    `<h2>Invitez l'autre parent</h2><p style="margin:0">Avec ce code, votre partenaire, les grands-parents ou la personne qui garde ${n} voient le même suivi, en temps réel.</p>
     <div class="row" style="margin:0"><span class="code">${esc(S.code || '—')}</span><button type="button" class="btn ghost" data-onbshare>${navigator.share ? 'Partager' : 'Copier'}</button></div>
     <p class="note" style="margin:0">Vous le retrouverez dans Réglages › Famille et partage.</p>`,
    `<h2>Les rappels</h2><p style="margin:0">Nubi peut vous prévenir pour le prochain biberon, la vitamine D ou un rendez-vous, même quand l'app est fermée.</p>
     ${isIOS && !standalone() ? '<p class="note" style="margin:0">Sur iPhone, installez d\'abord l\'app : dans Safari, touchez Partager puis « Sur l\'écran d\'accueil ». Vous pourrez ensuite activer les rappels dans Réglages.</p>' : '<button type="button" class="btn ghost" data-onbnotif>Activer les notifications</button><p class="note" style="margin:0">Vous pourrez choisir les rappels dans Réglages.</p>'}`][i];
  sheet.innerHTML = `${dots}${body}<div class="foot">${i < 2 ? '<button class="btn ghost" value="cancel" formnovalidate>Passer</button>' : ''}${next}</div>`;
  sheet.oninput = null; sheet.dataset.kind = 'onb'; sheet.get = () => ({});
  sheet.onclick = async e => {
    const st = e.target.closest('[data-onb]'); if (st) { onbStep(+st.dataset.onb); return }
    const f = e.target.closest('[data-feed]');
    if (f) { S.settings.feeding = f.dataset.feed; sheet.querySelectorAll('[data-feed]').forEach(b => b.setAttribute('aria-pressed', String(b === f))); saveSettings(); return }
    if (e.target.closest('[data-onbshare]')) {
      const txt = `Rejoins le suivi de ${S.settings.name || 'bébé'} sur Nubi : ${APP_URL}\nCode famille : ${S.code}`;
      if (navigator.share) { try { await navigator.share({ title: 'Nubi', text: txt }) } catch { } return }
      try { await navigator.clipboard.writeText(txt); toast('Invitation copiée') } catch { toast('Code : ' + S.code) }
      return;
    }
    if (e.target.closest('[data-onbnotif]')) $('#notif').click();
  };
  showDlg();
}
async function checkConsent() {
  const { data, error } = await sb.from('consents').select('policy_version, accepted_at');
  if (error || (data || []).some(c => c.policy_version === POLICY_VERSION)) return;
  const tries = setInterval(() => { if (dlg.open) return; clearInterval(tries);
    sheet.innerHTML = `<h2>Vos données</h2>
    <p class="lnk" style="margin:0">Nous avons mis à jour notre <a href="confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a> et nos <a href="conditions.html" target="_blank" rel="noopener">conditions d'utilisation</a>. Pour continuer, merci de les accepter.</p>
    <label class="chk"><input type="checkbox" name="ok" autofocus><span>J'ai lu la politique de confidentialité et les conditions d'utilisation, et j'accepte que les informations notées sur mon enfant soient enregistrées pour le suivi. Je comprends que cette app ne remplace pas un avis médical.</span></label>
    <p class="note" style="margin:0">Si vous ne souhaitez pas accepter, vous pouvez télécharger vos données puis supprimer votre compte dans Réglages › Compte et données.</p>
    <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Plus tard</button><button class="btn" value="ok" disabled>Accepter</button></div>`;
    const ok = sheet.querySelector('[value=ok]');
    sheet.oninput = () => { ok.disabled = !sheet.querySelector('[name=ok]').checked };
    sheet.onclick = null; sheet.dataset.kind = 'consent'; sheet.get = () => ({}); showDlg();
  }, 400);
}
async function loadMembers() {
  const { data } = await sb.from('members').select('user_id, family_id, initial, joined_at, last_seen');
  if (!data) return;
  S.members = Object.fromEntries((data || []).map(m => [m.user_id, m.initial]));
  S.allMembers = (data || []).sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)));
  setMemberList(); renderFams();
  if (!S.members[S.user.id]) {
    const ini = (S.user.email || '?')[0].toUpperCase();
    const { error } = await sb.from('members').update({ initial: ini }).eq('user_id', S.user.id);
    if (!error) S.members[S.user.id] = ini;
  }
}
// Membres de la famille affichée.
function setMemberList() { S.memberList = (S.allMembers || []).filter(m => m.family_id == null || m.family_id === S.fid) }
sb.auth.onAuthStateChange((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { recovering = true; show('scrReset') }
  if (ev === 'SIGNED_IN' && !recovering) setTimeout(route, 0);
});

/* ---------- données ---------- */
const rowToEv = r => ({ ...r, t: Date.parse(r.t), t_end: r.t_end ? Date.parse(r.t_end) : null });
async function loadEvents() {
  const from = startOf(Math.min(S.offset, 0) - 1), to = startOf(1);
  const { data, error } = await sb.from('events').select('*').eq('baby_id', S.bid).gte('t', from.toISOString()).lt('t', to.toISOString()).order('t');
  if (error) { setSync('Erreur de chargement : ' + frErr(error)); return }
  S.list = data.map(rowToEv); setSync('Synchronisé ✓'); render(); loadLastBath(); loadPopos();
  if (S.tab === 'charts' && S.sub === 'week') loadWeek();
}
// Date du dernier bain (le journal ne charge que les derniers jours).
async function loadLastBath() {
  const { data } = await sb.from('events').select('t').eq('baby_id', S.bid).eq('type', 'bai').order('t', { ascending: false }).limit(1);
  S.lastBai = data && data.length ? Math.max(...data.map(r => Date.parse(r.t))) : null;
}
const lastBath = () => Math.max(S.lastBai || 0, ...S.list.filter(e => e.type === 'bai').map(e => e.t)) || null;
async function loadWeek() {
  const { data, error } = await sb.from('events').select('*').eq('baby_id', S.bid).gte('t', startOf(-7).toISOString()).lt('t', startOf(1).toISOString()).order('t');
  if (error) { $('#wkCharts').textContent = 'Chargement impossible : ' + frErr(error); return }
  S.week = data.map(rowToEv); renderWeek();
}
let rt;
const reload = () => { clearTimeout(rt); rt = setTimeout(loadEvents, 250) };
let started = false;
function startApp() {
  if (started) { loadEvents(); return } started = true;
  // N'écouter que des tables de la publication supabase_realtime : une seule table refusée coupe toute l'écoute.
  S.channel = sb.channel('bebe')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, reload)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, () => loadRdv())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'vaccines' }, () => loadVac())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'questions' }, () => loadQ())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'milestones' }, () => loadMs())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'growth' }, () => loadGrowth())
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'family' }, p => { const f = S.fams.find(x => x.id === p.new.id); if (f) Object.assign(f, p.new); applyBaby(); render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'babies' }, () => { if (dlg.open && sheet.dataset.kind === 'fiche') return; const was = S.bid; loadBabies().then(() => { if (S.bid !== was) { const n = S.bid; S.bid = was; switchBaby(n) } render(); if (S.tab === 'fiche') renderFiche(); if (S.tab === 'charts') renderCharts() }).catch(() => { }) })
    .subscribe();
  loadEvents(); loadRdv(); loadVac(); loadGrowth(); loadQ(); loadMs(); updateNotifUI();
  $('#who').textContent = 'Connecté avec ' + (S.user.email || '');
  setInterval(() => { const a = $('#age'), t = liveAge(S.profile || {}); if (a.textContent !== t) a.textContent = t }, 5000);
  setInterval(() => { render(); if (S.tab === 'charts' && S.sub === 'week') renderWeek() }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadFamily().then(render).catch(() => { }); loadMembers().then(render).catch(() => { }); loadEvents() } });
  // Secours si l'écoute en direct est coupée : l'app ouverte se remet à jour chaque minute.
  setInterval(() => { if (!document.hidden && navigator.onLine && S.user) loadEvents() }, 60000);
}
const evs = k => S.list.filter(e => key(new Date(e.t)) === k).sort((a, b) => a.t - b.t);
// Mode « enfant de 1 à 3 ans » : choisi dans les réglages, ou automatique à partir d'1 an.
const isBig = () => { const st = S.settings.stage; if (st === 'bebe') return false; if (st === 'grand') return true; return !!S.profile.birthDate && Date.now() - birthT() >= 365 * 864e5 };
const sleeping = () => S.list.filter(e => e.type === 'slp' && !e.t_end && Date.now() - e.t < 16 * 3600e3).pop();
// Alimentation choisie pour ce bébé : biberon seul, allaitement seul, ou les deux.
// En mode enfant, « repas » = repas seulement (sans lait ni allaitement) ; en mode nourrisson, il revient au biberon.
const feeding = () => { const f = S.settings.feeding || 'bib'; return f === 'repas' && !isBig() ? 'bib' : f };
const kidMilk = () => ['bib', 'mixte'].includes(feeding()), kidSein = () => ['sein', 'mixte'].includes(feeding());
const FEED_OPTS = { bebe: [['bib', 'Biberon seul'], ['sein', 'Allaitement seul'], ['mixte', 'Allaitement et biberon']], grand: [['repas', 'Repas seulement'], ['bib', 'Repas et lait (biberon ou verre)'], ['sein', 'Repas et allaitement'], ['mixte', 'Repas, allaitement et lait']] };
const nursing = () => S.list.filter(e => e.type === 'sei' && !e.t_end && Date.now() - e.t < 3 * 3600e3).pop();
const milkTypes = () => feeding() === 'sein' ? ['sei'] : feeding() === 'mixte' ? ['sei', 'bib'] : ['bib'];
// Avec les popotes, un repas compte comme un biberon ou une tétée (sauf si bébé n'a rien mangé).
const feedTypes = () => popo() ? [...milkTypes(), 'rep'] : milkTypes();
const lastFeed = () => { const ty = feedTypes(); return [...evs(key(dayDate(-1))), ...evs(key(dayDate(0)))].filter(e => ty.includes(e.type) && e.qty !== 'rien').pop() };
const seiMin = l => Math.round(l.filter(e => e.type === 'sei').reduce((s, e) => s + ((e.t_end || Date.now()) - e.t), 0) / 60000);
const nextSide = () => { const l = lastOf('sei'); return l && l.kind === 'g' ? 'd' : l && l.kind === 'd' ? 'g' : null };
const feedTxt = e => e.type === 'rep' ? 'popote (' + hm(e.t) + ')' : e.type === 'sei' ? 'tétée (' + (SIDE_TXT[e.kind] || 'sein') + (e.t_end ? ', ' + durM(Math.round((e.t_end - e.t) / 60000)) : '') + ' à ' + hm(e.t) + ')' : 'biberon (' + e.ml + ' ml à ' + hm(e.t) + ')';
const siesteMin = l => Math.round(l.filter(e => e.type === 'slp' && e.kind !== 'nuit').reduce((s, e) => s + ((e.t_end || Date.now()) - e.t), 0) / 60000);
const durM = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : '');
// Un biberon, une tétée, un repas, un change ou un bain noté pendant un sommeil en cours : bébé est réveillé, le sommeil se termine à cette heure-là.
const WAKES = ['bib', 'sei', 'cou', 'rep', 'bai'];
// Bouton Sommeil/Réveil visible sur l'accueil (sinon la bannière garde son propre bouton Réveil).
const slpBtn = () => !!document.querySelector(isBig() ? '#kidActs [data-open=slp],#kidMinis [data-open=slp]' : '#babyActs [data-open=slp],#babyMinis [data-open=slp]');
async function addEvent(ev) {
  const row = { ...ev, baby_id: S.bid, t: new Date(ev.t).toISOString(), t_end: ev.t_end ? new Date(ev.t_end).toISOString() : null };
  const { error } = await sb.from('events').insert(row);
  if (error) { toast('Échec de l\'enregistrement : ' + frErr(error)); return }
  const c = nubiSays(ev), z = WAKES.includes(ev.type) && sleeping();
  if (z && ev.t >= z.t && ev.t <= Date.now() + 6e4) {
    const { error: e2 } = await sb.from('events').update({ t_end: new Date(ev.t).toISOString() }).eq('id', z.id);
    if (!e2) { z.t_end = ev.t; c.sub = 'Réveil noté à ' + hm(ev.t) + ' après ' + dur(ev.t - z.t) + ' de sommeil.' + (c.sub ? ' ' + c.sub : ''); c.long = true }
  }
  toast(c.t, null, c);
  reload();
}
// Ce que Nubi dit après une note : quoi, et le repère de la journée (avant que la liste soit rechargée).
function nubiSays(ev) {
  const day = key(dayDate(0)), today = key(new Date(ev.t)) === day, L = today ? evs(day).filter(e => e.type === ev.type) : [];
  const ord = n => n === 1 ? '1er' : n + 'e', sub = s => today ? s : '';
  if (ev.type === 'bib') { const ml = L.reduce((s, e) => s + (+e.ml || 0), 0) + (+ev.ml || 0); return { t: 'Biberon de ' + ev.ml + ' ml noté', sub: sub('C\'est le ' + ord(L.length + 1) + ' aujourd\'hui, ' + ml + ' ml en tout.'), mood: 'boit' } }
  if (ev.type === 'sei') return ev.t_end ? { t: 'Tétée notée', sub: sub('C\'est la ' + (L.length ? L.length + 1 + 'e' : '1re') + ' aujourd\'hui.'), mood: 'repu' } : { t: 'Tétée en cours', sub: 'Nubi compte le temps pour vous.', mood: 'boit' };
  if (ev.type === 'cou') { const all = [...L, ev], pp = all.filter(e => e.kind !== 'caca').length, cc = all.filter(e => e.kind !== 'pipi').length; return { t: 'Change noté', sub: sub(plural(pp, 'pipi') + ' et ' + plural(cc, 'caca') + ' aujourd\'hui.'), mood: 'joie' } }
  if (ev.type === 'vit') return { t: (ev.name || 'Vitamine') + ' : c\'est noté', sub: sub('C\'est fait pour aujourd\'hui.'), mood: 'vitamine' };
  if (ev.type === 'tmp') return +ev.c >= FEVER ? { t: 'Température de ' + fmtT(ev.c) + ' notée', sub: 'Fièvre : ' + FEVER_MSG, mood: 'fievre', long: 1 } : { t: 'Température de ' + fmtT(ev.c) + ' notée', mood: 'joie' };
  if (ev.type === 'slp') return ev.t_end ? { t: 'Sommeil de ' + dur(ev.t_end - ev.t) + ' noté', mood: 'dort' } : { t: 'Sommeil noté', sub: 'Touchez « Réveil » quand bébé se réveille.', mood: 'dort' };
  if (ev.type === 'med') return { t: (ev.name || 'Médicament') + ' : c\'est noté', mood: 'joie' };
  if (ev.type === 'bai') { const pb = lastBath(); return { t: 'Bain noté', sub: pb && pb < ev.t ? 'Le précédent : ' + sinceDays(pb) + '.' : 'Tout propre !', mood: 'bain' } }
  if (isPopo(ev)) { const d = tasted(), nw = foodList(ev.name).filter(n => !d[foodKey(n)]); return { t: 'Popote notée', sub: nw.length ? 'Première fois : ' + nw.join(', ').toLowerCase() + ' !' : sub('C\'est la ' + (L.length ? L.length + 1 + 'e' : '1re') + ' aujourd\'hui.'), mood: 'repu' } }
  return { t: 'C\'est noté', mood: 'joie' };
}
async function wake(id) {
  const ev = S.list.find(e => e.id === id); if (!ev) return;
  ev.t_end = Date.now(); render();
  const { error } = await sb.from('events').update({ t_end: new Date(ev.t_end).toISOString() }).eq('id', id);
  if (error) { toast('Échec de l\'enregistrement : ' + frErr(error)); reload(); return }
  toast(ev.type === 'sei' ? 'Tétée terminée' : 'Réveil noté à ' + hm(ev.t_end), null, { mood: ev.type === 'sei' ? 'repu' : 'reveil', sub: ev.type === 'sei' ? durM(Math.round((ev.t_end - ev.t) / 60000)) + ' de tétée.' : dur(ev.t_end - ev.t) + ' de sommeil.' });
}
// Modifier ou supprimer une entrée du journal.
const EV_NAME = { bib: 'Biberon', cou: 'Change', tmp: 'Température', med: 'Médicament', vit: 'Vitamine', rep: 'Repas', slp: 'Sommeil', sei: 'Tétée', tir: 'Tire-lait', eau: 'Eau', bai: 'Bain', pot: 'Pot' };
function openEv(ev) {
  const pp = isPopo(ev), T = ev.type, name = T === 'bib' && isBig() ? 'Lait' : EV_NAME[T] || 'Entrée', ent = o => Object.entries(o), cur = { kind: ev.kind || null, qty: ev.qty || null, color: ev.color || null, spit: ev.spit || null };
  const chips = (k, L, cls, l) => `${l ? `<span class="evl">${l}</span>` : ''}<div class="chips ${cls}">${L.map(([v, t]) => `<button type="button" class="chip" data-ek="${k}" data-ev-v="${v}" aria-pressed="${cur[k] === v}">${t}</button>`).join('')}</div>`;
  const inp = (n, l, v, x = '') => `<label class="f">${l}<input name="${n}" value="${esc(v == null ? '' : v)}" ${x}></label>`;
  const fr = v => v == null ? '' : String(v).replace('.', ',');
  const ml = ['bib', 'eau', 'tir'].includes(T), span = T === 'slp' || T === 'sei';
  if (String(ev.rid || '').startsWith('creche:')) {
    sheet.innerHTML = `<h2>${name} à la crèche</h2><p style="margin:0">Noté par la crèche à ${hm(ev.t)}. Pour le corriger, demandez à l'équipe. Vous pouvez seulement le retirer de votre journal.</p>
    <div class="evfoot"><button class="btn ghost danger-t" value="del" formnovalidate>Supprimer</button><button class="btn" value="cancel" formnovalidate>Fermer</button></div>`;
  } else sheet.innerHTML = `<h2>Modifier : ${pp ? 'popote' : name.toLowerCase()}</h2>
  ${ml ? inp('ml', 'Quantité (ml)', ev.ml, 'inputmode="numeric" maxlength="4" required') : ''}
  ${T === 'bib' && !isBig() ? chips('spit', [['reg', 'A régurgité'], ['vom', 'A vomi']], 'two') : ''}
  ${T === 'cou' ? chips('kind', ent(DIAPER), '') + `<div id="evCol">${chips('color', ent(STOOL).map(([v, o]) => [v, o.l]), 'four', 'Couleur des selles (facultatif)')}</div>` : ''}
  ${T === 'tmp' ? inp('c', 'Température (°C)', fr(ev.c), 'inputmode="decimal" maxlength="4" required') : ''}
  ${T === 'med' ? inp('name', 'Médicament', ev.name, 'maxlength="100" required') + inp('dose', 'Dose', ev.dose, 'maxlength="60"') : ''}
  ${T === 'vit' && !ev.rid ? inp('name', 'Nom', ev.name, 'maxlength="100" required') : ''}
  ${pp ? chips('kind', ent(POPM), 'four') + foodPicker() + chips('qty', ent(QTYP), 'four', 'A mangé (facultatif)') : T === 'rep' ? chips('kind', ent(MEAL), 'flex') + chips('qty', ent(QTY), 'four', 'A mangé') + inp('name', 'Quoi (facultatif)', ev.name, 'maxlength="100"') : ''}
  ${T === 'slp' ? chips('kind', ent(SLP), 'two') : ''}${T === 'sei' || T === 'tir' ? chips('kind', ent(SIDE), '') : ''}${T === 'pot' ? chips('kind', ent(POT), 'four') : ''}
  <div class="split"><label class="f">Jour<input type="date" name="day" required max="${key(new Date())}" value="${key(new Date(ev.t))}"></label><label class="f">${span ? 'Début' : 'Heure'}<input type="time" name="t" required value="${hm(ev.t)}"></label>${span ? `<label class="f">${T === 'slp' ? 'Réveil' : 'Fin'}<input type="time" name="tend" value="${ev.t_end ? hm(ev.t_end) : ''}"></label>` : ''}</div>
  <label class="f">Note (facultatif)<input name="note" maxlength="500" value="${esc(ev.note || '')}"></label>
  <div class="evfoot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button><button class="btn ghost danger-t" value="del" formnovalidate>Supprimer</button></div>`;
  const sync = () => { const c = $('#evCol'); if (c) c.hidden = cur.kind === 'pipi' };
  sheet.onclick = e => {
    const b = e.target.closest('[data-ek]'); if (!b) return; const k = b.dataset.ek, v = b.dataset.evV;
    cur[k] = cur[k] === v && (k !== 'kind' || T === 'tir') ? null : v;
    sheet.querySelectorAll(`[data-ek="${k}"]`).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.evV === cur[k]))); sync();
  };
  sheet.oninput = null; sheet.dataset.kind = 'ev'; sheet.get = () => ({ ev, cur }); sync(); if (pp) startPicker(ev.name, ev.id); showDlg();
}
async function saveEv(rv) {
  const { ev, cur } = sheet.get(); if (rv === 'del') return delEvent(ev); if (rv !== 'ok') return;
  const f = new FormData(sheet), T = ev.type, g = k => String(f.get(k) || '').trim(), nb = k => +g(k).replace(',', '.');
  const at = (day, hh) => new Date(day + 'T' + hh).getTime(), t = at(g('day'), g('t')), row = { note: g('note') || null };
  if (!(t <= Date.now() + 5 * 6e4)) return toast('Cette heure n\'est pas encore passée : rien n\'a changé.');
  row.t = new Date(t).toISOString();
  if (T === 'slp' || T === 'sei') {
    let t1 = g('tend') ? at(g('day'), g('tend')) : null; if (t1 !== null && t1 < t) { const d = new Date(t1); d.setDate(d.getDate() + 1); t1 = d.getTime() }
    if (t1 !== null && t1 > Date.now() + 5 * 6e4) return toast('L\'heure de fin n\'est pas encore passée : rien n\'a changé.');
    row.t_end = t1 === null ? null : new Date(t1).toISOString();
  }
  if (f.has('ml')) { row.ml = Math.round(nb('ml')); if (!(row.ml >= 0 && row.ml <= 1000)) return toast('Quantité non comprise : indiquez des ml (ex. 120).') }
  if (f.has('c')) { row.c = nb('c'); if (!(row.c >= 34 && row.c <= 43)) return toast('Température non comprise : par exemple 37,5.') }
  if (f.has('name')) row.name = g('name') || null;
  if (f.has('dose')) row.dose = g('dose') || null;
  if (['cou', 'rep', 'slp', 'sei', 'tir', 'pot'].includes(T)) row.kind = cur.kind;
  if (T === 'cou') row.color = cur.kind === 'pipi' ? null : cur.color;
  if (T === 'rep') row.qty = cur.qty;
  if (T === 'bib') row.spit = cur.spit;
  const { error } = await sb.from('events').update(row).eq('id', ev.id);
  if (error) return toast('Échec de l\'enregistrement : ' + frErr(error));
  toast('Modification enregistrée', null, { mood: 'joie' }); reload();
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
  const bid = S.bid, b = babyRow(), name = S.settings.name || '', v = { interval: S.settings.interval, stage: S.settings.stage || 'auto', feeding: feeding(), reminders: JSON.parse(JSON.stringify(S.settings.reminders || [])), ...(S.settings.kidShow ? { kidShow: [...S.settings.kidShow] } : {}), ...(S.settings.pal ? { pal: S.settings.pal } : {}), ...(S.settings.animal ? { animal: S.settings.animal } : {}), ...(S.settings.popo ? { popo: S.settings.popo } : {}), ...(S.settings.foodRx ? { foodRx: { ...S.settings.foodRx } } : {}) };
  if (b) { b.name = name; b.settings = { ...(b.settings || {}), ...v } }
  renderBabyBar();
  saving = saving.then(async () => { const { error } = await sb.from('babies').update({ name, settings: b ? b.settings : v }).eq('id', bid); if (error) toast('Réglages non enregistrés') });
  render();
}
// Tout va bien : rien à afficher. Le texte n'apparaît que pendant la connexion ou en cas d'erreur.
const setSync = t => { $('#sync').textContent = t; $('#sync').hidden = t.startsWith('Synchronisé') };

/* ---------- affichage ---------- */
function lastOf(type) { const all = [...evs(key(dayDate(-1))), ...evs(key(dayDate(0)))].filter(e => e.type === type); return all[all.length - 1] }
// Nubi, le nuage de l'app : il dort dans les écrans vides et se réjouit dans les cartes souvenirs.
const NUBI_PATH = 'M26 56h68a15 15 0 0 0 1.5-29.9A20 20 0 0 0 61 15a23 23 0 0 0-35.5 13.2A14 14 0 0 0 26 56z';
/* Les états de Nubi : v = visage, h = mains, t = sur la tête, a = devant, d = derrière. Les mouvements sont dans style.css (« Nubi animé »). */
const nLi=(d,c='')=>`<path class="li ${c}" d="${d}"/>`;
const N_OUV='<g class="cli"><g class="reg"><circle class="cm" cx="50.5" cy="41" r="2.9"/><circle class="cm" cx="69.5" cy="41" r="2.9"/><circle class="gl" cx="51.5" cy="40" r="1"/><circle class="gl" cx="70.5" cy="40" r="1"/></g></g>';
const N_HEU=nLi('M46 42.5q3.5-4.5 7 0M67 42.5q3.5-4.5 7 0'),N_FER=nLi('M47 40q3.5 3.2 7 0M66 40q3.5 3.2 7 0'),N_PLI=nLi('M47.5 38l5 3-5 3M72.5 38l-5 3 5 3');
const N_JOUE='<circle class="ck" cx="44.5" cy="46" r="3.2"/><circle class="ck" cx="75.5" cy="46" r="3.2"/>';
const N_RIRE='<path class="cm" d="M54.5 46.5q5.5 7.5 11 0z"/>',N_SOUR=nLi('M56 46q4.5 3.8 9 0'),N_PETIT=nLi('M57.5 46.5q2.5 2 5 0'),N_TRIS=nLi('M56.5 48.5q4-3 8 0');
const N_HL='<ellipse class="hd hl" cx="27" cy="49" rx="6" ry="5"/>',N_HR='<ellipse class="hd hr" cx="93" cy="49" rx="6" ry="5"/>';
// petits objets, dessinés autour de 0,0
const N_BIB=()=>`<path class="ob" fill="#f0c9bb" d="M-2.6-11q2.6-6 5.2 0z"/><rect class="ob" fill="#eebfae" x="-4.5" y="-11.5" width="9" height="3.5" rx="1.5"/><clipPath id="nb@"><rect x="-5.5" y="-8" width="11" height="18" rx="3.5"/></clipPath><rect fill="#fff" x="-5.5" y="-8" width="11" height="18" rx="3.5"/><g clip-path="url(#nb@)"><rect class="lait" fill="#fbe6cf" x="-6" y="-5" width="12" height="16"/><circle class="bb" cx="-1" cy="8" r="1" fill="#fff"/><circle class="bb" cx="2" cy="9" r="1.2" fill="#fff"/></g><rect class="ob" fill="none" x="-5.5" y="-8" width="11" height="18" rx="3.5"/>`;
const N_COU='<path class="ob" fill="#cfdcc1" d="M-10.5-6h21q.5 5-2.5 9-4 5-8 5t-8-5q-3-4-2.5-9z"/><path class="ob" fill="none" d="M-10.5-1.5q5 0 5.5 5M10.5-1.5q-5 0-5.5 5M-3-3.5h6"/>';
const N_GOU='<path class="ob" fill="#f1d98a" d="M0-8q6 7 6 11a6 6 0 0 1-12 0q0-4 6-11z"/>';
const N_PENSE=(o,x=0)=>`<g class="penp"><g class="pens"><circle class="pb" cx="25" cy="13" r="2"/><circle class="pb" cx="18.5" cy="7" r="3"/><circle class="pb" cx="3" cy="-9" r="16"/><g transform="translate(3 ${-9+x}) scale(.95)">${o}</g></g></g>`;
const nCoeur=(x,y,s)=>`<path class="co" fill="#e79a97" d="M${x} ${y}c-${s} -${s*1.1} -${s*2} ${s*.4} 0 ${s*1.7}c${s*2} -${s*1.3} ${s} -${s*2.8} 0 -${s*1.7}z"/>`;
const nEtin=(x,y)=>`<path class="et" opacity="0" fill="#efcf78" d="M${x} ${y-6}l1.7 4.3 4.3 1.7-4.3 1.7-1.7 4.3-1.7-4.3-4.3-1.7 4.3-1.7z"/>`;
// Chaque état : v = visage (dans le corps), h = mains, a = objets devant, d = objets derrière
const NUBI_ETATS={
 joie:{v:`<g class="e1">${N_OUV}</g><g class="e2" opacity="0">${N_HEU}</g>${N_RIRE}`},
 dort:{v:N_FER+N_PETIT+'<circle class="bul" cx="67" cy="46" r="4.5" fill="#dfeaf0" stroke="#b7cbd6" opacity=".9"/>',t:'<g class="pom"><path d="M27 20Q34-11 66-9 55-3 60 13 43 6 27 20z" fill="#cdc6ea" stroke="#a69dcf" stroke-width="1.6" stroke-linejoin="round"/><circle cx="67" cy="-9" r="4.6" fill="#fffdf8" stroke="#ddd1ba" stroke-width="1.5"/></g><path d="M26 21Q43 6 61 14" fill="none" stroke="#fffdf8" stroke-width="6.5" stroke-linecap="round"/>',a:'<g><text class="z" x="92" y="14">z</text><text class="z" x="101" y="5" font-size="10">z</text><text class="z" x="96" y="10" opacity="0">z</text></g>'},
 fatigue:{v:`<g class="yeux">${N_OUV}</g><ellipse class="cm bai" cx="60" cy="48.5" rx="4" ry="4.6"/>`,h:N_HR},
 reveil:{v:N_OUV+N_RIRE,h:N_HL+N_HR,d:'<g class="ray" stroke="#efcf78" stroke-width="3" stroke-linecap="round"><path d="M60-2v-9M34 3l-5-8M86 7l6-7M14 21l-8-4M108 20l8-4"/></g>'},
 faim:{v:N_OUV+N_SOUR+'<ellipse class="tg lg" cx="60" cy="49.6" rx="2.6" ry="2.2"/>',h:N_HR,a:N_PENSE(N_BIB(),1)},
 grandefaim:{v:N_OUV+'<ellipse class="cm" cx="60" cy="48.5" rx="3" ry="3.2"/>',h:N_HL+N_HR,a:N_PENSE(N_BIB(),1)},
 boit:{v:N_FER,h:'',a:`<g transform="translate(79.5 57) rotate(-64) scale(1.32)">${N_BIB()}</g><ellipse class="hd" cx="78" cy="66" rx="6" ry="4.8"/><ellipse class="hd" cx="88" cy="48.5" rx="6" ry="4.8"/>`},
 repu:{v:N_HEU+N_SOUR,h:N_HR,a:'<circle class="rot" opacity="0" cx="60" cy="46" r="5" fill="#fffdf8" fill-opacity=".85" stroke="#cbbf9f" stroke-width="1.4"/>'},
 couche:{v:N_PLI+nLi('M54 48q2-2.5 4 0t4 0 4 0'),a:N_PENSE(N_COU)+'<g class="li" style="stroke:#b3b878">'+['M88 14q-3-4 0-7t0-7','M100 18q-3-4 0-7t0-7'].map(d=>`<path class="od" d="${d}"/>`).join('')+'</g>'},
 fievre:{v:'<g class="cli"><circle class="cm" cx="50.5" cy="41.5" r="2.4"/><circle class="cm" cx="69.5" cy="41.5" r="2.4"/></g>'+nLi('M46 35.5l7-2M74 35.5l-7-2')+nLi('M56 48.5q2-2 4 0'),t:'<path d="M38 11q17-15 35 1l3 9q-20-13-40-1z" fill="#cfe3ec" stroke="#9cbccf" stroke-width="1.6" stroke-linejoin="round"/><path d="M45 13q12-7 22 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',a:'<g transform="translate(62 48.5) rotate(24)"><rect class="ob" fill="#fff" x="0" y="-2.4" width="25" height="4.8" rx="2.4"/><rect class="merc" fill="#e2806f" x="3" y="-1" width="17" height="2" rx="1"/><circle fill="#e2806f" cx="24" cy="0" r="3.6"/></g>'+'<g>'+['M88 22q4 6 0 9q-4-3 0-9z','M32 24q4 6 0 9q-4-3 0-9z'].map(d=>`<path class="go" d="${d}" fill="#bcd6e6" stroke="#9cbccf"/>`).join('')+'</g>'},
 bain:{v:N_HEU+N_RIRE,t:'<g fill="#fff" stroke="#d5e3e8" stroke-width="1.5"><circle cx="46" cy="6" r="7"/><circle cx="58" cy="2" r="8"/><circle cx="69" cy="8" r="6.5"/></g>',a:'<path d="M20 65l-3 5M100 65l3 5" stroke="#8fa9b3" stroke-width="4" stroke-linecap="round"/><clipPath id="nw@"><path d="M11 47h98v12H11z"/></clipPath><g clip-path="url(#nw@)"><path class="vag" d="M8 52q5-4 10 0t10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0v12H8z" fill="#c5e2ea"/></g><g class="can"><path d="M84 47q-2 6 5 6h7q6-1 5-7-4 3-7 0 3-7-3-8-6 0-5 6l-4 1z" fill="#f5dc87" stroke="#d9b65c" stroke-width="1.4" stroke-linejoin="round"/><path d="M85 42l-5 1.5 5 2z" fill="#e99a52"/><circle cx="89.5" cy="42" r="1.1" fill="#6b6250"/></g><path d="M8 55h104l-6 9a6 6 0 0 1-5 3H19a6 6 0 0 1-5-3z" fill="#fffdf8" stroke="#a9c3cc" stroke-width="2" stroke-linejoin="round"/><path d="M6 55h108" stroke="#a9c3cc" stroke-width="4" stroke-linecap="round"/><g>'+[[22,30,4],[100,22,5],[34,8,3],[86,6,4]].map(([x,y,r])=>`<circle class="bs" cx="${x}" cy="${y}" r="${r}" fill="#eef7fa" fill-opacity=".8" stroke="#b9d5de" stroke-width="1.3" style="transform-origin:${x}px ${y}px"/>`).join('')+'</g>'},
 vitamine:{v:`<g class="ouv">${N_OUV}<ellipse class="cm" cx="60" cy="48.5" rx="4.6" ry="4.4"/></g><g class="miam" opacity="0">${N_HEU}${N_SOUR}</g>`,a:`<g class="gt"><g transform="translate(60 4) scale(.8)">${N_GOU}</g></g>`+nEtin(92,8)+nEtin(26,8)},
 pluie:{v:nLi('M47 41.5q3.5-2.4 7 0M66 41.5q3.5-2.4 7 0')+N_TRIS,d:'<g>'+[24,36,48,60,72,84,96].map((x,i)=>`<path class="pl" d="M${x} ${60+(i%3)*2}l-2 6" stroke="#8fb2c8" stroke-width="2.6" stroke-linecap="round" fill="none"/>`).join('')+'</g>'},
 rire:{v:N_PLI+N_RIRE,h:N_HL+N_HR,a:'<g>'+nCoeur(98,8,5)+nCoeur(20,12,4)+nCoeur(80,0,4)+'</g>'},
 fete:{v:N_HEU+N_RIRE,h:N_HL+N_HR,t:'<path d="M50 9L61-19 72 11q-11-5-22-2z" fill="#f3c6b8" stroke="#dda08f" stroke-width="1.6" stroke-linejoin="round"/><path d="M54-1l13 5M57-9l8 3" stroke="#fffdf8" stroke-width="2.6"/><circle cx="61" cy="-20" r="3.6" fill="#f1d98a"/>',a:'<g>'+[[8,'#f1d98a'],[24,'#c9d4bb'],[38,'#e79a97'],[84,'#cdc6ea'],[98,'#f1d98a'],[112,'#a9d0dc'],[74,'#e79a97']].map(([x,c],i)=>`<rect class="cf2" x="${x}" y="-16" width="4.5" height="6" rx="1" fill="${c}" style="transform-origin:${x+2}px -13px;animation-delay:${(i*.37)%2.2}s"/>`).join('')+'</g>'}
};
let nubiN = 0;
// vif : un petit geste, une seule fois, puis il se repose (accueil, bulles, cartes) ; sinon il respire et cligne seulement des yeux.
function NUBI(etat = 'dort', vif) {
  if (!NUBI_ETATS[etat]) etat = 'joie';
  const e = NUBI_ETATS[etat], n = ++nubiN;
  return `<svg class="nubi m-${etat}${vif ? ' vif' : ''}" viewBox="0 0 120 64" aria-hidden="true">${e.d || ''}<g class="bod"><path class="cl" d="${NUBI_PATH}"/>${N_JOUE}${e.v}${e.t || ''}${e.h || ''}</g>${e.a || ''}</svg>`.replace(/(id="n[bw]|url\(#n[bw])@/g, '$1' + n);
}
// Combien de temps un enfant de cet âge reste en général éveillé (fourchette haute, en heures) : simple repère.
const eveilMax = () => { const b = birthT(), m = b ? (Date.now() - b) / 864e5 / 30.44 : 99; return m < 1 ? 1.25 : m < 3 ? 2 : m < 5 ? 2.5 : m < 8 ? 4 : m < 12 ? 4.5 : m < 18 ? 5.5 : 6 };
const H = 36e5;
// Ce que Nubi fait dans l'en-tête de l'accueil, selon les besoins du bébé (le premier qui correspond) et pourquoi.
// Vitamine oubliée : Nubi avale sa goutte, puis passe à autre chose ; au plus une fois par heure. Le rappel reste dans « À faire ».
const VIT_MS = 6000;
function vitShow(r) {
  const k = S.bid + ':' + r.id + ':' + key(new Date()), now = Date.now(); let v = {}; try { v = JSON.parse(localStorage.getItem('nubiVit')) || {} } catch { }
  const age = v.k === k ? now - v.at : Infinity;
  if (age >= 0 && age < VIT_MS) return true;
  if (age >= 0 && age < H || S.tab !== 'home' || document.hidden || $('#scrApp').hidden) return false;
  localStorage.setItem('nubiVit', JSON.stringify({ k, at: now })); setTimeout(renderHeadNubi, VIT_MS + 50); return true;
}
// head : pour l'en-tête (un oubli de vitamine n'y reste pas) ; sans head, quand on touche Nubi, il dit tout.
function nubiNeed(head) {
  const now = Date.now(), t = hm;
  if (!navigator.onLine) return ['pluie', 'Il pleut : pas de connexion', 'Les nouvelles notes attendront le retour du réseau.'];
  const lt = lastOf('tmp'); if (lt && +lt.c >= FEVER && now - lt.t < 12 * H) return ['fievre', 'Je ne me sens pas bien…', fmtT(lt.c) + ' notés à ' + t(lt.t) + '. Fièvre : ' + FEVER_MSG];
  const z = sleeping(); if (z) return ['dort', 'Chut… zzz', 'Bébé dort depuis ' + t(z.t) + '.'];
  const n = nursing(); if (n) return ['boit', 'Glou, glou, glou…', 'Tétée en cours depuis ' + t(n.t) + '.'];
  const ls = S.list.filter(e => e.type === 'slp' && e.t_end && e.t_end <= now).sort((a, b) => a.t_end - b.t_end).pop(), up = ls ? now - ls.t_end : null;
  if (S.list.some(e => e.type === 'bai' && now - e.t < 10 * 6e4 && e.t <= now)) return ['bain', 'Splash !', 'Tout propre après le bain.'];
  if (up != null && up < 10 * 6e4) return ['reveil', 'Bonjour !', 'Bébé s\'est réveillé à ' + t(ls.t_end) + '.'];
  const lb = isBig() ? [lastFeed(), lastOf('rep')].filter(Boolean).sort((a, b) => a.t - b.t).pop() : lastFeed(), iv = +S.settings.interval, since = lb ? now - lb.t : null, next = lb && iv ? lb.t + iv * H : null;
  if (!isBig() && next && now >= next && now - next < 4 * H) return ['grandefaim', 'J\'ai faim, j\'ai faim !', 'Le repas était prévu vers ' + t(next) + '.'];
  const lc = lastOf('cou'), sc = lc ? now - lc.t : null;
  if (!isBig() && sc != null && sc >= 4 * H && sc < 12 * H) return ['couche', 'Ma couche, s\'il vous plaît…', 'Le dernier change noté date de ' + t(lc.t) + '.'];
  if (!isBig() && next && now > next - 20 * 6e4 && now < next) return ['faim', 'J\'ai un petit creux…', 'Prochain repas vers ' + t(next) + '.'];
  const r = (S.settings.reminders || []).find(x => remState(x).due); if (r && (!head || vitShow(r))) return ['vitamine', 'Une goutte, et hop !', r.name + ' : prévue à ' + r.time + '.'];
  if (since != null && since < 30 * 6e4) return ['repu', 'Oups, un petit rot !', 'Dernier repas à ' + t(lb.t) + '.'];
  if (up != null && up > eveilMax() * H && up < (eveilMax() + 4) * H) return ['fatigue', 'Mes yeux se ferment…', 'Bébé est réveillé depuis ' + durM(Math.round(up / 6e4)) + ' : peut-être l\'heure d\'une sieste.'];
  if (momentNow()) return ['fete', 'Hourra !', 'Un mois de plus, ça se fête.'];
  return ['joie', 'Hi hi, ça chatouille !', ''];
}
function renderHeadNubi() {
  const el = $('#hNubi'); if (!el || el.dataset.rit) return;
  const [m, dit] = nubiNeed(1); el.setAttribute('aria-label', 'Nubi : ' + (m === 'joie' ? 'tout va bien' : dit)); if (el.dataset.m === m) return;
  const first = !el.dataset.m; el.dataset.m = m; el.innerHTML = NUBI(m, 1);
  if (!first) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop') }
}
// Toucher Nubi : il rit, puis dit ce qui lui arrive.
$('#hNubi').onclick = () => {
  const el = $('#hNubi'); if (el.dataset.rit) return; const [m, dit, sub] = nubiNeed();
  el.dataset.rit = '1'; el.dataset.m = 'rire'; el.classList.remove('hop'); el.innerHTML = NUBI('rire', 1);
  toast(dit, null, { mood: m, sub, long: sub.length > 60 });
  setTimeout(() => { delete el.dataset.rit; renderHeadNubi() }, 2400);
};
// Anneau autour du compteur : il se remplit jusqu'au prochain repas prévu (v de 0 à 1),
// tourne doucement pendant une tétée ou un sommeil en cours ('live', 'slp'), et disparaît sinon (null).
function setRing(v) {
  const st = $('#vHome .status'), r = $('#ring'), C = 326.7;
  st.classList.toggle('rg', v != null); if (v == null) return;
  const live = typeof v !== 'number', f = live ? .22 : Math.min(1, Math.max(.03, v));
  r.classList.toggle('live', live); r.classList.toggle('slp', v === 'slp'); r.classList.toggle('late', !live && v >= 1);
  $('#ringP').style.strokeDasharray = (f * C).toFixed(1) + ' ' + C;
  $('#since').classList.toggle('long', /\d\d min|.{7}/.test($('#since').textContent));
}
function dur(ms) { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad(m % 60) }
const dayLabel = o => o === 0 ? 'Aujourd\'hui' : o === -1 ? 'Hier' : dayDate(o).toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' });
const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const FILTERS_BEBE = { all: 'Tout', sei: 'Tétées', bib: 'Biberons', cou: 'Couches', slp: 'Sommeil', vit: 'Vitamines', tmp: 'Température', med: 'Médicaments', bai: 'Bains' };
const FILTERS_GRAND = { all: 'Tout', rep: 'Repas', eau: 'Eau', slp: 'Sommeil', pot: 'Pot', cou: 'Couches', bib: 'Lait', tmp: 'Température', med: 'Médicaments', vit: 'Vitamines', bai: 'Bains' };
const showTir = () => (isBig() ? kidSein() : feeding() !== 'bib') || S.list.some(e => e.type === 'tir');
const filters = () => {
  const f = { ...(isBig() ? FILTERS_GRAND : FILTERS_BEBE) }, has = t => S.list.some(e => e.type === t);
  if (showTir()) f.tir = 'Tire-lait';
  if (isBig()) { if (kidSein() || has('sei')) f.sei = 'Tétées'; if (!kidMilk() && !has('bib')) delete f.bib }
  else { if (popo() || has('rep')) f.rep = 'Popotes'; if (feeding() === 'bib') delete f.sei; if (feeding() === 'sein') delete f.bib }
  return f;
};
// Mode enfant : on choisit dans Réglages les boutons affichés sur l'accueil ; les autres sont derrière « Plus ».
const kidAll = () => [['rep', 'Repas'], ['slp', 'Sommeil'], ['pot', 'Pot'], ['cou', 'Couche'], ['eau', 'Eau'], ['col', 'Collation'], ...(kidMilk() ? [['bib', 'Lait']] : []), ...(kidSein() ? [['sei', 'Tétée'], ['tir', 'Tire-lait']] : []), ['tmp', 'Température'], ['med', 'Médicament'], ['vit', 'Vitamine'], ['bai', 'Bain']];
const KID_DEFAULT = ['rep', 'slp', 'pot', 'cou', 'eau', 'col', 'bib', 'sei'];
const kidShown = () => { const s = S.settings.kidShow || KID_DEFAULT; return kidAll().filter(([k]) => s.includes(k)) };
const kidMore = () => kidAll().filter(([k]) => !kidShown().some(([q]) => q === k));
const kidList = () => [['eau', 'Eau'], ['col', 'Collation'], ...(kidSein() ? [['sei', 'Tétée'], ['tir', 'Tire-lait']] : []), ...(kidMilk() ? [['bib', 'Lait']] : []), ['tmp', 'Température'], ['med', 'Médicament'], ['vit', 'Vitamine'], ['bai', 'Bain']];
// « aujourd'hui », « hier », « il y a 3 jours » : pour le dernier bain.
const sinceDays = t => { const n = Math.floor((dayDate(0) - new Date(new Date(t).toDateString())) / 864e5); return n <= 0 ? 'aujourd\'hui' : n === 1 ? 'hier' : 'il y a ' + n + ' jours' };
const whenTxt = t => (key(new Date(t)) === key(dayDate(0)) ? '' : key(new Date(t)) === key(dayDate(-1)) ? 'hier ' : shortD(t) + ' ') + 'à ' + hm(t);
// Une ligne du journal : on la touche pour la modifier ou la supprimer.
function logRow(e, lbl, d, ini) {
  const cr = String(e.rid || '').startsWith('creche:');
  return `<li data-id="${esc(e.id)}"><button class="lr" data-ev="${esc(e.id)}" aria-haspopup="dialog"><time>${hm(e.t)}</time><span class="dot" style="background:${COL[e.type]}"><svg><use href="#i-${e.type}"/></svg></span><span class="lt"><span class="d">${lbl} <small>${d}</small></span>${e.note ? `<span class="n">${esc(e.note)}</span>` : ''}</span>${cr ? '<span class="who crc" title="Noté par la crèche">crèche</span>' : ini ? `<span class="who" title="Noté par ${esc(ini)}">${esc(ini)}</span>` : ''}</button></li>`;
}
function logItem(e) {
    if (e.type === 'rep' || e.type === 'slp' || e.type === 'pot' || e.type === 'sei' || e.type === 'tir' || e.type === 'eau' || e.type === 'bai') return logItem2(e);
    const d = e.type === 'bib' ? esc(e.ml) + ' ml' + (e.spit === 'reg' ? ' · a régurgité' : e.spit === 'vom' ? ' · a vomi' : '') : e.type === 'cou' ? esc((DIAPER[e.kind] || 'Couche').toLowerCase()) + (e.color && STOOL[e.color] ? ' · selles ' + (e.color === 'pale' ? 'pâles' : e.color + 's') : '') : e.type === 'tmp' ? fmtT(e.c) + (+e.c >= FEVER ? ' · fièvre' : '') : e.type === 'med' ? esc(e.name || '') + (e.dose ? ' · ' + esc(e.dose) : '') : esc(e.name || 'Vitamine');
    const lbl = e.type === 'bib' ? (isBig() ? 'Lait' : 'Biberon') : e.type === 'cou' ? 'Change' : e.type === 'tmp' ? 'Température' : e.type === 'med' ? 'Médicament' : 'Vitamine';
    const ini = S.members[e.created_by];
    return logRow(e, lbl, d, ini);
}
function logItem2(e) {
  if (isPopo(e)) return logRow({ ...e, type: 'popo' }, 'Popote', [foodList(e.name).join(', ').toLowerCase(), e.qty ? QTY[e.qty].toLowerCase() : ''].filter(Boolean).map(esc).join(' · ') || esc((POPM[e.kind] || '').toLowerCase()), S.members[e.created_by]);
  if (e.type === 'rep' && e.kind === 'collation') e = { ...e, type: 'col', kind: null };
  const d = e.type === 'col' ? [e.qty ? QTY[e.qty] : '', e.name ? esc(e.name) : ''].filter(Boolean).join(' · ').replace(/^$/, 'notée')
    : e.type === 'rep' ? esc(MEAL[e.kind] || 'Repas') + (e.qty ? ' · ' + QTY[e.qty].toLowerCase() : '') + (e.name ? ' · ' + esc(e.name) : '')
    : e.type === 'slp' ? (SLP[e.kind] ? esc(SLP[e.kind]) + ' · ' : '') + (e.t_end ? 'jusqu\'à ' + hm(e.t_end) + ' (' + dur(e.t_end - e.t).replace(/ /g, '\u00a0') + ')' : 'en cours')
    : e.type === 'sei' ? esc(SIDE_TXT[e.kind] || 'sein') + ' · ' + (e.t_end ? durM(Math.round((e.t_end - e.t) / 60000)) : 'en cours')
    : e.type === 'eau' ? esc(e.ml) + ' ml'
    : e.type === 'bai' ? 'donné'
    : e.type === 'tir' ? esc(e.ml) + ' ml' + (e.kind ? ' · ' + esc(SIDE_TXT[e.kind]) : '')
    : esc(POT[e.kind] || 'Pot');
  const lbl = e.type === 'col' ? 'Collation' : e.type === 'rep' ? 'Repas' : e.type === 'slp' ? 'Sommeil' : e.type === 'sei' ? 'Tétée' : e.type === 'tir' ? 'Tire-lait' : e.type === 'eau' ? 'Eau' : e.type === 'bai' ? 'Bain' : 'Pot', ini = S.members[e.created_by];
  return logRow(e, lbl, d, ini);
}
// Le journal est découpé en moments, du plus récent au plus ancien.
const DAYPARTS = [[18, 24, 'Soir', 'klune'], [12, 18, 'Après-midi', 'ksoleil'], [6, 12, 'Matin', 'klever'], [0, 6, 'Nuit', 'klune']];
function render() {
  const big = isBig(); document.body.classList.toggle('kid', big);
  renderCDayCard();
  if (!filters()[S.filter]) S.filter = 'all';
  const today = evs(key(dayDate(0)));
  const name = S.settings.name;
  $('#title').textContent = name || 'Bébé';
  $('#age').textContent = liveAge(S.profile || {});
  // Aujourd'hui : statut et lait bu
  const tb = today.filter(e => e.type === 'bib'), tc = today.filter(e => e.type === 'cou');
  const drunk = tb.reduce((s, e) => s + (+e.ml || 0), 0);
  const fd = feeding(), lb = lastFeed(), iv = +S.settings.interval, ns = nextSide(), nu = nursing();
  const pop = popo(), word = pop || fd === 'mixte' ? 'repas' : fd === 'sein' ? 'tétée' : 'biberon';
  if (nu) { $('#since').textContent = dur(Date.now() - nu.t); $('#sinceTxt').textContent = 'de tétée en cours (' + (SIDE_TXT[nu.kind] || 'sein') + ', depuis ' + hm(nu.t) + ')' }
  else if (lb) {
    $('#since').textContent = dur(Date.now() - lb.t);
    const f = fd !== 'bib' && ns ? 'Prochain sein : ' + SIDE[ns].toLowerCase() : '';
    if (iv && !big) {
      // L'heure du prochain repas en grand : c'est ce qu'on vient chercher ici.
      const at = lb.t + iv * 3600000, late = Date.now() > at, fem = word === 'tétée';
      const last = lb.type === 'rep' ? 'popote' : lb.type === 'sei' ? (SIDE_TXT[lb.kind] || 'sein') + (lb.t_end ? ', ' + durM(Math.round((lb.t_end - lb.t) / 60000)) : '') : lb.ml + ' ml';
      $('#sinceTxt').innerHTML = `<span>${late ? (fem ? 'Tétée prévue' : word[0].toUpperCase() + word.slice(1) + ' prévu') : (fem ? 'Prochaine ' : 'Prochain ') + word} vers</span><b class="nxt">${hm(at)}</b><span>${fem ? 'Dernière' : 'Dernier'} : ${esc(last)} à\u00a0${hm(lb.t)}</span>${f ? `<span>${esc(f)}</span>` : ''}`;
    } else $('#sinceTxt').textContent = 'depuis ' + (lb.type === 'bib' ? 'le dernier ' : 'la dernière ') + feedTxt(lb) + (f ? ' · ' + f.toLowerCase() : '');
  }
  else { $('#since').textContent = '—'; $('#sinceTxt').textContent = pop ? 'Aucun repas noté pour l\'instant' : fd === 'sein' ? 'Aucune tétée notée pour l\'instant' : fd === 'mixte' ? 'Aucune tétée ni biberon noté pour l\'instant' : 'Aucun biberon noté pour l\'instant' }
  renderPopoAsk();
  setRing(nu ? 'live' : lb && iv ? (Date.now() - lb.t) / (iv * 36e5) : null);
  renderHeadNubi();
  const ts = today.filter(e => e.type === 'sei'), pp = tc.filter(e => e.kind !== 'caca').length, cc = tc.filter(e => e.kind !== 'pipi').length;
  const np = today.filter(e => e.type === 'rep').length;
  const st0 = pop ? [...(fd !== 'bib' ? [[ts.length, 'tétée' + (ts.length > 1 ? 's' : '')]] : []), ...(fd !== 'sein' ? [[drunk + ' ml', 'au biberon']] : []), [np, 'popote' + (np > 1 ? 's' : '')], ...(fd === 'mixte' ? [[tc.length, 'change' + (tc.length > 1 ? 's' : '')]] : [[pp, 'pipis'], [cc, 'cacas']])]
    : fd === 'sein' ? [[ts.length, 'tétée' + (ts.length > 1 ? 's' : '')], [durM(seiMin(today)), 'au sein'], [pp, 'pipis'], [cc, 'cacas']]
    : fd === 'mixte' ? [[ts.length, 'tétée' + (ts.length > 1 ? 's' : '')], [drunk + ' ml', 'en ' + plural(tb.length, 'biberon')], [pp, 'pipis'], [cc, 'cacas']]
    : [[drunk + ' ml', 'au biberon'], [tb.length, 'biberon' + (tb.length > 1 ? 's' : '')], [pp, 'pipis'], [cc, 'cacas']];
  st0.forEach(r => { if (r[1] === 'pipis' || r[1] === 'cacas') r[1] = r[0] > 1 ? r[1] : r[1].slice(0, -1) });
  [['sMl', 'lMl'], ['sBib', 'lBib'], ['sPipi', 'lPipi'], ['sCaca', 'lCaca']].forEach(([v, l], i) => { $('#' + v).textContent = st0[i][0]; $('#' + l).textContent = st0[i][1] });
  const A = ([k, l]) => `<button class="act a-${k}" data-open="${k}"><svg><use href="#i-${k}"/></svg>${l}</button>`, M = ([k, l]) => `<button class="mini a-${k}" data-open="${k}"><svg><use href="#i-${k}"/></svg>${l}</button>`,
    R = ([k, l]) => `<button class="mini a-${k}" data-open="${k}"><span class="rond" style="background:${COL[k]}"><svg><use href="#i-${k}"/></svg></span>${l}</button>`;
  // Nourrisson : ce qu'on note dix fois par jour en grand, le reste en petits ronds.
  const few = [['vit', 'Vitamine'], ['bai', 'Bain'], ['tmp', 'Température'], ['med', 'Médicament']];
  const lay = fd === 'sein' ? [[['sei', 'Tétée'], ['cou', 'Couche']], [...few, ['tir', 'Tire-lait']]]
    : fd === 'mixte' ? [[['sei', 'Tétée'], ['bib', 'Biberon'], ['cou', 'Couche']], [...few, ['tir', 'Tire-lait']]]
    : [[['bib', 'Biberon'], ['cou', 'Couche']], [...few, ...(showTir() ? [['tir', 'Tire-lait']] : [])]];
  if (pop) lay[0].splice(-1, 0, ['popo', 'Popote']);
  const la = lay[0].map(A).join('') + '|' + lay[1].map(R).join('');
  if ($('#babyActs').dataset.lay !== la) { $('#babyActs').dataset.lay = la; $('#babyActs').innerHTML = lay[0].map(A).join(''); $('#babyMinis').innerHTML = lay[1].map(R).join(''); $('#babyActs').classList.toggle('trio', lay[0].length === 3); $('#babyMinis').classList.toggle('five', lay[1].length > 4) }
  // Les 4 premiers boutons choisis en grand, les suivants en petit, puis « Plus » s'il reste des activités cachées.
  const ks = kidShown(), kb = ks.slice(0, 4), kl = [...ks.slice(4), ...(kidMore().length ? [['more', 'Plus']] : [])], kla = kb.map(([k]) => k).join() + '|' + kl.map(([k]) => k).join();
  if ($('#kidMinis').dataset.lay !== kla) {
    $('#kidMinis').dataset.lay = kla; $('#kidActs').innerHTML = kb.map(A).join(''); $('#kidActs').hidden = !kb.length;
    $('#kidMinis').innerHTML = kl.map(M).join(''); $('#kidMinis').hidden = !kl.length;
    $('#kidMinis').classList.toggle('one', kl.length === 1); $('#kidMinis').classList.toggle('three', kl.length === 3);
  }
  // Pendant un sommeil, le bouton Sommeil devient Réveil (un appui termine le sommeil).
  const zzz = sleeping();
  for (const b of document.querySelectorAll('#vHome [data-open=slp]')) {
    const on = !!zzz; if (b.dataset.awake === String(on)) continue; b.dataset.awake = on;
    b.classList.toggle('a-wake', on); b.innerHTML = `<svg><use href="#i-${on ? 'sun' : 'slp'}"/></svg>${on ? 'Réveil' : 'Sommeil'}`;
    b.setAttribute('aria-label', on ? 'Réveil : bébé dort depuis ' + hm(zzz.t) : 'Sommeil');
  }
  if (big) {
    const zz = sleeping(), lr = [...evs(key(dayDate(-1))), ...today].filter(e => e.type === 'rep').pop(), tp = today.filter(e => e.type === 'pot');
    if (zz) { $('#since').textContent = dur(Date.now() - zz.t); $('#sinceTxt').textContent = 'de ' + (SLP[zz.kind] || 'sommeil').toLowerCase() + ' en cours, depuis ' + hm(zz.t) }
    else if (lr) { $('#since').textContent = dur(Date.now() - lr.t); $('#sinceTxt').textContent = 'depuis le dernier repas (' + (MEAL[lr.kind] || 'repas').toLowerCase() + ' à ' + hm(lr.t) + ')' }
    else { $('#since').textContent = '—'; $('#sinceTxt').textContent = 'Aucun repas noté pour l\'instant' }
    setRing(zz ? 'slp' : null);
    const nCol = today.filter(e => e.type === 'rep' && e.kind === 'collation').length, ml = today.filter(e => e.type === 'eau').reduce((s, e) => s + (+e.ml || 0), 0);
    $('#kidLine').hidden = !(nCol || ml); $('#kidLine').textContent = [ml ? 'Eau : ' + ml + ' ml' : '', nCol ? plural(nCol, 'collation') : ''].filter(Boolean).join(' · ');
    const st = [[today.filter(e => e.type === 'rep' && e.kind !== 'collation').length, 'repas'], [durM(siesteMin(today)), 'de sieste'], [tp.filter(e => e.kind !== 'acc').length, 'au pot'], [tp.filter(e => e.kind === 'acc').length, 'accident' + (tp.filter(e => e.kind === 'acc').length > 1 ? 's' : '')]];
    [['sMl', 'lMl'], ['sBib', 'lBib'], ['sPipi', 'lPipi'], ['sCaca', 'lCaca']].forEach(([v, l], i) => { $('#' + v).textContent = st[i][0]; $('#' + l).textContent = st[i][1] });
  }
  if (!big) $('#kidLine').hidden = true;
  const ap = big || feeding() !== 'bib' ? null : appert();
  $('#appert').hidden = !ap;
  if (ap) {
    const pc = Math.round(drunk / ap.ml * 100);
    $('#apVal').textContent = drunk + ' / ' + ap.ml + ' ml (' + pc + ' %)';
    $('#apFill').style.width = Math.min(100, pc) + '%';
    $('#apSub').textContent = 'Quantité de lait indicative par 24 h : 250 ml + poids en grammes ÷ 10. Avec ' + num(ap.w, 0) + ' g (pesée du ' + shortD(ap.t).replace(/\.$/, '') + ') : ' + ap.ml + ' ml.' + (ap.per ? ' Soit environ ' + ap.per + ' ml par biberon pour ' + ap.n + ' biberons par jour.' : '') + (S.profile.birthDate && Date.now() - birthT() < 14 * 864e5 ? ' Les 2 premières semaines, les quantités augmentent progressivement : ce n\'est pas encore un objectif.' : '');
  }
  const lt = lastOf('tmp'), te = $('#temp');
  if (lt) { te.hidden = false; const hot = +lt.c >= FEVER; te.className = 'temp' + (hot ? ' hot' : ''); te.textContent = (hot ? 'Fièvre : ' : 'Dernière température : ') + fmtT(lt.c) + ' à ' + hm(lt.t) + (hot ? ' — ' + FEVER_MSG : '') }
  else te.hidden = true;
  $('#homeLog').innerHTML = today.length ? today.slice(-4).reverse().map(logItem).join('') : '<li class="empty nb" style="display:flex">' + NUBI() + '<span>Rien de noté aujourd\'hui. Utilisez les boutons ci-dessus.</span></li>';
  // Journal du jour choisi
  const list = evs(key(dayDate(S.offset)));
  $('#day').textContent = dayLabel(S.offset);
  $('#next').disabled = S.offset >= 0; $('#next').style.opacity = S.offset >= 0 ? .35 : 1;
  const bibs = list.filter(e => e.type === 'bib'), cou = list.filter(e => e.type === 'cou'), pots = list.filter(e => e.type === 'pot');
  const tsl = list.filter(e => e.type === 'sei'), tirMl = list.filter(e => e.type === 'tir').reduce((s, e) => s + (+e.ml || 0), 0);
  const lp = list.filter(e => e.type === 'rep').length, lml = bibs.reduce((s, e) => s + (+e.ml || 0), 0) + ' ml', lpc = [plural(cou.filter(e => e.kind !== 'caca').length, 'pipi'), plural(cou.filter(e => e.kind !== 'pipi').length, 'caca')];
  $('#dStats').innerHTML = (popo() ? [...(feeding() !== 'bib' ? [plural(tsl.length, 'tétée')] : []), ...(feeding() !== 'sein' ? [lml] : []), plural(lp, 'popote'), ...(feeding() === 'mixte' ? [plural(cou.length, 'change')] : lpc)] : !big && feeding() !== 'bib' ? [plural(tsl.length, 'tétée'), durM(seiMin(list)) + ' au sein', ...(feeding() === 'mixte' ? [bibs.reduce((s, e) => s + (+e.ml || 0), 0) + ' ml en ' + plural(bibs.length, 'biberon')] : []), plural(cou.filter(e => e.kind !== 'caca').length, 'pipi'), plural(cou.filter(e => e.kind !== 'pipi').length, 'caca')] : big ? [plural(list.filter(e => e.type === 'rep' && e.kind !== 'collation').length, 'repas').replace('repass', 'repas'), ...(list.some(e => e.kind === 'collation' && e.type === 'rep') ? [plural(list.filter(e => e.type === 'rep' && e.kind === 'collation').length, 'collation')] : []), ...(list.some(e => e.type === 'eau') ? [list.filter(e => e.type === 'eau').reduce((s, e) => s + (+e.ml || 0), 0) + ' ml d\'eau'] : []), durM(siesteMin(list)) + ' de sieste', pots.filter(e => e.kind !== 'acc').length + ' au pot', plural(pots.filter(e => e.kind === 'acc').length, 'accident')] : [bibs.reduce((s, e) => s + (+e.ml || 0), 0) + ' ml', plural(bibs.length, 'biberon'), plural(cou.filter(e => e.kind !== 'caca').length, 'pipi'), plural(cou.filter(e => e.kind !== 'pipi').length, 'caca')]).concat(tirMl ? [tirMl + ' ml tirés'] : []).map(x => {
    const [, v, l] = /^(\d+ h(?: \d+)?|\d+(?: ml| min)?)\s*(.*)$/.exec(x) || [, x, ''];
    return `<div class="stat"><b>${v}</b><small>${l || 'au biberon'}</small></div>`;
  }).join('');
  if (!$('#dNubi').firstChild) $('#dNubi').innerHTML = NUBI('dort');
  $('#filters').innerHTML = Object.entries(filters()).filter(([k]) => k === 'all' || k === S.filter || list.some(e => (e.type === 'rep' && e.kind === 'collation' ? 'rep' : e.type) === k)).map(([k, l]) => `<button data-filter="${k}" aria-pressed="${S.filter === k}">${l}</button>`).join('');
  const shown = S.filter === 'all' ? list : list.filter(e => e.type === S.filter);
  $('#log').innerHTML = shown.length ? DAYPARTS.map(([a, b, l, ic]) => {
    const L = shown.filter(e => { const x = new Date(e.t).getHours(); return x >= a && x < b }); if (!L.length) return '';
    return `<h2 class="lgrp"><svg aria-hidden="true"><use href="#i-${ic}"/></svg>${l}</h2><ul class="log">${L.reverse().map(logItem).join('')}</ul>`;
  }).join('') : `<ul class="log">${`<li class="empty nb" style="display:flex">${NUBI()}<span>${S.filter === 'all' ? 'Rien de noté ce jour-là.' : 'Rien dans « ' + filters()[S.filter] + ' » ce jour-là.'} Touchez « + Ajouter » en bas pour noter un oubli.</span></li>`}</ul>`;
  renderRems(); checkAlerts();
  if (document.activeElement !== $('#name')) $('#name').value = S.settings.name || '';
  $('#interval').value = String(S.settings.interval);
  $('#stage').value = S.settings.stage || 'auto'; $('#popoOn').checked = popoSet();
  $('#ivT').textContent = popo() ? 'Repas' : 'Biberon'; $('#ivL').textContent = popo() ? 'Rappel du prochain repas (lait ou popote)' : 'Rappel du prochain biberon';
  const kidOn = kidShown().map(([k]) => k), kch = kidAll().map(([k, l]) => `<button class="chip" data-kidbtn="${k}" aria-pressed="${kidOn.includes(k)}"><svg><use href="#i-${k}"/></svg>${l}</button>`).join('');
  if ($('#kidBtns').innerHTML !== kch) $('#kidBtns').innerHTML = kch;
  const fo = FEED_OPTS[big ? 'grand' : 'bebe'], fs = $('#feeding');
  if (fs.dataset.mode !== (big ? 'grand' : 'bebe')) { fs.dataset.mode = big ? 'grand' : 'bebe'; fs.innerHTML = fo.map(([v, l]) => `<option value="${v}">${l}</option>`).join('') }
  fs.value = feeding();
  $('#famCode').textContent = S.code || '—';
  renderMembers();
  if (document.activeElement !== $('#myInit')) $('#myInit').value = S.members[S.user && S.user.id] || '';
  renderSetMenu(); renderMoment(); renderNight(); renderOffline(); renderTip();
}
/* ---------- résumé de la nuit (le matin, de 5 h à midi) ---------- */
function nightNow() {
  const now = new Date(); if (now.getHours() < 5 || now.getHours() >= 12 || !S.bid) return null;
  const day = key(now); if (localStorage.getItem('nuit:' + S.bid + ':' + day)) return null;
  const a = new Date(now); a.setDate(a.getDate() - 1); a.setHours(21, 0, 0, 0);
  const b = new Date(now); b.setHours(7, 0, 0, 0); const t0 = +a, t1 = Math.min(+b, Date.now());
  const L = [...evs(key(a)), ...evs(day)].filter(e => e.t < t1 && (e.t >= t0 || (e.type === 'slp' && (e.t_end || Date.now()) > t0)));
  if (!L.length) return null;
  const slp = L.filter(e => e.type === 'slp').map(e => [Math.max(e.t, t0), Math.min(e.t_end || Date.now(), t1)]).filter(([x, y]) => y > x);
  const sleepMin = Math.round(slp.reduce((s, [x, y]) => s + y - x, 0) / 6e4), longest = slp.slice().sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
  const ty = milkTypes(), feeds = L.filter(e => ty.includes(e.type) && e.t >= t0), ml = feeds.filter(e => e.type === 'bib').reduce((s, e) => s + (+e.ml || 0), 0);
  const cou = L.filter(e => e.type === 'cou' && e.t >= t0).length, fd = isBig() ? 'repas' : feeding();
  const word = fd === 'sein' ? 'tétée' : fd === 'bib' ? 'biberon' : 'repas', words = word === 'repas' ? word : word + 's';
  const stats = [...(sleepMin ? [[durM(sleepMin), 'de sommeil']] : []), [String(feeds.length), feeds.length > 1 ? words : word], ...(ml ? [[ml + ' ml', 'de lait']] : []), [String(cou), cou > 1 ? 'changes' : 'change']].slice(0, 3);
  // Sans sommeil noté : la plus longue pause entre deux repas de la nuit (le dernier de la soirée compte comme départ).
  const all = [...evs(key(a)), ...evs(day)].filter(e => ty.includes(e.type) && e.t < t1).sort((p, q) => p.t - q.t);
  let gap = null; for (let i = 1; i < all.length; i++) { const x = all[i - 1].t, y = all[i].t; if (y > t0 && x >= t0 - 3 * 36e5 && (!gap || y - x > gap[1] - gap[0])) gap = [x, y] }
  const long = longest && longest[1] - longest[0] >= 60 * 6e4 ? 'Plus longue période de sommeil : ' + dur(longest[1] - longest[0]) + ', de ' + hm(longest[0]) + ' à ' + hm(longest[1]) + '.'
    : gap && gap[1] - gap[0] >= 90 * 6e4 ? 'Plus longue pause entre deux ' + words + ' : ' + dur(gap[1] - gap[0]) + ', de ' + hm(gap[0]) + ' à ' + hm(gap[1]) + '.' : '';
  const times = feeds.length && feeds.length <= 6 ? (word[0].toUpperCase() + words.slice(1)) + ' à ' + feeds.map(e => hm(e.t) + (e.type === 'bib' && e.ml ? ' (' + e.ml + ' ml)' : '')).join(', ') + '.' : '';
  return { day, stats, long, times, name: S.settings.name || 'bébé', until: t1 === +b ? '7 h' : hm(t1) };
}
function renderNight() {
  const el = $('#night'); if (!el) return;
  const n = $('#moment').hidden ? nightNow() : null; el.hidden = !n; if (!n) { el.dataset.k = ''; return }
  const k = JSON.stringify(n); if (el.dataset.k === k) return; el.dataset.k = k;
  el.innerHTML = `<button class="mx" type="button" data-nightx aria-label="Fermer le résumé de la nuit">×</button>${NUBI('reveil', 1)}
   <h2>Bonjour ! Voici la nuit ${/^[aeiouyéèêh]/i.test(n.name) ? 'd\'' : 'de '}${esc(n.name)}</h2><small>De 21 h à ${esc(n.until)}</small>
   <div class="mst">${n.stats.map(([v, l]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>${n.times ? `<p>${esc(n.times)}</p>` : ''}${n.long ? `<p>${esc(n.long)}</p>` : ''}`;
}
/* ---------- pas de connexion : Nubi est sous la pluie ---------- */
function renderOffline() {
  const el = $('#offline'); if (!el) return; const off = !navigator.onLine; el.hidden = !off; if (!off || el.innerHTML) return;
  el.innerHTML = `${NUBI('pluie', 1)}<span><b>Pas de connexion</b>Ce qui est déjà noté reste visible. Les nouvelles notes ne pourront être enregistrées qu'au retour du réseau.</span>`;
}
addEventListener('offline', () => { if (S.user) render() });
addEventListener('online', () => { if (S.user) { render(); loadEvents() } });
/* ---------- une astuce de Nubi par semaine, au plus ---------- */
const TIPS = [
  'Pour suivre à deux, donnez le code famille à l\'autre parent : il est dans Réglages, « Famille et partage ».',
  'Avant un rendez-vous, Fiche puis « Résumé pour le pédiatre » prépare une page à montrer ou à imprimer.',
  'Notez vos questions pour le pédiatre dans l\'Agenda : elles vous attendront le jour du rendez-vous.',
  'Un oubli ? Dans le Journal, « + Ajouter » permet de noter quelque chose à une autre heure.',
  'Dans Courbes, « 7 derniers jours » montre comment évoluent le lait, le sommeil et les changes.',
  'Premier sourire, premier bain : notez les premières fois dans la Fiche. Nubi les reprend dans la carte de chaque mois.',
  'Activez les notifications dans Réglages, « Rappels et notifications », pour être prévenu même quand l\'app est fermée.',
  'Grands-parents ou nounou peuvent suivre aussi : un même compte peut suivre plusieurs familles.'
];
function renderTip() {
  const el = $('#tip'); if (!el || !S.user) return;
  const k = 'astuce:' + S.user.id, st = JSON.parse(localStorage.getItem(k) || 'null') || { at: Date.now(), i: 0 };
  if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(st));
  const show = Date.now() - st.at > 7 * 864e5 && st.i < TIPS.length && $('#moment').hidden && $('#night').hidden;
  el.hidden = !show; if (!show || el.dataset.i === String(st.i)) return; el.dataset.i = st.i;
  el.innerHTML = `<button class="mx" type="button" data-tipx aria-label="Fermer l'astuce">×</button>${NUBI('joie')}<span><b>L'astuce de Nubi</b>${esc(TIPS[st.i])}</span>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-nightx]')) { const n = nightNow(); if (n) localStorage.setItem('nuit:' + S.bid + ':' + n.day, '1'); renderNight(); renderTip(); return }
  if (e.target.closest('[data-tipx]')) { const k = 'astuce:' + S.user.id, st = JSON.parse(localStorage.getItem(k) || '{"i":0}'); localStorage.setItem(k, JSON.stringify({ at: Date.now(), i: (st.i || 0) + 1 })); renderTip() }
});
/* ---------- carte souvenir : chaque mois (puis chaque année), Nubi fête l'âge du bébé ---------- */
function momentNow() {
  const p = S.profile || {}; if (!p.birthDate || !S.bid) return null;
  const [by, bm, bd] = p.birthDate.split('-').map(Number), now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = k => new Date(by, bm - 1 + k, Math.min(bd, new Date(by, bm + k, 0).getDate()));
  let m = (t0.getFullYear() - by) * 12 + t0.getMonth() - (bm - 1); if (at(m) > t0) m--;
  const late = Math.round((t0 - at(m)) / 864e5);
  if (m < 1 || late > 2 || (m > 12 && m % 12) || m > 36) return null;
  if (localStorage.getItem('moment:' + S.bid + ':' + m)) return null;
  const y = m / 12, label = m < 12 ? m + ' mois' : y + (y > 1 ? ' ans' : ' an');
  const gain = k => { const pts = series(k); return pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : null };
  const g = gain('weight'), l = gain('length'), days = Math.round((t0 - new Date(by, bm - 1, bd)) / 864e5);
  const stats = [...(g ? [[(g > 0 ? '+' : '') + num(g, 0) + ' g', 'depuis la naissance']] : []), ...(l ? [[(l > 0 ? '+' : '') + num(l) + ' cm', 'de taille']] : []), [String(days), 'jours ensemble']];
  const from = key(at(m - (m > 12 ? 12 : 1))), firsts = (S.ms || []).filter(x => x.on_date >= from).slice(-2);
  return { m, label, date: at(m), name: S.settings.name || 'Bébé', stats, firsts };
}
function renderMoment() {
  const el = $('#moment'); if (!el) return;
  const mo = momentNow(); el.hidden = !mo; if (!mo) { el.dataset.k = ''; return }
  const k = S.bid + ':' + mo.m + ':' + mo.stats.map(x => x[0]).join() + ':' + mo.firsts.map(x => x.id).join();
  if (el.dataset.k === k) return; el.dataset.k = k;
  el.innerHTML = `<button class="mx" type="button" data-momentx aria-label="Fermer la carte">×</button>${NUBI('fete', 1)}
   <small>${esc(longD(key(mo.date)))}</small><h2>${esc(mo.name)} a ${esc(mo.label)}</h2>
   <div class="mst">${mo.stats.map(([v, l]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
   ${mo.firsts.map(x => `<div class="mfirst"><b>${esc(x.title)}</b> le ${esc(shortD(x.on_date + 'T12:00'))}</div>`).join('')}
   <button class="btn" type="button" data-momentshare>Partager la carte</button>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-momentx]')) { const mo = momentNow(); if (mo) localStorage.setItem('moment:' + S.bid + ':' + mo.m, '1'); renderMoment(); return }
  if (e.target.closest('[data-momentshare]')) shareMoment();
});
// Image 1080 × 1350 de la carte, dessinée avec les couleurs et les polices de l'app, partagée ou téléchargée.
async function shareMoment() {
  const mo = momentNow(); if (!mo) return;
  try { await Promise.all(['700 100px "Baloo 2"', '600 40px Nunito', '700 40px Nunito'].map(f => document.fonts.load(f))) } catch {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath() };
  const bg = x.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, '#f3e6c2'); bg.addColorStop(1, '#f6f1e7'); x.fillStyle = bg; x.fillRect(0, 0, 1080, 1350);
  [[120, 150, '#e7a9b6', .3], [930, 210, '#8aa27a', -.2], [200, 470, '#cbc6e6', .6], [900, 520, '#e3c86e', .9], [520, 110, '#efd3c4', .1]].forEach(([X, Y, col, a]) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = col; x.fillRect(-14, -14, 28, 28); x.restore() });
  x.save(); x.translate(540 - 60 * 3.4, 150); x.scale(3.4, 3.4);
  x.fillStyle = '#fffdf8'; x.strokeStyle = '#e6dcc8'; x.lineWidth = 2; const cl = new Path2D(NUBI_PATH); x.fill(cl); x.stroke(cl);
  x.strokeStyle = '#b4a993'; x.lineWidth = 2.2; x.lineCap = 'round'; x.stroke(new Path2D('M46 42.5q3.5-4.5 7 0M67 42.5q3.5-4.5 7 0'));
  x.fillStyle = '#b4a993'; x.fill(new Path2D('M55 46.5q5 6.5 10 0z')); x.fillStyle = '#f2cdc1'; x.beginPath(); x.arc(44.5, 46, 3.2, 0, 7); x.arc(75.5, 46, 3.2, 0, 7); x.fill(); x.restore();
  x.textAlign = 'center'; x.fillStyle = '#6f6e5c'; x.font = '600 40px Nunito'; x.fillText(longD(key(mo.date)), 540, 450);
  const title = mo.name + ' a ' + mo.label; let fs = 120; do { x.font = `700 ${fs}px "Baloo 2"`; fs -= 4 } while (x.measureText(title).width > 960 && fs > 50);
  x.fillStyle = '#3a3b2f'; x.fillText(title, 540, 580);
  const n = mo.stats.length, w = (960 - (n - 1) * 24) / n;
  mo.stats.forEach(([v, l], i) => { const X = 60 + i * (w + 24); x.fillStyle = 'rgba(255,255,255,.7)'; rr(X, 650, w, 210, 36); x.fill();
    x.fillStyle = '#3a3b2f'; x.font = '700 76px "Baloo 2"'; x.fillText(v, X + w / 2, 760); x.fillStyle = '#6f6e5c'; x.font = '600 32px Nunito'; x.fillText(l, X + w / 2, 815) });
  mo.firsts.forEach((f, i) => { const Y = 900 + i * 130; x.fillStyle = 'rgba(255,255,255,.7)'; rr(60, Y, 960, 104, 32); x.fill();
    x.textAlign = 'left'; x.fillStyle = '#3a3b2f'; x.font = '700 40px Nunito'; x.fillText(f.title, 104, Y + 66); x.textAlign = 'right'; x.fillStyle = '#6f6e5c'; x.font = '600 34px Nunito'; x.fillText('le ' + shortD(f.on_date + 'T12:00'), 976, Y + 66); x.textAlign = 'center' });
  x.fillStyle = '#566a4b'; x.font = '700 44px "Baloo 2"'; x.fillText('Nubi', 540, 1290);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], (mo.name + '-' + mo.label).replace(/\s+/g, '-') + '.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: title }) } catch {} return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Carte enregistrée dans vos téléchargements');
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
  }).join('') : '<div class="empty nb">' + NUBI() + '<span>Aucun rappel. Touchez « + Ajouter un rappel » pour la vitamine D, K… avec son heure.</span></div>';
}
function checkAlerts() {
  const out = [];
  for (const r of S.settings.reminders || []) {
    if (remState(r).due) out.push(`<div class="alert"><span>${esc(r.name)} · prévue à ${esc(r.time)}</span><button data-give="${esc(r.id)}">C'est donné</button></div>`)
  }
  const seenMed = new Set();
  for (const m of S.list.filter(e => e.type === 'med' && e.next_h).sort((x, y) => y.t - x.t)) {
    const nm = (m.name || '').toLowerCase(); if (seenMed.has(nm)) continue; seenMed.add(nm);
    const until = m.t + m.next_h * 3600e3;
    if (until > Date.now()) out.push(`<div class="alert medal"><span>${esc(m.name)} donné à ${hm(m.t)} · prochaine prise possible à ${hm(until)}${key(new Date(until)) !== key(dayDate(0)) ? ' (demain)' : ''}</span></div>`);
  }
  const nv = (S.profile && S.vac) ? vacPlan().find(s => !s.done) : null;
  if (nv) { const dd = Math.round((nv.date - dayDate(0)) / 864e5); const booked = S.rdv.some(r => r.at > Date.now() && ['vaccin', 'one', 'pediatre'].includes(r.kind) && Math.abs(r.at - nv.date) < 30 * 864e5);
    if (dd <= 14 && dd >= -30 && !booked) out.push(`<div class="alert"><span>Vaccins de ${esc(nv.lab.replace('sem.', 'semaines'))} ${dd > 0 ? 'vers le ' + esc(shortD(nv.date)) : 'à faire'} : prenez rendez-vous (ONE ou pédiatre)</span><button data-tab="fiche" data-fp="sante">Voir</button></div>`) }
  const pale = S.list.filter(e => e.type === 'cou' && e.color === 'pale' && Date.now() - e.t < 48 * 3600e3).pop();
  if (pale) out.push(`<div class="alert hot"><span>Selles pâles notées ${whenTxt(pale.t)} : à signaler rapidement au médecin ou à l'ONE.</span></div>`);
  const zz = sleeping();
  if (zz) out.push(`<div class="alert breathe"><span>${esc(SLP[zz.kind] || 'Sommeil')} depuis ${hm(zz.t)} (${dur(Date.now() - zz.t)})</span>${slpBtn() ? '' : `<button data-wake="${esc(zz.id)}">Réveil</button>`}</div>`);
  const nu = nursing();
  if (nu) out.push(`<div class="alert breathe"><span>Tétée en cours · ${esc(SIDE_TXT[nu.kind] || 'sein')} depuis ${hm(nu.t)} (${dur(Date.now() - nu.t)})</span><button data-wake="${esc(nu.id)}">Fin</button></div>`);
  const big = isBig(), lb0 = big || feeding() === 'sein' ? null : lastOf('bib');
  if (lb0 && Date.now() - lb0.t < 3600e3 && localStorage.getItem('binOk') !== lb0.id) out.push(`<div class="alert"><span>Biberon entamé à ${hm(lb0.t)} : s'il en reste, à jeter vers ${hm(lb0.t + 3600e3)}</span><button data-binok="${esc(lb0.id)}">OK</button></div>`);
  const lb = big || nu ? null : lastFeed(), iv = +S.settings.interval, fd = feeding();
  if (lb && iv && Date.now() - lb.t > iv * 3600000) out.push(`<div class="alert"><span>${popo() || fd === 'mixte' ? 'Repas prévu' : fd === 'sein' ? 'Tétée prévue' : 'Biberon prévu'} vers ${hm(lb.t + iv * 3600000)}${fd !== 'bib' && nextSide() ? ' · sein ' + SIDE[nextSide()].toLowerCase() : ''}</span><button data-open="${popo() || fd === 'mixte' ? 'feed' : fd === 'sein' ? 'sei' : 'bib'}">Noter</button></div>`);
  for (const r of S.rdv) {
    const d = key(new Date(r.at)), today = key(dayDate(0)), tom = key(dayDate(1));
    if ((d === today && r.at > Date.now()) || d === tom)
      out.push(`<div class="alert"><span>Rendez-vous ${d === today ? 'aujourd\'hui' : 'demain'} : ${esc(rdvName(r))} à ${hm(r.at)}</span><button data-tab="rdv">Voir</button></div>`);
  }
  // Une copie est faite chaque nuit ; en plus, on propose d'en garder une sur le téléphone tous les 3 mois.
  const bk = +localStorage.getItem('backupAt') || 0;
  if (!bk) localStorage.setItem('backupAt', String(Date.now()));
  else if (Date.now() - bk > 90 * 864e5) out.push(`<div class="alert stack"><span>Gardez aussi une copie de vos données sur votre téléphone, en plus de la sauvegarde de chaque nuit.</span><span class="abtn"><button class="ghost" data-backlater>Plus tard</button><button data-backup>Télécharger</button></span></div>`);
  // Le plus grave d'abord (selles pâles), puis une seule carte « À faire ».
  out.sort((a, b) => b.includes('alert hot') - a.includes('alert hot'));
  $('#afaire').hidden = !out.length;
  $('#afaireT').textContent = out.some(x => !/alert (breathe|medal)/.test(x)) ? 'À faire' : 'En ce moment';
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
      ml: bib.reduce((s, e) => s + (+e.ml || 0), 0), nb: bib.length,
      pipi: cou.filter(e => e.kind !== 'caca').length, caca: cou.filter(e => e.kind !== 'pipi').length,
      sei: l.filter(e => e.type === 'sei').length, seim: seiMin(l), tir: l.filter(e => e.type === 'tir').reduce((s, e) => s + (+e.ml || 0), 0),
      rep: l.filter(e => e.type === 'rep' && e.kind !== 'collation').length, col: l.filter(e => e.type === 'rep' && e.kind === 'collation').length, eau: l.filter(e => e.type === 'eau').reduce((s, e) => s + (+e.ml || 0), 0), sieste: siesteMin(l), pot: l.filter(e => e.type === 'pot' && e.kind !== 'acc').length, acc: l.filter(e => e.type === 'pot' && e.kind === 'acc').length,
      nuit: Math.round(l.filter(e => e.type === 'slp' && e.kind === 'nuit' && e.t_end).reduce((s, e) => s + (e.t_end - e.t), 0) / 60000),
      tmin: tmp.length ? Math.min(...tmp) : null, tmax: tmp.length ? Math.max(...tmp) : null, tn: tmp.length,
    });
  }
  return out;
}
function bars(title, days, val, txt, wide, ref, refNote) {
  const max = Math.max(1, ref || 0, ...days.map(val));
  return `<div class="chart"><h3>${title}</h3>${refNote ? `<p class="note" style="margin:-4px 0 8px">${refNote}</p>` : ''}<div class="bars">${days.map(d => {
    const v = val(d);
    return `<div class="bar"${wide ? ' style="grid-template-columns:var(--lw,76px) minmax(0,1fr) 140px"' : ''} title="${esc(d.lab)} : ${esc(txt(d))}"><span class="lab${d.today ? ' now' : ''}">${esc(d.lab)}</span><div class="track"><div class="fill${d.today ? ' part' : ''}" style="width:${v ? Math.max(2, v / max * 100) : 0}%"></div>${ref ? `<i class="refmark" style="left:${ref / max * 100}%"></i>` : ''}</div><span class="val">${txt(d)}</span></div>`
  }).join('')}</div></div>`;
}
function renderWeek() {
  const days = weekDays(), full = days.filter(d => !d.today && d.any), n = full.length;
  const avg = f => n ? full.reduce((s, d) => s + f(d), 0) / n : null;
  const a = { ml: avg(d => d.ml), nb: avg(d => d.nb), cou: avg(d => d.pipi + d.caca) }, big = isBig();
  $('#wkAvg').innerHTML = n && big ? [
    [avg(d => d.rep).toFixed(1).replace('.', ','), 'repas par jour'], [durM(Math.round(avg(d => d.sieste))), 'de sieste par jour'],
    [avg(d => d.pot).toFixed(1).replace('.', ','), 'pots par jour'],
    ...(full.some(d => d.eau) ? [[Math.round(avg(d => d.eau)) + ' ml', 'd\'eau par jour']] : []),
  ].map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('') : n ? [
    ...(feeding() !== 'bib' ? [[avg(d => d.sei).toFixed(1).replace('.', ','), 'tétées par jour'], [durM(Math.round(avg(d => d.seim))), 'au sein par jour']] : []),
    ...(feeding() !== 'sein' ? [[Math.round(a.ml) + ' ml', 'au biberon par jour'], ...(popo() ? [] : [[a.nb.toFixed(1).replace('.', ','), 'biberons par jour']])] : []),
    ...(popo() ? [[avg(d => d.rep).toFixed(1).replace('.', ','), 'popotes par jour']] : []),
    [a.cou.toFixed(1).replace('.', ','), 'couches par jour'],
  ].map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('') : '';
  if (!days.some(d => d.any)) { $('#wkCharts').innerHTML = '<div class="empty nb" style="margin-top:14px">' + NUBI() + '<span>Pas encore de données sur ces 7 jours.</span></div>'; return }
  const temps = days.filter(d => d.tn);
  const tempHtml = `<div class="chart"><h3>Température</h3>${temps.length ? `<ul class="temps">${temps.map(d => `<li><span>${esc(d.lab)}</span><span class="${d.tmax >= FEVER ? 'hot' : ''}">${d.tn > 1 ? fmtT(d.tmin) + ' – ' : ''}${fmtT(d.tmax)}${d.tmax >= FEVER ? ' · fièvre' : ''} <small>(${d.tn} relevé${d.tn > 1 ? 's' : ''})</small></span></li>`).join('')}</ul>` : '<p class="note">Aucune température notée cette semaine.</p>'}</div>`;
  if (big) {
    $('#wkCharts').innerHTML =
      bars('Repas par jour', days, d => d.rep + d.col, d => d.rep + d.col ? d.rep + ' repas' + (d.col ? ` <small>· ${d.col} coll.</small>` : '') : '—') +
      (days.some(d => d.eau) ? bars('Eau par jour', days, d => d.eau, d => d.eau ? d.eau + ' ml' : '—') : '') +
      bars('Sieste par jour', days, d => d.sieste, d => d.sieste ? durM(d.sieste) : '—') +
      (days.some(d => d.nuit) ? bars('Nuits', days, d => d.nuit, d => d.nuit ? durM(d.nuit) : '—', false, 0, 'La nuit est comptée le jour où elle commence, une fois le réveil noté.') : '') +
      bars('Pot par jour', days, d => d.pot + d.acc, d => d.pot + d.acc ? `${d.pot} au pot${d.acc ? ` · ${d.acc} accident${d.acc > 1 ? 's' : ''}` : ''}` : '—', true) +
      (days.some(d => d.pipi + d.caca) ? bars('Couches par jour', days, d => d.pipi + d.caca, d => d.pipi + d.caca ? `${d.pipi} pipi${d.pipi > 1 ? 's' : ''} · ${d.caca} caca${d.caca > 1 ? 's' : ''}` : '—', true) : '') +
      (days.some(d => d.sei) ? bars('Tétées par jour', days, d => d.sei, d => d.sei ? `${d.sei} <small>· ${durM(d.seim)}</small>` : '—') : '') +
      (days.some(d => d.ml) ? bars('Lait par jour', days, d => d.ml, d => d.ml ? d.ml + ' ml' : '—') : '') + tempHtml;
    return;
  }
  $('#wkCharts').innerHTML =
    (feeding() !== 'bib' ? bars('Tétées par jour', days, d => d.sei, d => d.sei ? `${d.sei} <small>· ${durM(d.seim)}</small>` : '—') : '') +
    (feeding() === 'sein' && !days.some(d => d.ml) ? '' : bars('Lait bu par jour', days, d => d.ml, d => d.ml ? `${d.ml} ml <small>· ${d.nb} bib.</small>` : '—', false, feeding() === 'bib' && appert() && appert().ml, feeding() === 'bib' && appert() ? `Trait gris : repère d'Appert, environ ${appert().ml} ml par jour pour ${esc(num(appert().w, 0))} g.${S.profile.birthDate && Date.now() - birthT() < 14 * 864e5 ? ' Les 2 premières semaines, les quantités augmentent progressivement : ce n\'est pas encore un objectif.' : ''}` : '')) +
    (days.some(d => d.rep) ? bars('Popotes par jour', days, d => d.rep, d => d.rep ? plural(d.rep, 'popote') : '—') : '') +
    (days.some(d => d.tir) ? bars('Lait tiré par jour', days, d => d.tir, d => d.tir ? d.tir + ' ml' : '—') : '') +
    bars('Couches par jour', days, d => d.pipi + d.caca, d => d.pipi + d.caca ? `${d.pipi} pipi${d.pipi > 1 ? 's' : ''} · ${d.caca} caca${d.caca > 1 ? 's' : ''}` : '—', true) +
    `<div class="chart"><h3>Température</h3>${temps.length ? `<ul class="temps">${temps.map(d => `<li><span>${esc(d.lab)}</span><span class="${d.tmax >= FEVER ? 'hot' : ''}">${d.tn > 1 ? fmtT(d.tmin) + ' – ' : ''}${fmtT(d.tmax)}${d.tmax >= FEVER ? ' · fièvre' : ''} <small>(${d.tn} relevé${d.tn > 1 ? 's' : ''})</small></span></li>`).join('')}</ul>` : '<p class="note">Aucune température notée cette semaine.</p>'}</div>`;
}
$('#apInfo').onclick = e => { e.stopPropagation(); const b = $('#apSub'); b.hidden = !b.hidden; $('#apInfo').setAttribute('aria-expanded', !b.hidden) };
document.addEventListener('click', e => { if (!e.target.closest('#apSub') && !$('#apSub').hidden) { $('#apSub').hidden = true; $('#apInfo').setAttribute('aria-expanded', false) } });

/* ---------- rendez-vous ---------- */
const KINDS = { pediatre: 'Pédiatre', osteo: 'Ostéo', one: 'ONE', vaccin: 'Vaccin', autre: 'Autre' };
const rdvName = r => KINDS[r.kind] + (r.title ? ' · ' + r.title : '');
S.rdv = []; S.cal = (() => { const d = new Date(); d.setDate(1); d.setHours(12, 0, 0, 0); return d })(); S.calSel = null;
async function loadRdv() {
  const { data, error } = await sb.from('appointments').select('*').eq('baby_id', S.bid).order('at');
  if (error) return;
  S.rdv = data.map(r => ({ ...r, at: Date.parse(r.at) }));
  render(); if (S.tab === 'rdv') renderRdv();
}
function relDay(t) {
  const n = Math.round((new Date(t).setHours(12, 0, 0, 0) - dayDate(0).getTime()) / 864e5);
  return n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : n === -1 ? 'hier' : n > 1 ? 'dans ' + n + ' jours' : 'il y a ' + -n + ' jours';
}
const longDate = t => new Date(t).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' });
function rdvItem(r) {
  const d = new Date(r.at), past = r.at < Date.now() - 3600e3;
  return `<li class="${past ? 'past' : ''}"><button class="rl" data-rdv="${esc(r.id)}" aria-haspopup="dialog"><span class="when"><b>${d.getDate()} ${d.toLocaleDateString('fr-BE', { month: 'short' })}</b><small>${hm(r.at)}</small></span>
  <span class="what"><b><span class="kind">${KINDS[r.kind]}</span>${esc(r.title || '')}</b><span>${esc(d.toLocaleDateString('fr-BE', { weekday: 'long' }))}${r.place ? ' · ' + esc(r.place) : ''}${r.note ? ' · ' + esc(r.note) : ''}</span></span><i aria-hidden="true">›</i></button></li>`;
}
// « À venir » : les 4 rendez-vous qui suivent le prochain, rangés par mois. Les autres restent dans le calendrier.
function renderUpRdv(nx) {
  const box = $('#upRdv'), l = nx ? S.rdv.filter(r => r.at > Date.now() - 1800e3 && r.id !== nx.id).slice(0, 4) : [];
  box.hidden = !l.length; let last = '';
  box.innerHTML = l.length ? '<h2 class="calh" id="upRdvT">À venir</h2><div class="upc">' + l.map(r => {
    const d = new Date(r.at), m = d.toLocaleDateString('fr-BE', { month: 'long', year: 'numeric' }), h = m === last ? '' : `<h3>${m}</h3>`; last = m;
    return h + `<button class="ur" data-rdv="${esc(r.id)}" aria-haspopup="dialog"><span class="d"><b>${d.getDate()}</b><small>${d.toLocaleDateString('fr-BE', { weekday: 'short' })}</small></span><span class="w"><b>${esc(r.title || KINDS[r.kind])}</b><span>${[hm(r.at), r.title && KINDS[r.kind], r.place].filter(Boolean).map(esc).join(' · ')}</span></span><i aria-hidden="true">›</i></button>`;
  }).join('') + '</div>' : '';
}
function renderRdv() {
  const nx = S.rdv.find(r => r.at > Date.now() - 1800e3);
  $('#nextRdv').innerHTML = nx ? `<div class="next"><small>Prochain rendez-vous · ${relDay(nx.at)}</small><b>${esc(rdvName(nx))}</b><span>${esc(longDate(nx.at))} à ${hm(nx.at)}${nx.place ? ' · ' + esc(nx.place) : ''}</span></div>`
    : '<div class="empty nb" style="margin-top:14px">' + NUBI() + '<span>Aucun rendez-vous à venir.</span></div>';
  renderUpRdv(nx);
  const m = S.cal, y = m.getFullYear(), mo = m.getMonth();
  $('#calMonth').textContent = m.toLocaleDateString('fr-BE', { month: 'long', year: 'numeric' });
  const first = new Date(y, mo, 1, 12), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const byDay = {}; for (const r of S.rdv) (byDay[key(new Date(r.at))] ||= []).push(r);
  let html = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span class="dow">${d}</span>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== mo) break;
    const k = key(d), n = (byDay[k] || []).length;
    const cls = [d.getMonth() !== mo ? 'out' : '', k === key(dayDate(0)) ? 'today' : '', k === S.calSel ? 'sel' : ''].join(' ');
    html += `<button class="${cls}" data-cal="${k}" aria-label="${esc(d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long' }))}${n ? ', ' + n + ' rendez-vous' : ''}">${d.getDate()}<i>${'<span></span>'.repeat(Math.min(n, 3))}</i></button>`;
  }
  $('#calGrid').innerHTML = html;
  let list, title;
  if (S.calSel) {
    list = byDay[S.calSel] || []; title = longDate(new Date(S.calSel + 'T12:00'));
    title = title[0].toUpperCase() + title.slice(1);
  } else {
    list = S.rdv.filter(r => { const d = new Date(r.at); return d.getMonth() === mo && d.getFullYear() === y });
    title = 'En ' + m.toLocaleDateString('fr-BE', { month: 'long' });
  }
  $('#calListTitle').textContent = title;
  $('#rdvList').innerHTML = list.length ? list.map(rdvItem).join('') : `<li class="empty nb" style="display:flex">${NUBI()}<span>${S.calSel ? 'Aucun rendez-vous ce jour-là.' : 'Aucun rendez-vous ce mois-ci.'}</span></li>`;
}
function openRdv(r, dayK) {
  let kind = r ? r.kind : 'pediatre';
  const d = r ? new Date(r.at) : null;
  const dv = d ? key(d) : (dayK || key(dayDate(1)));
  sheet.innerHTML = `<h2>${r ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}</h2>
  <div class="chips">${Object.entries(KINDS).map(([v, l]) => `<button type="button" class="chip" data-kd="${v}" aria-pressed="${v === kind}">${l}</button>`).join('')}</div>
  <label class="f">Précision (facultatif)<input name="title" maxlength="100" value="${esc(r ? r.title || '' : '')}" placeholder="Ex. Dr Dupont, vaccin 8 semaines"></label>
  <div class="split"><label class="f">Date<input type="date" name="date" value="${dv}" required></label><label class="f">Heure<input type="time" name="time" value="${d ? hm(d) : '10:00'}" required></label></div>
  <label class="f">Lieu (facultatif)<input name="place" maxlength="200" value="${esc(r ? r.place || '' : '')}" placeholder="Ex. cabinet, consultation ONE"></label>
  <label class="f">Note (facultatif)<input name="note" maxlength="500" value="${esc(r ? r.note || '' : '')}" placeholder="Ex. apporter le carnet de santé"></label>
  <div class="evfoot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button>${r ? '<button class="btn ghost danger-t" value="del" formnovalidate>Supprimer</button>' : ''}</div>`;
  sheet.onclick = e => { const b = e.target.closest('[data-kd]'); if (!b) return; kind = b.dataset.kd; sheet.querySelectorAll('[data-kd]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  sheet.dataset.kind = 'rdv'; sheet.get = () => ({ kind, id: r && r.id });
  showDlg();
}
async function saveRdvFromDialog(rv) {
  const v = sheet.get();
  if (rv === 'del' && v.id) return delRdv(v.id);
  if (rv !== 'ok') return;
  const f = new FormData(sheet), [y, mo, da] = f.get('date').split('-').map(Number), [hh, mm] = f.get('time').split(':').map(Number);
  const row = { kind: v.kind, at: new Date(y, mo - 1, da, hh, mm).toISOString(), title: f.get('title').trim() || null, place: f.get('place').trim() || null, note: f.get('note').trim() || null };
  const { error } = v.id ? await sb.from('appointments').update(row).eq('id', v.id) : await sb.from('appointments').insert({ ...row, baby_id: S.bid });
  if (error) return toast('Échec de l\'enregistrement : ' + frErr(error));
  S.cal = new Date(y, mo - 1, 1, 12); toast(v.id ? 'Rendez-vous modifié' : 'Rendez-vous ajouté'); loadRdv();
}
async function delRdv(id) {
  const r = S.rdv.find(x => x.id === id); if (!r) return;
  const { error } = await sb.from('appointments').delete().eq('id', id);
  if (error) return toast('Suppression impossible');
  S.rdv = S.rdv.filter(x => x.id !== id); renderRdv(); render();
  const { created_at, ...back } = r;
  toast('Rendez-vous supprimé', async () => { await sb.from('appointments').insert({ ...back, at: new Date(r.at).toISOString() }); loadRdv() });
}
$('#addRdv').onclick = () => openRdv(null, S.calSel && S.calSel >= key(dayDate(0)) ? S.calSel : null);
$('#calPrev').onclick = () => { S.cal.setMonth(S.cal.getMonth() - 1); S.calSel = null; renderRdv() };
$('#calNext').onclick = () => { S.cal.setMonth(S.cal.getMonth() + 1); S.calSel = null; renderRdv() };
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cal]'); if (c) { S.calSel = S.calSel === c.dataset.cal ? null : c.dataset.cal; renderRdv(); return }
  const w = e.target.closest('[data-rdv]'); if (w) { openRdv(S.rdv.find(x => x.id === w.dataset.rdv)); return }
});

/* ---------- questions pour le pédiatre ---------- */
S.q = [];
async function loadQ() {
  const { data, error } = await sb.from('questions').select('*').eq('baby_id', S.bid).order('created_at');
  if (error) return;
  S.q = data; renderQ();
}
function renderQ() {
  const q = S.q.slice().sort((a, b) => !!a.done - !!b.done);
  $('#qList').innerHTML = q.length ? q.map(x => `<li class="${x.done ? 'done' : ''}"><button class="qchk" data-qdone="${esc(x.id)}" aria-pressed="${x.done}" aria-label="${x.done ? 'Marquer comme non posée' : 'Marquer comme posée'}">${x.done ? '✓' : ''}</button><span>${esc(x.text)}</span><button class="del" data-qdel="${esc(x.id)}" aria-label="Supprimer la question">×</button></li>`).join('')
    : '<li class="qempty">Notez ici les questions qui vous viennent, pour les avoir sous la main au rendez-vous.</li>';
  $('#qClear').hidden = !S.q.some(x => x.done);
}
$('#qForm').onsubmit = async e => {
  e.preventDefault();
  const text = $('#qText').value.trim(); if (!text) return;
  const { error } = await sb.from('questions').insert({ text, baby_id: S.bid });
  if (error) return toast('Question non enregistrée : ' + frErr(error));
  $('#qText').value = ''; loadQ();
};
$('#qClear').onclick = async () => {
  const done = S.q.filter(x => x.done); if (!done.length) return;
  const { error } = await sb.from('questions').delete().in('id', done.map(x => x.id));
  if (error) return toast('Suppression impossible');
  loadQ(); toast(done.length + ' question' + (done.length > 1 ? 's' : '') + ' effacée' + (done.length > 1 ? 's' : ''), async () => { await sb.from('questions').insert(done.map(({ id, text, done, baby_id }) => ({ id, text, done, baby_id }))); loadQ() });
};
document.addEventListener('click', async e => {
  const c = e.target.closest('[data-qdone]');
  if (c) { const x = S.q.find(y => y.id === c.dataset.qdone); if (!x) return; x.done = !x.done; renderQ(); await sb.from('questions').update({ done: x.done }).eq('id', x.id); return }
  const d = e.target.closest('[data-qdel]');
  if (d) { const x = S.q.find(y => y.id === d.dataset.qdel); if (!x) return; S.q = S.q.filter(y => y !== x); renderQ(); await sb.from('questions').delete().eq('id', x.id); toast('Question supprimée', async () => { await sb.from('questions').insert({ id: x.id, text: x.text, done: x.done, baby_id: x.baby_id }); loadQ() }) }
});

/* ---------- fiche de bébé ---------- */
S.profile = {}; S.vac = [];
const BLOOD = ['', 'O+', 'O−', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−'];
const VAC_PICK = ['Hexavalent', 'Pneumocoque', 'Rotavirus', 'Méningocoque', 'RRO', 'Hépatite B'];
const telHref = s => 'tel:' + String(s || '').replace(/[^\d+]/g, '');
function ageText(p) {
  if (!p.birthDate) return '';
  const b = new Date(p.birthDate + 'T' + (p.birthTime || '12:00')), now = new Date();
  const days = Math.floor((now - b) / 864e5);
  if (days < 0) return '';
  if (days < 14) return days === 0 ? 'Aujourd\'hui' : days + ' jour' + (days > 1 ? 's' : '');
  if (days < 61) { const w = Math.floor(days / 7), d = days % 7; return w + ' semaines' + (d ? ' et ' + d + ' jour' + (d > 1 ? 's' : '') : '') }
  let m = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth(); if (now.getDate() < b.getDate()) m--;
  const ref = new Date(b); ref.setMonth(b.getMonth() + m); const d = Math.floor((now - ref) / 864e5);
  return m + ' mois' + (d ? ' et ' + d + ' jour' + (d > 1 ? 's' : '') : '');
}
// Âge en temps réel pour le bandeau (avec les heures, si l'heure de naissance est connue).
// Espaces insécables : un nombre ne se sépare jamais de son unité (« 17 h » reste ensemble).
const liveAge = p => liveAge0(p).replace(/(\d) /g, '$1\u00a0').replace(/ et /g, ' et\u00a0');
function liveAge0(p) {
  if (!p.birthDate || !p.birthTime) return ageText(p);
  const b = new Date(p.birthDate + 'T' + p.birthTime), now = new Date(), ms = now - b;
  if (ms < 0) return '';
  const mins = Math.floor(ms / 6e4), h = Math.floor(mins / 60) % 24, mn = mins % 60, days = Math.floor(mins / 1440);
  const j = n => n + ' jour' + (n > 1 ? 's' : ''), hm2 = h ? h + ' h ' + String(mn).padStart(2, '0') : mn + ' min';
  if (days < 1) return hm2;
  if (days < 14) return j(days) + ' et ' + hm2;
  if (days < 61) { const w = Math.floor(days / 7), d = days % 7; return w + ' semaines' + (d ? ', ' + j(d) : '') + ' et ' + h + ' h' }
  return ageText(p) + ' et ' + h + ' h';
}
const longD = s => new Date(s + 'T12:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' });
// Terme : âge gestationnel à la naissance (40 SA au terme) et âge corrigé si né avant 37 SA.
function gaDays(p) {
  if (!p.birthDate || !p.dueDate) return null;
  return 280 - Math.round((Date.parse(p.dueDate + 'T12:00') - Date.parse(p.birthDate + 'T12:00')) / 864e5);
}
function termText(p) {
  const g = gaDays(p); if (g === null) return '';
  const diff = 280 - g, sa = Math.floor(g / 7) + ' SA' + (g % 7 ? ' + ' + (g % 7) + ' j' : '');
  const rel = diff === 0 ? 'le jour du terme' : diff > 0 ? diff + ' jour' + (diff > 1 ? 's' : '') + ' avant le terme' : -diff + ' jour' + (diff < -1 ? 's' : '') + ' après le terme';
  const e = p.sex === 'F' ? 'e' : '';
  return 'Né' + e + ' à ' + sa + ', ' + rel + (g < 259 ? ' (prématuré' + e + ')' : '');
}
function corrText(p) {
  const g = gaDays(p); if (g === null || g >= 259) return '';
  return ageText({ birthDate: p.dueDate, birthTime: '12:00' }) || 'pas encore à terme';
}
function ficheFacts() {
  const p = S.profile, out = [];
  const add = (l, v, o = {}) => { if (v !== undefined && v !== null && String(v).trim() !== '') out.push({ l, v: String(v), ...o }) };
  add('Terme prévu', p.dueDate && longD(p.dueDate) + (termText(p) ? '\n' + termText(p) : ''), { wide: 1 });
  add('Groupe sanguin', p.blood, { big: 1 });
  add('Poids de naissance', p.weight && (+p.weight).toLocaleString('fr-BE') + ' g', { big: 1 });
  add('Taille de naissance', p.length && String(p.length).replace('.', ',') + ' cm');
  add('Périmètre crânien', p.head && String(p.head).replace('.', ',') + ' cm');
  add('Lieu de naissance', p.maternity, { wide: 1 });
  add('Pédiatre', [p.pedName, p.pedPhone].filter(Boolean).join('\n'), { wide: 1, tel: p.pedPhone });
  add('Médecin traitant', [p.gpName, p.gpPhone].filter(Boolean).join('\n'), { wide: 1, tel: p.gpPhone });
  add('Consultation ONE', p.one, { wide: 1 });
  add('Alimentation', p.food, { wide: 1 });
  add('Allergies', p.allergies, { wide: 1 });
  add('Traitements en cours', p.meds, { wide: 1 });
  add('Notes', p.notes, { wide: 1 });
  return out;
}
/* Petits animaux au choix pour représenter l'enfant (réglage partagé avec la famille). */
const EYES = '<path d="M24 40q3 3 6 0M50 40q3 3 6 0" fill="none" stroke="#3a3b2f" stroke-width="2.4" stroke-linecap="round"/>', CHEEKS = '<circle cx="20.5" cy="47.5" r="4" fill="#e8a0a0" opacity=".85"/><circle cx="59.5" cy="47.5" r="4" fill="#e8a0a0" opacity=".85"/>';
const HEAD = '<path d="M40 14c18 0 29 12 29 28S57 69 40 69 11 58 11 42s11-28 29-28z"/>', SMILE = '<path d="M35.5 52q2.3 2.8 4.5 0q2.3 2.8 4.5 0" fill="none" stroke="#3a3b2f" stroke-width="2.2" stroke-linecap="round"/>';
const NOSE = c => `<path d="M36.5 46h7l-3.5 4z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
const G = (c, d) => `<g fill="${c}" stroke="#3a3b2f" stroke-width="2.6" stroke-linejoin="round">${d}</g>`;
const ANIMALS = {
  ours: ['Ours', G('#c79a6d', '<circle cx="20" cy="22" r="10.5"/><circle cx="60" cy="22" r="10.5"/>') + '<circle cx="19" cy="21" r="5" fill="#f0d9b8"/><circle cx="61" cy="21" r="5" fill="#f0d9b8"/>' + G('#c79a6d', HEAD) + '<ellipse cx="40" cy="51" rx="13" ry="10" fill="#f0d9b8"/>' + EYES + CHEEKS + NOSE('#3a3b2f') + SMILE],
  lapin: ['Lapin', G('#f7efe4', '<path d="M27 24C17 12 17 0 24-1s10 11 10 20z"/><path d="M53 24C63 12 63 0 56-1S46 10 46 19z"/>') + '<path d="M27.5 18c-4-7-4-13-1.5-14s5 6 5 12zM52.5 18c4-7 4-13 1.5-14s-5 6-5 12z" fill="#f2c4c0"/>' + G('#f7efe4', HEAD) + EYES + CHEEKS + NOSE('#d98a86') + SMILE],
  chat: ['Chat', G('#eab67f', '<path d="M14 34L13 11l18 9zM66 34l1-23-18 9z"/>') + '<path d="M18 25l-.5-8 7 4zM62 25l.5-8-7 4z" fill="#f6d9d2"/>' + G('#eab67f', HEAD) + '<path d="M40 16v8M33 17.5v5M47 17.5v5" stroke="#c98a4f" stroke-width="3" stroke-linecap="round"/>' + EYES + CHEEKS + NOSE('#d98a86') + SMILE + '<path d="M4 44l9 1M4 51l9-1M76 44l-9 1M76 51l-9-1" stroke="#3a3b2f" stroke-width="1.8" stroke-linecap="round"/>'],
  panda: ['Panda', G('#4d4a4a', '<circle cx="19" cy="21" r="10.5"/><circle cx="61" cy="21" r="10.5"/>') + G('#fffdf8', HEAD) + '<ellipse cx="27" cy="40" rx="8.5" ry="9.5" fill="#4d4a4a" transform="rotate(24 27 40)"/><ellipse cx="53" cy="40" rx="8.5" ry="9.5" fill="#4d4a4a" transform="rotate(-24 53 40)"/>' + EYES.replace('#3a3b2f', '#fffdf8') + CHEEKS.replace(/47.5/g, '52') + NOSE('#3a3b2f') + SMILE],
  renard: ['Renard', G('#e59a5f', '<path d="M12 36L10 9l21 11zM68 36l2-27-21 11z"/>') + '<path d="M16 25l-1-9 8 5zM64 25l1-9-8 5z" fill="#fff3e4"/>' + G('#e59a5f', HEAD) + '<path d="M12.5 45c8-1 17 1 22 8 2 3 9 3 11 0 5-7 14-9 22-8-2 14-13 22.7-27.5 22.7S14.5 59 12.5 45z" fill="#fff3e4"/>' + EYES + CHEEKS + NOSE('#3a3b2f') + SMILE],
  koala: ['Koala', G('#b3b8c0', '<circle cx="15" cy="28" r="13"/><circle cx="65" cy="28" r="13"/>') + '<circle cx="14" cy="28" r="7" fill="#f1dfe0"/><circle cx="66" cy="28" r="7" fill="#f1dfe0"/>' + G('#b3b8c0', HEAD) + EYES + CHEEKS + '<ellipse cx="40" cy="46" rx="5" ry="7" fill="#4d4a4a"/><path d="M36 57q4 3 8 0" fill="none" stroke="#3a3b2f" stroke-width="2.2" stroke-linecap="round"/>'],
  grenouille: ['Grenouille', G('#a9c98b', '<circle cx="23" cy="20" r="10.5"/><circle cx="57" cy="20" r="10.5"/>') + G('#a9c98b', '<path d="M40 19c19 0 31 10 31 25S58 69 40 69 9 59 9 44s12-25 31-25z"/>') + '<path d="M19 20q4 4 8 0M53 20q4 4 8 0" fill="none" stroke="#3a3b2f" stroke-width="2.4" stroke-linecap="round"/><path d="M29 47q11 9 22 0" fill="none" stroke="#3a3b2f" stroke-width="2.4" stroke-linecap="round"/>' + CHEEKS],
  poussin: ['Poussin', '<path d="M40 14c-2-5-7-6-7-10M40 14c0-5 1-8 4-11M40 14c3-3 6-4 9-4" fill="none" stroke="#c98f3a" stroke-width="2.6" stroke-linecap="round"/>' + G('#f5dc87', HEAD) + EYES + CHEEKS + '<path d="M34 47q6-4 12 0l-6 6.5z" fill="#e99a52" stroke="#3a3b2f" stroke-width="2.2" stroke-linejoin="round"/>']
};
// Sans choix, chaque enfant reçoit un animal différent.
const animalOf = b => (b && b.settings && ANIMALS[b.settings.animal]) ? b.settings.animal : Object.keys(ANIMALS)[Math.max(0, S.babies.indexOf(b)) % 8];
const animalSvg = k => `<svg viewBox="0 -4 80 80" aria-hidden="true">${ANIMALS[k][1]}</svg>`;
function openAnimal() {
  const cur = animalOf(babyRow());
  sheet.innerHTML = `<h2>Quel animal pour ${esc(S.settings.name || 'bébé')} ?</h2><div class="anis">${Object.entries(ANIMALS).map(([k, [n]]) => `<button type="button" class="ani" data-ani="${k}" aria-pressed="${k === cur}">${animalSvg(k)}<span>${n}</span></button>`).join('')}</div>
  <p class="note" style="margin:0">Toute la famille verra le même animal.</p><div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Fermer</button></div>`;
  sheet.onclick = e => { const b = e.target.closest('[data-ani]'); if (!b) return; S.settings.animal = b.dataset.ani; saveSettings(); renderFiche(); dlg.close('cancel') };
  sheet.oninput = null; sheet.dataset.kind = 'pick'; showDlg();
}
document.addEventListener('click', e => { if (e.target.closest('[data-anipick]')) openAnimal() });

/* Fiche : une carte et des entrées, puis une page par sujet (le bouton retour ramène à la carte). */
const FP_TITLES = { sante: 'Santé et vaccins', foods: 'Aliments goûtés', creche: 'Crèche et proches', infos: 'Médecins et infos' };
function setFp(fp) {
  S.fp = FP_TITLES[fp] && (fp !== 'foods' || popoSet()) ? fp : '';
  for (const x of document.querySelectorAll('#vFiche .fpage')) x.hidden = x.dataset.fpage !== S.fp;
  $('#fiTitle').textContent = FP_TITLES[S.fp] || 'Fiche'; $('#fiBack').hidden = !S.fp;
  $('#editFiche').hidden = !!S.fp; $('#addVac').hidden = S.tab !== 'fiche' || S.fp !== 'sante';
  $('#scrApp').scrollTo(0, 0);
}
$('#fiBack').onclick = () => setFp('');
document.addEventListener('click', e => { const b = e.target.closest('[data-fp]'); if (b && !b.dataset.tab) setFp(b.dataset.fp) });
function renderFiche() {
  const p = S.profile, name = S.settings.name || 'Bébé', full = [p.middleName, p.lastName].filter(Boolean).join(' ');
  const nums = [[p.weight && num(p.weight, 0) + ' g', 'poids'], [p.length && num(String(p.length).replace(',', '.')) + ' cm', 'taille'], [p.head && num(String(p.head).replace(',', '.')) + ' cm', 'crâne'], [p.blood, 'groupe']].filter(([v]) => v);
  const facts = ficheFacts().filter(f => !/^(Poids|Taille) de naissance|^Périmètre/.test(f.l)), fact = f => `<div class="${f.wide ? 'wide' : ''}"><small>${esc(f.l)}</small><b class="${f.big ? 'big' : ''}">${esc(f.v)}</b>${f.tel ? `<br><a href="${esc(telHref(f.tel))}">Appeler</a>` : ''}</div>`;
  renderCLink(); renderFoods();
  const an = animalOf(babyRow());
  $('#ficheCard').innerHTML = `<div class="fhero"><span class="fnubi">${NUBI('joie')}</span><button class="fav" data-anipick aria-label="Changer l'animal (${ANIMALS[an][0]})">${animalSvg(an)}<svg class="fpen" aria-hidden="true"><use href="#i-edit"/></svg></button>
  <div class="fwho"><h3>${esc(name)}</h3>${full ? `<p class="ffull">${esc(full)}</p>` : ''}${p.birthDate ? `<p>${esc(ageText(p))}</p>${corrText(p) ? `<p class="fsub">Âge corrigé : ${esc(corrText(p))}</p>` : ''}<p class="fsub">Né${p.sex === 'F' ? 'e' : p.sex === 'M' ? '' : '·e'} le ${esc(longD(p.birthDate))}</p>` : '<p class="fsub">Touchez « Modifier » pour remplir la fiche.</p>'}</div>
  ${nums.length ? `<div class="fnums" aria-label="À la naissance">${nums.map(([v, l]) => `<div><b>${esc(v)}</b><small>${l}</small></div>`).join('')}</div>` : ''}</div>`;
  const born = p.birthDate ? [{ l: 'Naissance', v: longD(p.birthDate) + (p.birthTime ? ' à ' + p.birthTime : ''), wide: 1 }] : [];
  $('#ficheInfos').innerHTML = born.length + facts.length ? `<div class="facts">${[...born, ...facts].map(fact).join('')}</div>` : '<p class="empty nb" style="display:flex">' + NUBI() + '<span>Rien pour l\'instant. Touchez « Modifier » pour ajouter le pédiatre, les allergies, le groupe sanguin…</span></p>';
  // Une ligne de résumé sous chaque entrée
  const nv = vacPlan().find(x => !x.done), days = nv && Math.round((nv.date - dayDate(0)) / 864e5), nm = nv && nv.items.filter(i => !i.done).map(i => i.name), vd = nv && nv.date.toLocaleDateString('fr-BE', { day: 'numeric', month: 'long' });
  $('#fiSante').textContent = nv ? (days < -14 ? 'À faire' : nm.length > 1 ? vd : 'Prochain') + ' : ' + nm[0] + (nm.length > 1 ? ' et ' + (nm.length - 1) + ' autre' + (nm.length > 2 ? 's' : '') : days < -14 ? '' : ', ' + vd) : S.vac.length ? plural(S.vac.length, 'vaccin') + ' noté' + (S.vac.length > 1 ? 's' : '') : 'Vaccins reçus et calendrier';
  const cl = myCLinks(), pk = pickups().length;
  $('#fiCreche').textContent = [cl.length ? 'Relié à ' + cl.map(l => l.creche || 'la crèche').join(', ') : '', pk ? plural(pk, 'personne') + ' autorisée' + (pk > 1 ? 's' : '') : ''].filter(Boolean).join(' · ') || 'Qui peut venir chercher ' + (S.settings.name || 'bébé');
  $('#fiInfos').textContent = [p.pedName, p.allergies && 'Allergies : ' + p.allergies].filter(Boolean).join(' · ') || 'Pédiatre, allergies, terme prévu';
  $('#vacList').innerHTML = S.vac.length ? S.vac.map(v => {
    const d = new Date(v.given_on + 'T12:00');
    return `<li><div class="when"><b>${d.getDate()} ${d.toLocaleDateString('fr-BE', { month: 'short' })}</b><small>${d.getFullYear()}</small></div>
    <div class="what" data-vac="${esc(v.id)}"><b><span class="kind vk">${esc(v.name)}</span>${esc(v.dose || '')}</b><span>${[v.place, v.lot && 'lot ' + v.lot, v.note].filter(Boolean).map(esc).join(' · ')}</span></div>
    <button class="del" data-vdel="${esc(v.id)}" aria-label="Supprimer le vaccin">×</button></li>`
  }).join('') : '<li class="empty nb" style="display:flex">' + NUBI() + '<span>Aucun vaccin noté. Ajoutez-les depuis le carnet de santé.</span></li>';
  renderVacPlan(); renderMs();
}
function openFiche() {
  const p = S.profile, v = k => esc(p[k] || '');
  const f = (k, l, extra = '') => `<label class="f">${l}<input name="${k}" value="${v(k)}" ${extra}></label>`;
  sheet.innerHTML = `<h2>Fiche de bébé</h2>
  <div class="split"><label class="f">Prénom<input name="first" value="${esc(S.settings.name || '')}" maxlength="50"></label>${f('middleName', 'Deuxième prénom', 'maxlength="80" placeholder="Facultatif"')}</div>
  ${f('lastName', 'Nom', 'maxlength="50"')}
  <div class="split">${f('birthDate', 'Date de naissance', 'type="date"')}${f('birthTime', 'Heure', 'type="time"')}</div>
  ${f('dueDate', 'Date du terme prévu', 'type="date"')}
  <label class="f">Sexe (pour les courbes de croissance)<select name="sex"><option value="M"${p.sex === 'M' ? ' selected' : ''}>Garçon</option><option value="F"${p.sex === 'F' ? ' selected' : ''}>Fille</option><option value=""${!p.sex ? ' selected' : ''}>Non précisé</option></select></label>
  <label class="f">Groupe sanguin<select name="blood">${BLOOD.map(b => `<option value="${b}"${b === (p.blood || '') ? ' selected' : ''}>${b || 'Pas encore connu'}</option>`).join('')}</select></label>
  <div class="split">${f('weight', 'Poids (g)', 'inputmode="numeric" maxlength="5" placeholder="3250"')}${f('length', 'Taille (cm)', 'inputmode="decimal" maxlength="5" placeholder="50"')}${f('head', 'Crâne (cm)', 'inputmode="decimal" maxlength="5" placeholder="35"')}</div>
  ${f('maternity', 'Lieu de naissance', 'maxlength="100" placeholder="Ex. maternité, hôpital"')}
  <div class="split">${f('pedName', 'Pédiatre', 'maxlength="80" placeholder="Dr …"')}${f('pedPhone', 'Téléphone', 'type="tel" maxlength="30"')}</div>
  <div class="split">${f('gpName', 'Médecin traitant', 'maxlength="80"')}${f('gpPhone', 'Téléphone', 'type="tel" maxlength="30"')}</div>
  ${f('one', 'Consultation ONE', 'maxlength="120" placeholder="Lieu, nom du ou de la TMS"')}
  ${f('food', 'Alimentation', 'maxlength="150" placeholder="Ex. lait 1er âge (marque), allaitement"')}
  <label class="f">Allergies<textarea name="allergies" maxlength="300" placeholder="Aucune connue">${v('allergies')}</textarea></label>
  <label class="f">Traitements en cours<textarea name="meds" maxlength="300" placeholder="Ex. vitamine D, dose prescrite">${v('meds')}</textarea></label>
  <label class="f">Notes<textarea name="notes" maxlength="500" placeholder="Ex. jaunisse à la naissance, reflux">${v('notes')}</textarea></label>
  ${foot}`;
  sheet.onclick = null; sheet.dataset.kind = 'fiche'; showDlg();
}
let savingF = Promise.resolve();
function saveFiche() {
  const f = new FormData(sheet), p = {};
  for (const k of ['middleName', 'lastName', 'birthDate', 'birthTime', 'dueDate', 'sex', 'blood', 'weight', 'length', 'head', 'maternity', 'pedName', 'pedPhone', 'gpName', 'gpPhone', 'one', 'food', 'allergies', 'meds', 'notes']) {
    const v = String(f.get(k) || '').trim(); if (v) p[k] = v;
  }
  if (p.length) p.length = p.length.replace(',', '.'); if (p.head) p.head = p.head.replace(',', '.');
  if ((S.profile.pickup || []).length) p.pickup = S.profile.pickup;
  S.profile = p; S.settings.name = String(f.get('first') || '').trim();
  const bid = S.bid, b = babyRow(), name = S.settings.name;
  if (b) { b.name = name; b.profile = p } renderBabyBar();
  savingF = savingF.then(async () => {
    const { error } = await sb.from('babies').update({ profile: p, name }).eq('id', bid);
    toast(error ? 'Fiche non enregistrée : ' + frErr(error) : 'Fiche enregistrée');
  });
  renderFiche(); render();
}
async function loadVac() {
  const { data, error } = await sb.from('vaccines').select('*').eq('baby_id', S.bid).order('given_on');
  if (error) return;
  S.vac = data; render(); if (S.tab === 'fiche') renderFiche();
}
function openVac(v) {
  sheet.innerHTML = `<h2>${v && v.id ? 'Modifier le vaccin' : 'Vaccin reçu'}</h2>
  <div class="chips">${VAC_PICK.map(n => `<button type="button" class="chip" data-vp="${n}" aria-pressed="${!!(v && v.name === n)}">${n}</button>`).join('')}</div>
  <label class="f">Vaccin<input name="name" required maxlength="100" value="${esc(v ? v.name : '')}" placeholder="Choisissez ci-dessus ou écrivez le nom"></label>
  <div class="split"><label class="f">Date<input type="date" name="given_on" required value="${v && v.given_on ? v.given_on : key(new Date())}"></label><label class="f">Dose<input name="dose" maxlength="50" value="${esc(v ? v.dose || '' : '')}" placeholder="Ex. 1re dose"></label></div>
  <div class="split"><label class="f">Lieu<input name="place" maxlength="200" value="${esc(v ? v.place || '' : '')}" placeholder="Ex. ONE, pédiatre"></label><label class="f">N° de lot<input name="lot" maxlength="50" value="${esc(v ? v.lot || '' : '')}"></label></div>
  <label class="f">Note (facultatif)<input name="note" maxlength="500" value="${esc(v ? v.note || '' : '')}" placeholder="Ex. un peu de fièvre le soir"></label>
  <div class="foot">${v && v.id ? '<button class="btn ghost" value="del" formnovalidate style="margin-right:auto">Supprimer</button>' : ''}<button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.onclick = e => { const b = e.target.closest('[data-vp]'); if (!b) return; sheet.querySelector('[name=name]').value = b.dataset.vp; sheet.querySelectorAll('[data-vp]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  sheet.dataset.kind = 'vac'; sheet.get = () => ({ id: v && v.id }); showDlg();
}
async function saveVac(rv) {
  const { id } = sheet.get();
  if (rv === 'del' && id) return delVac(id);
  if (rv !== 'ok') return;
  const f = new FormData(sheet), val = k => String(f.get(k) || '').trim() || null;
  const row = { name: val('name'), given_on: val('given_on'), dose: val('dose'), place: val('place'), lot: val('lot'), note: val('note') };
  const { error } = id ? await sb.from('vaccines').update(row).eq('id', id) : await sb.from('vaccines').insert({ ...row, baby_id: S.bid });
  if (error) return toast('Échec de l\'enregistrement : ' + frErr(error));
  toast(id ? 'Vaccin modifié' : 'Vaccin ajouté'); loadVac();
}
async function delVac(id) {
  const v = S.vac.find(x => x.id === id); if (!v) return;
  const { error } = await sb.from('vaccines').delete().eq('id', id);
  if (error) return toast('Suppression impossible');
  S.vac = S.vac.filter(x => x.id !== id); renderFiche();
  const { created_at, ...back } = v;
  toast('Vaccin supprimé', async () => { await sb.from('vaccines').insert(back); loadVac() });
}
/* ---------- popotes : avant 1 an, à côté du lait (activées par les parents) ---------- */
// Une popote est un repas (type « rep ») dont le nom est la liste des aliments : « Carotte, Pomme de terre ». Après 1 an, elle reste un repas.
const popoSet = () => S.settings.popo === 'oui', popo = () => popoSet() && !isBig();
const isPopo = e => e.type === 'rep' && !isBig() && !/^(creche|menu):/.test(String(e.rid || ''));
const POPM = { pdj: 'Matin', diner: 'Midi', gouter: 'Goûter', souper: 'Soir' };
const QTYP = { tout: 'Tout', bien: 'Bien', peu: 'Un peu', rien: 'Rien' };
const FOODS = [
  ['Légumes', ['Carotte', 'Courgette', 'Potiron', 'Brocoli', 'Haricots verts', 'Petits pois', 'Panais', 'Chou-fleur', 'Poireau', 'Épinards']],
  ['Fruits', ['Pomme', 'Poire', 'Banane', 'Pêche', 'Abricot', 'Prune', 'Fraise', 'Mangue', 'Avocat']],
  ['Féculents', ['Pomme de terre', 'Patate douce', 'Riz', 'Pâtes', 'Semoule', 'Pain', 'Céréales']],
  ['Viandes', ['Poulet', 'Dinde', 'Bœuf', 'Veau']],
  ['Œuf, poisson, arachide…', ['Œuf cuit', 'Poisson', 'Purée d\'arachide', 'Purée de noix', 'Yaourt', 'Fromage']]];
const FOOD_DEF = ['Carotte', 'Courgette', 'Potiron', 'Pomme de terre', 'Pomme', 'Poire', 'Banane'];
const RX = ['Rougeurs', 'Boutons', 'Vomissements', 'Diarrhée', 'Mal au ventre'];
const foodKey = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').trim();
const FOOD_BY = {}; FOODS.forEach(([g, l]) => l.forEach(n => FOOD_BY[foodKey(n)] = [n, g]));
const foodList = name => [...new Map(String(name || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const n = (FOOD_BY[foodKey(x)] || [x[0].toUpperCase() + x.slice(1)])[0]; return [foodKey(n), n] })).values()];
S.popos = [];
async function loadPopos() {
  if (!popoSet()) { S.popos = []; return }
  const bid = S.bid, { data, error } = await sb.from('events').select('id,t,name,rid,type').eq('baby_id', bid).eq('type', 'rep').order('t').limit(1000);
  if (error || bid !== S.bid) return;
  const end = S.profile.birthDate && S.settings.stage !== 'bebe' ? birthT() + 365 * 864e5 : Infinity;
  S.popos = data.map(rowToEv).filter(e => e.name && e.t < end && !/^(creche|menu):/.test(String(e.rid || '')));
  if (S.tab === 'fiche') renderFoods();
}
// Aliments goûtés : { clé : { n nom, g famille, t première fois, last, c combien de fois, rx réaction } }
function tasted(but) {
  const m = {}, rx = S.settings.foodRx || {};
  for (const e of S.popos) if (e.id !== but) for (const n of foodList(e.name)) { const k = foodKey(n), f = m[k] ||= { k, n, g: (FOOD_BY[k] || [, 'Autres'])[1], t: e.t, last: e.t, c: 0, rx: rx[k] || '' }; f.c++; f.t = Math.min(f.t, e.t); f.last = Math.max(f.last, e.t) }
  return m;
}
// Choix des aliments : on touche ceux de la popote ; « + Autre » montre toute la liste et permet d'en écrire un.
const foodPicker = () => `<label class="f" style="margin-bottom:0" id="alT">Dans la popote (facultatif)</label><div class="ali" id="ali" role="group" aria-labelledby="alT"></div>
  <div class="alo" id="alo" hidden><div class="alin"><input id="alIn" maxlength="30" placeholder="Écrire un aliment" aria-label="Écrire un aliment"><button type="button" class="btn ghost" data-aladd>Ajouter</button></div><div id="alAll"></div></div><p class="note" id="alNote" style="margin:0" hidden></p><input type="hidden" name="name">`;
function startPicker(init, but) {
  const done = tasted(but), sel = foodList(init), fav = Object.values(done).sort((a, b) => b.c - a.c || b.last - a.last).map(f => f.n).slice(0, 8);
  const show = [...sel]; for (const n of [...fav, ...FOOD_DEF]) if (show.length < Math.max(8, sel.length) && !show.some(x => foodKey(x) === foodKey(n))) show.push(n);
  const on = n => sel.some(x => foodKey(x) === foodKey(n)), hid = sheet.querySelector('[name=name]'), inp = $('#alIn');
  const chip = n => `<button type="button" class="chip" data-al="${esc(n)}" aria-pressed="${on(n)}">${esc(n)}${on(n) && !done[foodKey(n)] ? ' <span class="nw">1re fois</span>' : ''}</button>`;
  const typed = () => foodList(inp.value).filter(n => !on(n));
  const sync = () => {
    const all = [...sel, ...typed()]; hid.value = all.join(', ');
    const honey = all.some(n => /\bmiel\b/.test(foodKey(n))), nt = $('#alNote');
    nt.textContent = honey ? 'Pas de miel avant 1 an, même cuit : il peut contenir la bactérie du botulisme. Parlez-en au pédiatre s\'il en a mangé.' : ''; nt.hidden = !honey;
  };
  const draw = () => {
    $('#ali').innerHTML = show.map(chip).join('') + `<button type="button" class="chip" data-almore aria-expanded="${!$('#alo').hidden}">${$('#alo').hidden ? '+ Autre' : 'Fermer la liste'}</button>`;
    $('#alAll').innerHTML = $('#alo').hidden ? '' : FOODS.map(([g, l]) => { const r = l.filter(n => !show.some(x => foodKey(x) === foodKey(n))); return r.length ? `<small>${g}</small><div class="ali">${r.map(chip).join('')}</div>` : '' }).join('');
    sync();
  };
  const add = n => { if ([...sel, n].join(', ').length > 100) return toast('La popote est déjà bien remplie : ajoutez le reste dans la note.'); sel.push(n); if (!show.some(x => foodKey(x) === foodKey(n))) show.push(n) };
  const addTyped = () => { typed().forEach(add); inp.value = ''; draw() };
  sheet.querySelector('#ali').parentNode.querySelectorAll('#ali,#alo').forEach(el => el.addEventListener('click', e => {
    if (e.target.closest('[data-almore]')) { addTyped(); $('#alo').hidden = !$('#alo').hidden; draw(); return }
    if (e.target.closest('[data-aladd]')) return addTyped();
    const b = e.target.closest('[data-al]'); if (!b) return; const n = b.dataset.al;
    if (on(n)) sel.splice(sel.findIndex(x => foodKey(x) === foodKey(n)), 1); else add(n); draw();
  }));
  inp.addEventListener('input', sync); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTyped() } });
  draw();
}
function openPopo() {
  const h = new Date().getHours() + new Date().getMinutes() / 60; let k = h < 10.5 ? 'pdj' : h < 14.5 ? 'diner' : h < 17.5 ? 'gouter' : 'souper', q = null;
  sheet.innerHTML = `<h2>Popote</h2><div class="chips four">${Object.entries(POPM).map(([v, l]) => `<button type="button" class="chip" data-mk="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
  ${foodPicker()}
  <label class="f" style="margin-bottom:4px">A mangé (facultatif)</label><div class="chips four">${Object.entries(QTYP).map(([v, l]) => `<button type="button" class="chip" data-q="${v}" aria-pressed="false">${l}</button>`).join('')}</div>
  <div class="split">${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. a adoré"></label></div>${foot}`;
  sheet.onclick = e => {
    const m = e.target.closest('[data-mk]'); if (m) { k = m.dataset.mk; sheet.querySelectorAll('[data-mk]').forEach(x => x.setAttribute('aria-pressed', x === m)) }
    const b = e.target.closest('[data-q]'); if (b) { q = q === b.dataset.q ? null : b.dataset.q; sheet.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', x.dataset.q === q)) }
  };
  startPicker(''); sheet.dataset.kind = 'rep'; sheet.get = () => ({ kind: k, qty: q, name: sheet.querySelector('[name=name]').value.slice(0, 100) || null });
}
// À partir de 4 mois, Nubi demande une seule fois si les popotes ont commencé (réglable ensuite dans Réglages › la page de l'enfant).
function renderPopoAsk() {
  const el = $('#popoAsk'), b = S.profile.birthDate && new Date(S.profile.birthDate + 'T00:00'); if (b) b.setMonth(b.getMonth() + 4);
  const show = !!b && !isBig() && !S.settings.popo && Date.now() >= b && $('#moment').hidden && $('#night').hidden;
  el.hidden = !show; const k = show ? S.bid + S.settings.name : ''; if (el.dataset.k === k) return; el.dataset.k = k;
  el.innerHTML = show ? `<div class="h">${NUBI('joie')}<div><b>${esc(S.settings.name || 'Bébé')} a commencé les popotes ?</b><p>Un bouton « Popote » s'ajoutera ici. Le bon moment se choisit avec l'ONE ou le pédiatre.</p></div></div><div class="r"><button class="btn ghost" data-popo="non">Pas encore</button><button class="btn" data-popo="oui">Oui</button></div>` : '';
}
function setPopo(v) {
  S.settings.popo = v; saveSettings(); loadPopos();
  toast(v === 'oui' ? 'Le bouton Popote est sur l\'accueil' : 'D\'accord, pas de popotes pour l\'instant', null, { mood: 'joie', sub: v === 'oui' ? 'Les aliments goûtés seront dans la Fiche.' : 'Pour les activer : Réglages, puis la page de ' + (S.settings.name || 'bébé') + '.', long: 1 });
}
const foodDay = t => key(new Date(t)) === key(dayDate(0)) ? 'aujourd\'hui' : shortD(t);
function renderFoods() {
  const L = Object.values(tasted()).sort((a, b) => a.t - b.t || a.n.localeCompare(b.n)), n = L.length, last = L[n - 1], rx = L.filter(f => f.rx).length;
  $('#fpFoods').hidden = !popoSet();
  $('#fiFoods').textContent = n ? plural(n, 'aliment') + (rx ? ' · ' + plural(rx, 'réaction') + ' notée' + (rx > 1 ? 's' : '') : ' · le dernier : ' + last.n.toLowerCase()) : 'La liste se remplit avec les popotes';
  $('#foodsPage').innerHTML = !n ? `<div class="empty nb" style="margin-top:14px">${NUBI()}<span>Rien de goûté pour l'instant. Notez une popote sur l'accueil et touchez ses aliments : la liste se remplit toute seule.</span></div>`
    : `<div class="gsum"><svg aria-hidden="true"><use href="#i-popo"/></svg><div><b>${plural(n, 'aliment')} goûté${n > 1 ? 's' : ''}</b><span>Le dernier : ${esc(last.n.toLowerCase())}, ${foodDay(last.t)}</span></div></div>
    ${[...FOODS.map(([g]) => g), 'Autres'].map(g => { const l = L.filter(f => f.g === g); return l.length ? `<div class="gl"><h2>${g}</h2><ul>${l.map(f => `<li><button data-food="${esc(f.k)}" aria-haspopup="dialog"><b>${esc(f.n)}</b>${f.rx ? `<span class="re">${esc(f.rx)}</span>` : ''}<small>${foodDay(f.t)}</small><i aria-hidden="true">›</i></button></li>`).join('')}</ul></div>` : '' }).join('')}
    <p class="note">Touchez un aliment pour noter une réaction. La date est celle de la première fois.</p>`;
}
function openFood(k) {
  const f = tasted()[k]; if (!f) return;
  sheet.innerHTML = `<h2>${esc(f.n)}</h2><p style="margin:0">Goûté pour la première fois le ${esc(longD(key(new Date(f.t))))}. ${f.c > 1 ? 'Noté ' + f.c + ' fois.' : ''}</p>
  <label class="f">Réaction (facultatif)<input name="rx" maxlength="60" value="${esc(f.rx)}" placeholder="Ex. rougeurs autour de la bouche"></label>
  <div class="chips flex">${RX.map(r => `<button type="button" class="chip" data-rx="${r}">${r}</button>`).join('')}</div>
  <p class="note" style="margin:0">En cas de réaction, parlez-en au pédiatre avant d'en redonner. Visage ou langue qui gonfle, difficulté à respirer, malaise : appelez le 112.</p>
  <div class="evfoot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.onclick = e => { const b = e.target.closest('[data-rx]'); if (b) sheet.querySelector('[name=rx]').value = b.dataset.rx }; sheet.oninput = null;
  sheet.dataset.kind = 'food'; sheet.get = () => ({ k, n: f.n }); showDlg();
}
function saveFood() {
  const { k, n } = sheet.get(), v = String(new FormData(sheet).get('rx') || '').trim(), m = { ...(S.settings.foodRx || {}) };
  if (v) m[k] = v; else delete m[k]; S.settings.foodRx = m; saveSettings(); renderFoods(); toast(v ? 'Réaction notée pour ' + n.toLowerCase() : 'C\'est enregistré');
}
document.addEventListener('click', e => {
  const p = e.target.closest('[data-popo]'); if (p) return setPopo(p.dataset.popo);
  const f = e.target.closest('[data-food]'); if (f) openFood(f.dataset.food);
});
$('#popoOn').onchange = () => setPopo($('#popoOn').checked ? 'oui' : 'non');

/* ---------- premières fois ---------- */
S.ms = [];
// Les grandes étapes (pastilles). Aucun âge « attendu » : chaque bébé va à son rythme.
const MS_STEPS = [['cordon', 'Chute du cordon'], ['bain', 'Premier bain'], ['sourire', 'Premier sourire'], ['tete', 'Tient sa tête'], ['rire', 'Premier rire'], ['retourne', 'Se retourne'],
  ['puree', 'Première purée'], ['dent', 'Première dent'], ['assis', 'Tient assis'], ['rampe', 'Rampe'], ['mot', 'Premier mot'], ['pas', 'Premiers pas']];
const MS_PICK = MS_STEPS.map(x => x[1]);
const MS_IC = {
  cordon: '<path d="M12 3.5l2.4 5 5.4.7-4 3.8 1 5.4L12 15.8l-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/>',
  bain: '<path d="M3 12h18v2.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M6 12V5.5a2 2 0 0 1 3.6-1.2"/><circle cx="13" cy="7.5" r="1.6"/><circle cx="17" cy="5" r="1.1"/>',
  sourire: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 13.6q3.7 3.6 7.4 0"/><path d="M9 9.6h.01M15 9.6h.01" stroke-width="2.6"/>',
  tete: '<circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 2-3 3-2"/><path d="M9.5 13.5h.01M14.5 13.5h.01" stroke-width="2.4"/>',
  rire: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.6h8q-.6 4.4-4 4.4t-4-4.4z" fill="currentColor"/><path d="M8.6 9.4q1-1.2 2 0M13.4 9.4q1-1.2 2 0"/>',
  retourne: '<path d="M5 9a7.5 7.5 0 0 1 13-2.5L20 9"/><path d="M20 4v5h-5"/><path d="M19 15a7.5 7.5 0 0 1-13 2.5L4 15"/><path d="M4 20v-5h5"/>',
  puree: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M14 11l5-7"/>',
  dent: '<path d="M7.3 4.6c1.8-.9 3 .1 4.7.1s2.9-1 4.7-.1c2 1 2 4.6 1.1 7.6l-1.2 6.4c-.2 1.2-1.9 1.2-2.1 0l-.8-3.5c-.3-1.2-1.6-1.2-1.9 0l-.8 3.5c-.2 1.2-1.9 1.2-2.1 0L7 12.2c-.9-3-.9-6.6.3-7.6z"/>',
  assis: '<circle cx="12" cy="5.5" r="2.6"/><path d="M12 8.5v6.5h5l1 4.5M12 11l-4 2"/>',
  rampe: '<circle cx="5.5" cy="9" r="2.4"/><path d="M8.5 11h7a3.5 3.5 0 0 1 3.5 3.5V15"/><path d="M9.5 11.5 8 17.5M15.5 11.5l-1 6M19 15l1.5 2.5"/>',
  mot: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/><path d="M8.5 10h.01M12 10h.01M15.5 10h.01" stroke-width="2.4"/>',
  pas: '<ellipse cx="8.5" cy="13.5" rx="2.6" ry="4.2" transform="rotate(-12 8.5 13.5)"/><ellipse cx="15.5" cy="9.5" rx="2.6" ry="4.2" transform="rotate(12 15.5 9.5)"/><path d="M6.6 6.8h.01M8.8 6.2h.01M13.8 2.9h.01M16 3.3h.01" stroke-width="2.4"/>',
  autre: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'
};
const msNorm = t => String(t || '').trim().toLowerCase();
const msKey = t => (MS_STEPS.find(x => msNorm(x[1]) === msNorm(t)) || ['autre'])[0];
const msIco = k => `<span class="msico ms-${k}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${MS_IC[k] || MS_IC.autre}</svg></span>`;
async function loadMs() {
  const { data, error } = await sb.from('milestones').select('*').eq('baby_id', S.bid).order('on_date');
  if (error) return;
  S.ms = data; if (S.tab === 'fiche' || S.tab === 'ms') renderMs(); renderMoment();
}
const msDate = day => new Date(day + 'T12:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' });
function renderMs() {
  const ms = S.ms || [], done = MS_STEPS.filter(([, t]) => ms.some(m => msNorm(m.title) === msNorm(t))).length;
  // Fiche : une entrée qui ouvre la page
  $('#msTeaser small').textContent = ms.length ? plural(ms.length, 'souvenir') + ' · ' + ms[ms.length - 1].title : 'Premier sourire, premiers pas…';
  if (S.tab !== 'ms') return;
  $('#msHero').innerHTML = `${NUBI('joie', 1)}<h2>Les premières fois ${deName()}</h2><p>${ms.length ? plural(ms.length, 'souvenir') + ' · ' + done + ' étape' + (done > 1 ? 's' : '') + ' sur ' + MS_STEPS.length : 'Votre premier souvenir vous attend'}</p>`;
  $('#msGrid').innerHTML = MS_STEPS.map(([k, t]) => {
    const m = ms.find(x => msNorm(x.title) === msNorm(t)), at = m && S.profile.birthDate ? msAge(m.on_date) : '';
    return `<button class="msst${m ? '' : ' off'}" ${m ? `data-ms="${esc(m.id)}"` : `data-msnew="${esc(t)}"`}>${msIco(k)}<b>${esc(t)}</b><small>${m ? esc(at || msDate(m.on_date)) : 'à venir'}</small></button>`;
  }).join('');
  if (!ms.length) { $('#msFil').innerHTML = '<p class="empty nb" style="display:flex">' + NUBI() + '<span>Touchez une étape ci-dessus ou « Première fois » pour noter un premier souvenir, même tout petit.</span></p>'; return }
  let html = '', grp = '';
  for (const m of ms.slice().reverse()) {
    const g = msGroup(m.on_date);
    if (g !== grp) { html += `<h3 class="msm">${esc(g)}</h3>`; grp = g }
    const at = S.profile.birthDate ? msAge(m.on_date) : '';
    html += `<div class="msit">${msIco(msKey(m.title))}<button class="mscard" data-ms="${esc(m.id)}"><b>${esc(m.title)}</b><small>${at ? `<span class="msage">${esc(at)}</span>` : ''}${esc(msDate(m.on_date))}</small>${m.note ? `<span class="msq">${esc(m.note)}</span>` : ''}</button></div>`;
  }
  $('#msFil').innerHTML = html;
}
// Regroupement de la frise : par mois d'âge (ou par mois du calendrier sans date de naissance).
function msGroup(day) {
  const b = S.profile.birthDate && Date.parse(S.profile.birthDate + 'T12:00'), n = b ? Math.round((Date.parse(day + 'T12:00') - b) / 864e5) : -1;
  if (n < 0) { const s = new Date(day + 'T12:00').toLocaleDateString('fr-BE', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1) }
  const mo = Math.floor(n / 30.44);
  if (mo < 12) return mo === 0 ? '1er mois' : (mo + 1) + 'e mois';
  if (mo < 24) return 'Sa 2e année';
  return 'Ses ' + Math.floor(mo / 12) + ' ans';
}
function msAge(day) {
  const b = Date.parse(S.profile.birthDate + 'T12:00'), n = Math.round((Date.parse(day + 'T12:00') - b) / 864e5);
  if (n < 0) return '';
  if (n < 14) return 'à ' + n + ' jour' + (n > 1 ? 's' : '');
  if (n < 61) return 'à ' + Math.floor(n / 7) + ' semaines';
  return 'à ' + Math.floor(n / 30.44) + ' mois';
}
function openMs(m) {
  const id = m && m.id;
  sheet.innerHTML = `<h2>${id ? 'Modifier' : 'Première fois'}</h2>
  <div class="chips flex">${MS_PICK.map(n => `<button type="button" class="chip" data-mp="${esc(n)}" aria-pressed="${!!(m && msNorm(m.title) === msNorm(n))}">${esc(n)}</button>`).join('')}</div>
  <label class="f">Quoi<input name="title" required maxlength="100" value="${esc(m ? m.title : '')}" placeholder="Choisissez ci-dessus ou écrivez"></label>
  <label class="f">Date<input type="date" name="on_date" required value="${m && m.on_date ? m.on_date : key(new Date())}"></label>
  <label class="f">Souvenir (facultatif)<textarea name="note" maxlength="500" placeholder="Ex. en regardant papa, après le biberon">${esc(m ? m.note || '' : '')}</textarea></label>
  <div class="foot">${id ? '<button class="btn ghost" value="del" formnovalidate style="margin-right:auto">Supprimer</button>' : ''}<button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.onclick = e => { const b = e.target.closest('[data-mp]'); if (!b) return; sheet.querySelector('[name=title]').value = b.dataset.mp; sheet.querySelectorAll('[data-mp]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  sheet.oninput = null; sheet.dataset.kind = 'ms'; sheet.get = () => ({ id }); showDlg();
}
async function saveMs(rv) {
  const { id } = sheet.get();
  if (rv === 'del' && id) return delMs(id);
  if (rv !== 'ok') return;
  const f = new FormData(sheet), row = { title: String(f.get('title') || '').trim(), on_date: f.get('on_date'), note: String(f.get('note') || '').trim() || null };
  if (!row.title) return;
  const { error } = id ? await sb.from('milestones').update(row).eq('id', id) : await sb.from('milestones').insert({ ...row, baby_id: S.bid });
  if (error) return toast('Échec de l\'enregistrement : ' + frErr(error));
  toast(id ? 'Modifié' : 'Ajouté aux premières fois', null, id ? undefined : { mood: 'fete', sub: row.title }); loadMs();
}
async function delMs(id) {
  const m = S.ms.find(x => x.id === id); if (!m) return;
  const { error } = await sb.from('milestones').delete().eq('id', id);
  if (error) return toast('Suppression impossible');
  S.ms = S.ms.filter(x => x.id !== id); renderMs(); renderMoment();
  const { created_at, ...back } = m;
  toast('Supprimé', async () => { await sb.from('milestones').insert(back); loadMs() });
}
$('#addMs').onclick = () => openMs(null);
$('#msBack').onclick = () => setTab('fiche');
document.addEventListener('click', e => {
  const w = e.target.closest('[data-ms]'); if (w) { openMs(S.ms.find(x => x.id === w.dataset.ms)); return }
  const n = e.target.closest('[data-msnew]'); if (n) openMs({ title: n.dataset.msnew });
});

/* ---------- calendrier vaccinal FW-B (depuis le 1er novembre 2026) ---------- */
// Source : vaccination-info.be (Programme de vaccination de la Fédération Wallonie-Bruxelles), fiches mises à jour fin octobre 2026.
const VK = { hexa: { n: 'Hexavalent', m: /hexa/i }, pneumo: { n: 'Pneumocoque', m: /pneumo|prevenar/i }, rota: { n: 'Rotavirus', m: /rota/i }, rro: { n: 'RRO', m: /rro|rougeole/i }, acwy: { n: 'Méningo ACWY', m: /m[ée]ningo|acwy|nimenrix/i } };
const VSCHED = [
  { lab: '8 sem.', w: 8, items: [['hexa', 1], ['pneumo', 1], ['rota', 1]] },
  { lab: '12 sem.', w: 12, items: [['rota', 2]], note: 'Rotarix : 2 doses en tout ; RotaTeq : une 3e dose à 16 semaines.' },
  { lab: '16 sem.', w: 16, items: [['hexa', 2], ['pneumo', 2]] },
  { lab: '12 mois', m: 12, items: [['hexa', 3], ['rro', 1]] },
  { lab: '15 mois', m: 15, items: [['pneumo', 3], ['acwy', 1]] },
];
const ordinal = n => n === 1 ? '1re dose' : n + 'e dose';
function vacPlan() {
  const p = S.profile; if (!p.birthDate) return [];
  const b = new Date(p.birthDate + 'T12:00'), count = k => S.vac.filter(v => VK[k].m.test(v.name || '')).length;
  return VSCHED.map(s => {
    const d = new Date(b); if (s.w) d.setDate(d.getDate() + s.w * 7); else d.setMonth(d.getMonth() + s.m);
    const items = s.items.map(([k, n]) => ({ k, n, name: VK[k].n, done: count(k) >= n }));
    return { ...s, date: d, items, done: items.every(i => i.done) };
  });
}
function renderVacPlan() {
  const plan = vacPlan(), el = $('#vacPlan');
  if (!plan.length) { el.innerHTML = '<p class="note">Indiquez la date de naissance dans la fiche pour voir les dates prévues.</p>'; return }
  const next = plan.find(s => !s.done);
  el.innerHTML = plan.map(s => {
    const days = Math.round((s.date - dayDate(0)) / 864e5);
    const st = s.done ? '<span class="tag ok">Fait</span>' : days < -14 ? '<span class="tag late">À faire</span>' : days <= 14 ? '<span class="tag due">' + (days > 0 ? 'Dans ' + days + ' j' : 'Maintenant') + '</span>' : '<span class="tag wait">À venir</span>';
    return `<li class="${s.done ? 'past' : s === next ? 'nextv' : ''}"><div class="when"><b>${esc(s.lab)}</b><small>${esc(s.date.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' }))}</small></div>
    <div>${s.items.map(i => `<button class="vitem${i.done ? ' done' : ''}" data-vadd="${esc(i.name)}|${esc(ordinal(i.n))}" ${i.done ? 'disabled' : ''} aria-label="${esc(i.name + ', ' + ordinal(i.n) + (i.done ? ', fait' : ', noter comme reçu'))}">${i.done ? '✓ ' : ''}${esc(i.name)} <small>${esc(ordinal(i.n))}</small></button>`).join('')}${s.note ? `<span class="vnote">${esc(s.note)}</span>` : ''}</div>${st}</li>`;
  }).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-vadd]'); if (!b) return; const [name, dose] = b.dataset.vadd.split('|'); openVac({ name, dose }) });

function ficheText() {
  const p = S.profile, name = [S.settings.name, p.middleName, p.lastName].filter(Boolean).join(' ') || 'Bébé';
  const L = [name];
  if (p.birthDate) L.push('Naissance : ' + longD(p.birthDate) + (p.birthTime ? ' à ' + p.birthTime : '') + ' (' + ageText(p) + ')');
  if (corrText(p)) L.push('Âge corrigé : ' + corrText(p));
  for (const f of ficheFacts()) L.push(f.l + ' : ' + f.v.replace(/\n/g, ' — '));
  if (S.vac.length) { L.push('', 'Vaccins reçus :'); for (const v of S.vac) L.push('- ' + longD(v.given_on) + ' : ' + v.name + (v.dose ? ' (' + v.dose + ')' : '')) }
  if (S.ms.length) { L.push('', 'Premières fois :'); for (const m of S.ms) L.push('- ' + longD(m.on_date) + ' : ' + m.title) }
  L.push('', 'Urgences : 112 · Médecin de garde : 1733 · Centre Antipoisons : 070 245 245');
  return L.join('\n');
}
$('#editFiche').onclick = $('#editFiche2').onclick = openFiche;
$('#addVac').onclick = () => openVac(null);
/* ---------- Résumé pour le pédiatre : 7, 14 ou 28 derniers jours, à montrer ou à enregistrer en PDF ---------- */
let resDays = 14;
async function openResume() {
  $('#resume').hidden = false; document.documentElement.classList.add('resopen');
  $('#resDays').querySelectorAll('[data-days]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.days === resDays)));
  $('#resDoc').innerHTML = '<p class="note">Préparation du résumé…</p>';
  const from = startOf(1 - resDays), to = startOf(1);
  const [ev, gr, va, qs] = await Promise.all([
    sb.from('events').select('*').eq('baby_id', S.bid).gte('t', from.toISOString()).lt('t', to.toISOString()).order('t'),
    sb.from('growth').select('*').eq('baby_id', S.bid).order('measured_on'),
    sb.from('vaccines').select('*').eq('baby_id', S.bid).order('given_on'),
    sb.from('questions').select('*').eq('baby_id', S.bid).order('created_at')]);
  if (ev.error) { $('#resDoc').innerHTML = '<p class="note">Résumé impossible à préparer : ' + esc(frErr(ev.error)) + '</p>'; return }
  $('#resDoc').innerHTML = resumeHtml(ev.data.map(rowToEv), gr.data || [], va.data || [], qs.data || [], from, to);
}
function resumeHtml(list, growth, vac, qs, from, to) {
  const p = S.profile, name = [S.settings.name, p.lastName].filter(Boolean).join(' ') || 'Bébé';
  const ofType = (...t) => list.filter(e => t.includes(e.type));
  const b0 = p.birthDate ? new Date(p.birthDate + 'T00:00') : null, start = b0 && b0 > from ? b0 : new Date(from);
  const days = []; for (let d = new Date(start); d < to; d.setDate(d.getDate() + 1)) days.push(key(d));
  const sum = (a, f) => a.reduce((s, e) => s + (+f(e) || 0), 0);
  const slpMin = l => Math.round(sum(l.filter(e => e.type === 'slp'), e => Math.max(0, (e.t_end || Math.min(Date.now(), e.t + 16 * 3600e3)) - e.t)) / 60000);
  const per = days.map(k => { const l = list.filter(e => key(new Date(e.t)) === k), c = l.filter(e => e.type === 'cou');
    return { k, ml: sum(l.filter(e => e.type === 'bib'), e => e.ml), bib: l.filter(e => e.type === 'bib').length, sei: l.filter(e => e.type === 'sei').length, rep: l.filter(e => e.type === 'rep').length,
      slp: slpMin(l), pipi: c.filter(e => e.kind !== 'caca').length, caca: c.filter(e => e.kind !== 'pipi').length, n: l.length } });
  const used = per.filter(d => d.n), avg = f => used.length ? sum(used, f) / used.length : 0;
  const has = { bib: ofType('bib').length > 0, sei: ofType('sei').length > 0, slp: ofType('slp').length > 0 };
  const dlab = k => new Date(k + 'T12:00').toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const cols = [['Jour', d => dlab(d.k)], ...(has.bib ? [['Lait', d => d.ml ? d.ml + ' ml' : '—'], ['Biberons', d => d.bib || '—']] : []), ...(has.sei ? [['Tétées', d => d.sei || '—']] : []), ...(popo() ? [['Popotes', d => d.rep || '—']] : []),
    ...(has.slp ? [['Sommeil', d => d.slp ? durM(d.slp) : '—']] : []), ['Pipis', d => d.pipi || '—'], ['Cacas', d => d.caca || '—']];
  const avgRow = { k: '', ml: Math.round(avg(d => d.ml)), bib: Math.round(avg(d => d.bib) * 10) / 10, sei: Math.round(avg(d => d.sei) * 10) / 10, rep: Math.round(avg(d => d.rep) * 10) / 10, slp: Math.round(avg(d => d.slp)), pipi: Math.round(avg(d => d.pipi) * 10) / 10, caca: Math.round(avg(d => d.caca) * 10) / 10 };
  const fmtAvg = (l, f) => l === 'Jour' ? 'Moyenne' : String(f(avgRow)).replace('.', ',');
  const table = used.length ? `<table><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${[...per].reverse().map(d => `<tr${d.n ? '' : ' class="nodata"'}>${cols.map(c => `<td>${esc(String(c[1](d)))}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${cols.map(c => `<td>${esc(fmtAvg(c[0], c[1]))}</td>`).join('')}</tr></tfoot></table>` : '<p>Rien n\'a été noté pendant cette période.</p>';
  // Points d'attention
  const spit = ofType('bib').filter(e => e.spit), vom = spit.filter(e => e.spit === 'vom').length;
  const stools = ofType('cou').filter(e => e.color && STOOL[e.color]), colors = Object.keys(STOOL).map(c => [c, stools.filter(e => e.color === c).length]).filter(x => x[1]);
  const temps = ofType('tmp'), fevers = temps.filter(e => +e.c >= FEVER), tmax = temps.length ? Math.max(...temps.map(e => +e.c)) : null;
  const meds = {}; ofType('med').forEach(e => { const k = (e.name || 'Médicament').trim(); (meds[k] = meds[k] || []).push(e) });
  const when = t => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' }) + ' ' + hm(t);
  const att = [
    tmax != null && `Température la plus haute : <b>${esc(fmtT(tmax))}</b>${fevers.length ? ` · fièvre (≥ ${FEVER} °C) notée ${fevers.length} fois : ${fevers.slice(-6).map(e => esc(when(e.t) + ' ' + fmtT(e.c))).join(', ')}` : ''}`,
    spit.length && `Régurgitations ou vomissements après un biberon : ${spit.length - vom} régurgitation${spit.length - vom > 1 ? 's' : ''}, ${vom} vomissement${vom > 1 ? 's' : ''}`,
    colors.length && `Couleur des selles notée : ${colors.map(([c, n]) => esc(STOOL[c].l.toLowerCase()) + ' (' + n + ')').join(', ')}${colors.some(x => x[0] === 'pale') ? ' · <b>selles pâles notées</b>' : ''}`,
  ].filter(Boolean);
  const medL = Object.entries(meds).map(([n, l]) => `<li><b>${esc(n)}</b> : ${l.length} prise${l.length > 1 ? 's' : ''}${l[l.length - 1].dose ? ', dernière dose ' + esc(l[l.length - 1].dose) : ''} · du ${esc(when(l[0].t))} au ${esc(when(l[l.length - 1].t))}</li>`);
  const vits = {}; ofType('vit').forEach(e => { const k = e.name || 'Vitamine'; vits[k] = (vits[k] || 0) + 1 });
  Object.entries(vits).forEach(([n, c]) => medL.push(`<li><b>${esc(n)}</b> : ${c} prise${c > 1 ? 's' : ''} sur ${resDays} jours</li>`));
  // Croissance : naissance + 5 dernières mesures
  const sd = d => new Date(d + 'T12:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: '2-digit' });
  const g = growth.slice(-5).map(r => `<tr><td>${esc(sd(r.measured_on))}</td><td>${r.weight_g != null ? esc(GM.weight.u(r.weight_g)) : '—'}</td><td>${r.length_cm != null ? esc(GM.length.u(r.length_cm)) : '—'}</td><td>${r.head_cm != null ? esc(GM.head.u(r.head_cm)) : '—'}</td></tr>`);
  if (p.birthDate && (p.weight || p.length || p.head) && !growth.some(r => r.measured_on === p.birthDate)) g.unshift(`<tr><td>${esc(sd(p.birthDate))} (naiss.)</td><td>${p.weight ? esc(GM.weight.u(+p.weight)) : '—'}</td><td>${p.length ? esc(GM.length.u(+p.length)) : '—'}</td><td>${p.head ? esc(GM.head.u(+p.head)) : '—'}</td></tr>`);
  const facts = ficheFacts().filter(f => ['Groupe sanguin', 'Allergies', 'Traitements en cours', 'Alimentation', 'Terme prévu'].includes(f.l));
  const vacIn = vac.filter(v => Date.parse(v.given_on + 'T12:00') >= from - 0 && Date.parse(v.given_on + 'T12:00') < to);
  const openQ = qs.filter(q => !q.done);
  const sec = (t, body) => body ? `<section><h3>${t}</h3>${body}</section>` : '';
  const fl = popoSet() ? Object.values(tasted()).sort((a, b) => a.t - b.t) : [], frx = fl.filter(f => f.rx);
  const foodSec = sec('Aliments goûtés', fl.length ? `${frx.length ? `<ul>${frx.map(f => `<li>Réaction notée : <b>${esc(f.n)}</b>, ${esc(f.rx.toLowerCase())}</li>`).join('')}</ul>` : ''}<p>${fl.map(f => esc(f.n)).join(', ')}</p>` : '');
  return `<header><div><h2>${esc(name)}</h2><p>${p.birthDate ? 'Né' + (p.sex === 'F' ? 'e' : '') + ' le ' + esc(longD(p.birthDate)) + ' · ' + esc(ageText(p)) : ''}${corrText(p) ? ' · âge corrigé : ' + esc(corrText(p)) : ''}</p></div>
    <p class="per">Résumé du ${esc(longD(days[0]))} au ${esc(longD(days[days.length - 1]))}<br><small>Préparé avec Nubi le ${esc(new Date().toLocaleDateString('fr-BE'))}</small></p></header>
  ${sec('À savoir', facts.length ? `<ul class="kv">${facts.map(f => `<li><small>${esc(f.l)}</small>${esc(f.v).replace(/\n/g, ' · ')}</li>`).join('')}</ul>` : '')}
  ${sec('Points d\'attention', att.length ? `<ul>${att.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p>Pas de fièvre, de vomissement ni de selles pâles notés.</p>')}
  ${sec('Questions à poser', openQ.length ? `<ul class="qlist">${openQ.map(q => `<li>${esc(q.text)}</li>`).join('')}</ul>` : '')}
  ${sec('Jour par jour', table)}
  ${foodSec}
  ${sec('Médicaments et vitamines', medL.length ? `<ul>${medL.join('')}</ul>` : '<p>Aucun noté pendant cette période.</p>')}
  ${sec('Croissance', g.length ? `<table><thead><tr><th>Date</th><th>Poids</th><th>Taille</th><th>Crâne</th></tr></thead><tbody>${g.join('')}</tbody></table>` : '<p>Aucune mesure notée.</p>')}
  ${sec('Vaccins', vac.length ? `<ul>${vac.map(v => `<li>${esc(longD(v.given_on))} : <b>${esc(v.name)}</b>${v.dose ? ' · ' + esc(v.dose) : ''}${vacIn.includes(v) ? ' <small>(pendant la période)</small>' : ''}</li>`).join('')}</ul>` : '<p>Aucun vaccin noté.</p>')}
  <p class="disc">Informations notées par les parents dans l'app Nubi. Ce résumé ne remplace pas le carnet de santé ni l'avis d'un professionnel.</p>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-resume]')) openResume() });
$('#resClose').onclick = () => { $('#resume').hidden = true; document.documentElement.classList.remove('resopen') };
$('#resDays').onclick = e => { const b = e.target.closest('[data-days]'); if (!b) return; resDays = +b.dataset.days; openResume() };
$('#resPrint').onclick = () => { const t = document.title; document.title = 'Résumé ' + (S.settings.name || 'bébé') + ' ' + key(new Date()); window.print(); setTimeout(() => document.title = t, 1000) };
$('#copyFiche').onclick = async () => { try { await navigator.clipboard.writeText(ficheText()); toast('Fiche copiée : à coller dans un message pour la nounou ou les grands-parents.') } catch { toast('Copie impossible sur cet appareil') } };
document.addEventListener('click', e => {
  const w = e.target.closest('[data-vac]'); if (w) { openVac(S.vac.find(x => x.id === w.dataset.vac)); return }
  const d = e.target.closest('[data-vdel]'); if (d) delVac(d.dataset.vdel);
});

/* ---------- repère d'Appert ---------- */
// Quantité de lait indicative par 24 h : 250 ml + poids (g) / 10, plafonnée à 1 litre. Poids : dernière mesure connue.
// Le repère ne compte que le lait : il ne s'affiche plus une fois les popotes commencées.
function appert() {
  if (popo()) return null;
  const w = series('weight'); if (!w.length) return null;
  const last = w[w.length - 1], ml = Math.min(1000, Math.round(250 + last.v / 10));
  const iv = +S.settings.interval, n = iv ? Math.round(24 / iv) : 0;
  return { w: last.v, t: last.t, ml, n, per: n ? Math.round(ml / n / 5) * 5 : 0 };
}

/* ---------- poids et taille ---------- */
S.growth = [];
const num = (v, d = 1) => (+v).toLocaleString('fr-BE', { maximumFractionDigits: d });
const shortD = t => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' });
const GM = { weight: { f: 'weight_g', p: 'weight', t: 'Poids', u: v => num(v, 0) + ' g' }, length: { f: 'length_cm', p: 'length', t: 'Taille', u: v => num(v) + ' cm' }, head: { f: 'head_cm', p: 'head', t: 'Périmètre crânien', u: v => num(v) + ' cm' } };
async function loadGrowth() {
  const { data, error } = await sb.from('growth').select('*').eq('baby_id', S.bid).order('measured_on');
  if (error) return;
  S.growth = data; render(); if (S.tab === 'charts') renderGrowth();
}
// Points d'une mesure : mesures de naissance de la fiche, puis les mesures notées.
function series(m) {
  const g = GM[m], pts = [], p = S.profile;
  if (p.birthDate && p[g.p] && !S.growth.some(r => r.measured_on === p.birthDate && r[g.f] != null))
    pts.push({ t: Date.parse(p.birthDate + 'T12:00'), v: +p[g.p], lab: 'Naissance' });
  for (const r of S.growth) if (r[g.f] != null) pts.push({ t: Date.parse(r.measured_on + 'T12:00'), v: +r[g.f], lab: r.place || '', id: r.id });
  return pts.sort((a, b) => a.t - b.t);
}
const charts = [];
const dayM = t => { const d = new Date(t), n = d.getDate(); return (n === 1 ? '1er' : n) + ' ' + d.toLocaleDateString('fr-BE', { month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) };
const signed = (m, d) => (d >= 0 ? '+' : '−') + GM[m].u(Math.abs(d));
// Une seule mesure à la fois : l'évolution en toutes lettres, la courbe, puis la liste des mesures (toucher pour modifier).
function renderGrowth() {
  const m = GM[S.gm] ? S.gm : 'weight', s = series(m), ref = whoOK(), last = s[s.length - 1], prev = s[s.length - 2], n = S.settings.name || 'bébé';
  document.querySelectorAll('#gmSeg [data-gm]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gm === m)));
  charts.forEach(c => c.disconnect()); charts.length = 0;
  const box = $('#growthCharts');
  if (!s.length) {
    const w = { weight: 'poids', length: 'taille', head: 'périmètre crânien' }[m];
    box.innerHTML = '<div class="empty nb" style="margin-top:16px">' + NUBI() + '<span>Pas encore de mesure de ' + w + '. Ajoutez celle de la naissance dans la fiche, puis chaque mesure faite à l\'ONE ou chez le pédiatre.</span></div>'; S.animGro = false; return;
  }
  const since = p => p.lab === 'Naissance' ? 'depuis la naissance' : 'depuis le ' + dayM(p.t), diff = prev && +(last.v - prev.v).toFixed(1);
  const age = ref ? (last.t - birthT()) / 864e5 : -1, pc = ref && age >= -1 && age <= 731 ? pctShort(whoZ(m, Math.max(0, age), last.v)) : '';
  const head = prev ? (diff ? `<em>${esc(signed(m, diff))}</em> ${since(prev)}` : 'Pas de changement ' + since(prev)) : `<em>${esc(GM[m].u(last.v))}</em> ${last.lab === 'Naissance' ? 'à la naissance' : 'le ' + dayM(last.t)}`;
  const sub = [prev ? GM[m].u(last.v) + ' le ' + dayM(last.t) : '', pc ? (/^\d/.test(pc) ? 'environ ' : '') + pc + ' (OMS)' : ''].filter(Boolean).join(' · ');
  const list = s.map((p, i) => {
    const q = s[i - 1], d = q && +(p.v - q.v).toFixed(1), dd = q ? (p.t - q.t) / 864e5 : 0, gj = q && m === 'weight' && dd >= 1 && dd <= 62 ? ' · ' + (d >= 0 ? '' : '−') + num(Math.abs(d / dd), 0) + ' g/j' : '';
    return `<button ${p.id ? `data-gro="${esc(p.id)}"` : 'data-birthedit'}><span><b>${esc(dayM(p.t))}</b>${p.lab ? `<small>${esc(p.lab)}</small>` : ''}</span><span class="gv"><b>${esc(GM[m].u(p.v))}</b>${q ? `<small>${esc(d ? signed(m, d) : 'pareil')}${gj}</small>` : ''}</span><i>›</i></button>`;
  }).reverse().join('');
  box.innerHTML = `<p class="gsay">${head}</p>${sub ? `<p class="gsub">${esc(sub)}</p>` : ''}
  ${s.length > 1 || ref ? `<div class="gchart"><div class="gfig" id="gf-${m}"></div></div>` : '<p class="note">La courbe apparaîtra dès la deuxième mesure.</p>'}
  <h2 class="gh">Mesures</h2><div class="glist" id="growthList">${list}</div>
  ${ref ? `<p class="note">Zone colorée : là où se trouvent la plupart des ${S.profile.sex === 'F' ? 'filles' : 'garçons'} du même âge (courbes OMS, P3 à P97). Pointillés : le milieu (P50). Ce qui compte surtout, c'est que la courbe ${deName()} suive régulièrement son chemin ; parlez-en au pédiatre ou à l'ONE en cas de doute.</p>` : whoTab() ? '' : `<p class="note">Indiquez la date de naissance et le sexe dans la fiche pour comparer avec les courbes de l'OMS.</p>`}`;
  const fig = $('#gf-' + m); if (fig) { if (S.animGro) fig.dataset.anim = '1'; drawLine(fig, s, m, ref) }
  S.animGro = false;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-gm]'); if (b) { S.gm = b.dataset.gm; S.animGro = true; renderGrowth() } });
// Repères de l'axe : en semaines les premiers temps, puis en mois.
function ageTicks(birth, t0, t1) {
  const d = (t1 - birth) / 864e5, wk = d <= 84, unit = wk ? 7 : 30.4375, step = wk ? (d <= 24 ? 1 : d <= 50 ? 2 : 4) : d <= 150 ? 1 : d <= 280 ? 2 : d <= 460 ? 3 : d <= 900 ? 6 : 12, out = [];
  for (let n = 0; birth + n * unit * 864e5 <= t1; n += step) out.push([birth + n * unit * 864e5, n === 0 ? 'Naissance' : n + (wk ? ' sem.' : ' mois')]);
  return out;
}
// Courbe d'une mesure, dessinée à la taille réelle du cadre et zoomée sur l'âge ; toucher ou survoler affiche la valeur.
function drawLine(fig, pts, m, ref) {
  const fmt = GM[m].u;
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight, L = m === 'weight' ? 46 : 50, R = 10, T = 30, B = 26;
    if (!W) return;
    const birth = ref ? birthT() : null, last = pts[pts.length - 1];
    const t0 = ref ? Math.min(birth, pts[0].t) : pts[0].t, t1 = t0 + Math.max(21 * 864e5, (Math.max(last.t, ref ? Math.min(Date.now(), birth + 731 * 864e5) : last.t) - t0) * 1.3);
    const te = ref ? Math.min(t1, birth + 731 * 864e5) : t1;
    const line = z => Array.from({ length: 41 }, (_, i) => { const t = birth + (te - birth) * i / 40; return { t, v: whoVal(m, (t - birth) / 864e5, z) } });
    const lo3 = ref ? line(ZP.P3) : [], mid = ref ? line(ZP.P50) : [], hi97 = ref ? line(ZP.P97) : [];
    const all = [...pts, ...lo3, ...hi97].map(p => p.v);
    let lo = Math.min(...all), hi = Math.max(...all);
    const pad0 = (hi - lo) * (ref ? .05 : .2) || hi * .05; lo -= pad0; hi += pad0;
    const step = niceStep((hi - lo) / 4), x = t => L + (t - t0) / (t1 - t0) * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const P = l => l.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('');
    let s = '';
    if (ref) s += `<g class="refs"><path class="zone" d="${P(hi97)}${P(lo3.slice().reverse()).replace('M', 'L')}Z"/><path class="ref mid" d="${P(mid)}"/><text class="ax mil" x="${x(te) - 6}" y="${y(mid[40].v) + 26}" text-anchor="end">milieu</text></g>`;
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) s += `<text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(m === 'weight' ? num(v / 1000, step < 100 ? 2 : 1) + ' kg' : num(v, step < 1 ? 1 : 0) + ' cm')}</text>${ref ? '' : `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`}`;
    const ticks = ref ? ageTicks(birth, t0, t1) : [0, 1, 2].map(i => { const t = t0 + (t1 - t0) * i / 2; return [t, shortD(t)] });
    ticks.forEach(([t, l], i) => { const X = x(t), end = X > W - 34; s += `<text class="ax" x="${end ? W - 4 : X}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : end ? 'end' : 'middle'}">${esc(l)}</text>` });
    const anim = fig.dataset.anim === '1'; delete fig.dataset.anim;
    const x0 = x(pts[0].t), xn = x(last.t), at = p => (.25 + 1.1 * (xn > x0 ? (x(p.t) - x0) / (xn - x0) : 1)).toFixed(2) + 's';
    s += `<path class="ln" pathLength="1" d="${P(pts)}"/>`;
    s += pts.map(p => `<circle class="pt${p === last ? ' fin' : ''}" cx="${x(p.t)}" cy="${y(p.v)}" r="${p === last ? 7 : pts.length > 14 ? 3 : 4.5}" style="animation-delay:${at(p)}"/>`).join('');
    s += `<circle class="halo" cx="${xn}" cy="${y(last.v)}" r="7"/>`;
    const lt = fmt(last.v), lw = lt.length * 8 + 18, lx = Math.max(L + lw / 2, Math.min(W - 2 - lw / 2, xn)), ly = Math.max(14, y(last.v) - 27);
    s += `<g class="lbl"><rect x="${lx - lw / 2}" y="${ly - 13}" width="${lw}" height="26" rx="13"/><text x="${lx}" y="${ly + 5}" text-anchor="middle">${esc(lt)}</text></g>`;
    s += `<line class="cross" id="cx" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>`;
    fig.classList.toggle('anim', anim);
    fig.innerHTML = `<svg role="img" aria-label="Courbe : ${esc(GM[m].t.toLowerCase())}, dernière valeur ${esc(fmt(last.v))}">${s}</svg><div class="tip" hidden></div>`;
    const tip = fig.querySelector('.tip'), cx = fig.querySelector('#cx');
    const show = e => {
      const r = fig.getBoundingClientRect(), mx = e.clientX - r.left;
      const p = pts.reduce((a, b) => Math.abs(x(b.t) - mx) < Math.abs(x(a.t) - mx) ? b : a);
      const i = pts.indexOf(p), prev = pts[i - 1];
      const delta = prev ? ` <small>${esc(signed(m, p.v - prev.v))} depuis le ${esc(shortD(prev.t))}</small>` : '';
      const pc = ref ? ` <small>${esc(pctShort(whoZ(m, Math.max(0, (p.t - birthT()) / 864e5), p.v)))}</small>` : '';
      tip.innerHTML = `${esc(shortD(p.t))} · ${esc(fmt(p.v))}${p.lab ? ' · ' + esc(p.lab) : ''}${delta}${pc}`;
      tip.hidden = false; tip.style.left = Math.max(80, Math.min(W - 80, x(p.t))) + 'px'; tip.style.top = Math.max(0, y(p.v) - 58) + 'px';
      cx.setAttribute('x1', x(p.t)); cx.setAttribute('x2', x(p.t)); cx.setAttribute('visibility', 'visible');
    };
    fig.onpointermove = show; fig.onpointerdown = show;
    fig.onpointerleave = () => { tip.hidden = true; cx.setAttribute('visibility', 'hidden') };
  };
  const ro = new ResizeObserver(draw); ro.observe(fig); charts.push(ro);
}
// Courbes OMS (garçons et filles, 0-24 mois) : interpolation des paramètres LMS mensuels.
const deName0 = () => (/^[aeiouyhàâéèêëîïôöûü]/i.test(S.settings.name) ? 'd\'' : 'de ') + S.settings.name;
const deName = () => { const n = S.settings.name; return !n ? 'de bébé' : (/^[aeiouyhàâéèêëîïôöûü]/i.test(n) ? 'd\'' : 'de ') + esc(n) };
const ZP = { P3: -1.8808, P15: -1.0364, P50: 0, P85: 1.0364, P97: 1.8808 };
const whoTab = () => S.profile.sex === 'F' ? window.WHO_GIRLS : S.profile.sex === 'M' ? window.WHO_BOYS : null;
const whoOK = () => !!S.profile.birthDate && !!whoTab();
const birthT = () => Date.parse(S.profile.birthDate + 'T' + (S.profile.birthTime || '12:00'));
function lms(m, days) {
  const tb = whoTab()[m], mo = Math.max(0, Math.min(24, days / 30.4375)), i = Math.min(23, Math.floor(mo)), f = mo - i;
  return [1, 2, 3].map(k => tb[i][k] + (tb[i + 1][k] - tb[i][k]) * f);
}
const SCALE = { weight: 1000, length: 1, head: 1 };
function whoVal(m, days, z) { const [L, M, Sg] = lms(m, days); return (L ? M * Math.pow(1 + L * Sg * z, 1 / L) : M * Math.exp(Sg * z)) * SCALE[m] }
function whoZ(m, days, v) { const [L, M, Sg] = lms(m, days), r = v / SCALE[m] / M; return L ? (Math.pow(r, L) - 1) / (L * Sg) : Math.log(r) / Sg }
function phi(z) { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p }
function pctShort(z) { const p = Math.round(phi(z) * 100); return p < 1 ? 'sous le 1er percentile' : p > 99 ? 'au-dessus du 99e percentile' : (p === 1 ? '1er' : p + 'e') + ' percentile' }
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw || 1)), n = raw / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p }
function openGrowth(r) {
  sheet.innerHTML = `<h2>${r ? 'Modifier la mesure du ' + esc(shortD(Date.parse(r.measured_on + 'T12:00')).replace(/\.$/, '')) : 'Nouvelle mesure'}</h2>
  <label class="f">Date de la mesure<input type="date" name="measured_on" required max="${key(new Date())}" value="${r ? r.measured_on : key(new Date())}"></label>
  <div class="split"><label class="f">Poids (g)<input name="weight" inputmode="decimal" maxlength="6" value="${r && r.weight_g != null ? r.weight_g : ''}" placeholder="Ex. 4120"></label><label class="f">Taille (cm)<input name="length" inputmode="decimal" maxlength="5" value="${r && r.length_cm != null ? String(r.length_cm).replace('.', ',') : ''}" placeholder="Ex. 54,5"></label></div>
  <label class="f">Périmètre crânien (cm, facultatif)<input name="head" inputmode="decimal" maxlength="5" value="${r && r.head_cm != null ? String(r.head_cm).replace('.', ',') : ''}"></label>
  <div class="split"><label class="f">Lieu<input name="place" maxlength="200" value="${esc(r ? r.place || '' : '')}" placeholder="Ex. ONE, pédiatre, maison"></label><label class="f">Note<input name="note" maxlength="500" value="${esc(r ? r.note || '' : '')}" placeholder="Facultatif"></label></div>
  <p class="note" style="margin:0">Remplissez au moins le poids ou la taille. Un poids écrit en kilos (ex. 4,12) est converti en grammes.</p>
  <div class="foot">${r ? '<button class="btn ghost" value="del" formnovalidate style="margin-right:auto">Supprimer</button>' : ''}<button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.onclick = null; sheet.dataset.kind = 'gro'; sheet.get = () => ({ id: r && r.id }); showDlg();
}
async function saveGrowth(rv) {
  const { id } = sheet.get();
  if (rv === 'del' && id) return delGrowth(id);
  if (rv !== 'ok') return;
  const f = new FormData(sheet), n = k => { const v = String(f.get(k) || '').trim().replace(',', '.').replace(/\s/g, ''); return v === '' ? null : +v };
  let wg = n('weight'); if (wg !== null && wg < 30) wg = Math.round(wg * 1000);
  const row = { measured_on: f.get('measured_on'), weight_g: wg === null ? null : Math.round(wg), length_cm: n('length'), head_cm: n('head'), place: String(f.get('place') || '').trim() || null, note: String(f.get('note') || '').trim() || null };
  if ([row.weight_g, row.length_cm, row.head_cm].some(v => v !== null && Number.isNaN(v))) return toast('Valeur non comprise : utilisez des chiffres.');
  if (row.weight_g === null && row.length_cm === null && row.head_cm === null) return toast('Indiquez au moins le poids ou la taille.');
  if (row.weight_g !== null && (row.weight_g < 500 || row.weight_g > 30000)) return toast('Poids invalide : indiquez-le en grammes (ex. 4120).');
  const { error } = id ? await sb.from('growth').update(row).eq('id', id) : await sb.from('growth').insert({ ...row, baby_id: S.bid });
  if (error) return toast('Échec de l\'enregistrement : ' + frErr(error));
  toast(id ? 'Mesure modifiée' : 'Mesure ajoutée'); loadGrowth();
}
async function delGrowth(id) {
  const r = S.growth.find(x => x.id === id); if (!r) return;
  const { error } = await sb.from('growth').delete().eq('id', id);
  if (error) return toast('Suppression impossible');
  S.growth = S.growth.filter(x => x.id !== id); renderGrowth();
  const { created_at, ...back } = r;
  toast('Mesure supprimée', async () => { await sb.from('growth').insert(back); loadGrowth() });
}
$('#addGrowth').onclick = () => openGrowth(null);
document.addEventListener('click', e => {
  if (e.target.closest('[data-birthedit]')) { openFiche(); return }
  const w = e.target.closest('[data-gro]'); if (w) { openGrowth(S.growth.find(x => x.id === w.dataset.gro)); return }
});

/* ---------- saisie ---------- */
const dlg = $('#dlg'), sheet = $('#sheet');
// À l'ouverture, le navigateur place le focus sur le premier champ : si c'est une heure ou une date,
// le sélecteur s'ouvrirait tout seul sur téléphone. On met alors le focus sur la fiche elle-même.
const showDlg = () => { if (dlg.open) return; dlg.showModal(); if (document.activeElement && document.activeElement.matches('input[type=time],input[type=date],input[type=datetime-local]')) { sheet.tabIndex = -1; sheet.focus({ preventScroll: true }) } };
const timeField = () => `<label class="f">Heure<input type="time" name="t" value="${hm(Date.now())}" required></label>`;
function stampFrom(v) { const d = dayDate(S.stampOff); const [h, m] = v.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime() }
// Heure pas encore passée : après minuit, « 22:37 » veut dire hier soir. Sinon (plus de 12 h en arrière), c'est une erreur : null.
const SOON = 5 * 6e4;
function pastT(t) { if (t <= Date.now() + SOON) return t; const d = new Date(t); d.setDate(d.getDate() - 1); return S.stampOff === 0 && Date.now() - d <= 12 * 36e5 ? d.getTime() : null }
const foot = `<div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
const moreHtml = (l, big) => big ? `<div class="pick">${l.map(([k, n]) => `<button type="button" class="act a-${k}" data-pick="${k}"><svg><use href="#i-${k}"/></svg>${n}</button>`).join('')}</div>`
  : `<div class="more"><h3>Autres</h3><div class="minis${l.length === 3 || l.length > 4 ? ' three' : ''}">${l.map(([k, n]) => `<button type="button" class="mini a-${k}" data-pick="${k}"><svg><use href="#i-${k}"/></svg>${n}</button>`).join('')}</div></div>`;
function open(kind) {
  sheet.oninput = null;
  let preset = null; if (kind === 'col') { kind = 'rep'; preset = 'collation' }
  if (kind === 'rdv') return openRdv(null);
  if (kind === 'gro') return openGrowth(null);
  if (kind === 'popo') { openPopo(); showDlg(); return }
  if (kind === 'pick') {
    sheet.innerHTML = `<h2>Ajouter${S.stampOff ? ' · ' + esc(dayLabel(S.stampOff).toLowerCase()) : ''}</h2><div class="pick">${(isBig() ? [['rep', 'Repas'], ['col', 'Collation'], ['eau', 'Eau'], ['slp', 'Sommeil'], ['pot', 'Pot'], ['cou', 'Couche']] : [...(feeding() !== 'bib' ? [['sei', 'Tétée']] : []), ...(feeding() !== 'sein' ? [['bib', 'Biberon']] : []), ...(popo() ? [['popo', 'Popote']] : []), ['cou', 'Couche'], ['slp', 'Sommeil'], ['vit', 'Vitamine'], ['tmp', 'Température'], ['med', 'Médicament'], ['tir', 'Tire-lait'], ['bai', 'Bain']]).map(([k, l]) => `<button type="button" class="act a-${k}" data-pick="${k}"><svg><use href="#i-${k}"/></svg>${l}</button>`).join('')}</div>${isBig() ? moreHtml(kidList().filter(([k]) => !['eau', 'col'].includes(k))) : ''}<div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button></div>`;
    sheet.onclick = e => { const b = e.target.closest('[data-pick]'); if (b) open(b.dataset.pick) };
    sheet.dataset.kind = 'pick'; showDlg(); return;
  }
  if (kind === 'more') {
    sheet.innerHTML = `<h2>Autres</h2>${moreHtml(kidMore(), true)}<div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button></div>`;
    sheet.onclick = e => { const b = e.target.closest('[data-pick]'); if (b) open(b.dataset.pick) };
    sheet.dataset.kind = 'pick'; showDlg(); return;
  }
  if (kind === 'feed') {
    sheet.innerHTML = `<h2>Noter un repas</h2><div class="pick">${[...(kidSein() ? [['sei', 'Tétée']] : []), ...(kidMilk() ? [['bib', 'Biberon']] : []), ...(popo() ? [['popo', 'Popote']] : [])].map(([k, l]) => `<button type="button" class="act a-${k}" data-pick="${k}"><svg><use href="#i-${k}"/></svg>${l}</button>`).join('')}</div><div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button></div>`;
    sheet.onclick = e => { const b = e.target.closest('[data-pick]'); if (b) open(b.dataset.pick) };
    sheet.dataset.kind = 'pick'; showDlg(); return;
  }
  if (kind === 'eau') {
    const le = lastOf('eau'); let ml = le ? +le.ml : 100;
    sheet.innerHTML = `<h2>Eau</h2><div class="qty"><button type="button" data-d="-10" aria-label="Moins 10 ml">−</button><output id="eml">${ml} ml</output><button type="button" data-d="10" aria-label="Plus 10 ml">+</button></div>
    <div class="chips">${[50, 80, 100, 150, 200, 250].map(v => `<button type="button" class="chip" data-ml="${v}" aria-pressed="${v === ml}">${v} ml</button>`).join('')}</div>
    <p class="note" style="margin:0">Repère : un petit verre fait environ 100 ml, une gourde d'enfant 250 à 350 ml.</p>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. à la gourde, après la sieste"></label>${foot}`;
    const set = v => { ml = Math.max(0, Math.min(1000, v)); $('#eml').textContent = ml + ' ml'; sheet.querySelectorAll('[data-ml]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ml === ml)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(ml + +b.dataset.d); if (b.dataset.ml) set(+b.dataset.ml) };
    sheet.dataset.kind = 'eau'; sheet.get = () => ({ ml });
  } else if (kind === 'bai') {
    const lb = lastBath();
    sheet.innerHTML = `<h2>Bain</h2><p class="note" style="margin:0">${lb ? 'Dernier bain : ' + esc(sinceDays(lb)) + ' (' + esc(whenTxt(lb)) + ').' : 'Premier bain noté dans Nubi.'}</p>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. avec shampoing, eau à 37 °C"></label>${foot}`;
    sheet.onclick = null; sheet.dataset.kind = 'bai'; sheet.get = () => ({});
  } else if (kind === 'tir') {
    const lt = lastOf('tir'); let ml = lt ? +lt.ml : 90, side = lt && lt.kind ? lt.kind : 'gd';
    sheet.innerHTML = `<h2>Tire-lait</h2><div class="chips">${Object.entries(SIDE).map(([v, l]) => `<button type="button" class="chip" data-side="${v}" aria-pressed="${v === side}">${l}</button>`).join('')}</div>
    <div class="qty"><button type="button" data-d="-10" aria-label="Moins 10 ml">−</button><output id="tml">${ml} ml</output><button type="button" data-d="10" aria-label="Plus 10 ml">+</button></div>
    <div class="chips">${[30, 60, 90, 120, 150, 200].map(v => `<button type="button" class="chip" data-ml="${v}" aria-pressed="${v === ml}">${v} ml</button>`).join('')}</div>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. mis au congélateur"></label>${foot}`;
    const set = v => { ml = Math.max(0, Math.min(1000, v)); $('#tml').textContent = ml + ' ml'; sheet.querySelectorAll('[data-ml]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ml === ml)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(ml + +b.dataset.d); if (b.dataset.ml) set(+b.dataset.ml); if (b.dataset.side) { side = b.dataset.side; sheet.querySelectorAll('[data-side]').forEach(x => x.setAttribute('aria-pressed', x === b)) } };
    sheet.dataset.kind = 'tir'; sheet.get = () => ({ ml, kind: side });
  } else if (kind === 'sei') {
    let side = nextSide() || 'g', m = 15, touched = false;
    sheet.innerHTML = `<h2>Tétée</h2><div class="chips">${Object.entries(SIDE).map(([v, l]) => `<button type="button" class="chip" data-side="${v}" aria-pressed="${v === side}">${l}</button>`).join('')}</div>
    ${nextSide() ? `<p class="note" style="margin:0">Dernière tétée : ${esc(SIDE_TXT[lastOf('sei').kind])}. Côté proposé : ${esc(SIDE[side].toLowerCase())}.</p>` : ''}
    <div class="qty"><button type="button" data-d="-5" aria-label="Moins 5 minutes">−</button><output id="smin">${m} min</output><button type="button" data-d="5" aria-label="Plus 5 minutes">+</button></div>
    <div class="chips">${[5, 10, 15, 20, 30, 40].map(v => `<button type="button" class="chip" data-m="${v}" aria-pressed="${v === m}">${v} min</button>`).join('')}</div>
    <label class="f">Début<input type="time" name="t" value="${hm(Date.now() - m * 60000)}" required></label>
    <label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. s'est endormi au sein"></label>
    <button class="btn ghost chrono" value="chrono" formnovalidate>Démarrer maintenant (chrono)</button>${foot}`;
    const set = v => { m = Math.max(1, Math.min(120, v)); $('#smin').textContent = m + ' min'; sheet.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m)); if (!touched) sheet.querySelector('[name=t]').value = hm(Date.now() - m * 60000) };
    sheet.oninput = e => { if (e.target.name === 't') touched = true };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(m + +b.dataset.d); if (b.dataset.m) set(+b.dataset.m); if (b.dataset.side) { side = b.dataset.side; sheet.querySelectorAll('[data-side]').forEach(x => x.setAttribute('aria-pressed', x === b)) } };
    sheet.dataset.kind = 'sei'; sheet.get = () => ({ kind: side, m });
  } else if (kind === 'rep') {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    let k = preset || (h < 10.5 ? 'pdj' : h < 14.5 ? 'diner' : h < 17.5 ? 'gouter' : 'souper'), q = null;
    sheet.innerHTML = `<h2>Repas</h2><div class="chips flex">${Object.entries(MEAL).map(([v, l]) => `<button type="button" class="chip" data-mk="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    <label class="f" style="margin-bottom:4px">A mangé</label><div class="chips four">${Object.entries(QTY).map(([v, l]) => `<button type="button" class="chip" data-q="${v}" aria-pressed="false">${l}</button>`).join('')}</div>
    <label class="f">Quoi (facultatif)<input name="food" maxlength="100" placeholder="Ex. pâtes, compote"></label>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. a refusé les légumes"></label>${foot}`;
    sheet.onclick = e => {
      const m = e.target.closest('[data-mk]'); if (m) { k = m.dataset.mk; sheet.querySelectorAll('[data-mk]').forEach(x => x.setAttribute('aria-pressed', x === m)) }
      const b = e.target.closest('[data-q]'); if (b) { q = q === b.dataset.q ? null : b.dataset.q; sheet.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', x.dataset.q === q)) }
    };
    sheet.dataset.kind = 'rep'; sheet.get = () => ({ kind: k, qty: q, name: String(new FormData(sheet).get('food') || '').trim() || null });
  } else if (kind === 'slp') {
    const h = new Date().getHours(); let k = h >= 19 || h < 7 ? 'nuit' : 'sieste';
    sheet.innerHTML = `<h2>Sommeil</h2><div class="chips two">${Object.entries(SLP).map(([v, l]) => `<button type="button" class="chip" data-sk="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    <div class="split"><label class="f">Début<input type="time" name="t" value="${hm(Date.now())}" required></label><label class="f">Réveil<input type="time" name="tend"></label></div>
    <p class="note" style="margin:0">Laissez « Réveil » vide pendant le sommeil : sur l'accueil, le bouton Sommeil devient « Réveil ». Noter un biberon, une tétée, un repas, un change ou un bain réveille aussi bébé.</p>
    <label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. dans la poussette"></label>${foot}`;
    sheet.onclick = e => { const b = e.target.closest('[data-sk]'); if (!b) return; k = b.dataset.sk; sheet.querySelectorAll('[data-sk]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    sheet.dataset.kind = 'slp'; sheet.get = () => ({ kind: k });
  } else if (kind === 'pot') {
    let k = 'pipi';
    sheet.innerHTML = `<h2>Pot</h2><div class="chips four">${Object.entries(POT).map(([v, l]) => `<button type="button" class="chip" data-pk="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. l'a demandé tout seul"></label>${foot}`;
    sheet.onclick = e => { const b = e.target.closest('[data-pk]'); if (!b) return; k = b.dataset.pk; sheet.querySelectorAll('[data-pk]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    sheet.dataset.kind = 'pot'; sheet.get = () => ({ kind: k });
  } else if (kind === 'bib') {
    const kid = isBig(), lb = lastOf('bib'); let ml = lb ? +lb.ml : kid ? 150 : 90;
    sheet.innerHTML = `<h2>${kid ? 'Lait' : 'Biberon'}</h2><div class="qty"><button type="button" data-d="-10" aria-label="Moins 10 ml">−</button><output id="ml">${ml} ml</output><button type="button" data-d="10" aria-label="Plus 10 ml">+</button></div>
    <div class="chips">${(kid ? [100, 120, 150, 180, 200, 250] : [30, 60, 90, 120, 150, 180]).map(v => `<button type="button" class="chip" data-ml="${v}" aria-pressed="${v === ml}">${v} ml</button>`).join('')}</div>
    ${kid ? '' : '<div class="chips two"><button type="button" class="chip" data-sp="reg" aria-pressed="false">A régurgité</button><button type="button" class="chip" data-sp="vom" aria-pressed="false">A vomi</button></div>'}
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="${kid ? 'Ex. au verre, au coucher' : 'Ex. n\'a pas tout bu'}"></label>${foot}`;
    let spit = null;
    const set = v => { ml = Math.max(0, Math.min(400, v)); $('#ml').textContent = ml + ' ml'; sheet.querySelectorAll('[data-ml]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ml === ml)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(ml + +b.dataset.d); if (b.dataset.ml) set(+b.dataset.ml); if (b.dataset.sp) { spit = spit === b.dataset.sp ? null : b.dataset.sp; sheet.querySelectorAll('[data-sp]').forEach(x => x.setAttribute('aria-pressed', x.dataset.sp === spit)) } };
    sheet.dataset.kind = 'bib'; sheet.get = () => ({ ml, spit });
  } else if (kind === 'cou') {
    let k = 'pipi', color = null;
    sheet.innerHTML = `<h2>Change de couche</h2><div class="chips">${Object.entries(DIAPER).map(([v, l]) => `<button type="button" class="chip" data-k="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    <div id="colWrap" hidden><label class="f" style="margin-bottom:4px">Couleur des selles (facultatif)</label><div class="chips four">${Object.entries(STOOL).map(([v, o]) => `<button type="button" class="chip sw" data-col="${v}" aria-pressed="false"><i style="background:${o.c}"></i>${o.l}</button>`).join('')}</div><p class="note" id="paleW" style="margin:6px 0 0"></p></div>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. selles liquides"></label>${foot}`;
    const sync = () => { $('#colWrap').hidden = k === 'pipi'; $('#paleW').textContent = color === 'pale' && k !== 'pipi' ? PALE_MSG : '' };
    sheet.onclick = e => {
      const b = e.target.closest('[data-k]');
      if (b) { k = b.dataset.k; sheet.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)) }
      const c = e.target.closest('[data-col]');
      if (c) { color = color === c.dataset.col ? null : c.dataset.col; sheet.querySelectorAll('[data-col]').forEach(x => x.setAttribute('aria-pressed', x.dataset.col === color)) }
      sync();
    };
    sheet.dataset.kind = 'cou'; sheet.get = () => ({ kind: k, color: k === 'pipi' ? null : color });
  } else if (kind === 'tmp') {
    const lt = lastOf('tmp'); let c = lt ? Math.round(+lt.c * 10) / 10 : 37;
    sheet.innerHTML = `<h2>Température</h2><div class="qty"><button type="button" data-d="-1" aria-label="Moins 0,1 degré">−</button><output id="cv">${fmtT(c)}</output><button type="button" data-d="1" aria-label="Plus 0,1 degré">+</button></div>
    <div class="chips">${[36.5, 37, 37.5, 38, 38.5, 39].map(v => `<button type="button" class="chip" data-c="${v}" aria-pressed="${v === c}">${fmtT(v)}</button>`).join('')}</div>
    <p class="note" id="cw" style="margin:0"></p>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. rectale, après le bain"></label>${foot}`;
    const set = v => { c = Math.round(Math.max(34, Math.min(42, v)) * 10) / 10; $('#cv').textContent = fmtT(c); $('#cw').textContent = c >= FEVER ? 'Fièvre (38 °C ou plus) : ' + FEVER_MSG : ''; sheet.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === c)) };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) set(c + +b.dataset.d / 10); if (b.dataset.c) set(+b.dataset.c) };
    sheet.dataset.kind = 'tmp'; sheet.get = () => ({ c }); set(c);
  } else if (kind === 'med') {
    const used = [...new Set(S.list.filter(e => e.type === 'med' && e.name).map(e => e.name))];
    const names = [...new Set(['Paracétamol', ...used])].slice(0, 6);
    sheet.innerHTML = `<h2>Médicament donné</h2>
    <div class="chips flex">${names.map(n => `<button type="button" class="chip" data-mn="${esc(n)}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>
    <label class="f">Médicament<input name="mname" required maxlength="100" placeholder="Choisissez ci-dessus ou écrivez le nom"></label>
    <p class="note" id="medW" style="margin:0"></p>
    <div class="split"><label class="f">Dose<input name="dose" maxlength="60" placeholder="Ex. 2,5 ml"></label>
    <label class="f">Prochaine prise possible<select name="next_h"><option value="">Pas de rappel</option>${[4, 6, 8, 12, 24].map(h => `<option value="${h}">après ${h} h</option>`).join('')}</select></label></div>
    <p class="note" style="margin:0">Dose et intervalle : suivez la prescription ou la notice, et demandez au médecin ou au pharmacien en cas de doute.</p>
    ${timeField()}<label class="f">Note (facultatif)<input name="note" maxlength="500" placeholder="Ex. pour la fièvre"></label>${foot}`;
    const warn = () => {
      const n = sheet.querySelector('[name=mname]').value.trim().toLowerCase();
      const last = S.list.filter(e => e.type === 'med' && (e.name || '').toLowerCase() === n).pop();
      sheet.querySelector('#medW').textContent = last && last.next_h && Date.now() < last.t + last.next_h * 3600e3 ? `Attention : déjà donné à ${hm(last.t)}${last.dose ? ' (' + last.dose + ')' : ''}, prochaine prise possible à ${hm(last.t + last.next_h * 3600e3)}.` : last ? `Dernière prise : ${whenTxt(last.t)}${last.dose ? ' (' + last.dose + ')' : ''}.` : '';
      if (last && !sheet.querySelector('[name=dose]').value) { sheet.querySelector('[name=dose]').value = last.dose || ''; sheet.querySelector('[name=next_h]').value = last.next_h ? String(+last.next_h) : '' }
    };
    sheet.oninput = e => { if (e.target.name === 'mname') warn() };
    sheet.onclick = e => { const b = e.target.closest('[data-mn]'); if (!b) return; sheet.querySelector('[name=mname]').value = b.dataset.mn; sheet.querySelectorAll('[data-mn]').forEach(x => x.setAttribute('aria-pressed', x === b)); warn() };
    sheet.dataset.kind = 'med'; sheet.get = () => { const f = new FormData(sheet); return { name: String(f.get('mname') || '').trim(), dose: String(f.get('dose') || '').trim() || null, next_h: f.get('next_h') ? +f.get('next_h') : null } };
  } else {
    const rs = S.settings.reminders || []; let rid = (rs.find(r => remState(r).due) || rs[0] || {}).id || '';
    sheet.innerHTML = `<h2>Vitamine donnée</h2>${rs.length ? `<div class="chips">${rs.map(r => `<button type="button" class="chip" data-r="${esc(r.id)}" aria-pressed="${r.id === rid}">${esc(r.name)}</button>`).join('')}</div>` : ''}
    <label class="f">Autre (facultatif)<input name="other" maxlength="100" placeholder="Nom si ce n'est pas un rappel"></label>${timeField()}${foot}`;
    sheet.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; rid = b.dataset.r; sheet.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    sheet.dataset.kind = 'vit'; sheet.get = () => ({ rid });
  }
  showDlg();
}
dlg.addEventListener('close', () => {
  if (sheet.dataset.kind === 'pick') { dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'rem') {
    if (dlg.returnValue === 'ok') { const f = new FormData(sheet), n = String(f.get('rname') || '').trim(); if (n) { S.settings.reminders = [...(S.settings.reminders || []), { id: 'r' + Date.now().toString(36), name: n, time: f.get('rtime') }]; saveSettings(); toast('Rappel ajouté') } }
    dlg.returnValue = ''; return;
  }
  if (sheet.dataset.kind === 'delbaby') { if (dlg.returnValue === 'ok') delBaby(); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'delacct') { if (dlg.returnValue === 'ok') delAccount(); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'onb') { dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'fampick') { dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'tuto') { saveTutoIni(); localStorage.setItem(tutoKey(sheet.dataset.tutoKind), String(Date.now())); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'pickup') { if (dlg.returnValue === 'ok') { const v = sheet.get(); if (v.name) savePickups([...pickups(), v].slice(0, 8)) } dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'pmenu') { dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'cmenu') { if (dlg.returnValue === 'ok') { const v = sheet.get(); saveCMenu(v.day, v.items) } dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'ckid') { if (dlg.returnValue === 'ok' || dlg.returnValue === 'del') saveCKid(sheet.get(), dlg.returnValue === 'del'); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'adel') { const v = dlg.returnValue, em = sheet.get().email; dlg.returnValue = ''; aDelStep(v, em); return }
  if (sheet.dataset.kind === 'cday') { const v = dlg.returnValue; dlg.returnValue = ''; closeCDay(v, sheet.get()); return }
  if (sheet.dataset.kind === 'clink') { if (dlg.returnValue === 'ok') linkCreche(sheet.get().code); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'newcreche') { if (dlg.returnValue === 'ok') newCreche(sheet.get().name); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'famname') { if (dlg.returnValue === 'ok') saveFamName(sheet.get()); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'joinfam') { if (dlg.returnValue === 'ok') joinFam(sheet.get().code); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'newfam') { if (dlg.returnValue === 'ok') newFam(sheet.get()); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'leavefam') { if (dlg.returnValue === 'ok') leaveFam(sheet.get().id); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'newcode') { if (dlg.returnValue === 'ok') newCode().then(ok => ok && toast('Nouveau code : ' + S.code)); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'rmmem') { if (dlg.returnValue === 'ok') removeMember(sheet.dataset.uid, sheet.get().code); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'consent') {
    if (dlg.returnValue === 'ok') sb.rpc('accept_policy', { p_version: POLICY_VERSION }).then(({ error }) => toast(error ? 'Accord non enregistré, il vous sera redemandé' : 'Merci, c\'est enregistré'));
    dlg.returnValue = ''; return;
  }
  if (sheet.dataset.kind === 'baby') { if (dlg.returnValue === 'ok') saveBaby(); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'fiche') { if (dlg.returnValue === 'ok') saveFiche(); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'ev') { saveEv(dlg.returnValue); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'deleted') { const v = dlg.returnValue, a = sheet.get(); dlg.returnValue = ''; sheet.onchange = null; if (v === 'ok') restoreDeleted(a); return }
  if (sheet.dataset.kind === 'food') { if (dlg.returnValue === 'ok') saveFood(); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'gro') { saveGrowth(dlg.returnValue); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'vac') { saveVac(dlg.returnValue); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'ms') { saveMs(dlg.returnValue); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'rdv') { saveRdvFromDialog(dlg.returnValue); dlg.returnValue = ''; return }
  if (sheet.dataset.kind === 'sei' && dlg.returnValue === 'chrono') { const n0 = (new FormData(sheet).get('note') || '').trim() || null; addEvent({ type: 'sei', t: Date.now(), t_end: null, note: n0, kind: sheet.get().kind }); dlg.returnValue = ''; return }
  if (dlg.returnValue !== 'ok') return;
  const f = new FormData(sheet), t = stampFrom(f.get('t')), k = sheet.dataset.kind, note = (f.get('note') || '').trim() || null, v = sheet.get();
  if (k === 'sei') {
    let t0 = t; if (t0 > Date.now() + 5 * 60000) t0 -= 864e5;
    addEvent({ type: 'sei', t: t0, t_end: t0 + v.m * 60000, note, kind: v.kind });
  } else if (k === 'slp') {
    let t0 = t; if (t0 > Date.now() + 5 * 60000) t0 -= 864e5;
    let t1 = f.get('tend') ? stampFrom(f.get('tend')) : null; if (t1 !== null) { while (t1 < t0) t1 += 864e5 }
    addEvent({ type: 'slp', t: t0, t_end: t1, note, ...v });
  } else if (pastT(t) === null) { toast('Cette heure n\'est pas encore passée : rien n\'a été noté.');
  } else if (k === 'vit') {
    const t0 = pastT(t), other = (f.get('other') || '').trim(), r = (S.settings.reminders || []).find(x => x.id === v.rid);
    if (other) addEvent({ type: 'vit', t: t0, name: other }); else if (r) addEvent({ type: 'vit', t: t0, name: r.name, rid: r.id });
  } else addEvent({ type: k, t: pastT(t), note, ...v });
  dlg.returnValue = '';
});

let undoFn = null, tt;
// Avec o = { mood, sub }, c'est Nubi qui parle : bulle claire avec le nuage et une ligne de repère.
function toast(m, undo, o) {
  $('#toastTxt').textContent = m; const sb2 = $('#toastSub'); sb2.textContent = (o && o.sub) || ''; sb2.hidden = !(o && o.sub);
  $('#toastNubi').innerHTML = o ? NUBI(o.mood || 'joie', 1) : ''; $('#toast').classList.toggle('nb', !!o);
  undoFn = undo; $('#undo').hidden = !undo; $('#toast').hidden = false; clearTimeout(tt);
  tt = setTimeout(() => $('#toast').hidden = true, o ? (o.long ? 7000 : 3500) : 5000);
}
$('#undo').onclick = () => { undoFn && undoFn(); $('#toast').hidden = true };

document.addEventListener('click', e => {
  const bb = e.target.closest('[data-baby]'); if (bb) { switchBaby(bb.dataset.baby); return }
  if (e.target.closest('#addBaby')) return openBaby();
  const bd = e.target.closest('[data-bdel]'); if (bd) return openDelBaby(bd.dataset.bdel);
  const wk = e.target.closest('[data-wake]'); if (wk) { wake(wk.dataset.wake); return }
  const bo = e.target.closest('[data-binok]'); if (bo) { localStorage.setItem('binOk', bo.dataset.binok); render(); return }
  if (e.target.closest('[data-backup]')) { $('#exportData').click(); return }
  if (e.target.closest('[data-backlater]')) { localStorage.setItem('backupAt', String(Date.now() - 83 * 864e5)); render(); return }
  const o = e.target.closest('[data-open]'); if (o) {
    if (o.dataset.open === 'slp' && o.closest('#vHome')) { const z = sleeping(); if (z) return wake(z.id) }
    S.stampOff = o.closest('#vLog,[data-for=log]') ? S.offset : 0; return open(o.dataset.open) }
  const gt = e.target.closest('[data-go]'); if (gt) { const [t, f] = gt.dataset.go.split(':'); if (t === 'log') { S.filter = f || 'all'; if (S.offset) { S.offset = 0; loadEvents() } } if (t === 'charts') S.sub = f || 'gro'; return setTab(t) }
  const fl = e.target.closest('[data-filter]'); if (fl) { S.filter = fl.dataset.filter; render(); return }
  const sb2 = e.target.closest('[data-sub]'); if (sb2) { S.sub = sb2.dataset.sub; S.animGro = true; renderCharts(); return }
  const d = e.target.closest('[data-ev]'); if (d) { const ev = S.list.find(x => x.id === d.dataset.ev); if (ev) openEv(ev); return }
  const g = e.target.closest('[data-give]'); if (g) { const r = S.settings.reminders.find(x => x.id === g.dataset.give); if (r) addEvent({ type: 'vit', t: Date.now(), name: r.name, rid: r.id }); return }
  const rd = e.target.closest('[data-rdel]'); if (rd) { S.settings.reminders = S.settings.reminders.filter(r => r.id !== rd.dataset.rdel); saveSettings() }
});
let it; $('#myInit').oninput = () => { clearTimeout(it); it = setTimeout(async () => {
  const v = $('#myInit').value.trim().toUpperCase().slice(0, 2); if (!v) return;
  const { error } = await sb.from('members').update({ initial: v }).eq('user_id', S.user.id);
  if (error) toast('Initiale non enregistrée'); else { S.members[S.user.id] = v; render() } }, 700) };
document.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { setTab(b.dataset.tab); if (b.dataset.fp) setFp(b.dataset.fp) } });
const VIEWS = { home: '#vHome', log: '#vLog', charts: '#vCharts', rdv: '#vRdv', fiche: '#vFiche', ms: '#vMs', set: '#vSet' };
function setTab(t) {
  S.tab = t;
  for (const b of document.querySelectorAll('.tabbar [data-tab]')) { if (b.dataset.tab === (t === 'ms' ? 'fiche' : t)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  for (const [k, sel] of Object.entries(VIEWS)) $(sel).hidden = k !== t;
  if (t === 'set') setPage('');
  if (t === 'fiche') renderFiche();
  if (t === 'ms') renderMs();
  if (t === 'rdv') renderRdv();
  if (t === 'charts') { S.animGro = true; renderCharts() }
  for (const f of document.querySelectorAll('#chrome [data-for]')) f.hidden = f.dataset.for !== t || f.id === 'addGrowth' && S.sub !== 'gro';
  setFp(''); render(); $("#scrApp").scrollTo(0, 0);
}
// Réglages : un menu, puis une page par sujet (le bouton retour ramène au menu).
const SP_TITLES = { bebe: 'Bébé', rappels: 'Rappels', famille: 'Famille et partage', apparence: 'Apparence', compte: 'Compte et données' };
function setPage(sp) {
  S.sp = sp; $('#sMenu').hidden = !!sp;
  for (const x of document.querySelectorAll('#vSet .spage')) x.hidden = x.dataset.sp !== sp;
  $('#setTitle').textContent = sp === 'bebe' ? (S.settings.name || 'Bébé') : SP_TITLES[sp] || 'Réglages';
  $('#scrApp').scrollTo(0, 0); if (sp === 'compte') loadBackup();
}
function renderSetMenu() {
  const big = isBig(), fo = FEED_OPTS[big ? 'grand' : 'bebe'].find(([v]) => v === feeding());
  $('#spBebeT').textContent = S.settings.name || 'Bébé';
  $('#spBebe').textContent = [fo && fo[1], big ? 'Enfant de 1 à 3 ans' : 'Nourrisson', popo() && 'popotes'].filter(Boolean).join(' · ');
  const rs = (S.settings.reminders || []).slice().sort((a, b) => a.time.localeCompare(b.time));
  $('#spRappels').textContent = [rs.length ? rs.map(r => r.name + ' ' + r.time).join(', ') : 'Aucun rappel vitamine',
    !big && +S.settings.interval ? (popo() ? 'repas' : 'biberon') + ' toutes les ' + String(S.settings.interval).replace('.5', '\u00a0h\u00a030').replace(/^(\d)$/, '$1\u00a0h') : '',
    S.notifOn ? 'notifications activées' : 'notifications désactivées'].filter(Boolean).join(' · ');
  const cur = famCur(), n = (S.memberList || []).length;
  $('#spFamille').textContent = [cur ? famName(cur) : '', n ? n + (n > 1 ? ' membres' : ' membre') : '', S.code ? 'code ' + S.code : ''].filter(Boolean).join(' · ');
  const md = localStorage.getItem('mode') || 'auto';
  $('#spApparence').textContent = { auto: 'Clair ou sombre selon le téléphone', light: 'Clair', dark: 'Sombre' }[md];
  $('#palHead').textContent = S.settings.name ? 'Couleur ' + deName0() : 'Couleur';
  $('#palNote').textContent = 'L\'app prend cette couleur quand cet enfant est affiché, sur les téléphones de toute la famille.' + (S.babies.length > 1 ? ' Pour un autre enfant, touchez d\'abord son prénom en haut de l\'écran.' : '');
  $('#spApparence').textContent = palOf(babyRow())[1] + ' · ' + $('#spApparence').textContent.toLowerCase();
  $('#spCompte').textContent = (S.user && S.user.email) || 'Télécharger ou supprimer vos données';
}
$('#setBack').onclick = () => { if (S.sp) setPage(''); else setTab('home') };
document.addEventListener('click', e => { const b = e.target.closest('#sMenu [data-sp]'); if (b) setPage(b.dataset.sp) });
// La barre d'onglets et les boutons flottants sont sortis de la zone qui défile :
// sur certains téléphones, après une rotation, ils ne répondaient plus au toucher.
{
  const chrome = document.createElement('div'); chrome.id = 'chrome';
  for (const [k, sel] of Object.entries(VIEWS)) for (const f of $(sel).querySelectorAll('.fabs, .fab:not(.fabs .fab)')) { f.dataset.for = k; f.hidden = k !== (S.tab || 'home'); chrome.append(f) }
  chrome.append($('.tabbar')); document.body.append(chrome);
  // Après une rotation, on remet la page en place pour que les zones de toucher suivent l'écran.
  // Sur iPhone, au retour en portrait, la page peut rester zoomée ou décalée : on réapplique le zoom normal,
  // on remet la page à zéro et on fait recalculer la position des boutons, plusieurs fois pendant la rotation.
  const meta = document.querySelector('meta[name=viewport]'), vp = meta.content;
  const fix = () => {
    meta.content = vp + ',minimum-scale=1'; meta.content = vp;
    window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
    const sc = $('#scrApp'), y = sc.scrollTop; sc.scrollTop = y + 1; sc.scrollTop = y;
    chrome.style.display = 'none'; void chrome.offsetHeight; chrome.style.display = '';
  };
  let tm = [];
  const typing = () => document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  const later = () => { if (typing()) return; tm.forEach(clearTimeout); tm = [50, 300, 700, 1200].map(d => setTimeout(fix, d)) };
  addEventListener('orientationchange', later);
  addEventListener('resize', later);
  if (window.visualViewport) visualViewport.addEventListener('resize', later);
  screen.orientation && screen.orientation.addEventListener && screen.orientation.addEventListener('change', later);
}
function renderCharts() {
  for (const b of document.querySelectorAll('[data-sub]')) b.setAttribute('aria-selected', b.dataset.sub === S.sub);
  $('#subGro').hidden = S.sub !== 'gro'; $('#subWeek').hidden = S.sub !== 'week'; $('#addGrowth').hidden = S.sub !== 'gro';
  if (S.sub === 'gro') renderGrowth(); else { if (!S.week.length) $('#wkCharts').textContent = 'Chargement…'; loadWeek() }
}
$('#prev').onclick = () => { S.offset--; render(); loadEvents() };
$('#next').onclick = () => { if (S.offset < 0) { S.offset++; render(); loadEvents() } };
$('#addRem').onclick = () => {
  sheet.innerHTML = `<h2>Nouveau rappel</h2>
  <div class="chips">${['Vitamine D', 'Vitamine K', 'Fer'].map(n => `<button type="button" class="chip" data-rn="${n}" aria-pressed="false">${n}</button>`).join('')}</div>
  <label class="f">Nom<input name="rname" required maxlength="60" placeholder="Choisissez ci-dessus ou écrivez le nom"></label>
  <label class="f">Heure<input type="time" name="rtime" value="09:00" required></label>
  <p class="note" style="margin:0">Un rappel s'affiche chaque jour à cette heure, et une notification est envoyée sur les téléphones où elles sont activées.</p>${foot}`;
  sheet.onclick = e => { const b = e.target.closest('[data-rn]'); if (!b) return; sheet.querySelector('[name=rname]').value = b.dataset.rn; sheet.querySelectorAll('[data-rn]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  sheet.dataset.kind = 'rem'; showDlg();
};
let nt; $('#name').oninput = () => { clearTimeout(nt); nt = setTimeout(() => { S.settings.name = $('#name').value.trim(); saveSettings() }, 700) };
$('#interval').onchange = () => { S.settings.interval = +$('#interval').value; saveSettings() };
$('#stage').onchange = () => { S.settings.stage = $('#stage').value; saveSettings() };
$('#kidBtns').onclick = e => {
  const c = e.target.closest('[data-kidbtn]'); if (!c) return;
  const on = new Set(kidShown().map(([k]) => k)), k = c.dataset.kidbtn; on.has(k) ? on.delete(k) : on.add(k);
  // On garde aussi les choix des activités masquées pour l'instant (lait, tétée…), pour les retrouver si l'alimentation change.
  const hidden = (S.settings.kidShow || KID_DEFAULT).filter(x => !kidAll().some(([q]) => q === x));
  S.settings.kidShow = [...on, ...hidden]; saveSettings();
};
$('#feeding').onchange = () => { S.settings.feeding = $('#feeding').value; saveSettings() };
// Membres de la famille : liste, retrait d'une personne arrivée après soi, nouveau code famille.
function renderMembers() {
  const seenTxt = t => { if (!t) return ''; const d = Math.floor((Date.now() - new Date(t)) / 864e5); return d < 1 ? 'actif aujourd\'hui' : d < 2 ? 'actif hier' : 'actif il y a ' + (d < 60 ? d + ' jours' : Math.round(d / 30) + ' mois') };
  const list = S.memberList || [], me = list.find(m => m.user_id === (S.user && S.user.id));
  const html = list.map(m => {
    const mine = m === me, canRm = me && !mine && String(m.joined_at) > String(me.joined_at);
    return `<li><span class="ini">${esc(m.initial || '?')}</span><div><b>${esc(m.initial || 'Sans initiale')}${mine ? ' <small>(vous)</small>' : ''}</b><small>a rejoint le ${esc(shortD(m.joined_at))}${m.last_seen && !mine ? ' · ' + seenTxt(m.last_seen) : ''}</small></div>${canRm ? `<button class="btn ghost" data-rmmem="${esc(m.user_id)}">Retirer</button>` : ''}</li>`;
  }).join('');
  if ($('#memList').innerHTML !== html) $('#memList').innerHTML = html;
}
async function newCode() {
  const { data, error } = await sb.rpc('new_family_code', { p_family: S.fid });
  if (error || !data) { toast('Le code n\'a pas pu être changé'); return false }
  S.code = data; const f = famCur(); if (f) f.code = data; $('#famCode').textContent = data; return true;
}
$('#newCode').onclick = () => {
  sheet.innerHTML = `<h2>Changer le code famille ?</h2><p style="margin:0">L'ancien code ne permettra plus de rejoindre la famille. Les personnes déjà dans la famille gardent leur accès.</p><div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Changer le code</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'newcode'; sheet.get = () => ({}); showDlg();
};
$('#memList').onclick = e => {
  const b = e.target.closest('[data-rmmem]'); if (!b) return;
  const m = (S.memberList || []).find(x => x.user_id === b.dataset.rmmem); if (!m) return;
  sheet.innerHTML = `<h2>Retirer ${esc(m.initial || 'cette personne')} ?</h2><p style="margin:0">Cette personne ne verra plus le suivi et ne recevra plus de rappels. Ce qu'elle a noté reste dans le journal.</p><label class="chk"><input type="checkbox" name="code" checked><span>Changer aussi le code famille, pour qu'elle ne puisse pas revenir</span></label><div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn danger" value="ok">Retirer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'rmmem'; sheet.dataset.uid = m.user_id;
  sheet.get = () => ({ code: sheet.querySelector('[name=code]').checked }); showDlg();
};
async function removeMember(uid, alsoCode) {
  const { error } = await sb.rpc('remove_member', { p_user: uid, p_family: S.fid });
  if (error) { toast(error.message || 'La personne n\'a pas pu être retirée'); return }
  const changed = alsoCode ? await newCode() : false;
  await loadMembers(); renderMembers();
  toast('Personne retirée' + (changed ? ' · nouveau code : ' + S.code : ''));
}
$('#copyCode').onclick = async () => { try { await navigator.clipboard.writeText(S.code); toast('Code copié') } catch { toast('Code : ' + S.code) } };

/* ---------- vos familles (un compte peut en suivre plusieurs) ---------- */
function renderFams() {
  const el = $('#famList'); if (!el || !allFams().length) return;
  const cur = famCur(), mf = S.fams.length > 1, me = S.user && S.user.id;
  const html = S.fams.map(f => {
    const on = f === cur, kids = famBabies(f).map(b => b.name || 'Bébé').join(', ');
    const mem = (S.allMembers || []).filter(m => m.family_id === f.id).map(m => (m.initial || '?') + (m.user_id === me ? ' (vous)' : '')).join(', ');
    return `<div class="fcard${on && mf ? ' on' : ''}"><div class="fhead"><b>${esc(famName(f))}</b>${on && mf ? '<span class="tag ok">Affichée</span>' : ''}</div><small>${esc(kids || 'Aucun bébé')}${mem ? ' · Membres : ' + esc(mem) : ''}</small><div class="facts">${on ? '' : `<button class="btn ghost sm" data-showfam="${f.id}">Afficher</button>`}<button class="btn ghost sm" data-famname="${f.id}">Renommer</button><button class="btn ghost sm quit" data-leavefam="${f.id}">Quitter</button></div></div>`;
  }).join('');
  const cre = S.creches.map(c => {
    const kids = famBabies(c).length, mem = (S.allMembers || []).filter(m => m.family_id === c.id).map(m => (m.initial || '?') + (m.user_id === me ? ' (vous)' : '')).join(', ');
    return `<div class="fcard"><div class="fhead"><b>${esc(c.name || 'Crèche')}</b><span class="tag">Crèche · essai</span></div><small>${kids} enfant${kids > 1 ? 's' : ''}${mem ? ' · Personnel : ' + esc(mem) : ''}</small><div class="facts"><button class="btn ghost sm" data-creche="${c.id}">Ouvrir</button><button class="btn ghost sm quit" data-leavefam="${c.id}">Quitter</button></div></div>`;
  }).join('');
  if (el.innerHTML !== html + cre) el.innerHTML = html + cre;
  const h = $('#famCodeHead'); if (h) h.textContent = mf ? 'Code et membres · ' + famName(cur) : 'Code et membres';
}
// Affiche une famille : le dernier bébé regardé dans cette famille, sinon le premier.
function showFam(fid) {
  const f = S.fams.find(x => x.id === fid); if (!f) return;
  const bs = famBabies(f), b = bs.find(x => x.id === localStorage.getItem('bid:' + fid)) || bs[0];
  if (b) switchBaby(b.id);
}
// Recharge les familles après les avoir rejointes, créées ou quittées. pick() donne la famille à afficher.
async function reloadFams(pick) {
  const was = S.bid;
  let ok; try { ok = await loadFamily() } catch (e) { toast(frErr(e)); return }
  if (!ok) { location.reload(); return }
  await loadMembers();
  const fid = pick && pick(), cr = fid != null && S.creches.find(x => x.id === fid);
  if (cr) { if (S.babies.length) { S.bid = was; if (!babyRow()) S.bid = S.babies[0].id; applyBaby() } openCreche(cr.id); return }
  if (!S.babies.length) { if (S.creches.length) openCreche(S.creches[0].id); else location.reload(); return }
  if (!$('#scrCreche').hidden && !S.creches.some(c => c.id === C.fid)) show('scrApp');
  if (!started) { show('scrApp'); startApp() }
  const f = fid != null && S.fams.find(x => x.id === fid);
  if (f && !$('#scrCreche').hidden) show('scrApp');
  let n = S.bid;
  if (f) { const bs = famBabies(f); n = (bs.find(x => x.id === localStorage.getItem('bid:' + fid)) || bs[0] || { id: n }).id }
  S.bid = was;
  if (n !== was) switchBaby(n); else { applyBaby(); render() }
}
function openFamPick() {
  const cur = famCur();
  sheet.innerHTML = `<h2>Vos familles</h2><div class="fpick">${S.fams.map(f => {
    const kids = famBabies(f).map(b => b.name || 'Bébé').join(', '), n = (S.allMembers || []).filter(m => m.family_id === f.id).length;
    return `<button type="button" class="fopt" data-showfam="${f.id}"${f === cur ? ' aria-current="true"' : ''}><span class="ini">${esc((famShort(f)[0] || '?').toUpperCase())}</span><span class="ft"><b>${esc(famName(f))}</b><small>${esc(kids)}${n ? ' · ' + n + (n > 1 ? ' membres' : ' membre') : ''}</small></span>${f === cur ? '<span class="tag ok">Affichée</span>' : ''}</button>`;
  }).join('')}</div>
  <div class="split"><button type="button" class="btn ghost" data-joinfam>Rejoindre avec un code</button><button type="button" class="btn ghost" data-newfam>Créer une famille</button></div>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Fermer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'fampick'; sheet.get = () => ({}); showDlg();
}
function openFamName(id) {
  const f = allFams().find(x => x.id === id); if (!f) return;
  sheet.innerHTML = `<h2>Nom de la famille</h2>
  <label class="f">Nom<input name="fname" maxlength="40" autocomplete="off" value="${esc(f.name || '')}" placeholder="Ex. Famille Martin"></label>
  <p class="note" style="margin:0">Tous les membres de cette famille voient ce nom. Il aide à s'y retrouver quand on suit plusieurs familles.</p>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'famname';
  sheet.get = () => ({ id, name: String(new FormData(sheet).get('fname') || '').trim() }); showDlg();
}
async function saveFamName({ id, name }) {
  const { error } = await sb.from('family').update({ name: name || null }).eq('id', id);
  if (error) return toast('Nom non enregistré : ' + frErr(error));
  const f = allFams().find(x => x.id === id); if (f) f.name = name || null;
  renderBabyBar(); if (started) render(); renderFams(); if (!$('#scrCreche').hidden) renderCreche(); toast('Nom enregistré');
}
function openJoinFam() {
  sheet.innerHTML = `<h2>Rejoindre une famille</h2>
  <p style="margin:0">Demandez le code famille à un membre de cette famille : il se trouve dans Réglages › Famille et partage, sur son téléphone. Vous gardez aussi vos familles actuelles.</p>
  <label class="f">Code famille<input name="jcode" required maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="Ex. 3FA9C21B0D"></label>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Rejoindre</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'joinfam';
  sheet.get = () => ({ code: String(new FormData(sheet).get('jcode') || '').trim() }); showDlg();
}
async function joinFam(code) {
  if (!code) return;
  const before = S.fams.map(f => f.id);
  const { error } = await sb.rpc('join_family', { p_code: code });
  if (error) return toast(/incorrect/i.test(error.message) ? 'Code famille incorrect' : /essais|déjà|20 familles/i.test(error.message) ? error.message : frErr(error));
  let nf; await reloadFams(() => (nf = S.fams.find(f => !before.includes(f.id))) && nf.id);
  toast(nf ? 'Vous avez rejoint ' + famName(nf) : 'Famille rejointe');
}
function openNewFam() {
  sheet.innerHTML = `<h2>Créer une famille</h2>
  <p style="margin:0">Une famille a son propre code et ses propres membres. Vos autres familles ne la voient pas.</p>
  <label class="f">Nom de la famille<input name="fname" maxlength="40" autocomplete="off" placeholder="Ex. Famille Dupont"></label>
  <div class="split"><label class="f">Prénom du bébé<input name="bname" maxlength="60" autocomplete="off" placeholder="Facultatif"></label><label class="f">Date de naissance<input type="date" name="birth"></label></div>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Créer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'newfam';
  sheet.get = () => { const f = new FormData(sheet); return { fname: String(f.get('fname') || '').trim(), bname: String(f.get('bname') || '').trim(), birth: String(f.get('birth') || '') } }; showDlg();
}
async function newFam({ fname, bname, birth }) {
  const { data: code, error } = await sb.rpc('create_family', { p_name: bname, p_birth: birth || null });
  if (error) return toast('Création impossible : ' + frErr(error));
  if (fname) { const { data: row } = await sb.from('family').select('id').eq('code', code).maybeSingle(); if (row) await sb.from('family').update({ name: fname }).eq('id', row.id) }
  await reloadFams(() => (S.fams.find(f => f.code === code) || {}).id);
  toast('Famille créée · code à partager : ' + code);
}
function openLeaveFam(id) {
  const f = allFams().find(x => x.id === id); if (!f) return;
  const last = (S.allMembers || []).filter(m => m.family_id === id).length <= 1, kids = f.kind === 'creche' ? 'les enfants inscrits' : famBabies(f).map(b => b.name || 'Bébé').join(', ') || 'cette famille';
  sheet.innerHTML = `<h2>Quitter ${esc(famName(f))} ?</h2>
  <p style="margin:0">${last ? `Vous êtes la dernière personne de cette famille : <b>tout ce qui concerne ${esc(kids)} sera effacé définitivement</b> (journal, courbes, agenda, fiche, vaccins, rappels). Pensez à télécharger vos données avant. Ce n'est pas possible d'annuler.` : `Vous ne verrez plus le suivi de cette famille (${esc(kids)}) et ne recevrez plus ses rappels. Les autres membres gardent tout. Pour revenir, il faudra le code famille.`}</p>
  ${last ? '<label class="f">Pour confirmer, écrivez QUITTER<input name="confirm" autocomplete="off" autocapitalize="characters"></label>' : ''}
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn danger" value="ok"${last ? ' disabled' : ''}>Quitter la famille</button></div>`;
  const ok = sheet.querySelector('[value=ok]');
  sheet.oninput = () => { if (last) ok.disabled = sheet.querySelector('[name=confirm]').value.trim().toUpperCase() !== 'QUITTER' };
  sheet.onclick = null; sheet.dataset.kind = 'leavefam'; sheet.get = () => ({ id }); showDlg();
}
async function leaveFam(id) {
  const f = allFams().find(x => x.id === id), name = f && f.kind === 'creche' ? (f.name || 'la crèche') : famName(f);
  const { error } = await sb.rpc('leave_family', { p_family: id });
  if (error) return toast(error.message || 'Impossible de quitter la famille');
  toast('Vous avez quitté ' + name);
  await reloadFams();
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-fampick]')) return openFamPick();
  const sf = e.target.closest('[data-showfam]'); if (sf) { if (dlg.open && sheet.dataset.kind === 'fampick') dlg.close(); showFam(+sf.dataset.showfam); return }
  if (e.target.closest('[data-joinfam], #joinOther')) return openJoinFam();
  if (e.target.closest('[data-newfam], #createOther')) return openNewFam();
  const fn = e.target.closest('[data-famname]'); if (fn) return openFamName(+fn.dataset.famname);
  const lf = e.target.closest('[data-leavefam]'); if (lf) return openLeaveFam(+lf.dataset.leavefam);
});

/* ---------- espace crèche (essai) : menu de la semaine et repas enfant par enfant ---------- */
// Une crèche est une « famille » de type crèche : le personnel la rejoint avec son code, les enfants inscrits
// sont ses bébés (avec leurs allergies). Le menu est rangé jour par jour (table menus). Chaque plat noté pour
// un enfant devient un repas de son journal (type rep), comme ceux notés par les parents.
const ALLERG = [['gluten', 'Gluten'], ['lait', 'Lait'], ['oeuf', 'Œuf'], ['poisson', 'Poisson'], ['crustaces', 'Crustacés'], ['mollusques', 'Mollusques'], ['arachide', 'Arachide'], ['fruits_coque', 'Fruits à coque'], ['soja', 'Soja'], ['sesame', 'Sésame'], ['celeri', 'Céleri'], ['moutarde', 'Moutarde'], ['sulfites', 'Sulfites'], ['lupin', 'Lupin']];
const ALN = Object.fromEntries(ALLERG);
const CMEALS = [['collation', 'Collation', '09:30', [['fruit', 'Collation']]], ['diner', 'Dîner', '11:30', [['potage', 'Potage'], ['plat', 'Plat'], ['dessert', 'Dessert']]], ['gouter', 'Goûter', '15:30', [['gouter', 'Goûter']]]];
const CQTY = [['tout', 'Tout'], ['bien', 'Bien'], ['peu', 'Un peu'], ['rien', 'Rien']];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x };
const mondayOf = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return addD(x, -((x.getDay() + 6) % 7)) };
const fDay = (d, o) => new Date(d).toLocaleDateString('fr-BE', o);
const alTags = a => (a || []).map(k => `<span class="al">${esc(ALN[k] || k)}</span>`).join('');
const C = { fid: null, tab: 'accueil', grp: '', sel: new Set(), selMode: false, couPick: false, week: null, day: null, menus: {}, evs: [], jevs: [], trans: {}, links: {}, meal: null, course: {}, pend: {} };
const cFam = () => S.creches.find(c => c.id === C.fid);
const cKids = () => S.ckids.filter(k => k.family_id === C.fid).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr'));
async function openCreche(fid) {
  if (!S.creches.some(c => c.id === fid)) return;
  if (C.fid !== fid) { C.fid = fid; C.pend = {}; C.menus = {} }
  const now = new Date(), wd = now.getDay();
  C.week = mondayOf(wd === 6 || wd === 0 ? addD(now, 2) : now);
  C.day = ymd(wd === 6 ? addD(now, 2) : wd === 0 ? addD(now, 1) : now);
  const h = now.getHours() + now.getMinutes() / 60; C.meal = C.meal || (h < 10.5 ? 'collation' : h < 14.5 ? 'diner' : 'gouter');
  show('scrCreche'); setCTab(C.tab); renderCreche(); maybeTuto('creche', fid);
  await Promise.all([loadCMenus(), loadCEvents()]); renderCreche();
}
async function loadCMenus() {
  const from = addD(C.week, -7), to = addD(C.week, 13);
  const { data, error } = await sb.from('menus').select('day,items').eq('family_id', C.fid).gte('day', ymd(from)).lte('day', ymd(to));
  if (error) { toast('Menu non chargé : ' + frErr(error)); return }
  for (const r of data || []) C.menus[r.day] = r.items || {};
}
async function loadCEvents() {
  const ids = cKids().map(k => k.id); if (!ids.length) { C.evs = []; C.jevs = []; C.trans = {}; C.links = {}; return }
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  // Journée de chaque enfant : repas du menu, puis siestes, changes, température, médicaments ; humeur, mot et liens parents.
  const [ev, tr, ln] = await Promise.all([
    sb.from('events').select('id,baby_id,type,rid,qty,name,kind,t,t_end,c,dose,created_at').in('baby_id', ids).gte('t', d0.toISOString()).lt('t', addD(d0, 1).toISOString()),
    sb.from('transmissions').select('creche_baby,day,mood,note,updated_at,sent_at,arrived_at,left_at').in('creche_baby', ids).eq('day', ymd(d0)),
    sb.from('creche_links').select('creche_baby').in('creche_baby', ids)]);
  if (!ev.error) { const all = ev.data || [], menu = e => String(e.rid || '').startsWith('menu:'); C.evs = all.filter(e => e.type === 'rep' && menu(e)); C.jevs = all.filter(e => !menu(e)) }
  if (!tr.error) C.trans = Object.fromEntries((tr.data || []).map(t => [t.creche_baby, t]));
  if (!ln.error) { C.links = {}; for (const l of ln.data || []) C.links[l.creche_baby] = (C.links[l.creche_baby] || 0) + 1 }
}
function setCTab(t) {
  C.tab = t;
  for (const b of document.querySelectorAll('.ctab [data-ctab]')) { if (b.dataset.ctab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  for (const sct of document.querySelectorAll('#scrCreche [data-cv]')) sct.hidden = sct.dataset.cv !== t;
  $('#scrCreche').scrollTo(0, 0); renderCreche();
}
function renderCreche() {
  const f = cFam(); if (!f) return;
  $('#cName').textContent = f.name || 'Crèche';
  $('#cDate').textContent = fDay(new Date(), { weekday: 'long', day: 'numeric', month: 'long' });
  $('#cBack').hidden = !S.babies.length;
  if (C.tab === 'repas') renderCRepas(); else if (C.tab === 'menu') renderCMenu(); else if (C.tab === 'accueil') renderCAccueil(); else if (C.tab === 'kids') renderCKids(); else renderCSet();
}
// Plat servi à un enfant : le plat de remplacement s'il est allergique à un ingrédient du plat.
function served(kid, dish) {
  const bad = (dish.a || []).filter(a => ((kid.profile || {}).allergens || []).includes(a));
  return { bad, name: bad.length ? (dish.alt || '') : dish.n };
}
function renderCRepas() {
  const today = ymd(new Date()), items = C.menus[today] || {}, kids = cKidsG();
  const [mk, ml, , courses] = CMEALS.find(m => m[0] === C.meal);
  const ck = C.course[mk] && courses.some(c => c[0] === C.course[mk]) ? C.course[mk] : courses[courses.length > 1 ? 1 : 0][0];
  const slot = mk + '.' + ck, dish = items[slot] || {}, cl = courses.find(c => c[0] === ck)[1];
  const done = k => { const p = C.pend[k.id + '|' + slot]; if (p !== undefined) return p; const e = C.evs.find(x => x.baby_id === k.id && x.rid === 'menu:' + today + ':' + slot); return e ? e.qty : null };
  const npend = Object.keys(C.pend).length;
  let h = `<div class="ch2">${esc(ml)} · ${esc(fDay(new Date(), { weekday: 'long', day: 'numeric' }))}</div>
  <div class="cmeals" role="group" aria-label="Repas">${CMEALS.map(([k, l]) => `<button type="button" class="chip" data-cmeal="${k}" aria-pressed="${k === mk}">${l}</button>`).join('')}</div>`;
  h += grpChips();
  if (courses.length > 1) h += `<div class="cseg" role="group" aria-label="Plat">${courses.map(([k, l]) => `<button type="button" data-ccourse="${k}" aria-pressed="${k === ck}">${l}</button>`).join('')}</div>`;
  if (!kids.length) h += `<p class="cnote">Aucun enfant inscrit pour l'instant. Ajoutez-les dans l'onglet « Enfants », avec leurs allergies.</p>`;
  else if (!dish.n) h += `<p class="cnote">Pas de ${esc(cl.toLowerCase())} au menu d'aujourd'hui. Ajoutez-le dans l'onglet « Menu ».</p><button class="btn ghost" data-ctab="menu">Ouvrir le menu</button>`;
  else {
    h += `<p class="cdname"><b>${esc(dish.n)}</b>${alTags(dish.a)}</p><button class="btn ghost" data-call="tout">Tout le monde : tout mangé</button>`;
    h += kids.map(k => {
      const sv = served(k, dish), q = done(k), ka = (k.profile || {}).allergens || [];
      const warn = sv.bad.length ? `<div class="cwarn">${sv.name ? 'Reçoit : ' + esc(sv.name) : '⚠ Contient ' + esc(sv.bad.map(a => (ALN[a] || a).toLowerCase()).join(', ')) + ' : pas de plat de remplacement prévu'}</div>` : '';
      return `<div class="ckid"><div class="ktop">${esc(k.name || 'Enfant')}${alTags(ka)}</div>${warn}<div class="cq" role="group" aria-label="${esc(k.name || 'Enfant')} a mangé">${CQTY.map(([v, l]) => `<button type="button" data-cq="${v}" data-kid="${esc(k.id)}" aria-pressed="${q === v}">${l}</button>`).join('')}</div></div>`;
    }).join('');
  }
  if (npend) h += `<button class="btn csave" id="cSave">Enregistrer · ${npend} repas</button>`;
  $('#cRepas').innerHTML = h; $('#cRepas').dataset.slot = slot;
}
async function saveCRepas() {
  const today = ymd(new Date()), items = C.menus[today] || {}, btn = $('#cSave'); if (btn) btn.disabled = true;
  let n = 0, fail = 0;
  for (const [key, q] of Object.entries(C.pend)) {
    const [bid, slot] = key.split('|'), [mk, ck] = slot.split('.'), kid = S.ckids.find(k => k.id === bid), dish = items[slot]; if (!kid || !dish) continue;
    const meal = CMEALS.find(m => m[0] === mk), cl = meal[3].find(c => c[0] === ck)[1], sv = served(kid, dish);
    const [hh, mm] = meal[2].split(':').map(Number), t = new Date(); t.setHours(hh, mm, 0, 0); if (t > new Date()) t.setTime(Date.now());
    const rid = 'menu:' + today + ':' + slot, ex = C.evs.find(e => e.baby_id === bid && e.rid === rid);
    const name = (meal[3].length > 1 ? cl + ' : ' : '') + (sv.name || 'plat de remplacement');
    const r = q == null ? (ex ? await sb.from('events').delete().eq('id', ex.id) : { error: null })
      : ex ? await sb.from('events').update({ qty: q, name }).eq('id', ex.id)
        : await sb.from('events').insert({ baby_id: bid, type: 'rep', kind: mk, qty: q, name, rid, t: t.toISOString() });
    if (r.error) fail++; else { n++; delete C.pend[key] }
  }
  await loadCEvents(); renderCRepas();
  toast(fail ? 'Enregistrement incomplet : réessayez' : n + (n > 1 ? ' repas enregistrés' : ' repas enregistré'));
}
function renderCMenu() {
  const days = [0, 1, 2, 3, 4].map(i => addD(C.week, i)), last = days[4];
  if (!days.some(d => ymd(d) === C.day)) C.day = ymd(days[0]);
  const items = C.menus[C.day] || {}, dd = new Date(C.day + 'T12:00');
  let h = `<div class="cnav"><button class="arr" data-cweek="-7" aria-label="Semaine précédente">‹</button><div><div class="ch2">Menu de la semaine</div><small>du ${days[0].getDate()}${days[0].getMonth() !== last.getMonth() ? ' ' + fDay(days[0], { month: 'long' }) : ''} au ${fDay(last, { day: 'numeric', month: 'long' })}</small></div><button class="arr" data-cweek="7" aria-label="Semaine suivante">›</button></div>
  <div class="cdays" role="group" aria-label="Jour">${days.map(d => `<button type="button" data-cday="${ymd(d)}" aria-pressed="${ymd(d) === C.day}"${Object.values(C.menus[ymd(d)] || {}).some(x => x && x.n) ? ' class="has"' : ''}>${esc(fDay(d, { weekday: 'short' }).replace('.', ''))}<small>${d.getDate()}</small></button>`).join('')}</div>`;
  if (wideC()) { $('#cMenu').innerHTML = h.replace(/<div class="cdays"[\s\S]*$/, '') + cWeekTable(days); return }
  h += CMEALS.map(([mk, ml, tm, courses]) => `<div class="cmeal"><h3>${ml} <span>${tm.replace(':', ' h ').replace(/^0/, '')}</span></h3>${courses.map(([ck, cl]) => {
    const x = items[mk + '.' + ck] || {};
    return `<div class="cdish"><b>${courses.length > 1 ? cl : ''}</b><span${x.n ? '' : ' class="none"'}>${x.n ? esc(x.n) + alTags(x.a) : '—'}</span>${x.n && (x.a || []).length ? `<span class="alt">${x.alt ? 'Si allergie : ' + esc(x.alt) : 'Pas de remplacement prévu'}</span>` : ''}</div>`;
  }).join('')}</div>`).join('');
  h += `<div class="split"><button class="btn ghost" data-ccopy>Copier la semaine passée</button><button class="btn" data-cedit>Modifier le ${esc(fDay(dd, { weekday: 'long' }))}</button></div>
  <p class="cnote">Un seul menu pour toute la crèche. Pour chaque plat, cochez les allergènes et indiquez le plat de remplacement : les enfants allergiques le reçoivent automatiquement à l'écran « Repas ».</p>`;
  $('#cMenu').innerHTML = h;
}
// Sur ordinateur : toute la semaine en tableau, un jour par colonne ; un clic sur un jour ou un plat ouvre la modification de ce jour.
const wideC = () => matchMedia('(min-width:1000px)').matches;
matchMedia('(min-width:1000px)').addEventListener('change', () => { if (C.tab === 'menu' && !$('#cMenu').hidden) renderCMenu() });
function cWeekTable(days) {
  const today = ymd(new Date());
  let h = `<div class="cweek" role="table" aria-label="Menu de la semaine"><div class="cwh" role="row"><span role="columnheader"></span>${days.map(d => `<button type="button" role="columnheader" data-cwedit="${ymd(d)}" class="${ymd(d) === today ? 'today' : ''}" aria-label="Modifier le ${esc(fDay(d, { weekday: 'long', day: 'numeric' }))}"><b>${esc(fDay(d, { weekday: 'long' }))}</b><small>${d.getDate()} · modifier</small></button>`).join('')}</div>`;
  for (const [mk, ml, tm, courses] of CMEALS) {
    h += `<div class="cwm" role="row"><b role="rowheader">${ml}</b><span>${tm.replace(':', ' h ').replace(/^0/, '')}</span></div>`;
    for (const [ck, cl] of courses) h += `<div class="cwr" role="row"><span class="cwl" role="rowheader">${courses.length > 1 ? cl : ''}</span>${days.map(d => {
      const x = (C.menus[ymd(d)] || {})[mk + '.' + ck] || {};
      return `<button type="button" role="cell" data-cwedit="${ymd(d)}" class="${ymd(d) === today ? 'today' : ''}${x.n ? '' : ' none'}">${x.n ? `<span class="cwn">${esc(x.n)}</span>${(x.a || []).length ? `<span class="cwt">${alTags(x.a)}</span>` : ''}${(x.a || []).length ? `<small>${x.alt ? 'Si allergie : ' + esc(x.alt) : 'Pas de remplacement'}</small>` : ''}` : '—'}</button>`;
    }).join('')}</div>`;
  }
  return h + `</div><div class="row" style="margin:0"><button class="btn ghost" data-ccopy>Copier la semaine passée</button></div>
  <p class="cnote">Cliquez sur un jour ou sur un plat pour modifier ce jour. Pour chaque plat, cochez les allergènes et indiquez le plat de remplacement : les enfants allergiques le reçoivent automatiquement à l'écran « Repas », et les parents reliés le voient dans leur app.</p>`;
}
function openCMenuEdit() {
  const items = C.menus[C.day] || {}, dd = new Date(C.day + 'T12:00');
  const slots = CMEALS.flatMap(([mk, ml, , courses]) => courses.map(([ck, cl]) => [mk + '.' + ck, courses.length > 1 ? ml + ' · ' + cl : ml]));
  sheet.innerHTML = `<h2>Menu du ${esc(fDay(dd, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>${slots.map(([k, l]) => {
    const x = items[k] || {}, a = x.a || [];
    return `<div class="mslot" data-slot="${k}"><b>${esc(l)}</b><input name="n:${k}" maxlength="80" autocomplete="off" value="${esc(x.n || '')}" placeholder="Rien de prévu"><details${a.length ? ' open' : ''}><summary>Allergènes et remplacement${a.length ? ' · ' + esc(a.map(v => ALN[v] || v).join(', ')) : ''}</summary><div class="alchips">${ALLERG.map(([v, t]) => `<button type="button" class="chip" data-al="${v}" aria-pressed="${a.includes(v)}">${t}</button>`).join('')}</div><input name="alt:${k}" maxlength="80" autocomplete="off" value="${esc(x.alt || '')}" placeholder="Plat de remplacement si allergie" style="margin-top:6px"></details></div>`;
  }).join('')}<div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.oninput = null;
  sheet.onclick = e => { const c = e.target.closest('[data-al]'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true') };
  sheet.dataset.kind = 'cmenu';
  sheet.get = () => {
    const f = new FormData(sheet), out = {};
    for (const [k] of slots) {
      const n = String(f.get('n:' + k) || '').trim(); if (!n) continue;
      const a = [...sheet.querySelectorAll(`[data-slot="${k}"] [data-al][aria-pressed=true]`)].map(b => b.dataset.al);
      out[k] = { n, a, alt: String(f.get('alt:' + k) || '').trim() };
    }
    return { day: C.day, items: out };
  };
  showDlg();
}
async function saveCMenu(day, items) {
  const had = day in C.menus;
  const r = had ? await sb.from('menus').update({ items, updated_at: new Date().toISOString() }).eq('family_id', C.fid).eq('day', day)
    : await sb.from('menus').insert({ family_id: C.fid, day, items });
  if (r.error) return toast('Menu non enregistré : ' + frErr(r.error));
  C.menus[day] = items; renderCreche(); toast('Menu enregistré');
}
async function copyCWeek() {
  const days = [0, 1, 2, 3, 4].map(i => ymd(addD(C.week, i))), prev = [0, 1, 2, 3, 4].map(i => ymd(addD(C.week, i - 7)));
  if (!prev.some(d => C.menus[d] && Object.keys(C.menus[d]).length)) return toast('La semaine passée n\'a pas de menu');
  for (let i = 0; i < 5; i++) if (C.menus[prev[i]] && Object.keys(C.menus[prev[i]]).length) await saveCMenu(days[i], JSON.parse(JSON.stringify(C.menus[prev[i]])));
  toast('Menu de la semaine passée recopié');
}
function renderCKids() {
  const kids = cKids();
  $('#cKids').innerHTML = `<div class="ch2">Enfants inscrits</div><div class="cklist" style="display:grid;gap:8px">${kids.map(k => `<div class="ckid"><span class="av">${esc((k.name || '?')[0].toUpperCase())}</span><div><b>${esc(k.name || 'Enfant')}${alTags((k.profile || {}).allergens)}</b><small>${esc(ageText(k.profile || {}) || 'Date de naissance non renseignée')}${(k.profile || {}).group ? ' · ' + esc(k.profile.group) : ''}</small></div><button class="btn ghost sm" data-ckid="${esc(k.id)}">Modifier</button></div>`).join('') || '<p class="cnote">Aucun enfant pour l\'instant.</p>'}</div>
  <button class="btn" data-ckid="">+ Ajouter un enfant</button>
  <p class="cnote">Indiquez les allergies de chaque enfant : l'écran « Repas » montre alors le plat de remplacement prévu dans le menu.</p>`;
}
function openCKid(id) {
  const k = S.ckids.find(x => x.id === id), p = (k && k.profile) || {}, a = p.allergens || [];
  sheet.innerHTML = `<h2>${k ? esc(k.name || 'Enfant') : 'Ajouter un enfant'}</h2>
  <div class="split"><label class="f">Prénom<input name="kname" required maxlength="50" autocomplete="off" value="${esc((k && k.name) || '')}"></label><label class="f">Date de naissance<input type="date" name="kbirth" value="${esc(p.birthDate || '')}"></label></div>
  <label class="f" style="margin-bottom:4px">Allergies</label><div class="alchips">${ALLERG.map(([v, t]) => `<button type="button" class="chip" data-al="${v}" aria-pressed="${a.includes(v)}">${t}</button>`).join('')}</div>
  <label class="f" style="margin-bottom:4px">Groupe <small style="font-weight:600;opacity:.7">(facultatif)</small></label>
  <div class="alchips">${cGroups().map(g => `<button type="button" class="chip" data-kgrp="${esc(g)}" aria-pressed="${p.group === g}">${esc(g)}</button>`).join('')}<input name="kgnew" maxlength="30" autocomplete="off" placeholder="${cGroups().length ? 'ou nouveau groupe' : 'Ex. Bébés, Moyens'}" aria-label="Nouveau groupe" class="kgnew"></div>
  <label class="f" style="margin-bottom:4px">Jours de présence</label>
  <div class="alchips">${WDS.map(([d, l]) => `<button type="button" class="chip" data-kwd="${d}" aria-pressed="${(p.days || []).includes(d)}">${l}</button>`).join('')}</div>
  <p class="note" style="margin:-4px 0 0">Aucun jour choisi : attendu·e tous les jours.</p>
  ${k ? `<div class="jblk"><b>Code parents</b><p class="note" style="margin:0">À donner aux parents de ${esc(k.name || 'cet enfant')} seulement : ils le saisissent dans leur app (fiche de leur enfant › Crèche) pour recevoir la journée. Ils ne voient que leur enfant.</p><div id="pcode"><p class="note" style="margin:0">Chargement…</p></div></div>` : ''}
  <div class="foot">${k ? '<button class="btn ghost quit" value="del" formnovalidate>Retirer</button>' : ''}<button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Enregistrer</button></div>`;
  sheet.oninput = e => { if (e.target.name === 'kgnew' && e.target.value.trim()) sheet.querySelectorAll('[data-kgrp]').forEach(b => b.setAttribute('aria-pressed', 'false')) };
  sheet.onclick = async e => {
    const c = e.target.closest('[data-al], [data-kwd]'); if (c) { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); return }
    const g = e.target.closest('[data-kgrp]'); if (g) { const on = g.getAttribute('aria-pressed') !== 'true'; sheet.querySelectorAll('[data-kgrp]').forEach(b => b.setAttribute('aria-pressed', String(on && b === g))); if (on) sheet.querySelector('[name=kgnew]').value = ''; return }
    if (k) await pcodeClick(e, k.id);
  };
  sheet.dataset.kind = 'ckid';
  sheet.get = () => { const f = new FormData(sheet); return { id, name: String(f.get('kname') || '').trim(), birth: String(f.get('kbirth') || ''), allergens: [...sheet.querySelectorAll('[data-al][aria-pressed=true]')].map(b => b.dataset.al), group: String(f.get('kgnew') || '').trim() || (sheet.querySelector('[data-kgrp][aria-pressed=true]') || { dataset: {} }).dataset.kgrp || null, days: [...sheet.querySelectorAll('[data-kwd][aria-pressed=true]')].map(b => +b.dataset.kwd) } };
  showDlg(); if (k) loadPCode(k.id);
}
async function saveCKid({ id, name, birth, allergens, group, days }, del) {
  const k = S.ckids.find(x => x.id === id);
  if (del) {
    if (!k) return;
    const { error } = await sb.from('babies').delete().eq('id', id);
    if (error) return toast('Impossible de retirer : ' + frErr(error));
    S.ckids = S.ckids.filter(x => x.id !== id); renderCreche(); renderFams(); return toast((k.name || 'L\'enfant') + ' ne fait plus partie de la crèche');
  }
  if (!name) return;
  const profile = { ...((k && k.profile) || {}), allergens }; if (birth) profile.birthDate = birth; else delete profile.birthDate;
  if (group) profile.group = group.slice(0, 30); else delete profile.group;
  if (days && days.length) profile.days = days; else delete profile.days;
  const r = k ? await sb.from('babies').update({ name, profile }).eq('id', id).select().single()
    : await sb.from('babies').insert({ name, profile, family_id: C.fid, settings: { interval: 0, reminders: [], stage: 'grand' }, sort: cKids().length }).select().single();
  if (r.error) return toast('Non enregistré : ' + frErr(r.error));
  if (k) Object.assign(k, { name, profile }); else S.ckids.push(r.data);
  renderCreche(); renderFams(); toast(k ? 'Enregistré' : name + ' est inscrit·e');
}
function renderCSet() {
  const f = cFam(), me = S.user && S.user.id, mem = (S.allMembers || []).filter(m => m.family_id === C.fid);
  $('#cSet').innerHTML = `<div class="ch2">${esc(f.name || 'Crèche')}</div>
  <div class="row" style="margin:0"><button class="btn ghost" data-famname="${f.id}">Renommer</button></div>
  <h3 class="h3" style="margin-bottom:0">Code du personnel</h3>
  <p class="note" style="margin:0">À donner seulement au personnel de la crèche : avec ce code, on voit tous les enfants inscrits. Les parents ne doivent pas l'utiliser.</p>
  <div class="row" style="margin:0"><span class="code">${esc(f.code || '—')}</span><button class="btn ghost" data-ccopycode>Copier</button><button class="btn ghost" data-cnewcode>Changer</button></div>
  <h3 class="h3" style="margin-bottom:0">Personnel</h3>
  <ul class="mems">${mem.map(m => `<li><span class="ini">${esc(m.initial || '?')}</span><div><b>${esc(m.initial || 'Sans initiale')}${m.user_id === me ? ' <small>(vous)</small>' : ''}</b><small>a rejoint le ${esc(shortD(m.joined_at))}</small></div></li>`).join('')}</ul>
  <div class="split" style="margin:0"><button class="btn ghost" data-joinfam>+ Rejoindre une famille</button><button class="btn ghost" data-newfam>+ Créer une famille</button></div>
  <p class="cnote">Version d'essai : le menu de la semaine et les repas enfant par enfant. Les transmissions vers les parents viendront ensuite.</p>
  <div class="row" style="margin:0">${S.babies.length ? '<button class="btn ghost" data-cback>Retour à mes enfants</button>' : ''}<button class="btn ghost" data-tuto-open="creche">Revoir le tutoriel</button>${S.admin ? '<button class="btn ghost" data-admin-open>Administration</button>' : ''}<button class="btn ghost quit" data-leavefam="${f.id}">Quitter l'espace crèche</button><button class="btn ghost" data-logout>Se déconnecter</button></div>`;
}
/* ---------- crèche : journée et transmissions aux parents ---------- */
// Le personnel note sieste, changes, température, médicaments, humeur et un mot ; à l'envoi, la journée est copiée
// dans le journal de l'enfant chez ses parents (s'ils l'ont relié avec le code parents).
const MOOD = [['joyeux', '😊', 'Bonne humeur'], ['calme', '😌', 'Calme'], ['fatigue', '😴', 'Fatigue'], ['grognon', '😣', 'Grognon']];
const moodTxt = m => { const x = MOOD.find(z => z[0] === m); return x ? x[1] + ' ' + x[2] : '' };
const QTYW = { tout: 'tout mangé', bien: 'bien mangé', peu: 'un peu', rien: 'rien mangé' };
// « Dîner (plat) : purée » à partir du repas noté (nom « Plat : purée »).
const mealTxt = e => { const m = String(e.name || '').match(/^([^:]{2,12}) : (.+)$/); return (MEAL[e.kind] || 'Repas') + (m ? ' (' + m[1].toLowerCase() + ') : ' + m[2] : e.name ? ' : ' + e.name : '') };
const kidEv = id => (C.jevs || []).filter(e => e.baby_id === id).sort((a, b) => String(a.t).localeCompare(String(b.t)));
const kidMeals = id => C.evs.filter(e => e.baby_id === id).sort((a, b) => String(a.rid).localeCompare(String(b.rid)));
function kidState(k) {
  const ev = kidEv(k.id), meals = kidMeals(k.id), tr = C.trans[k.id] || {}, nl = C.links[k.id] || 0;
  const has = ev.length || meals.length || tr.mood || tr.note || tr.arrived_at || tr.left_at;
  const last = Math.max(0, ...[tr.updated_at, ...ev.map(e => e.created_at), ...meals.map(e => e.created_at)].filter(Boolean).map(Date.parse));
  const st = !nl ? ['none', 'Parents non reliés'] : tr.sent_at && !(last > Date.parse(tr.sent_at) + 1000) ? ['ok', 'Envoyé ' + hm(tr.sent_at)]
    : tr.sent_at ? ['todo', 'Modifié · à renvoyer'] : has ? ['todo', 'À envoyer'] : ['idle', 'Rien noté'];
  return { ev, meals, tr, nl, has, st };
}
function kidChips(s) {
  const c = [], by = t => s.ev.filter(e => e.type === t);
  for (const e of by('slp')) c.push(e.t_end ? 'Sieste ' + hm(e.t) + '–' + hm(e.t_end) : 'Sieste en cours');
  if (by('cou').length) c.push(plural(by('cou').length, 'change'));
  if (by('tmp').length) c.push('🌡 ' + fmtT(Math.max(...by('tmp').map(e => +e.c))));
  for (const e of by('med')) c.push('💊 ' + (e.name || 'Médicament'));
  if (s.tr.mood) c.push(moodTxt(s.tr.mood));
  if (s.tr.note) c.push('Mot ✓');
  return c;
}
// Accueil du groupe : présence, sieste, gestes groupés et envoi de fin de journée (remplace l'ancien onglet Journée).
const WD = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const WDS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Jeu'], [5, 'Ven']];
const cGroups = () => [...new Set(cKids().map(k => (k.profile || {}).group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
const cKidsG = () => { const g = C.grp; return g && cGroups().includes(g) ? cKids().filter(k => (k.profile || {}).group === g) : cKids() };
const expectedToday = k => { const d = (k.profile || {}).days; return !d || !d.length || d.includes(new Date().getDay()) };
function presence(k, s) {
  const tr = s.tr, slp = s.ev.find(e => e.type === 'slp' && !e.t_end), fever = s.ev.some(e => e.type === 'tmp' && +e.c >= 38);
  const arr = tr.arrived_at ? 'Arrivée ' + hm(tr.arrived_at) : 'Arrivée non notée';
  if (tr.left_at) return { o: 1, dot: '', slp: false, fever, line: arr + ' · départ ' + hm(tr.left_at) };
  if (tr.arrived_at || s.ev.length || s.meals.length) return { o: 0, dot: fever ? 'warn' : slp ? 'slp' : 'here', slp: !!slp, fever, line: arr + (slp ? ' · sieste depuis ' + hm(slp.t) : '') + (fever ? ' · fièvre' : '') };
  if (!expectedToday(k)) return { o: 3, dot: '', off: 1, line: 'Pas de présence prévue le ' + WD[new Date().getDay()] };
  return { o: 2, dot: '', off: 1, line: 'Pas encore là' };
}
const grpChips = () => { const gs = cGroups(); if (!gs.length) return ''; const n = g => cKids().filter(k => !g || (k.profile || {}).group === g).length, cur = gs.includes(C.grp) ? C.grp : '';
  return `<div class="cgrp" role="group" aria-label="Groupe">${['', ...gs].map(g => `<button type="button" class="chip" data-cgrp="${esc(g)}" aria-pressed="${g === cur}">${esc(g || 'Tous')} · ${n(g)}</button>`).join('')}</div>` };
function renderCAccueil() {
  const kids = cKidsG().map(k => { const s = kidState(k); return { k, s, p: presence(k, s) } }).sort((a, b) => a.p.o - b.p.o || (a.k.name || '').localeCompare(b.k.name || '', 'fr'));
  const ready = cKids().filter(k => { const s = kidState(k); return s.nl && s.has && s.st[0] === 'todo' });
  const here = kids.filter(x => x.p.o === 0);
  C.sel = new Set([...(C.sel || [])].filter(id => kids.some(x => x.k.id === id)));
  let h = grpChips();
  if (!cKids().length) h += `<p class="cnote">Aucun enfant inscrit pour l'instant. Ajoutez-les dans l'onglet « Enfants », avec leurs allergies, leur groupe et leurs jours de présence.</p>`;
  else {
    h += `<div class="csum"><div><b>${here.length}</b><small>présent${here.length > 1 ? 's' : ''}</small></div><div><b>${here.filter(x => x.p.slp).length}</b><small>dor${here.filter(x => x.p.slp).length > 1 ? 'ment' : 't'}</small></div><div><b>${kids.filter(x => x.p.fever).length}</b><small>à surveiller</small></div></div>`;
    h += kids.map(({ k, s, p }) => {
      const plat = s.meals.find(e => /diner\.plat$/.test(e.rid)) || s.meals.find(e => e.kind === 'diner');
      const chips = [...(plat ? ['Dîner : ' + (QTYW[plat.qty] || 'noté')] : []), ...kidChips(s).filter(c => !/^Sieste en cours/.test(c))];
      const on = C.sel.has(k.id), st = s.nl && s.st[0] !== 'idle' ? `<span class="jst ${s.st[0]}">${esc(s.st[1])}</span>` : '';
      return `<button type="button" class="jkid${p.off ? ' off' : ''}${on ? ' on' : ''}" data-jkid="${esc(k.id)}" aria-pressed="${C.selMode ? on : 'false'}"><span class="jt">${C.selMode ? `<span class="sel">${on ? '✓' : ''}</span>` : ''}<span class="av ${p.dot}">${esc((k.name || '?')[0].toUpperCase())}</span><span class="jn"><b>${esc(k.name || 'Enfant')}${alTags((k.profile || {}).allergens)}</b><small>${esc(p.line)}</small></span>${st}</span>${chips.length ? `<span class="jchips">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</span>` : ''}</button>`;
    }).join('');
    h += C.selMode ? '' : `<button class="btn ghost" data-gsel>Sélectionner plusieurs enfants</button>`;
    if (!C.selMode && ready.length) h += `<button class="btn" data-jsendall>Fin de journée : envoyer ${ready.length > 1 ? 'les ' + ready.length + ' transmissions' : 'la transmission'}</button>`;
    else if (!C.selMode && cKids().every(k => !C.links[k.id])) h += `<p class="cnote">Pour envoyer la journée aux parents, donnez-leur le code parents de leur enfant (onglet « Enfants », touchez l'enfant).</p>`;
  }
  if (C.selMode) {
    const sel = kids.filter(x => C.sel.has(x.k.id)), allSleep = sel.length && sel.every(x => x.p.slp), n = sel.length;
    h += `<div class="gbar"><div class="gt"><span>${n ? plural(n, 'enfant') + ' sélectionné' + (n > 1 ? 's' : '') : 'Touchez les enfants'}</span><button type="button" data-gall>${n ? 'Tout désélectionner' : 'Tous les présents'}</button><button type="button" data-gquit>Terminer</button></div>
     ${C.couPick ? `<div class="gb"><button type="button" data-gcou="pipi" style="background:var(--pot)">Pipi</button><button type="button" data-gcou="caca" style="background:var(--pot)">Selles</button><button type="button" data-gcou="both" style="background:var(--pot)">Les deux</button><button type="button" data-gcou="" style="background:var(--card)">Annuler</button></div>`
      : `<div class="gb"><button type="button" data-gact="arr" style="background:var(--sage)"${n ? '' : ' disabled'}><svg><use href="#i-home"/></svg>Arrivée</button><button type="button" data-gact="slp" style="background:var(--slp)"${n ? '' : ' disabled'}><svg><use href="#i-slp"/></svg>${allSleep ? 'Réveil' : 'Sieste'}</button><button type="button" data-gact="cou" style="background:var(--pot)"${n ? '' : ' disabled'}><svg><use href="#i-cou"/></svg>Change</button><button type="button" data-gact="dep" style="background:var(--coral)"${n ? '' : ' disabled'}><svg><use href="#i-home"/></svg>Départ</button></div>`}</div>`;
  }
  $('#cAccueil').innerHTML = h;
}
// Gestes groupés : le même geste noté pour tous les enfants sélectionnés.
async function groupAct(a, kind) {
  const ids = [...C.sel], now = new Date().toISOString(); let n = 0, fail = 0;
  for (const id of ids) {
    const k = S.ckids.find(x => x.id === id); if (!k) continue;
    const s = kidState(k), slp = s.ev.find(e => e.type === 'slp' && !e.t_end), tr = s.tr;
    let r = null;
    if (a === 'arr') { if (tr.arrived_at && !tr.left_at) continue; r = (await touchT(id, { arrived_at: now, left_at: null })) ? {} : { error: 1 } }
    else if (a === 'dep') { if (tr.left_at) continue; if (slp) await sb.from('events').update({ t_end: now }).eq('id', slp.id); r = (await touchT(id, { left_at: now })) ? {} : { error: 1 } }
    else if (a === 'wake') { if (!slp) continue; r = await sb.from('events').update({ t_end: now }).eq('id', slp.id) }
    else if (a === 'slp') { if (slp) continue; r = await sb.from('events').insert({ baby_id: id, type: 'slp', kind: 'sieste', t: now }) }
    else if (a === 'cou') r = await sb.from('events').insert({ baby_id: id, type: 'cou', kind, t: now });
    if (!r) continue; if (r.error) fail++; else { n++; if (a !== 'arr' && a !== 'dep') await touchT(id) }
  }
  C.sel = new Set(); C.selMode = false; C.couPick = false;
  await loadCEvents(); renderCreche();
  const W = { arr: 'Arrivée notée', dep: 'Départ noté', wake: 'Réveil noté', slp: 'Sieste notée', cou: 'Change noté' };
  toast(fail ? 'Enregistrement incomplet : réessayez' : n ? W[a] + ' pour ' + plural(n, 'enfant') : 'Rien à noter pour ces enfants');
}
async function accClick(e) {
  if ($('#scrCreche').hidden || dlg.open) return false;
  const g = e.target.closest('[data-cgrp]'); if (g) { C.grp = g.dataset.cgrp; renderCreche(); return true }
  if (e.target.closest('[data-gsel]')) { C.selMode = true; C.sel = new Set(); renderCAccueil(); return true }
  if (e.target.closest('[data-gquit]')) { C.selMode = false; C.couPick = false; C.sel = new Set(); renderCAccueil(); return true }
  if (e.target.closest('[data-gall]')) { C.sel = C.sel.size ? new Set() : new Set(cKidsG().filter(k => presence(k, kidState(k)).o === 0).map(k => k.id)); renderCAccueil(); return true }
  const ga = e.target.closest('[data-gact]'); if (ga) {
    const a = ga.dataset.gact;
    if (a === 'cou') { C.couPick = true; renderCAccueil(); return true }
    const sel = [...C.sel].map(id => S.ckids.find(k => k.id === id)).filter(Boolean);
    groupAct(a === 'slp' && sel.length && sel.every(k => presence(k, kidState(k)).slp) ? 'wake' : a); return true;
  }
  const gc = e.target.closest('[data-gcou]'); if (gc) { if (gc.dataset.gcou) groupAct('cou', gc.dataset.gcou); else { C.couPick = false; renderCAccueil() } return true }
  const jk = e.target.closest('[data-jkid]'); if (jk && C.selMode) { const id = jk.dataset.jkid; if (C.sel.has(id)) C.sel.delete(id); else C.sel.add(id); renderCAccueil(); return true }
  return false;
}
const CD = { id: null, mood: null, note: '' };
const atToday = v => { const [h, m] = String(v || '').split(':').map(Number); const d = new Date(); if (Number.isNaN(h)) return d; d.setHours(h, m || 0, 0, 0); return d };
const nowHM = () => hm(Date.now());
function openCDay(id) {
  const k = S.ckids.find(x => x.id === id); if (!k) return;
  if (CD.id !== id || !dlg.open) { const tr = C.trans[id] || {}; CD.id = id; CD.mood = tr.mood || null; CD.note = tr.note || '' }
  const s = kidState(k), by = t => s.ev.filter(e => e.type === t);
  const item = (e, txt) => `<span class="jit">${esc(txt)}<button type="button" data-jdel="${esc(e.id)}" aria-label="Supprimer">×</button></span>`;
  const slp = by('slp'), cur = slp.find(e => !e.t_end);
  const tr = s.tr, pres = (f, lbl, inp, btn) => tr[f] ? `<span class="jit">${lbl} ${hm(tr[f])}<button type="button" data-jpres="${f}" aria-label="Effacer">×</button></span>` : `<span class="jtimes"><input type="time" name="${inp}" value="${nowHM()}" aria-label="${lbl}"><button type="button" class="btn ghost" data-${btn}>${lbl}</button></span>`;
  sheet.innerHTML = `<h2>${esc(k.name || 'Enfant')} · aujourd'hui</h2>
  <div class="jblk"><b>Présence</b><div class="jadd">${pres('arrived_at', 'Arrivée', 'pa', 'jarr')}${pres('left_at', 'Départ', 'pd', 'jdep')}</div></div>
  <div class="jblk"><b>Peuvent venir chercher</b><div id="cdPick">${cPickHtml(id, s.nl)}</div></div>
  <div class="jblk"><b>Repas <small>(écran « Repas »)</small></b>${s.meals.length ? s.meals.map(e => `<div class="jrow"><span>${esc(mealTxt(e))}</span><small>${esc(QTYW[e.qty] || '')}</small></div>`).join('') : '<p class="note" style="margin:0">Pas encore notés.</p>'}</div>
  <div class="jblk"><b>Sieste</b><div class="jits">${slp.map(e => item(e, e.t_end ? hm(e.t) + ' → ' + hm(e.t_end) : 'depuis ' + hm(e.t))).join('')}</div>
   <div class="jadd">${cur ? `<button type="button" class="btn" data-jwake="${esc(cur.id)}">Réveil maintenant</button>` : `<button type="button" class="btn ghost" data-jslp>S'endort maintenant</button>`}
    <span class="jtimes"><input type="time" name="s0" aria-label="Début"> → <input type="time" name="s1" aria-label="Fin"><button type="button" class="btn ghost" data-jslpadd>Ajouter</button></span></div></div>
  <div class="jblk"><b>Changes</b><div class="jits">${by('cou').map(e => item(e, hm(e.t) + ' ' + ({ pipi: 'pipi', caca: 'selles', both: 'pipi + selles' }[e.kind] || 'change'))).join('')}</div>
   <div class="jadd"><input type="time" name="ct" value="${nowHM()}" aria-label="Heure du change"><button type="button" class="btn ghost" data-jcou="pipi">Pipi</button><button type="button" class="btn ghost" data-jcou="caca">Selles</button><button type="button" class="btn ghost" data-jcou="both">Les deux</button></div></div>
  <div class="jblk"><b>Température</b><div class="jits">${by('tmp').map(e => item(e, hm(e.t) + ' · ' + fmtT(e.c))).join('')}</div>
   <div class="jadd"><input name="tc" inputmode="decimal" placeholder="37,5" aria-label="Température en degrés" style="width:80px"> °C <input type="time" name="tt" value="${nowHM()}" aria-label="Heure"><button type="button" class="btn ghost" data-jtmp>Ajouter</button></div></div>
  <div class="jblk"><b>Médicaments</b><div class="jits">${by('med').map(e => item(e, hm(e.t) + ' · ' + (e.name || 'Médicament') + (e.dose ? ' (' + e.dose + ')' : ''))).join('')}</div>
   <div class="jadd"><input name="mn" placeholder="Nom (ex. Paracétamol)" maxlength="100" aria-label="Médicament" style="flex:1 1 150px"><input name="md" placeholder="Dose" maxlength="60" aria-label="Dose" style="width:90px"><input type="time" name="mt" value="${nowHM()}" aria-label="Heure"><button type="button" class="btn ghost" data-jmed>Ajouter</button></div>
   <p class="note" style="margin:0">Uniquement avec l'accord écrit des parents ou sur prescription.</p></div>
  <div class="jblk"><b>Humeur</b><div class="jmood">${MOOD.map(([v, i, l]) => `<button type="button" class="chip" data-jmood="${v}" aria-pressed="${CD.mood === v}">${i} ${l}</button>`).join('')}</div></div>
  <div class="jblk"><b>Un mot pour les parents</b><textarea name="jnote" maxlength="500" placeholder="Ex. A adoré la peinture ce matin. Il reste 2 langes.">${esc(CD.note)}</textarea></div>
  ${s.nl ? '' : '<p class="cnote">Les parents ne sont pas encore reliés : donnez-leur le code parents (onglet « Enfants »). Vous pouvez déjà tout noter.</p>'}
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Fermer</button><button class="btn" value="send"${s.nl ? '' : ' disabled'}>${s.tr.sent_at ? 'Renvoyer aux parents' : 'Envoyer aux parents'}</button></div>`;
  sheet.dataset.kind = 'cday'; sheet.get = () => ({ id, mood: CD.mood, note: CD.note });
  sheet.oninput = e => { if (e.target.name === 'jnote') CD.note = e.target.value };
  sheet.onclick = cdayClick;
  showDlg();
}
// Liste des personnes autorisées, notée par les parents reliés (chargée à l'ouverture de la fiche du jour).
C.pick = {};
function cPickHtml(id, linked) {
  if (!linked) return '<p class="note" style="margin:0">Parents pas encore reliés : leur liste apparaîtra ici.</p>';
  if (C.pick[id] === undefined) { C.pick[id] = null; sb.rpc('creche_pickups', { p_baby: id }).then(({ data, error }) => { C.pick[id] = error ? false : (data || []).flatMap(x => x.pickup || []); const el = $('#cdPick'); if (el && CD.id === id && dlg.open) el.innerHTML = cPickHtml(id, true) }, () => { C.pick[id] = false }) }
  const L = C.pick[id];
  if (L === null) return '<p class="note" style="margin:0">Chargement…</p>';
  if (L === false) return '<p class="note" style="margin:0">Liste indisponible pour le moment.</p>';
  if (!L.length) return '<p class="note" style="margin:0">Les parents n\'ont encore indiqué personne (Fiche de l\'enfant dans leur app).</p>';
  return L.map(x => `<div class="jrow"><span><b>${esc(x.name)}</b>${x.rel ? ' · ' + esc(x.rel) : ''}</span>${x.phone ? `<a href="${esc(telHref(x.phone))}">${esc(x.phone)}</a>` : ''}</div>`).join('');
}
async function cdayAct(p, ok) {
  const r = await p; if (r.error) { toast('Non enregistré : ' + frErr(r.error)); return }
  await touchT(CD.id); await loadCEvents(); renderCreche(); if (dlg.open && sheet.dataset.kind === 'cday') openCDay(CD.id); if (ok) toast(ok);
}
// Garde l'humeur et le mot ; met à jour la date de modification (pour savoir s'il faut renvoyer).
async function touchT(id, extra) {
  const tr = C.trans[id] || {}, row = { creche_baby: id, day: ymd(new Date()), mood: tr.mood ?? null, note: tr.note ?? null, updated_at: new Date().toISOString(), ...(extra || {}) };
  const { error } = await sb.from('transmissions').upsert(row, { onConflict: 'creche_baby,day' });
  if (!error) C.trans[id] = { ...tr, ...row };
  return !error;
}
async function cdayClick(e) {
  const f = n => (sheet.querySelector(`[name=${n}]`) || {}).value || '';
  const id = CD.id, ins = row => sb.from('events').insert({ baby_id: id, ...row });
  const d = e.target.closest('[data-jdel]'); if (d) return cdayAct(sb.from('events').delete().eq('id', d.dataset.jdel), 'Supprimé');
  const pr = e.target.closest('[data-jpres]'); if (pr) { await touchT(id, { [pr.dataset.jpres]: null }); return cdayAct(Promise.resolve({})) }
  if (e.target.closest('[data-jarr], [data-jdep]')) {
    const dep = !!e.target.closest('[data-jdep]'), t = atToday(f(dep ? 'pd' : 'pa')), tr = C.trans[id] || {};
    if (dep && tr.arrived_at && t < new Date(tr.arrived_at)) return toast('Le départ doit être après l\'arrivée');
    if (!dep && tr.left_at && t > new Date(tr.left_at)) return toast('L\'arrivée doit être avant le départ');
    if (!(await touchT(id, { [dep ? 'left_at' : 'arrived_at']: t.toISOString() }))) return toast('Non enregistré');
    return cdayAct(Promise.resolve({}));
  }
  if (e.target.closest('[data-jslp]')) return cdayAct(ins({ type: 'slp', kind: 'sieste', t: new Date().toISOString() }));
  const w = e.target.closest('[data-jwake]'); if (w) return cdayAct(sb.from('events').update({ t_end: new Date().toISOString() }).eq('id', w.dataset.jwake));
  if (e.target.closest('[data-jslpadd]')) {
    if (!f('s0') || !f('s1')) return toast('Indiquez le début et la fin de la sieste');
    const a = atToday(f('s0')), b = atToday(f('s1')); if (b <= a) return toast('La fin doit être après le début');
    return cdayAct(ins({ type: 'slp', kind: 'sieste', t: a.toISOString(), t_end: b.toISOString() }));
  }
  const c = e.target.closest('[data-jcou]'); if (c) return cdayAct(ins({ type: 'cou', kind: c.dataset.jcou, t: atToday(f('ct')).toISOString() }));
  if (e.target.closest('[data-jtmp]')) {
    const v = parseFloat(f('tc').replace(',', '.')); if (!(v >= 34 && v <= 43)) return toast('Température entre 34 et 43 °C');
    return cdayAct(ins({ type: 'tmp', c: v, t: atToday(f('tt')).toISOString() }));
  }
  if (e.target.closest('[data-jmed]')) {
    const n = f('mn').trim(); if (!n) return toast('Indiquez le nom du médicament');
    return cdayAct(ins({ type: 'med', name: n, dose: f('md').trim() || null, t: atToday(f('mt')).toISOString() }));
  }
  const m = e.target.closest('[data-jmood]'); if (m) {
    CD.mood = CD.mood === m.dataset.jmood ? null : m.dataset.jmood;
    sheet.querySelectorAll('[data-jmood]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.jmood === CD.mood)));
    return;
  }
}
// Fermeture de la fiche du jour : enregistre l'humeur et le mot, et envoie si demandé.
async function closeCDay(v, { id, mood, note }) {
  const tr = C.trans[id] || {}; note = (note || '').trim() || null;
  if ((tr.mood || null) !== mood || (tr.note || null) !== note) { if (!(await touchT(id, { mood, note }))) return toast('Humeur et mot non enregistrés') }
  if (v === 'send') await sendT([id]); else { renderCreche() }
}
async function sendT(ids) {
  let n = 0, fail = 0;
  for (const id of ids) { const { data, error } = await sb.rpc('send_transmission', { p_baby: id, p_day: ymd(new Date()) }); if (error) fail++; else n += data ? 1 : 0 }
  await loadCEvents(); renderCreche();
  toast(fail ? 'Envoi incomplet : réessayez' : n > 1 ? n + ' transmissions envoyées aux parents' : 'Transmission envoyée aux parents');
}
// Code parents d'un enfant : affiché dans sa fiche (onglet Enfants).
async function loadPCode(id, fresh) {
  const box = sheet.querySelector('#pcode'); if (!box) return;
  const { data, error } = await sb.rpc('creche_child_code', { p_baby: id, p_new: !!fresh });
  if (error || !data) { box.innerHTML = '<p class="note" style="margin:0">Code indisponible pour l\'instant.</p>'; return }
  const nl = C.links[id] || 0;
  box.innerHTML = `<div class="row" style="margin:0"><span class="code">${esc(data)}</span><button type="button" class="btn ghost" data-pshare="${esc(data)}">${navigator.share ? 'Partager' : 'Copier'}</button></div>
   <p class="note" style="margin:0">${nl ? `Relié à ${plural(nl, 'famille')}.` : 'Aucun parent relié pour l\'instant.'} <button type="button" class="linkbtn" data-pnew>Nouveau code</button>${nl ? ' · <button type="button" class="linkbtn" data-punlink>Retirer l\'accès des parents</button>' : ''}</p>`;
  if (fresh) toast('Nouveau code parents : ' + data + ' (l\'ancien ne marche plus)');
}
async function pcodeClick(e, id) {
  const sh = e.target.closest('[data-pshare]');
  if (sh) {
    const k = S.ckids.find(x => x.id === id), txt = `Recevez la journée de ${k && k.name || 'votre enfant'} à la crèche ${(cFam() || {}).name || ''} dans Nubi (${APP_URL}) : fiche de votre enfant › Crèche › Relier, avec le code ${sh.dataset.pshare}`;
    if (navigator.share) { try { await navigator.share({ title: 'Nubi', text: txt }) } catch { } return true }
    try { await navigator.clipboard.writeText(txt); toast('Invitation copiée') } catch { toast('Code : ' + sh.dataset.pshare) } return true;
  }
  if (e.target.closest('[data-pnew]')) { await loadPCode(id, true); return true }
  if (e.target.closest('[data-punlink]')) {
    const { error } = await sb.from('creche_links').delete().eq('creche_baby', id);
    if (error) { toast('Non retiré : ' + frErr(error)); return true }
    await loadCEvents(); await loadPCode(id); renderCreche(); toast('Les parents ne reçoivent plus les transmissions. Pensez à changer le code.'); return true;
  }
  return false;
}

/* ---------- parents : enfant relié à une crèche ---------- */
S.clinks = []; S.ctrans = {};
async function loadCLinks() {
  const { data, error } = await sb.rpc('my_creche_links');
  if (!error) S.clinks = data || [];
  renderCLink(); render();
}
const myCLinks = () => S.clinks.filter(l => l.baby_id === S.bid);
function renderCLink() {
  const box = $('#crecheLink'); if (!box) return;
  const L = myCLinks(), n = esc(S.settings.name || 'votre enfant');
  box.innerHTML = `<h2 style="margin:26px 0 4px">Crèche</h2>` + (L.length
    ? L.map(l => `<div class="clink"><span>${n} est relié·e à <b>${esc(l.creche || 'la crèche')}</b>${l.enfant && l.enfant !== S.settings.name ? ' (inscrit·e : ' + esc(l.enfant) + ')' : ''}. Vous recevez la journée à la crèche : repas, sieste, changes, température, médicaments et le mot de l'équipe.</span>
       <small>La crèche ne voit rien de votre suivi à la maison.</small><button class="btn ghost" data-cunlink="${esc(l.creche_baby)}">Ne plus recevoir</button></div>`).join('')
    : `<p class="note" style="margin:0 0 8px">Si ${n} va dans une crèche qui utilise Nubi, demandez-lui le code parents : vous recevrez chaque jour sa journée (repas, sieste, changes…).</p><div class="row" style="margin:0"><button class="btn ghost" data-clinkopen>Relier à une crèche</button></div>`);
  box.insertAdjacentHTML('beforeend', `<div id="pickups">${pickupHtml()}</div>`);
}
// Personnes autorisées à venir chercher l'enfant (fiche de l'enfant) : la crèche reliée les voit au moment du départ.
const pickups = () => (S.profile && S.profile.pickup) || [];
function pickupHtml() {
  const n = esc(S.settings.name || 'votre enfant'), L = pickups();
  return `<h3 class="pkh">Personnes autorisées à venir chercher ${n}</h3>
  ${L.length ? `<ul class="pklist">${L.map((x, i) => `<li><div><b>${esc(x.name)}</b><small>${[x.rel, x.phone].filter(Boolean).map(esc).join(' · ')}</small></div>${x.phone ? `<a class="btn ghost sm" href="${esc(telHref(x.phone))}">Appeler</a>` : ''}<button type="button" class="del" data-pkdel="${i}" aria-label="Retirer ${esc(x.name)}">×</button></li>`).join('')}</ul>` : `<p class="note" style="margin:0 0 6px">Personne n'est encore indiqué. Ajoutez les proches qui peuvent venir chercher ${n} (grands-parents, baby-sitter…).</p>`}
  <div class="row" style="margin:0"><button class="btn ghost" data-pkadd${L.length >= 8 ? ' disabled' : ''}>+ Ajouter une personne</button></div>
  <p class="note" style="margin:4px 0 0">${myCLinks().length ? 'La crèche reliée voit cette liste sur la fiche du jour ' + (/^[aeiouyéèêh]/i.test(S.settings.name || 'v') ? 'd\'' : 'de ') + n + '.' : 'Si vous reliez ' + n + ' à une crèche (code parents ci-dessus), elle verra cette liste.'}</p>`;
}
function openPickup() {
  sheet.innerHTML = `<h2>Personne autorisée</h2>
  <label class="f">Nom et prénom<input name="pkn" required maxlength="60" autocomplete="off" placeholder="Ex. Marie Dupont"></label>
  <label class="f">Lien avec l'enfant<input name="pkr" maxlength="40" autocomplete="off" placeholder="Ex. grand-mère, baby-sitter"></label>
  <label class="f">Téléphone<input name="pkp" type="tel" maxlength="30" autocomplete="off" placeholder="Ex. 0470 12 34 56"></label>
  <p class="note" style="margin:0">La crèche pourra lui demander une pièce d'identité.</p>${foot}`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'pickup';
  sheet.get = () => { const f = new FormData(sheet), g = k => String(f.get(k) || '').trim(); return { name: g('pkn'), rel: g('pkr'), phone: g('pkp') } };
  showDlg();
}
async function savePickups(list) {
  const p = { ...S.profile }; if (list.length) p.pickup = list; else delete p.pickup;
  S.profile = p; const b = babyRow(); if (b) b.profile = p; renderFiche();
  const { error } = await sb.from('babies').update({ profile: p }).eq('id', S.bid);
  toast(error ? 'Non enregistré : ' + frErr(error) : 'Liste enregistrée');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-pkadd]')) return openPickup();
  const d = e.target.closest('[data-pkdel]'); if (d) savePickups(pickups().filter((_, i) => i !== +d.dataset.pkdel));
});
function openCLink() {
  sheet.innerHTML = `<h2>Relier à une crèche</h2>
  <p style="margin:0">Saisissez le code parents donné par la crèche pour ${esc(S.settings.name || 'votre enfant')}.</p>
  <label class="f">Code parents<input name="pcode" required autocomplete="off" autocapitalize="characters" placeholder="Ex. INES-7K4P9Q"></label>
  <p class="note" style="margin:0">La crèche vous enverra la journée de votre enfant. Elle ne voit pas ce que vous notez à la maison.</p>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Relier</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'clink';
  sheet.get = () => ({ code: String(new FormData(sheet).get('pcode') || '').trim() }); showDlg();
}
async function linkCreche(code) {
  if (!code) return;
  const { data, error } = await sb.rpc('link_creche', { p_code: code, p_baby: S.bid });
  if (error) return toast(/incorrect|essais|4 familles/i.test(error.message) ? error.message : 'Lien impossible : ' + frErr(error));
  await loadCLinks(); toast('Relié à ' + ((data && data.creche) || 'la crèche'));
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-clinkopen]')) return openCLink();
  const u = e.target.closest('[data-cunlink]'); if (u) {
    const { error } = await sb.from('creche_links').delete().eq('creche_baby', u.dataset.cunlink).eq('baby_id', S.bid);
    if (error) return toast('Non retiré : ' + frErr(error));
    await loadCLinks(); toast('Vous ne recevez plus les transmissions de la crèche');
  }
});
// Accueil : la journée à la crèche (copiée dans le journal à l'envoi), avec l'humeur et le mot de l'équipe.
const isCrecheEv = e => String(e.rid || '').startsWith('creche:');
function renderCDayCard() {
  const box = $('#crecheDay'); if (!box) return;
  const day = key(dayDate(0)), today = evs(day).filter(isCrecheEv);
  if (!today.length && !myCLinks().length) { box.hidden = true; return }
  const ck = S.bid + '|' + day + '|' + today.length, tr = S.ctrans[ck];
  if (tr === undefined && myCLinks().length) { S.ctrans[ck] = null; sb.rpc('parent_transmission', { p_baby: S.bid, p_day: ymd(new Date()) }).then(({ data }) => { S.ctrans[ck] = data || []; renderCDayCard() }); }
  const t = (tr || [])[0];
  const row = (a, b) => `<div class="ci"><span>${a}</span><small>${b || ''}</small></div>`;
  const COU = { pipi: 'pipi', caca: 'selles', both: 'pipi + selles' };
  const lines = today.map(e => e.type === 'rep' ? row(hm(e.t) + ' · ' + esc(mealTxt(e)), esc(QTYW[e.qty] || ''))
    : e.type === 'slp' ? row((e.t_end ? hm(e.t) + ' – ' + hm(e.t_end) : 'depuis ' + hm(e.t)) + ' · Sieste', e.t_end ? dur(e.t_end - e.t) : 'en cours')
    : e.type === 'cou' ? row(hm(e.t) + ' · Change', COU[e.kind] || '')
    : e.type === 'tmp' ? row(hm(e.t) + ' · Température', fmtT(e.c))
    : e.type === 'med' ? row(hm(e.t) + ' · ' + esc(e.name || 'Médicament'), esc(e.dose || ''))
    : row(hm(e.t) + ' · ' + esc(e.type), ''));
  const pm = parentMenu(), menu = pm && pm.today ? menuLines(pm.today, pm.allergens) : '';
  if (!today.length && !t && !menu) { box.hidden = true; return }
  const name = (t && t.creche) || (myCLinks()[0] || {}).creche || 'Crèche';
  const pres = t && (t.arrived_at || t.left_at) ? row('Présence', [t.arrived_at ? 'arrivée ' + hm(t.arrived_at) : '', t.left_at ? 'départ ' + hm(t.left_at) : ''].filter(Boolean).join(' · ')) : '';
  box.innerHTML = `<h3>À la crèche aujourd'hui <small>${esc(name)}${t && t.sent_at ? ' · ' + hm(t.sent_at) : ''}</small></h3>${pres}${lines.join('')}
   ${t && t.mood ? row('Humeur', moodTxt(t.mood)) : ''}${t && t.note ? `<div class="cmot">« ${esc(t.note)} »</div>` : ''}
   ${menu ? `<div class="cmenu"><b>Au menu aujourd'hui</b>${menu}<button type="button" class="btn ghost sm" data-pmweek>Menu de la semaine</button></div>` : ''}`;
  box.hidden = false;
}

// Menu de la crèche vu par les parents reliés : chargé une fois par jour, plat de remplacement si l'enfant est allergique.
S.pmenu = {};
function parentMenu() {
  if (!myCLinks().length) return null;
  const k = S.bid + '|' + ymd(new Date()); if (S.pmenu[k] === undefined) {
    S.pmenu[k] = null; const mon = addD(new Date(), -((new Date().getDay() + 6) % 7));
    sb.rpc('parent_menus', { p_baby: S.bid, p_from: ymd(mon), p_to: ymd(addD(mon, 11)) }).then(({ data, error }) => { S.pmenu[k] = error ? false : (data || [])[0] || false; renderCDayCard() }, () => { S.pmenu[k] = false });
  }
  const c = S.pmenu[k]; if (!c) return null;
  const by = d => (c.menus.find(m => m.day === d) || {}).items || null;
  return { creche: c.creche, allergens: c.allergens || [], by, today: by(ymd(new Date())) };
}
function menuLines(items, allergens) {
  const kid = { profile: { allergens } };
  return CMEALS.map(([mk, ml, , courses]) => {
    const l = courses.map(([ck]) => items[mk + '.' + ck]).filter(x => x && x.n).map(x => { const sv = served(kid, x); return sv.bad.length ? (sv.name ? esc(sv.name) + ' <em>(adapté)</em>' : '<em>à voir avec la crèche (allergie)</em>') : esc(x.n) });
    return l.length ? `<div class="ci"><span>${ml}</span><small>${l.join(', ')}</small></div>` : '';
  }).join('');
}
function openPMenuWeek() {
  const pm = parentMenu(); if (!pm) return;
  const now = new Date(), wk = now.getDay() === 0 || now.getDay() === 6 ? 7 : 0, mon = addD(now, wk - ((now.getDay() + 6) % 7));
  const days = [0, 1, 2, 3, 4].map(i => addD(mon, i));
  sheet.innerHTML = `<h2>Menu de la crèche</h2><p class="note" style="margin:0">${esc(pm.creche || 'Crèche')} · semaine du ${esc(fDay(mon, { day: 'numeric', month: 'long' }))}${pm.allergens.length ? ' · adapté aux allergies notées par la crèche : ' + esc(pm.allergens.map(a => (ALN[a] || a).toLowerCase()).join(', ')) : ''}</p>
  ${days.map(d => { const it = pm.by(ymd(d)); return `<div class="pmday${ymd(d) === ymd(now) ? ' today' : ''}"><h3>${esc(fDay(d, { weekday: 'long', day: 'numeric' }))}</h3>${it ? menuLines(it, pm.allergens) || '<p class="note">Pas de menu noté.</p>' : '<p class="note">Pas encore de menu.</p>'}</div>` }).join('')}
  <div class="foot"><button class="btn" value="cancel">Fermer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'pmenu'; showDlg();
}
document.addEventListener('click', e => { if (e.target.closest('[data-pmweek]')) openPMenuWeek() });

function openNewCreche() {
  sheet.innerHTML = `<h2>Créer un espace crèche</h2>
  <p style="margin:0">Version d'essai : menu de la semaine et repas enfant par enfant, avec les allergies. Le personnel rejoint l'espace avec son code.</p>
  <label class="f">Nom de la crèche<input name="cname" required maxlength="40" autocomplete="off" placeholder="Ex. Crèche Les Lapins"></label>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">Créer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'newcreche';
  sheet.get = () => ({ name: String(new FormData(sheet).get('cname') || '').trim() }); showDlg();
}
async function newCreche(name) {
  if (!name) return;
  const { data: code, error } = await sb.rpc('create_creche', { p_name: name });
  if (error) return toast('Création impossible : ' + (/nom|20 familles/i.test(error.message) ? error.message : frErr(error)));
  await reloadFams(() => (S.creches.find(c => c.code === code) || {}).id);
  toast('Espace crèche créé · code du personnel : ' + code);
}
document.addEventListener('click', async e => {
  const cr = e.target.closest('[data-creche]'); if (cr) { if (dlg.open) dlg.close(); openCreche(+cr.dataset.creche); return }
  if (e.target.closest('#createCreche, #createCreche2')) return openNewCreche();
  if (e.target.closest('#cBack, [data-cback]')) { show('scrApp'); renderBabyBar(); if (started) render(); return }
  if ($('#scrCreche').hidden) return;
  const tb = e.target.closest('[data-ctab]'); if (tb) return setCTab(tb.dataset.ctab);
  const ml = e.target.closest('[data-cmeal]'); if (ml) { C.meal = ml.dataset.cmeal; return renderCRepas() }
  const co = e.target.closest('[data-ccourse]'); if (co) { C.course[C.meal] = co.dataset.ccourse; return renderCRepas() }
  const q = e.target.closest('[data-cq]'); if (q) {
    const slot = $('#cRepas').dataset.slot, k = q.dataset.kid + '|' + slot, today = ymd(new Date());
    const ex = C.evs.find(x => x.baby_id === q.dataset.kid && x.rid === 'menu:' + today + ':' + slot), cur = k in C.pend ? C.pend[k] : ex ? ex.qty : null;
    const nv = cur === q.dataset.cq ? null : q.dataset.cq;
    if (nv === (ex ? ex.qty : null)) delete C.pend[k]; else C.pend[k] = nv;
    return renderCRepas();
  }
  const all = e.target.closest('[data-call]'); if (all) {
    const slot = $('#cRepas').dataset.slot, today = ymd(new Date());
    for (const kid of cKidsG()) { const k = kid.id + '|' + slot, ex = C.evs.find(x => x.baby_id === kid.id && x.rid === 'menu:' + today + ':' + slot); if (ex && ex.qty === 'tout') delete C.pend[k]; else C.pend[k] = 'tout' }
    return renderCRepas();
  }
  if (e.target.closest('#cSave')) return saveCRepas();
  const wk = e.target.closest('[data-cweek]'); if (wk) { C.week = addD(C.week, +wk.dataset.cweek); C.day = ymd(C.week); await loadCMenus(); return renderCMenu() }
  const we = e.target.closest('[data-cwedit]'); if (we) { C.day = we.dataset.cwedit; return openCMenuEdit() }
  const dy = e.target.closest('[data-cday]'); if (dy) { C.day = dy.dataset.cday; return renderCMenu() }
  if (e.target.closest('[data-cedit]')) return openCMenuEdit();
  if (e.target.closest('[data-ccopy]')) return copyCWeek();
  const kd = e.target.closest('[data-ckid]'); if (kd) return openCKid(kd.dataset.ckid || null);
  if (await accClick(e)) return;
  const jk = e.target.closest('[data-jkid]'); if (jk) return openCDay(jk.dataset.jkid);
  if (e.target.closest('[data-jsendall]')) { const b = e.target.closest('[data-jsendall]'); b.disabled = true; return sendT(cKids().filter(k => { const s = kidState(k); return s.nl && s.has && s.st[0] === 'todo' }).map(k => k.id)) }
  if (e.target.closest('[data-ccopycode]')) { const c = (cFam() || {}).code; try { await navigator.clipboard.writeText(c); toast('Code copié') } catch { toast('Code : ' + c) } return }
  if (e.target.closest('[data-cnewcode]')) {
    const { data, error } = await sb.rpc('new_family_code', { p_family: C.fid });
    if (error || !data) return toast('Le code n\'a pas pu être changé');
    cFam().code = data; renderCSet(); return toast('Nouveau code du personnel : ' + data);
  }
});

/* ---------- mini tutoriel : à l'arrivée d'un nouveau membre, et à revoir dans les réglages ---------- */
const tile = (i, bg) => `<span class="ti" style="background:var(--${bg})"><svg><use href="#i-${i}"/></svg></span>`;
const TUTO_HI = n => [`Bonjour, je suis Nubi`, `<div class="tuto-nubi">${NUBI('joie', 1)}</div>`, `Je vous accompagne dans le suivi${n}. Voici l'essentiel, en quelques étapes.`];
const TUTO = {
  fam: [TUTO_HI(' de bébé, seul ou à plusieurs'),
    ['Noter en un geste', `<div class="tuto-ill">${tile('bib', 'coral')}${tile('cou', 'sage')}${tile('slp', 'slp')}${tile('vit', 'vit')}</div>`,
      'Sur « Aujourd\'hui », touchez un bouton : biberon, couche, sommeil… C\'est noté tout de suite, à l\'heure actuelle. Juste après, vous pouvez annuler ou changer l\'heure.'],
    ['Tout retrouver', `<div class="tuto-ill">${tile('list', 'card')}${tile('chart', 'card')}${tile('rdvt', 'card')}${tile('id', 'card')}</div>`,
      '<b>Journal</b> : tout ce qui a été noté, jour par jour ; touchez une ligne pour la modifier. <b>Courbes</b> : poids et taille. <b>Agenda</b> : rendez-vous et vaccins. <b>Fiche</b> : les infos santé à montrer au médecin.'],
    ['À plusieurs, en direct', `<div class="tuto-ill"><span class="ti ini">P</span><span class="ti ini">M</span><span class="ti" style="background:var(--card)"><svg><use href="#i-home"/></svg></span></div>`,
      'Tout est partagé en direct avec les autres membres de la famille. Votre initiale montre qui a noté quoi dans le journal.', 'ini'],
    ['Les rappels', `<div class="tuto-ill">${tile('vit', 'vit')}${tile('bib', 'coral')}${tile('rdvt', 'tmp')}</div>`,
      'Nubi peut vous prévenir pour la vitamine, le prochain repas ou un rendez-vous, même quand l\'app est fermée.', 'notif']],
  creche: [TUTO_HI(' des enfants de la crèche'),
    ['Le menu de la semaine', `<div class="tuto-ill">${tile('list', 'card')}<span class="tuto-tags"><span class="al">Lait</span><span class="al">Poisson</span></span></div>`,
      'Dans l\'onglet <b>Menu</b>, saisissez une fois le menu de la semaine : collation, dîner et goûter. Pour chaque plat, cochez les allergènes et indiquez le plat de remplacement. « Copier la semaine passée » évite de tout retaper.'],
    ['Les repas, enfant par enfant', `<div class="tuto-ill">${tile('rep', 'rep')}<span class="tuto-q"><b class="on">Tout</b><b>Bien</b><b>Un peu</b><b>Rien</b></span></div>`,
      'Dans l\'onglet <b>Repas</b>, choisissez le repas et le plat, puis touchez ce que chaque enfant a mangé. « Tout le monde : tout mangé » remplit tout d\'un coup : il ne reste qu\'à corriger les exceptions, puis à enregistrer.'],
    ['Les enfants et leurs allergies', `<div class="tuto-ill">${tile('id', 'card')}<span class="tuto-tags"><span class="al">Œuf</span><span class="al">Arachide</span></span></div>`,
      'Dans l\'onglet <b>Enfants</b>, inscrivez chaque enfant avec ses allergies. À l\'écran Repas, un enfant allergique reçoit automatiquement le plat de remplacement prévu, ou un avertissement s\'il n\'y en a pas.'],
    ['L\'accueil et la journée', `<div class="tuto-ill">${tile('home', 'sage')}${tile('slp', 'slp')}<span class="tuto-tags"><span class="al" style="background:var(--card);color:var(--ink)">😊 Bonne humeur</span></span></div>`,
      'L\'onglet <b>Accueil</b> montre qui est là et qui dort. « Sélectionner plusieurs enfants » note une arrivée, une sieste ou un change pour tous d\'un coup. Touchez un enfant pour sa journée : sieste, changes, température, médicaments, humeur et un mot. « Fin de journée » l\'envoie aux parents, qui relient leur enfant avec le <b>code parents</b> de sa fiche (onglet Enfants).'],
    ['Le code du personnel', `<div class="tuto-ill"><span class="code" style="font-size:22px">LAPINS</span></div>`,
      'Donnez-le seulement à vos collègues : avec ce code, on voit tous les enfants inscrits. Vous pouvez le changer à tout moment dans l\'onglet <b>Crèche</b>.']]
};
const tutoKey = k => 'tuto:' + k + ':' + (S.user ? S.user.id : '');
function openTuto(k, i = 0) {
  const steps = TUTO[k], [title, ill, txt, extra] = steps[i], last = i === steps.length - 1;
  const dots = `<div class="onb-dots">${steps.map((_, j) => `<span${j === i ? ' class="on"' : ''}></span>`).join('')}</div>`;
  const more = extra === 'ini' ? `<label class="f" style="margin:0">Votre initiale<input name="tini" maxlength="2" autocapitalize="characters" autocomplete="off" value="${esc((S.members || {})[S.user && S.user.id] || '')}" placeholder="Ex. P ou M"></label>`
    : extra === 'notif' ? (isIOS && !standalone() ? '<p class="note" style="margin:0">Sur iPhone, installez d\'abord l\'app : dans Safari, touchez Partager puis « Sur l\'écran d\'accueil ». Vous pourrez ensuite activer les rappels dans Réglages.</p>' : '<button type="button" class="btn ghost" data-onbnotif>Activer les notifications</button>') : '';
  sheet.innerHTML = `${dots}${ill}<h2>${title}</h2><p style="margin:0">${txt}</p>${more}${last ? `<p class="note" style="margin:0">Vous pourrez revoir ce tutoriel dans ${k === 'creche' ? 'l\'onglet Crèche' : 'Réglages'}.</p>` : ''}
  <div class="foot">${i ? `<button type="button" class="btn ghost" data-tuto="${i - 1}">Retour</button>` : '<button class="btn ghost" value="cancel" formnovalidate>Passer</button>'}${last ? '<button class="btn" value="ok">C\'est compris</button>' : `<button type="button" class="btn" data-tuto="${i + 1}">Suivant</button>`}</div>`;
  sheet.oninput = null; sheet.dataset.kind = 'tuto'; sheet.dataset.tutoKind = k; sheet.get = () => ({});
  sheet.onclick = e => {
    const st = e.target.closest('[data-tuto]'); if (st) { saveTutoIni(); openTuto(k, +st.dataset.tuto); return }
    if (e.target.closest('[data-onbnotif]')) $('#notif').click();
  };
  showDlg();
}
// L'initiale choisie dans le tutoriel est enregistrée pour toutes vos familles.
async function saveTutoIni() {
  const inp = sheet.querySelector('[name=tini]'); if (!inp) return;
  const v = inp.value.trim().toUpperCase(); if (!v || v === (S.members || {})[S.user.id]) return;
  const { error } = await sb.from('members').update({ initial: v }).eq('user_id', S.user.id);
  if (!error) { S.members[S.user.id] = v; (S.allMembers || []).forEach(m => { if (m.user_id === S.user.id) m.initial = v }); renderMembers(); renderFams() }
}
// Montré une fois à un nouveau membre (arrivé il y a moins de 3 jours dans cette famille ou cette crèche).
function maybeTuto(k, fid) {
  if (localStorage.getItem(tutoKey(k))) return;
  const m = (S.allMembers || []).find(x => x.user_id === (S.user && S.user.id) && x.family_id === fid);
  if (!m || Date.now() - new Date(m.joined_at) > 3 * 864e5) { localStorage.setItem(tutoKey(k), 'ancien'); return }
  const go = setInterval(() => { if (dlg.open) return; clearInterval(go); if (!localStorage.getItem(tutoKey(k))) openTuto(k) }, 500);
}
document.addEventListener('click', e => { const t = e.target.closest('[data-tuto-open]'); if (t) openTuto(t.dataset.tutoOpen) });

/* ---------- espace administration (réservé au compte inscrit dans la table admins) ---------- */
// La base vérifie chaque appel : un autre compte ne voit pas le bouton, et les fonctions lui sont refusées.
// Les fonctions ne renvoient que des nombres et le nom des crèches, jamais les données des familles.
const A = { tab: 'stats', stats: null, creches: null, journal: null, annonce: null, purge: null };
const ASTAT = { essai: 'Essai', pilote: 'Pilote', payant: 'Payant' };
const nf = n => Number(n || 0).toLocaleString('fr-BE');
async function checkAdmin() {
  const { data } = await sb.rpc('is_admin');
  S.admin = data === true;
  for (const el of document.querySelectorAll('[data-admin-only]')) el.hidden = !S.admin;
  if (!$('#scrCreche').hidden) renderCreche();
}
function openAdmin() {
  if (!S.admin) return;
  if (dlg.open) dlg.close();
  show('scrAdmin'); setATab(A.tab); loadAdmin();
}
async function loadAdmin() {
  const [s, c, j, an, bk] = await Promise.all([sb.rpc('admin_stats'), sb.rpc('admin_creches'), sb.rpc('admin_journal'), sb.from('annonce').select('text,updated_at').maybeSingle(), sb.rpc('admin_backup')]);
  if (s.error) { toast('Administration indisponible : ' + frErr(s.error)); return }
  A.stats = s.data; A.bk = bk.data; A.creches = c.data || []; A.journal = j.data || []; A.annonce = an.data || { text: '' };
  renderAdmin();
}
function setATab(t) {
  A.tab = t;
  for (const b of document.querySelectorAll('.atab [data-atab]')) { if (b.dataset.atab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  for (const sct of document.querySelectorAll('#scrAdmin [data-av]')) sct.hidden = sct.dataset.av !== t;
  $('#scrAdmin').scrollTo(0, 0); renderAdmin();
}
function renderAdmin() {
  if ($('#scrAdmin').hidden) return;
  if (A.tab === 'stats') renderAStats(); else if (A.tab === 'creches') renderACreches(); else renderATools();
}
const ago = t => {
  if (!t) return 'jamais';
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const days = Math.ceil((d0 - new Date(t)) / 864e5);
  return days <= 0 ? 'aujourd\'hui' : days === 1 ? 'hier' : `il y a ${days} jours`;
};
function renderAStats() {
  const s = A.stats;
  if (!s) { $('#aStats').innerHTML = '<p class="note">Chargement…</p>'; return }
  const kp = (n, l, plus) => `<div><b>${nf(n)}</b><small>${l}</small>${plus ? `<i>+${nf(plus)} cette semaine</i>` : ''}</div>`;
  const w = s.inscriptions || [], max = Math.max(1, ...w.map(x => x.n));
  const last = s.rappels_dernier ? new Date(s.rappels_dernier) : null, fresh = last && Date.now() - last < 20 * 60e3 && s.rappels_http === 200;
  const ver = A.ver || '…', bk = A.bk;
  if (!A.ver && 'caches' in window) caches.keys().then(k => { A.ver = (k.find(x => /^bebe-v\d+/.test(x)) || '').replace('bebe-', '') || '—'; renderAdmin() });
  const st = (ok, l, v) => `<div class="st"><span class="d${ok ? '' : ' wa'}"></span>${l}<small>${v}</small></div>`;
  $('#aStats').innerHTML = `<div class="kp">${kp(s.comptes, 'comptes', s.comptes_7j)}${kp(s.familles, 'familles', s.familles_7j)}${kp(s.bebes, 'bébés suivis')}${kp(s.creches, 'espaces crèche')}${kp(s.actifs_7j, 'actifs sur 7 jours')}${kp(s.notes_7j, 'notes sur 7 jours')}</div>
  <div class="abox"><h3>Inscriptions par semaine <small>8 dernières</small></h3>
   <div class="bars">${w.map(x => `<span title="${nf(x.n)}" style="height:${Math.max(3, Math.round(x.n / max * 86))}px"><em>${x.n || ''}</em></span>`).join('')}</div>
   <div class="bl">${w.map((x, i) => `<span>${i % 2 ? '' : esc(shortD(x.semaine))}</span>`).join('')}</div></div>
  <div class="abox"><h3>État du service</h3>
   ${st(fresh, 'Rappels automatiques', last ? 'dernier passage ' + hm(last) : 'aucun passage')}
   ${st(true, 'Rappels envoyés', `${nf(s.notifs_24h)} en 24 h · ${nf(s.telephones)} téléphone${s.telephones > 1 ? 's' : ''}`)}
   ${st(true, 'Comptes inutilisés', s.purge_derniere ? 'vérifiés le ' + shortD(s.purge_derniere) : 'vérifiés le 1er du mois')}
   ${st(!!bk && !!bk.dernier && Date.now() - new Date(bk.dernier) < 26 * 36e5 && bk.copiees >= bk.familles, 'Sauvegardes', bk && bk.dernier ? `${nightTxt(bk.dernier)} · ${nf(bk.copiees)} famille${bk.copiees > 1 ? 's' : ''} · ${num(bk.taille / 1048576)} Mo` : 'aucune copie')}
   ${st(true, 'Version de l\'app', esc(ver))}</div>
  <p class="note" style="margin:0">Chiffres globaux uniquement. Aucune donnée de famille ni de crèche n'est lisible ici.</p>`;
}
function renderACreches() {
  const L = A.creches;
  if (!L) { $('#aCreches').innerHTML = '<p class="note">Chargement…</p>'; return }
  $('#aCreches').innerHTML = `<div class="lock">🔒 Vous voyez le nom de la crèche et des nombres, jamais les enfants, les menus ni les repas.</div>
  ${L.length ? L.map(c => `<div class="acr"><div class="t"><b>${esc(c.name || 'Crèche')}</b><span class="tag st-${c.status}">${ASTAT[c.status]}</span></div>
   <small>Créée le ${esc(shortD(c.created_at))} · ${c.enfants} enfant${c.enfants > 1 ? 's' : ''} · ${c.personnel} membre${c.personnel > 1 ? 's' : ''} du personnel · active ${ago(c.activite)}</small>
   <div class="r">${Object.keys(ASTAT).map(k => `<button class="pill" data-astatus="${k}" data-aid="${c.id}" aria-pressed="${c.status === k}">${ASTAT[k]}</button>`).join('')}
    <button class="pill" data-adpa="${c.id}" aria-pressed="${!!c.dpa}">${c.dpa ? 'Contrat RGPD signé ✓' : 'Contrat RGPD à signer'}</button></div></div>`).join('')
    : '<p class="note">Aucun espace crèche pour l\'instant.</p>'}`;
}
const AJ = { annonce: d => d.vide ? 'Annonce retirée' : 'Annonce publiée', creche: d => 'Crèche mise à jour' + (d.status ? ' : ' + (ASTAT[d.status] || d.status) : '') + (d.dpa === true ? ' · contrat signé' : d.dpa === false ? ' · contrat à signer' : ''), suppression_rgpd: d => `Compte supprimé sur demande (${d.familles} famille${d.familles > 1 ? 's' : ''} effacée${d.familles > 1 ? 's' : ''})` };
function renderATools() {
  const an = A.annonce || { text: '' }, p = A.purge;
  $('#aTools').innerHTML = `<div class="tool"><b>Annonce à tous les utilisateurs</b>
   <p>Un bandeau en haut de l'app, par exemple pour une maintenance ou une nouveauté. Chacun peut le fermer.</p>
   <textarea id="aAnn" maxlength="280" placeholder="Ex. Nouveau : l'espace crèche est disponible en essai !">${esc(an.text || '')}</textarea>
   <small class="note" style="margin:0">${an.text ? 'En ligne depuis le ' + esc(shortD(an.updated_at)) + ' à ' + hm(new Date(an.updated_at)) : 'Aucune annonce en ligne.'}</small>
   <div class="split" style="margin:0"><button class="btn ghost" id="aAnnOff"${an.text ? '' : ' disabled'}>Retirer</button><button class="btn" id="aAnnOn">Publier l'annonce</button></div></div>
  <div class="tool"><b>Comptes inutilisés</b><p>Essai à blanc de la suppression automatique (comptes inutilisés depuis 3 ans) : rien n'est supprimé.</p>
   <div class="row" style="margin:0"><button class="btn ghost" id="aPurge">Compter sans supprimer</button>${p ? `<span>${nf(p.comptes)} compte${p.comptes > 1 ? 's' : ''} · ${nf(p.familles)} famille${p.familles > 1 ? 's' : ''}</span>` : ''}</div></div>
  <div class="tool"><b>Demande de suppression (RGPD)</b><p>Quelqu'un vous écrit pour faire effacer son compte : vous saisissez son adresse, le compte est supprimé. Vous ne voyez pas ses données.</p>
   <div class="row" style="margin:0"><button class="btn ghost" id="aDel">Supprimer un compte sur demande</button></div></div>
  <div class="tool"><b>Notification de test</b><p>Envoyer une notification à votre propre téléphone pour vérifier que les rappels partent.</p>
   <div class="row" style="margin:0"><button class="btn ghost" id="aTest">Envoyer un test</button></div></div>
  <div class="tool"><b>Journal</b>${(A.journal || []).length ? `<ul class="ajr">${A.journal.map(j => `<li><small>${esc(shortD(j.at))} · ${hm(new Date(j.at))}</small>${esc((AJ[j.action] || (() => j.action))(j.detail || {}))}</li>`).join('')}</ul>` : '<p>Aucune action pour l\'instant.</p>'}</div>`;
}
async function aRpc(n, args, ok) {
  const { data, error } = await sb.rpc(n, args);
  if (error) { toast('Action impossible : ' + (/administration|propre compte|introuvable/i.test(error.message) ? error.message : frErr(error))); return null }
  if (ok) toast(ok);
  return data ?? true;
}
function openADel(res, email) {
  sheet.innerHTML = res ? (res.trouve
    ? `<h2>Supprimer ce compte ?</h2><p style="margin:0"><b>${esc(email)}</b></p>
      <p style="margin:0">${res.familles ? `Cette personne est le dernier membre de ${res.familles} famille${res.familles > 1 ? 's' : ''} : ${res.familles > 1 ? 'elles seront effacées' : 'elle sera effacée'} avec toutes leurs données.` : 'Ses familles ont d\'autres membres : elles sont gardées, seul ce compte est supprimé.'}</p>
      <p class="note" style="margin:0">C'est définitif. Pensez à répondre à la personne pour confirmer la suppression.</p>
      <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn danger" value="ok">Supprimer définitivement</button></div>`
    : `<h2>Aucun compte</h2><p style="margin:0">Aucun compte n'utilise l'adresse <b>${esc(email)}</b>.</p><div class="foot"><button class="btn" value="cancel">Fermer</button></div>`)
    : `<h2>Suppression sur demande</h2><p style="margin:0">Adresse e-mail du compte à supprimer, telle que la personne vous l'a écrite.</p>
      <label class="f">Adresse e-mail<input name="email" type="email" required autocomplete="off" autocapitalize="none"></label>
      <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="check">Vérifier</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'adel'; sheet.dataset.email = email || '';
  sheet.get = () => ({ email: email || String(new FormData(sheet).get('email') || '').trim() });
  showDlg();
}
async function aDelStep(v, email) {
  if (!email) return;
  if (v === 'check') { const r = await aRpc('admin_delete_account', { p_email: email, p_dry: true }); if (r) setTimeout(() => openADel(r, email), 0); return }
  if (v === 'ok') { const r = await aRpc('admin_delete_account', { p_email: email, p_dry: false }, 'Compte supprimé'); if (r) loadAdmin() }
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-admin-open]')) { openAdmin(); return }
  if ($('#scrAdmin').hidden) return;
  const t = e.target.closest('[data-atab]'); if (t) { setATab(t.dataset.atab); return }
  if (e.target.closest('[data-aback]')) { if (S.babies.length) { show('scrApp'); render() } else if (S.creches.length) openCreche(S.creches[0].id); else show('scrFamily'); return }
  const s = e.target.closest('[data-astatus]');
  if (s) { if (await aRpc('admin_set_creche', { p_family: +s.dataset.aid, p_status: s.dataset.astatus })) { const c = A.creches.find(x => x.id === +s.dataset.aid); if (c) c.status = s.dataset.astatus; renderAdmin(); loadAdmin() } return }
  const d = e.target.closest('[data-adpa]');
  if (d) { const c = A.creches.find(x => x.id === +d.dataset.adpa); if (c && await aRpc('admin_set_creche', { p_family: c.id, p_dpa: !c.dpa })) { c.dpa = !c.dpa; renderAdmin(); loadAdmin() } return }
  if (e.target.closest('#aAnnOn')) { const v = $('#aAnn').value.trim(); if (!v) return toast('Écrivez d\'abord l\'annonce'); if (await aRpc('admin_set_annonce', { p_text: v }, 'Annonce publiée')) { loadAdmin(); loadAnnonce() } return }
  if (e.target.closest('#aAnnOff')) { if (await aRpc('admin_set_annonce', { p_text: '' }, 'Annonce retirée')) { loadAdmin(); loadAnnonce() } return }
  if (e.target.closest('#aPurge')) { const r = await aRpc('admin_purge_preview', {}); if (r) { A.purge = r; renderAdmin() } return }
  if (e.target.closest('#aDel')) { openADel(); return }
  if (e.target.closest('#aTest')) { sendTestNotif(); return }
});

// Bandeau d'annonce : affiché tant que la personne ne l'a pas fermé (une nouvelle annonce réapparaît).
async function loadAnnonce() {
  const { data } = await sb.from('annonce').select('text,updated_at').maybeSingle();
  const b = $('#annonce'), txt = data && data.text;
  if (!txt || localStorage.getItem('annonce:vue') === data.updated_at) { b.hidden = true; return }
  $('#annonceTxt').textContent = txt; b.dataset.at = data.updated_at; b.hidden = false;
}
$('#annonceX').onclick = () => { localStorage.setItem('annonce:vue', $('#annonce').dataset.at || ''); $('#annonce').hidden = true };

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
  if (S.notifOn !== !!on) { S.notifOn = !!on; if (S.profile) renderSetMenu() }
}
$('#notif').onclick = async () => {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications refusées. Réglages iPhone › Notifications › Nubi pour les autoriser.'); return }
    const r = await fetch(FN + '?vapid=1', { headers: { apikey: cfg.key } }); const { publicKey } = await r.json();
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(publicKey) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, sub: j, user_id: S.user.id });
    if (error) throw error;
    toast('Notifications activées'); updateNotifUI();
  } catch (err) { toast('Activation impossible : ' + frErr(err)) }
};
$('#testNotif').onclick = () => sendTestNotif();
async function sendTestNotif() {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'test' }) });
  const j = await r.json().catch(() => ({}));
  toast(!r.ok ? 'Le test a échoué.' : j.sent === 0 ? 'Aucun téléphone abonné : activez d\'abord les notifications dans Réglages.' : 'Test envoyé : la notification arrive dans quelques secondes.');
}

/* ---------- sauvegardes : copie chaque nuit, notes effacées récupérables 14 jours ---------- */
const nightTxt = t => { const j = key(new Date(t)), h = ' à ' + hm(t); return j === key(dayDate(0)) ? (new Date(t).getHours() < 7 ? 'cette nuit' : 'aujourd\'hui') + h : j === key(dayDate(-1)) ? (new Date(t).getHours() < 7 ? 'la nuit d\'avant' : 'hier') + h : 'le ' + shortD(t) + h };
async function loadBackup() {
  const { data, error } = await sb.rpc('backup_status', { p_family: S.fid });
  $('#bkBox').hidden = !!error; if (error) return;
  $('#bkTxt').textContent = data && data.at ? 'Dernière copie : ' + nightTxt(data.at) : 'La première copie se fera cette nuit';
}
const DEL_SEL = new Set();
// Une ligne par élément effacé, avec la même icône et le même texte que dans le journal.
function delRow(x) {
  const e = x.rec, bb = S.babies.find(b => b.id === e.baby_id), many = famBabies(famCur()).length > 1;
  const day = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' });
  let ic, col = 'var(--card)', t, when;
  if (x.tbl === 'events') { const T = document.createElement('template'); T.innerHTML = logItem(rowToEv(e)); ic = T.content.querySelector('use').getAttribute('href').slice(3); col = T.content.querySelector('.dot').style.background; t = T.content.querySelector('.lt').innerHTML; when = day(e.t) + ' à ' + hm(e.t) }
  else {
    const [i, a, b, w] = { babies: ['id', e.name || 'Bébé', 'fiche et suivi' + (x.n ? ', ' + plural(x.n, 'note') : ''), null], growth: ['gro', 'Mesure', [e.weight_g && num(e.weight_g, 0) + ' g', e.length_cm && num(e.length_cm) + ' cm', e.head_cm && 'crâne ' + num(e.head_cm) + ' cm'].filter(Boolean).join(' · '), e.measured_on], vaccines: ['kcoeur', 'Vaccin', e.name, e.given_on], milestones: ['ketoile', 'Première fois', e.title, e.on_date], appointments: ['rdvt', 'Rendez-vous', rdvName(e), e.at], questions: ['list', 'Question', e.text, null] }[x.tbl];
    ic = i; t = `<span class="d">${esc(a)} <small>${esc(b)}</small></span>`; when = w ? day(w) + (x.tbl === 'appointments' ? ' à ' + hm(w) : '') : '';
  }
  return `<li><label><input type="checkbox" value="${esc(x.id)}"${DEL_SEL.has(x.id) ? ' checked' : ''}><span class="dot" style="background:${col}"><svg aria-hidden="true"><use href="#i-${ic}"/></svg></span><span class="lt">${t}<small class="wh">${esc([many && bb ? bb.name : '', when].filter(Boolean).join(' · '))}</small></span></label></li>`;
}
async function openDeleted() {
  DEL_SEL.clear(); const fid = S.fid;
  sheet.innerHTML = `<h2>Notes effacées</h2><p class="note" id="delWait" role="status">Recherche…</p><div class="evfoot"><button class="btn ghost" value="cancel" formnovalidate>Fermer</button></div>`;
  sheet.onclick = null; sheet.oninput = null; sheet.dataset.kind = 'deleted'; sheet.get = () => ({ fid, ids: [...DEL_SEL] }); showDlg();
  const { data, error } = await sb.rpc('deleted_items', { p_family: fid });
  if (!dlg.open || sheet.dataset.kind !== 'deleted' || !$('#delWait')) return;
  if (error) { $('#delWait').textContent = 'Recherche impossible : ' + frErr(error); return }
  if (!data.length) { $('#delWait').outerHTML = `<div class="empty nb">${NUBI('joie')}<span>Rien à récupérer : tout ce qui a été sauvegardé est encore dans l'app.</span></div>`; return }
  sheet.innerHTML = `<h2>Notes effacées</h2><p class="note" style="margin:0">Cochez ce que vous voulez remettre. Une note effacée reste ici 14 jours.</p>
  ${data.length > 1 ? `<button type="button" class="btn ghost" id="delAll">Tout cocher</button>` : ''}<ul class="dels">${data.map(delRow).join('')}</ul>
  <div class="evfoot delf"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok" id="delOk" disabled>Récupérer</button></div>`;
  const sync = () => { const n = DEL_SEL.size; $('#delOk').disabled = !n; $('#delOk').textContent = 'Récupérer' + (n ? ' (' + n + ')' : ''); if ($('#delAll')) $('#delAll').textContent = n === data.length ? 'Tout décocher' : 'Tout cocher' };
  sheet.onchange = e => { const i = e.target.closest('.dels input'); if (!i) return; if (i.checked) DEL_SEL.add(i.value); else DEL_SEL.delete(i.value); sync() };
  if ($('#delAll')) $('#delAll').onclick = () => { const on = DEL_SEL.size < data.length; DEL_SEL.clear(); for (const i of sheet.querySelectorAll('.dels input')) { i.checked = on; if (on) DEL_SEL.add(i.value) } sync() };
}
async function restoreDeleted({ fid, ids }) {
  if (!ids.length) return;
  const { data, error } = await sb.rpc('restore_items', { p_family: fid, p_ids: ids });
  if (error) return toast('Récupération impossible : ' + frErr(error));
  await reloadFams(); loadEvents(); loadRdv(); loadVac(); loadGrowth(); loadQ(); loadMs(); loadPopos();
  toast(data ? plural(data, 'note') + (data > 1 ? ' récupérées' : ' récupérée') : 'Ces notes sont déjà dans l\'app', null, { mood: 'joie' });
}
$('#delOpen').onclick = openDeleted;

/* ---------- vos données : export et suppression du compte ---------- */
$('#exportData').onclick = async () => {
  const btn = $('#exportData'); btn.disabled = true;
  try {
    const out = { exporte_le: new Date().toISOString(), app: 'Nubi' };
    const one = async (t, q) => { const { data, error } = await q; if (error) throw error; out[t] = data };
    await one('familles', sb.from('family').select('id,name,settings,profile,created_at').order('id'));
    await one('membres', sb.from('members').select('family_id,initial,joined_at'));
    await one('menus_creche', sb.from('menus').select('family_id,day,items').order('day'));
    await one('transmissions_creche', sb.from('transmissions').select('creche_baby,day,mood,note,updated_at,sent_at').order('day'));
    await one('liens_creche', sb.from('creche_links').select('creche_baby,baby_id,linked_at'));
    await one('consentements', sb.from('consents').select('policy_version,accepted_at,source'));
    await one('bebes', sb.from('babies').select('*'));
    for (const t of ['events', 'growth', 'vaccines', 'milestones', 'appointments', 'questions']) {
      const rows = [];
      for (let i = 0; ; i += 1000) { const { data, error } = await sb.from(t).select('*').order('created_at').range(i, i + 999); if (error) throw error; rows.push(...data); if (data.length < 1000) break }
      out[{ events: 'journal', growth: 'mesures', vaccines: 'vaccins', milestones: 'premieres_fois', appointments: 'rendez_vous', questions: 'questions' }[t]] = rows;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = 'nubi-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Fichier téléchargé'); localStorage.setItem('backupAt', String(Date.now())); render();
  } catch (err) { toast('Téléchargement impossible : ' + frErr(err)) }
  btn.disabled = false;
};
$('#delAccount').onclick = () => {
  const lone = S.fams.filter(f => (S.allMembers || []).filter(m => m.family_id === f.id).length <= 1);
  const what = lone.length === S.fams.length && S.fams.length === 1 ? 'Vous êtes la seule personne de cette famille : <b>toutes les données seront effacées définitivement</b> (bébés, journal, courbes, agenda, fiche, vaccins, rappels).'
    : lone.length ? `Vous êtes la seule personne de ${lone.map(f => '« ' + esc(famName(f)) + ' »').join(', ')} : <b>toutes ses données seront effacées définitivement</b> (bébés, journal, courbes, agenda, fiche, vaccins, rappels).${lone.length < S.fams.length ? ' Vos autres familles gardent leurs données pour leurs autres membres.' : ''}`
    : 'Votre compte sera supprimé. Les données restent disponibles pour les autres membres de vos familles.';
  sheet.innerHTML = `<h2>Supprimer votre compte ?</h2>
  <p style="margin:0">${what} Pensez à télécharger vos données avant si vous voulez les garder. Ce n'est pas possible d'annuler.</p>
  <label class="f">Pour confirmer, écrivez SUPPRIMER<input name="confirm" autocomplete="off" autocapitalize="characters"></label>
  <div class="foot"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn danger" value="ok" disabled>Supprimer définitivement</button></div>`;
  const ok = sheet.querySelector('[value=ok]');
  sheet.oninput = () => { ok.disabled = sheet.querySelector('[name=confirm]').value.trim().toUpperCase() !== 'SUPPRIMER' };
  sheet.onclick = null; sheet.dataset.kind = 'delacct'; sheet.get = () => ({}); showDlg();
};
async function delAccount() {
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'delete_account' }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'erreur ' + r.status);
    await forgetPush()
    localStorage.removeItem('bid'); localStorage.removeItem('palNow');
    await sb.auth.signOut().catch(() => { });
    alert('Votre compte a été supprimé.'); location.reload();
  } catch (err) { toast('Suppression impossible : ' + frErr(err)) }
}

/* ---------- mise à jour automatique ---------- */
// Un téléphone garde l'app en mémoire pendant des jours : on regarde si une version plus récente est en ligne et on recharge,
// seulement sur l'accueil, sans fenêtre ouverte, sans envoi en cours et sans toucher depuis 15 secondes.
let newer = 0, touched = Date.now(), checked = 0;
for (const t of ['pointerdown', 'keydown', 'input']) document.addEventListener(t, () => touched = Date.now(), { capture: true, passive: true });
const calmNow = () => !document.hidden && navigator.onLine && !sending && !dlg.open && $('#toast').hidden && !$('#scrApp').hidden && S.tab === 'home' && !S.offset && !S.stampOff && Date.now() - touched > 15000;
const lastTry = () => { try { return JSON.parse(sessionStorage.getItem('maj')) || {} } catch { return {} } };
function tryUpdate() {
  if (newer <= VERSION || !calmNow()) return;
  const l = lastTry(); if (l.v === newer && Date.now() - l.at < 10 * 6e4) return; // déjà essayé : la nouvelle version n'est pas encore servie partout
  try { sessionStorage.setItem('maj', JSON.stringify({ v: newer, at: Date.now() })) } catch { return }
  location.reload();
}
async function checkVersion() {
  if (document.hidden || !navigator.onLine || Date.now() - checked < 5000) return; checked = Date.now();
  try { const r = await fetch('sw.js', { cache: 'no-store' }), m = r.ok && (await r.text()).match(/bebe-v(\d+)/); if (m) newer = +m[1] } catch { }
  tryUpdate();
}
document.addEventListener('visibilitychange', checkVersion);
setInterval(checkVersion, 15 * 6e4);
setInterval(tryUpdate, 5000);
// Après une mise à jour réussie, Nubi le dit une fois.
function sayUpdated() {
  const l = lastTry(); if (!l.v || l.v > VERSION) return;
  sessionStorage.removeItem('maj'); toast('Nubi est à jour', null, { mood: 'joie', sub: 'La nouvelle version vient d\'être installée.' });
}

/* ---------- démarrage ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
if (/type=recovery/.test(location.hash)) recovering = true;
route();

/* ---------- apparence : la couleur suit l'enfant affiché (partagée avec la famille), clair ou sombre est propre au téléphone ---------- */
const PALS = [['sauge', 'Sauge', '#c9d4bb', '#566a4b', '#2d3729'], ['ocean', 'Pervenche', '#d6dbf5', '#5a65a3', '#2b2f4a'], ['lavande', 'Lavande', '#dcd3ea', '#685a8a', '#322c40'], ['peche', 'Pêche', '#f1d4c4', '#a0583a', '#42302a'], ['miel', 'Miel', '#ecdca6', '#82641c', '#3c3421'], ['rose', 'Rose', '#efd0d8', '#9a4a62', '#412c33']];
// Couleur d'un enfant : la sienne, sinon celle choisie avant sur ce téléphone, sinon sauge.
const palBy = k => PALS.find(x => x[0] === k), palPhone = () => palBy(localStorage.getItem('pal')) || PALS[0];
const palOf = b => palBy(b && b.settings && b.settings.pal) || palPhone();
// Pastille de couleur devant le prénom, dès qu'un enfant a sa propre couleur.
const palDot = b => S.babies.length > 1 && S.babies.some(x => x.settings && x.settings.pal) ? `<i class="bdot" style="--h:${palOf(b)[2]};--a:${palOf(b)[3]}" aria-hidden="true"></i>` : '';
const palBtns = cur => PALS.map(([k, n, h, a]) => `<button type="button" class="pal" data-pal="${k}" aria-pressed="${k === cur}"><span><i style="background:${h}"></i><i style="background:${a}"></i></span>${n}</button>`).join('');
function applyLook() {
  // Espace crèche et administration : pas d'enfant affiché. Au démarrage : la dernière couleur vue, pour éviter un changement brusque.
  const kid = $('#scrCreche').hidden && $('#scrAdmin').hidden, row = kid && babyRow();
  const p = row ? palOf(row) : kid && palBy(localStorage.getItem('palNow')) || palPhone();
  if (row) localStorage.setItem('palNow', p[0]);
  const pal = p[0], mode = localStorage.getItem('mode') || 'auto', d = document.documentElement;
  if (pal === 'sauge') delete d.dataset.pal; else d.dataset.pal = pal;
  if (mode === 'auto') delete d.dataset.theme; else d.dataset.theme = mode;
  const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? p[4] : p[2]);
  $('#pals').innerHTML = palBtns(pal);
  document.querySelectorAll('#modes [data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  if (S.user && S.profile) renderSetMenu();
}
document.addEventListener('click', e => {
  // Seuls les boutons de couleur comptent (la page elle-même porte data-pal quand la couleur n'est pas sauge).
  const p = e.target.closest('#pals [data-pal]'); if (p) { S.settings.pal = p.dataset.pal; saveSettings(); applyLook(); return }
  const m = e.target.closest('#modes [data-mode]'); if (m) { localStorage.setItem('mode', m.dataset.mode); applyLook() }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyLook);
S.look = true; applyLook();

/* ---------- mouvement : l'app réagit à ce qu'on fait ---------- */
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const buzz = ms => { try { if (!calm.matches && navigator.vibrate) navigator.vibrate(ms) } catch { } };
  // Toucher un bouton : il s'enfonce, et son icône fait le geste de l'activité (le biberon verse, la couche se balance…).
  // Le doigt cache le bouton : une onde part du doigt et s'étend sur tout le bouton, puis le geste se rejoue
  // en grand en haut de la fenêtre qui s'ouvre (et sur la ligne du journal une fois enregistré).
  let pending = null;
  const kindOf = el => { const c = [...el.classList].find(x => /^a-/.test(x)); return c && document.getElementById('i-' + c.slice(2)) ? c.slice(2) : null };
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.act, .mini'); if (!b || calm.matches) return;
    b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); buzz(8);
    const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, w = document.createElement('span');
    w.className = 'wave'; w.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(w); w.addEventListener('animationend', () => w.remove());
    pending = { k: kindOf(b), at: Date.now() };
  });
  new MutationObserver(() => {
    if (!pending || Date.now() - pending.at > 1500 || !pending.k) return;
    const h = sheet.querySelector('h2'); const k = pending.k; pending = null; if (!h || h.querySelector('.gico')) return;
    h.insertAdjacentHTML('afterbegin', `<span class="gico a-${k}" aria-hidden="true"><svg><use href="#i-${k}"/></svg></span>`);
    const g = h.firstElementChild; setTimeout(() => { g.classList.add('tap'); wake(g.querySelector('svg')) }, 160);
  }).observe(sheet, { childList: true });
  document.addEventListener('animationend', e => { if (e.animationName.startsWith('g-')) e.target.closest('.tap')?.classList.remove('tap') });
  // Les petits visages endormis se réveillent : ils ouvrent les yeux, clignent, rosissent, puis se rendorment.
  // L'icône est d'abord recopiée dans la page (au lieu de <use>) pour que ses yeux puissent bouger.
  const inline = svg => {
    const u = svg && svg.querySelector('use'); if (!u) return svg;
    const s = document.getElementById((u.getAttribute('href') || '').slice(1)); if (!s) return svg;
    ['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].forEach(n => s.hasAttribute(n) && svg.setAttribute(n, s.getAttribute(n)));
    svg.replaceChildren(...[...s.childNodes].map(n => n.cloneNode(true))); return svg;
  };
  const MOODS = ['wake', 'measure'];
  const wake = (svg, how = 'wake') => {
    if (calm.matches || !svg) return; inline(svg); if (!svg.querySelector('.fc, .hg')) return;
    if (!svg.querySelector('.fc')) how = 'measure'; // le thermomètre n'a pas de visage : il prend la température
    svg.classList.remove(...MOODS); clearTimeout(svg._mood); void svg.getBoundingClientRect(); svg.classList.add(how);
    svg._mood = setTimeout(() => svg.classList.remove(how), 2600);
  };
  // Le temps depuis le dernier repas défile comme un compteur quand il change (et repart de zéro après un biberon).
  const since = $('#since'); let last = since.textContent;
  new MutationObserver(() => {
    const now = since.textContent; if (now === last) return; const reset = /^\d+ min$/.test(now) && !/^\d+ min$/.test(last) || parseInt(now) < parseInt(last) && /min$/.test(now) && /min$/.test(last); last = now;
    if (calm.matches) return; since.classList.remove('roll', 'reset'); void since.offsetWidth; since.classList.add(reset ? 'reset' : 'roll');
  }).observe(since, { childList: true, characterData: true, subtree: true });
  // Ce qu'on vient de noter glisse dans le journal et s'illumine un instant.
  const seen = new WeakMap();
  const watch = ul => new MutationObserver(() => {
    const ids = [...ul.querySelectorAll('li[data-id]')].map(li => li.dataset.id), before = seen.get(ul);
    seen.set(ul, new Set(ids)); if (!before || calm.matches) return;
    const fresh = ids.filter(id => !before.has(id)); if (!fresh.length || fresh.length > 2) return;
    fresh.forEach(id => {
      const li = ul.querySelector(`li[data-id="${CSS.escape(id)}"]`); if (!li) return; li.classList.add('fresh');
      const dot = li.querySelector('.dot'), u = dot && dot.querySelector('use'), k = u && (u.getAttribute('href') || '').replace('#i-', '');
      if (dot && k) setTimeout(() => { dot.classList.add('tap', 'a-' + k); wake(dot.querySelector('svg')) }, 350);
    }); buzz([10, 40, 10]);
  }).observe(ul, { childList: true });
  ['#homeLog', '#log'].forEach(sel => { const ul = $(sel); if (ul) { seen.set(ul, new Set([...ul.querySelectorAll('li[data-id]')].map(li => li.dataset.id))); watch(ul) } });
  // Fond : quelques petits nuages kawaii dérivent très lentement derrière l'app, et dans le bandeau d'accueil.
  const CLOUD = face => `<svg viewBox="0 0 120 64" aria-hidden="true"><path class="cl" d="M26 56h68a15 15 0 0 0 1.5-29.9A20 20 0 0 0 61 15a23 23 0 0 0-35.5 13.2A14 14 0 0 0 26 56z"/>${face ? '<g class="cf"><path d="M47 40q3.5 3.2 7 0M66 40q3.5 3.2 7 0M57.5 46q2.5 2 5 0"/><circle cx="44.5" cy="46" r="3.2"/><circle cx="75.5" cy="46" r="3.2"/></g>' : ''}</svg>`;
  const clouds = list => list.map(([top, w, dur, at, face]) => `<div class="cloud" style="top:${top}%;width:${w}px;transform:translateX(${at * 100}vw);animation-duration:${dur}s;animation-delay:-${(dur * at).toFixed(1)}s"><div class="bob" style="animation-delay:-${(top % 9).toFixed(1)}s">${CLOUD(face)}</div></div>`).join('');
  const sky = document.createElement('div'); sky.id = 'sky'; sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = clouds([[14, 96, 210, .15, true], [33, 64, 170, .62, false], [52, 118, 250, .38, false], [70, 78, 190, .85, true], [86, 58, 160, .1, false]]);
  document.body.prepend(sky);
  // Les nuages peuvent être désactivés dans Réglages › Apparence (choix gardé sur ce téléphone).
  const skyBox = $('#skyOn'), setSky = on => document.documentElement.classList.toggle('nosky', !on);
  setSky(localStorage.getItem('sky') !== 'off'); skyBox.checked = localStorage.getItem('sky') !== 'off';
  skyBox.addEventListener('change', () => { localStorage.setItem('sky', skyBox.checked ? 'on' : 'off'); setSky(skyBox.checked) });
  // L'en-tête de l'accueil n'a plus de nuages décoratifs : Nubi y vit (voir renderHeadNubi).
  const hd = null;
  if (hd) { const h = document.createElement('div'); h.className = 'hsky'; h.setAttribute('aria-hidden', 'true'); h.innerHTML = clouds([[6, 70, 150, .55, false], [48, 92, 200, .12, false], [72, 54, 130, .8, false]]); hd.prepend(h) }
  // Changement d'onglet : la page apparaît en douceur.
  document.addEventListener('click', e => { const t = e.target.closest('.tabbar [data-tab]'); if (!t || calm.matches) return; wake(t.querySelector('svg')); requestAnimationFrame(() => { const v = document.querySelector('#scrApp .view:not([hidden])'); if (!v) return; v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter') }) });
}
}
