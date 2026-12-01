/* ═══════════════════════════════════════════════════════════════
   Poulton Consultancy — Referral Tracker
   - Public intake API for website + partner-site widget enquiries
   - Emails partner (To) with Poulton in copy, logs every referral
   - Automatic follow-up to the partner after FOLLOWUP_DAYS (default 7)
   - Manual "I introduced them by email" logging (log only, or send from here)
   - Password-protected dashboard at /admin
   ═══════════════════════════════════════════════════════════════ */
'use strict';
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');
const mailer = require('./lib/mailer');
const tpl = require('./lib/templates');

const PORT = process.env.PORT || 3000;
const POULTON_EMAIL = process.env.POULTON_EMAIL || 'info@poultonconsults.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
// Stable signing secret: SESSION_SECRET if set, otherwise derived from the (private) database URL
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('pc-tracker:' + (process.env.DATABASE_URL || '')).digest('hex');
const FOLLOWUP_DAYS = Number(process.env.FOLLOWUP_DAYS || 7);
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const ALLOWED = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is required'); process.exit(1); }
// Render's Internal Database URL (host like dpg-xxxx-a, no dots) and localhost use plain connections;
// the External URL (…render.com) needs SSL.
const dbHost = (() => { try { return new URL(process.env.DATABASE_URL).hostname; } catch (e) { return ''; } })();
const useSSL = process.env.PGSSL === 'on' || (process.env.PGSSL !== 'off' && dbHost.includes('.') && !/^(localhost|127\.0\.0\.1)$/.test(dbHost));
console.log(`Database host: ${dbHost.split('.')[0] || '(unparsable URL)'} · SSL ${useSSL ? 'on' : 'off'}`);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSSL ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 15000
});
pool.on('error', e => console.error('DB pool error', e.message));
const q = (sql, params) => pool.query(sql, params);

const STATUSES = ['Sent to partner', 'Awaiting partner email', 'Email not sent', 'Partner in contact', 'Meeting booked', 'Won', 'Not proceeding', 'Closed'];
const OPEN_FOR_FOLLOWUP = ['Sent to partner'];

/* ───────────── Database ───────────── */
async function migrate() {
  await q(`
  CREATE TABLE IF NOT EXISTS partners(
    key TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL,
    email TEXT DEFAULT '', cc TEXT DEFAULT '', brand_color TEXT DEFAULT '',
    active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT now());
  CREATE TABLE IF NOT EXISTS referrals(
    id SERIAL PRIMARY KEY, ref TEXT UNIQUE NOT NULL,
    direction TEXT NOT NULL DEFAULT 'outbound',      -- outbound: Poulton -> partner | inbound: partner -> Poulton
    source TEXT NOT NULL DEFAULT 'website',          -- website | partner-widget | manual
    partner_key TEXT, partner_name TEXT,
    first_name TEXT, last_name TEXT, organisation TEXT, role TEXT,
    email TEXT, phone TEXT, interest TEXT, message TEXT,
    status TEXT NOT NULL DEFAULT 'Sent to partner',
    partner_emailed BOOLEAN DEFAULT FALSE, email_error TEXT DEFAULT '',
    sent_at TIMESTAMPTZ, followup_enabled BOOLEAN DEFAULT TRUE, followup_sent_at TIMESTAMPTZ,
    notes TEXT DEFAULT '', page_url TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
  CREATE TABLE IF NOT EXISTS events(
    id SERIAL PRIMARY KEY, referral_id INT REFERENCES referrals(id) ON DELETE CASCADE,
    at TIMESTAMPTZ DEFAULT now(), type TEXT, detail TEXT);
  CREATE INDEX IF NOT EXISTS idx_ref_partner ON referrals(partner_key);
  CREATE INDEX IF NOT EXISTS idx_ref_created ON referrals(created_at DESC);`);
  // Seed partners (never overwrites emails you have edited in the dashboard)
  const seed = require('./partners.seed.json');
  for (const p of seed) {
    await q(`INSERT INTO partners(key,name,code,email,cc,brand_color) VALUES($1,$2,$3,$4,$5,$6)
             ON CONFLICT (key) DO NOTHING`, [p.key, p.name, p.code, p.email || '', p.cc || '', p.brand_color || '']);
    // Fill in a partner email from the seed only if it is still blank (never overwrites dashboard edits)
    if (p.email) await q(`UPDATE partners SET email=$2 WHERE key=$1 AND COALESCE(email,'')=''`, [p.key, p.email]);
  }
}
const logEvent = (id, type, detail) => q('INSERT INTO events(referral_id,type,detail) VALUES($1,$2,$3)', [id, type, detail || '']);
const getPartner = async key => (await q('SELECT * FROM partners WHERE key=$1', [key])).rows[0];

