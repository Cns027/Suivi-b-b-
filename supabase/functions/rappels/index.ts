// Fonction « rappels » : clé publique des notifications, rappels planifiés par famille (vitamines, repas, rendez-vous ;
// toutes les 5 min), transmissions des crèches, notification de test et suppression de compte.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function cfg(k: string) {
  const { data } = await admin.from("private_config").select("v").eq("k", k).maybeSingle();
  return data?.v as string | undefined;
}

// Les clés VAPID sont créées au premier appel et restent dans la base (jamais envoyées à l'app, sauf la publique).
async function vapid() {
  let pub = await cfg("vapid_public"), priv = await cfg("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("private_config").upsert([{ k: "vapid_public", v: k.publicKey }, { k: "vapid_private", v: k.privateKey }], { onConflict: "k", ignoreDuplicates: true });
    pub = await cfg("vapid_public"); priv = await cfg("vapid_private");
  }
  webpush.setVapidDetails(SB_URL, pub!, priv!);
  return pub!;
}

// Envoie une notification aux téléphones donnés : un compte (test) ou les membres d'une famille (rappels).
async function send(payload: Record<string, string>, userIds: string[]) {
  if (!userIds.length) return 0;
  const { data: subs } = await admin.from("push_subs").select("endpoint, sub").in("user_id", userIds);
  let ok = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 3600, urgency: "high" });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint);
      else console.error("push error", code, (e as Error).message);
    }
  }
  return ok;
}

// Vrai si ce rappel n'a pas encore été envoyé (évite les doublons).
async function claim(key: string) {
  const { error } = await admin.from("sent_notifs").insert({ key });
  return !error;
}

function parts(d: Date, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, hm: `${p.hour}:${p.minute}` };
}

// Chaque famille ne reçoit que les rappels de ses propres bébés.
async function runReminders() {
  const [{ data: fams }, { data: mems }, { data: babies }] = await Promise.all([
    admin.from("family").select("id,settings"),
    admin.from("members").select("user_id,family_id"),
    admin.from("babies").select("id,name,settings,profile,family_id").order("sort").order("created_at"),
  ]);
  let sent = 0;
  // Un compte peut faire partie de plusieurs familles : on compte ses familles pour savoir s'il faut nommer le bébé.
  const nFam = new Map<string, number>();
  for (const m of mems ?? []) nFam.set(m.user_id, (nFam.get(m.user_id) ?? 0) + 1);
  for (const f of fams ?? []) {
    const users = (mems ?? []).filter((m) => m.family_id === f.id).map((m) => m.user_id);
    if (!users.length) continue;
    const tz = f.settings?.tz || "Europe/Brussels";
    const mine = (babies ?? []).filter((b) => b.family_id === f.id);
    for (const b of mine) {
      try { sent += await remindBaby(b, tz, mine.length > 1 || users.some((u) => (nFam.get(u) ?? 0) > 1), users); } catch (e) { console.error("rappel", b.id, (e as Error).message); }
    }
  }
  try { sent += await notifyTransmissions(mems ?? [], babies ?? []); } catch (e) { console.error("transmissions", (e as Error).message); }
  await admin.from("sent_notifs").delete().lt("sent_at", new Date(Date.now() - 3 * 86400e3).toISOString());
  return { sent };
}