function makeRef(code) {
  const d = new Date(), m = String(d.getMonth() + 1).padStart(2, '0');
  return `PC-${code}-${d.getFullYear()}${m}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}
const clean = (v, max = 2000) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, max);
const isEmail = e => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(e);
const emailList = s => String(s || '').split(/[;,]/).map(x => x.trim()).filter(isEmail);

/* ───────────── Signed links (partner one-click status updates) ───────────── */
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex').slice(0, 24);
function statusLinks(ref) {
  if (!PUBLIC_URL) return [];
  return [['contacted', 'We are in contact'], ['meeting', 'Meeting booked'], ['won', 'Booked / won'], ['notproceeding', 'Not proceeding']]
    .map(([k, label]) => ({ label, url: `${PUBLIC_URL}/r/${encodeURIComponent(ref)}/${k}/${sign(ref + ':' + k)}` }));
}
const LINK_STATUS = { contacted: 'Partner in contact', meeting: 'Meeting booked', won: 'Won', notproceeding: 'Not proceeding' };

/* ───────────── Email sending for a referral ───────────── */
async function sendReferralEmails(r, partner, opts = {}) {
  const base = { replyTo: isEmail(r.email) ? r.email : undefined };
  let to, cc, subject, html, text;
  if (r.direction === 'inbound') {
    // Enquiry from a partner's website about Poulton services: to Cliff, partner in copy
    to = [POULTON_EMAIL];
    cc = partner ? emailList(partner.email).concat(emailList(partner.cc)) : [];
    subject = `Referred by ${r.partner_name}: ${r.interest} (${r.ref})`;
    ({ html, text } = tpl.inboundEmail(r));
  } else if (r.source === 'manual' && opts.introBody) {
    to = [r.email].filter(isEmail).concat(emailList(partner && partner.email));
    cc = [POULTON_EMAIL].concat(emailList(partner && partner.cc));
    subject = opts.introSubject || `Introduction: ${r.organisation || r.first_name} and ${r.partner_name} (${r.ref})`;
    ({ html, text } = tpl.introEmail(r, opts.introBody));
  } else {
    const pEmails = partner ? emailList(partner.email) : [];
    if (!pEmails.length) {
      // No partner email yet: send to Poulton only so the lead is never lost
      to = [POULTON_EMAIL]; cc = [];
      subject = `[Add partner email] Referral for ${r.partner_name}: ${r.interest} (${r.ref})`;
      ({ html, text } = tpl.partnerEmail(r, [], true));
    } else {
      to = pEmails; cc = [POULTON_EMAIL].concat(emailList(partner.cc));
      subject = `Referred by Poulton Consultancy: ${r.interest} (${r.ref})`;
      ({ html, text } = tpl.partnerEmail(r, statusLinks(r.ref), false));
    }
  }
  cc = [...new Set(cc.filter(e => !to.includes(e)))];
  await mailer.send({ ...base, to, cc, subject, html, text });
  return { to, cc };
}

async function sendFollowup(r) {
  const partner = await getPartner(r.partner_key);
  const pEmails = partner ? emailList(partner.email) : [];
  if (!pEmails.length) throw new Error('Partner has no email address');
  const cc = [POULTON_EMAIL].concat(emailList(partner.cc)).filter(e => !pEmails.includes(e));
  const { html, text } = tpl.followupEmail(r, statusLinks(r.ref), FOLLOWUP_DAYS);
  await mailer.send({ to: pEmails, cc, replyTo: POULTON_EMAIL, subject: `Follow-up: Poulton Consultancy referral ${r.ref} (${r.organisation || r.first_name})`, html, text });
  await q('UPDATE referrals SET followup_sent_at=now(), updated_at=now() WHERE id=$1', [r.id]);
  await logEvent(r.id, 'followup', `Follow-up sent to ${pEmails.join(', ')} (cc ${cc.join(', ')})`);
}

async function runFollowups() {
  const due = (await q(`SELECT r.* FROM referrals r JOIN partners p ON p.key=r.partner_key AND p.email<>''
     WHERE r.direction='outbound' AND r.followup_enabled AND r.partner_emailed
     AND r.followup_sent_at IS NULL AND r.status = ANY($1) AND r.sent_at <= now() - ($2 || ' days')::interval`,
     [OPEN_FOR_FOLLOWUP, String(FOLLOWUP_DAYS)])).rows;
  let sent = 0;
  for (const r of due) {
    try { await sendFollowup(r); sent++; } catch (e) { await logEvent(r.id, 'error', 'Follow-up failed: ' + e.message); }
  }
  if (due.length) console.log(`[followups] due=${due.length} sent=${sent}`);
  return { due: due.length, sent };
}

/* ───────────── Create referral (shared by public + manual) ───────────── */
async function createReferral(input, opts = {}) {
  const partner = await getPartner(input.partner_key);
  if (!partner) { const e = new Error('Unknown partner'); e.status = 400; throw e; }
  const ref = makeRef(partner.code);
  const direction = input.direction === 'inbound' ? 'inbound' : 'outbound';
  const row = (await q(`INSERT INTO referrals(ref,direction,source,partner_key,partner_name,first_name,last_name,organisation,role,email,phone,interest,message,status,followup_enabled,notes,page_url,sent_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
    [ref, direction, input.source, partner.key, partner.name, input.first_name, input.last_name, input.organisation, input.role,
     input.email, input.phone, input.interest, input.message,
     direction === 'inbound' ? 'Received by Poulton' : 'Sent to partner',
     direction === 'outbound' && input.followup_enabled !== false, input.notes || '', input.page_url || '',
     input.sent_at || null])).rows[0];
  await logEvent(row.id, 'created', `${input.source} ${direction} referral${input.sent_at ? ' (introduced ' + new Date(input.sent_at).toISOString().slice(0, 10) + ')' : ''}`);

  if (opts.skipEmail) {
    // Manual "I already emailed them" — counts as sent on the date given
    await q(`UPDATE referrals SET partner_emailed=TRUE, sent_at=COALESCE(sent_at, now()) WHERE id=$1`, [row.id]);
    await logEvent(row.id, 'logged', 'Introduction logged manually (email sent outside the tracker)');
  } else {
    try {
      const { to, cc } = await sendReferralEmails(row, partner, opts);
      const toPartner = direction === 'inbound' || emailList(partner.email).length > 0;
      await q(`UPDATE referrals SET partner_emailed=$2, sent_at=COALESCE(sent_at, now()), status=$3, updated_at=now() WHERE id=$1`,
        [row.id, toPartner, direction === 'inbound' ? 'Received by Poulton' : (toPartner ? 'Sent to partner' : 'Awaiting partner email')]);
      await logEvent(row.id, 'email', `Emailed to ${to.join(', ')}${cc.length ? ' (cc ' + cc.join(', ') + ')' : ''}`);
    } catch (e) {
      console.error('email failed', e);
      await q(`UPDATE referrals SET email_error=$2, status=CASE WHEN direction='outbound' THEN 'Email not sent' ELSE status END WHERE id=$1`, [row.id, e.message.slice(0, 500)]);
      await logEvent(row.id, 'error', 'Email failed: ' + e.message);
      const err = new Error('saved-but-email-failed'); err.ref = ref; throw err;
    }
  }
  return (await q('SELECT * FROM referrals WHERE id=$1', [row.id])).rows[0];
}

/* ───────────── App ───────────── */
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));

function cors(req, res, next) {
  const o = req.headers.origin;
  if (o && (ALLOWED.includes('*') || ALLOWED.some(a => a === o || (a.startsWith('*.') && o.endsWith(a.slice(1)))))) {
    res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}
const hits = new Map();
function rateLimit(req, res, next) {
  const k = req.ip, now = Date.now(), arr = (hits.get(k) || []).filter(t => now - t < 60_000);
  arr.push(now); hits.set(k, arr);
  if (arr.length > 8) return res.status(429).json({ success: false, message: 'Too many requests, please try again shortly.' });
  next();
}

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/img', express.static(path.join(__dirname, 'public/img'), { maxAge: '7d' }));
app.get('/widget.js', (req, res) => {
  res.type('application/javascript').set('Cache-Control', 'public, max-age=600')
    .sendFile(path.join(__dirname, 'public/widget.js'));
});

app.get('/card.js', (req, res) => {
  res.type('application/javascript').set('Cache-Control', 'public, max-age=600')
    .sendFile(path.join(__dirname, 'public/card.js'));
});
/* Poulton services page for a partner's website (e.g. /p/kidsology) */
app.get('/p/:partner', (req, res) => {
  const key = String(req.params.partner || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const file = path.join(__dirname, 'public/partner-pages', key + '.html');
  res.sendFile(file, err => { if (err) res.status(404).send(tpl.page('Not found', 'This page is not available.')); });
});

/* Public: list active partners (name only — used by website to label forms) */
app.get('/api/partners', cors, async (req, res) => {
  const rows = (await q('SELECT key,name FROM partners WHERE active ORDER BY name')).rows;
  res.json(rows);
});

/* Public: submit a referral (website partner forms + partner-site widget) */
app.options('/api/referrals', cors);
app.post('/api/referrals', cors, rateLimit, async (req, res) => {
  const b = req.body || {};
  if (b.website || b.botcheck) return res.json({ success: true, ref: 'PC-OK' }); // honeypot
  const input = {
    partner_key: clean(b.partner, 40).toLowerCase(), direction: b.direction === 'inbound' ? 'inbound' : 'outbound',
    source: b.direction === 'inbound' ? 'partner-widget' : 'website',
    first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80), organisation: clean(b.organisation, 160),
    role: clean(b.role, 120), email: clean(b.email, 160).toLowerCase(), phone: clean(b.phone, 40),
    interest: clean(b.interest, 160), message: clean(b.message, 4000), page_url: clean(b.page_url, 400)
  };
  if (!input.first_name || !input.organisation || !isEmail(input.email) || !input.interest || !input.partner_key)
    return res.status(400).json({ success: false, message: 'Please complete all required fields.' });
  try {
    const r = await createReferral(input);
    res.json({ success: true, ref: r.ref });
  } catch (e) {
    // Logged, but email could not be sent: tell the website to use its inbox backup so no lead is lost
    if (e.message === 'saved-but-email-failed') return res.status(502).json({ success: false, logged: true, ref: e.ref, message: 'Email unavailable' });
    res.status(e.status || 500).json({ success: false, message: e.status ? e.message : 'Server error' });
  }
});

/* Partner one-click status update from the email */
app.get('/r/:ref/:k/:sig', async (req, res) => {
  const { ref, k, sig } = req.params;
  const okSig = sig.length === 24 && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(ref + ':' + k)));
  if (!okSig || !LINK_STATUS[k]) return res.status(400).send(tpl.page('Link not valid', 'This link is not valid. Please reply to the email instead.'));
  const r = (await q('SELECT * FROM referrals WHERE ref=$1', [ref])).rows[0];
  if (!r) return res.status(404).send(tpl.page('Not found', 'We could not find that referral.'));
  await q('UPDATE referrals SET status=$2, updated_at=now() WHERE id=$1', [r.id, LINK_STATUS[k]]);
  await logEvent(r.id, 'partner-update', `Partner set status: ${LINK_STATUS[k]}`);
  try {
    await mailer.send({ to: [POULTON_EMAIL], subject: `Referral ${ref} updated by ${r.partner_name}: ${LINK_STATUS[k]}`,
      html: tpl.simple(`${tpl.esc(r.partner_name)} marked referral <b>${tpl.esc(ref)}</b> (${tpl.esc(r.organisation)}) as <b>${tpl.esc(LINK_STATUS[k])}</b>.`),
      text: `${r.partner_name} marked referral ${ref} as ${LINK_STATUS[k]}.` });
  } catch (e) { /* non-fatal */ }
  res.send(tpl.page('Thank you', `Referral <b>${tpl.esc(ref)}</b> is now marked as <b>${tpl.esc(LINK_STATUS[k])}</b>. Poulton Consultancy has been notified.`));
});