// Transmission envoyée par une crèche : une notification aux membres de chaque famille reliée (une seule fois).
async function notifyTransmissions(mems: { user_id: string; family_id: number }[], babies: { id: string; name: string; family_id: number }[]) {
  const { data: tr } = await admin.from("transmissions").select("creche_baby,day,sent_at").not("sent_at", "is", null)
    .is("notified_at", null).gte("sent_at", new Date(Date.now() - 12 * 3600e3).toISOString());
  let sent = 0;
  for (const t of tr ?? []) {
    const { data: links } = await admin.from("creche_links").select("baby_id").eq("creche_baby", t.creche_baby);
    if (!links?.length) continue;
    const cb = babies.find((b) => b.id === t.creche_baby);
    const { data: cf } = await admin.from("family").select("name").eq("id", cb?.family_id ?? -1).maybeSingle();
    for (const l of links) {
      const kid = babies.find((b) => b.id === l.baby_id);
      if (!kid) continue;
      const users = mems.filter((m) => m.family_id === kid.family_id).map((m) => m.user_id);
      sent += await send({ title: `${kid.name || "Bébé"} · ${cf?.name || "Crèche"}`, body: "La journée à la crèche est arrivée : repas, sieste, changes et le mot de l'équipe.", tag: `crc-${t.creche_baby}-${t.day}` }, users);
    }
    await admin.from("transmissions").update({ notified_at: new Date().toISOString() }).eq("creche_baby", t.creche_baby).eq("day", t.day);
  }
  return sent;
}