/* ───────────── Admin auth ───────────── */
function token() { const exp = Date.now() + 12 * 3600e3; return exp + '.' + sign('admin:' + exp); }
function authed(req) {
  const m = /(?:^|;\s*)pc_admin=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  return sig && Number(exp) > Date.now() && sig === sign('admin:' + exp);
}
const requireAuth = (req, res, next) => authed(req) ? next() : (req.path.startsWith('/api') || req.originalUrl.startsWith('/api')
  ? res.status(401).json({ error: 'auth' }) : res.redirect('/login'));

app.get('/', (req, res) => res.redirect('/admin'));
app.get('/login', (req, res) => res.send(tpl.loginPage(req.query.e)));
app.post('/login', rateLimit, (req, res) => {
  const pw = String(req.body.password || '');
  const ok = ADMIN_PASSWORD && pw.length === ADMIN_PASSWORD.length && crypto.timingSafeEqual(Buffer.from(pw), Buffer.from(ADMIN_PASSWORD));
  if (!ok) return res.redirect('/login?e=1');
  res.setHeader('Set-Cookie', `pc_admin=${encodeURIComponent(token())}; HttpOnly; Path=/; Max-Age=43200; SameSite=Lax${req.secure ? '; Secure' : ''}`);
  res.redirect('/admin');
});
app.get('/logout', (req, res) => { res.setHeader('Set-Cookie', 'pc_admin=; Path=/; Max-Age=0'); res.redirect('/login'); });
app.get('/admin', requireAuth, (req, res) => res.sendFile(path.join(__dirname, 'public/admin.html')));

/* ───────────── Admin API ───────────── */
const admin = express.Router();
admin.use(requireAuth);
admin.get('/meta', (req, res) => res.json({ statuses: STATUSES.concat(['Received by Poulton']), followupDays: FOLLOWUP_DAYS, poultonEmail: POULTON_EMAIL, mailer: mailer.describe() }));
admin.get('/referrals', async (req, res) => {
  const rows = (await q(`SELECT r.*, CASE WHEN r.direction='outbound' AND r.followup_enabled AND r.partner_emailed AND r.followup_sent_at IS NULL
     AND r.status = ANY($1) THEN r.sent_at + ($2 || ' days')::interval END AS followup_due_at
     FROM referrals r ORDER BY r.created_at DESC LIMIT 2000`, [OPEN_FOR_FOLLOWUP, String(FOLLOWUP_DAYS)])).rows;
  res.json(rows);
});
admin.get('/referrals/:id/events', async (req, res) => res.json((await q('SELECT * FROM events WHERE referral_id=$1 ORDER BY at', [req.params.id])).rows));
admin.patch('/referrals/:id', async (req, res) => {
  const r = (await q('SELECT * FROM referrals WHERE id=$1', [req.params.id])).rows[0]; if (!r) return res.sendStatus(404);
  const b = req.body || {}, changes = [];
  if (b.status && b.status !== r.status) { await q('UPDATE referrals SET status=$2 WHERE id=$1', [r.id, clean(b.status, 60)]); changes.push('Status → ' + b.status); }
  if (typeof b.notes === 'string' && b.notes !== r.notes) { await q('UPDATE referrals SET notes=$2 WHERE id=$1', [r.id, clean(b.notes, 4000)]); changes.push('Notes updated'); }
  if (typeof b.followup_enabled === 'boolean' && b.followup_enabled !== r.followup_enabled) { await q('UPDATE referrals SET followup_enabled=$2 WHERE id=$1', [r.id, b.followup_enabled]); changes.push('Follow-up ' + (b.followup_enabled ? 'on' : 'off')); }
  if (changes.length) { await q('UPDATE referrals SET updated_at=now() WHERE id=$1', [r.id]); await logEvent(r.id, 'edit', changes.join('; ')); }
  res.json({ ok: true });
});
admin.post('/referrals/:id/followup', async (req, res) => {
  const r = (await q('SELECT * FROM referrals WHERE id=$1', [req.params.id])).rows[0]; if (!r) return res.sendStatus(404);
  try { await sendFollowup(r); res.json({ ok: true }); } catch (e) { res.status(400).json({ error: e.message }); }
});
admin.post('/referrals/:id/resend', async (req, res) => {
  const r = (await q('SELECT * FROM referrals WHERE id=$1', [req.params.id])).rows[0]; if (!r) return res.sendStatus(404);
  const partner = await getPartner(r.partner_key);
  try {
    const { to, cc } = await sendReferralEmails(r, partner);
    const toPartner = r.direction === 'inbound' || emailList(partner && partner.email).length > 0;
    await q(`UPDATE referrals SET partner_emailed=$2, sent_at=now(), email_error='', status=CASE WHEN status IN ('Awaiting partner email','Email not sent') AND $2 THEN 'Sent to partner' ELSE status END, updated_at=now() WHERE id=$1`, [r.id, toPartner]);
    await logEvent(r.id, 'email', `Re-sent to ${to.join(', ')}${cc.length ? ' (cc ' + cc.join(', ') + ')' : ''}`);
    res.json({ ok: true });
  } catch (e) { await logEvent(r.id, 'error', 'Re-send failed: ' + e.message); res.status(500).json({ error: e.message }); }
});
admin.delete('/referrals/:id', async (req, res) => { await q('DELETE FROM referrals WHERE id=$1', [req.params.id]); res.json({ ok: true }); });