// Rappels d'un bébé : vitamines, biberon, rendez-vous. Avec plusieurs bébés, le prénom est ajouté au titre.
async function remindBaby(b: { id: string; name: string; settings: Record<string, unknown>; profile: Record<string, string> }, tz: string, multi: boolean, users: string[]) {
  const st = (b.settings ?? {}) as { reminders?: { id: string; name: string; time: string }[]; interval?: number; stage?: string; feeding?: string; popo?: string };
  // Enfant de 1 à 3 ans (choisi, ou automatique à partir d'1 an) : pas de rappel biberon.
  const born = b.profile?.birthDate ? Date.parse(b.profile.birthDate + "T12:00") : NaN;
  const big = st.stage === "grand" || (st.stage !== "bebe" && Date.now() - born >= 365 * 864e5);
  const push = (p: Record<string, string>) => send(p, users);
  const who = (t: string) => multi && b.name ? `${b.name} · ${t}` : t;
  const now = new Date(), np = parts(now, tz);
  const { data: evs } = await admin.from("events").select("id,type,t,t_end,rid,ml,kind,qty").eq("baby_id", b.id)
    .gte("t", new Date(now.getTime() - 36 * 3600e3).toISOString()).order("t");
  const list = evs ?? [];
  let sent = 0;

  for (const r of st.reminders ?? []) {
    const [h, m] = String(r.time || "").split(":").map(Number);
    if (Number.isNaN(h)) continue;
    const due = h * 60 + (m || 0);
    if (np.min < due) continue;
    const given = list.some((e) => e.type === "vit" && e.rid === r.id && parts(new Date(e.t), tz).day === np.day);
    if (given) continue;
    if (np.min < due + 60) {
      if (await claim(`vit:${b.id}:${r.id}:${np.day}`)) sent += await push({ title: who(r.name), body: `À donner (prévue à ${r.time})`, tag: `vit-${r.id}` });
    } else if (np.min < due + 180) {
      if (await claim(`vit2:${b.id}:${r.id}:${np.day}`)) sent += await push({ title: who(`${r.name} — pas encore notée`), body: `Elle était prévue à ${r.time}.`, tag: `vit-${r.id}` });
    }
  }

  const iv = big ? 0 : Number(st.interval) || 0;
  // Rappel de repas : dernier biberon, dernière tétée, ou les deux selon l'alimentation choisie.
  const fd = st.feeding || "bib";
  const types = fd === "sein" ? ["sei"] : fd === "mixte" ? ["sei", "bib"] : ["bib"];
  // Popotes commencées : une popote compte aussi comme un repas (sauf si rien n'a été mangé).
  const popo = st.popo === "oui";
  const feeds = list.filter((e) => types.includes(e.type) || (popo && e.type === "rep" && e.qty !== "rien"));
  const lb = feeds[feeds.length - 1];
  const nursingNow = list.some((e) => e.type === "sei" && !e.t_end && now.getTime() - new Date(e.t).getTime() < 3 * 3600e3);
  if (iv && lb && !nursingNow) {
    const ago = now.getTime() - new Date(lb.t).getTime();
    if (ago > iv * 3600e3 && ago < (iv + 3) * 3600e3 && await claim(`bib:${lb.id}`)) {
      const mins = Math.round(ago / 60000), since = `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")}`;
      const SIDE: Record<string, string> = { g: "sein gauche", d: "sein droit", gd: "les deux seins" };
      const what = lb.type === "rep" ? `Dernière popote il y a ${since} (à ${parts(new Date(lb.t), tz).hm})`
        : lb.type === "sei" ? `Dernière tétée il y a ${since} (${SIDE[lb.kind] ?? "sein"} à ${parts(new Date(lb.t), tz).hm})`
        : `Dernier biberon il y a ${since} (${lb.ml} ml à ${parts(new Date(lb.t), tz).hm})`;
      const next = lb.type === "sei" && (lb.kind === "g" || lb.kind === "d") ? ` · prochain sein : ${lb.kind === "g" ? "droit" : "gauche"}` : "";
      sent += await push({ title: who(popo || fd === "mixte" ? "Repas" : fd === "sein" ? "Tétée" : "Biberon"), body: what + next, tag: `bib-${b.id}` });
    }
  }
  // Rendez-vous : la veille à partir de 19 h, puis 1 h avant.
  const KINDS: Record<string, string> = { pediatre: "Pédiatre", osteo: "Ostéo", one: "ONE", vaccin: "Vaccin", autre: "Rendez-vous" };
  const { data: rdvs } = await admin.from("appointments").select("id,at,kind,title,place").eq("baby_id", b.id)
    .gte("at", now.toISOString()).lte("at", new Date(now.getTime() + 30 * 3600e3).toISOString());
  const tomorrow = parts(new Date(now.getTime() + 24 * 3600e3), tz).day;
  for (const r of rdvs ?? []) {
    const at = new Date(r.at), rp = parts(at, tz);
    const name = KINDS[r.kind] + (r.title ? ` · ${r.title}` : "");
    const where = r.place ? ` · ${r.place}` : "";
    const left = at.getTime() - now.getTime();
    if (left <= 65 * 60000) {
      if (await claim(`rdv2:${r.id}`)) sent += await push({ title: who(`Rendez-vous dans ${Math.max(1, Math.round(left / 60000))} min`), body: `${name} à ${rp.hm}${where}`, tag: `rdv-${r.id}` });
    } else if (rp.day === tomorrow && np.min >= 19 * 60) {
      if (await claim(`rdv1:${r.id}`)) sent += await push({ title: who("Rendez-vous demain"), body: `${name} à ${rp.hm}${where}`, tag: `rdv-${r.id}` });
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.has("vapid")) return json({ publicKey: await vapid() });
    if (req.method !== "POST") return json({ error: "method" }, 405);
    await vapid();

    // Appel planifié (pg_cron) : protégé par un secret stocké dans la base.
    const cron = req.headers.get("x-cron-secret");
    if (cron) {
      if (cron !== await cfg("cron_secret")) return json({ error: "forbidden" }, 403);
      return json(await runReminders());
    }

    // Notification de test pour l'utilisateur connecté.
    const body = await req.json().catch(() => ({}));
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);
    if (body.action === "test") {
      const n = await send({ title: "Nubi", body: "Les notifications fonctionnent sur ce téléphone.", tag: "test" }, [user.id]);
      return json({ sent: n });
    }
    // Suppression du compte : chaque famille dont c'est le dernier membre est effacée avec toutes ses données.
    if (body.action === "delete_account") {
      const { data: mine, error: e1 } = await admin.from("members").select("family_id").eq("user_id", user.id);
      if (e1) throw e1;
      for (const m of mine ?? []) {
        const { count } = await admin.from("members").select("user_id", { count: "exact", head: true }).eq("family_id", m.family_id);
        if ((count ?? 0) <= 1) {
          const { error } = await admin.from("family").delete().eq("id", m.family_id);
          if (error) throw error;
        }
      }
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) throw error;
      return json({ deleted: true });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