/* Manual introduction: mode 'log' (already emailed) or 'send' (send the intro from here) */
admin.post('/manual', async (req, res) => {
  const b = req.body || {};
  const input = {
    partner_key: clean(b.partner, 40), direction: 'outbound', source: 'manual',
    first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80), organisation: clean(b.organisation, 160),
    role: clean(b.role, 120), email: clean(b.email, 160).toLowerCase(), phone: clean(b.phone, 40),
    interest: clean(b.interest, 160) || 'Introduction', message: clean(b.message, 4000), notes: clean(b.notes, 4000),
    followup_enabled: b.followup_enabled !== false,
    sent_at: b.mode === 'log' && b.sent_date ? new Date(b.sent_date + 'T09:00:00+04:00') : null
  };
  if (!input.partner_key || !(input.first_name || input.organisation)) return res.status(400).json({ error: 'Partner and contact name or organisation are required' });
  if (b.mode === 'send' && !isEmail(input.email)) return res.status(400).json({ error: 'A valid contact email is needed to send the introduction' });
  try {
    const r = await createReferral(input, b.mode === 'log' ? { skipEmail: true } : { introBody: clean(b.intro_body, 6000), introSubject: clean(b.intro_subject, 200) });
    res.json({ ok: true, ref: r.ref });
  } catch (e) { res.status(e.status || 500).json({ error: e.message === 'saved-but-email-failed' ? 'Saved, but the email failed to send — check the email settings' : e.message }); }
});

admin.get('/partners', async (req, res) => res.json((await q('SELECT * FROM partners ORDER BY name')).rows));
admin.put('/partners/:key', async (req, res) => {
  const b = req.body || {}, key = clean(req.params.key, 40).toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!key || !b.name) return res.status(400).json({ error: 'Name required' });
  const emails = clean(b.email, 300), cc = clean(b.cc, 300);
  for (const e of [emails, cc].join(',').split(/[;,]/).map(x => x.trim()).filter(Boolean)) if (!isEmail(e)) return res.status(400).json({ error: 'Not a valid email: ' + e });
  await q(`INSERT INTO partners(key,name,code,email,cc,brand_color,active) VALUES($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT(key) DO UPDATE SET name=$2,code=$3,email=$4,cc=$5,brand_color=$6,active=$7`,
    [key, clean(b.name, 120), clean(b.code || key.slice(0, 3), 6).toUpperCase(), emails, cc, clean(b.brand_color, 12), b.active !== false]);
  // Any referrals that were waiting for this partner's email can now be sent from the dashboard (Re-send)
  res.json({ ok: true });
});
admin.post('/run-followups', async (req, res) => res.json(await runFollowups()));
admin.post('/test-email', async (req, res) => {
  try { await mailer.send({ to: [POULTON_EMAIL], subject: 'Referral tracker: test email', html: tpl.simple('Your referral tracker can send email. ✓'), text: 'Your referral tracker can send email.' }); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.use('/api/admin', admin);

/* ───────────── Start ───────────── */
migrate().then(() => {
  app.listen(PORT, () => console.log(`Referral tracker on :${PORT} (mail: ${mailer.describe()})`));
  setTimeout(runFollowups, 15_000);
  setInterval(runFollowups, 60 * 60 * 1000); // hourly check
}).catch(e => { console.error('Startup failed', e); process.exit(1); });

module.exports = { app, runFollowups };
