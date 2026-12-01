/* Branded email + small page templates. Emails: single column, 600px max, no rgba()/gradients. */
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAVY = '#1a3a5c', GOLD = '#c8aa6e', OFF = '#f8f9fa', TEXT = '#2d3748';
const PHOTO = 'https://static.wixstatic.com/media/4b34b9_a73da981dd364daaa364054f8d46e12c~mv2.png';

function shell(title, inner) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${OFF};font-family:Arial,Helvetica,sans-serif;color:${TEXT}">
<div style="max-width:600px;margin:0 auto;background:#ffffff">
  <div style="background:${NAVY};padding:20px 24px;border-bottom:3px solid ${GOLD}">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#ffffff">Poulton Consultancy</div>
    <div style="font-size:12px;color:${GOLD};letter-spacing:1px;text-transform:uppercase;margin-top:4px">${esc(title)}</div>
  </div>
  <div style="padding:24px;font-size:15px;line-height:1.6">${inner}</div>
  ${signature()}
</div></body></html>`;
}
function signature() {
  return `<div style="padding:20px 24px;border-top:1px solid #e2e8f0;background:${OFF}">
    <img src="${PHOTO}" alt="Cliff Poulton" width="64" style="width:64px;height:auto;border-radius:32px;display:block;margin-bottom:10px">
    <div style="font-weight:bold;color:${NAVY};font-size:15px">Cliff Poulton</div>
    <div style="font-size:13px;color:#4a5568">Founder &amp; Managing Director, Poulton Consultancy L.L.C-FZ</div>
    <div style="font-size:13px;margin-top:6px"><a href="mailto:info@poultonconsults.com" style="color:${NAVY}">info@poultonconsults.com</a> · <a href="https://wa.me/971562748890" style="color:${NAVY}">+971 56 274 8890</a> · <a href="https://www.poultonconsults.com" style="color:${NAVY}">poultonconsults.com</a></div>
  </div>`;
}
function detailsTable(r) {
  const rows = [['Referral ID', r.ref], ['Interested in', r.interest], ['Name', [r.first_name, r.last_name].filter(Boolean).join(' ')],
    ['School / Organisation', r.organisation], ['Role', r.role], ['Email', r.email], ['Phone / WhatsApp', r.phone], ['Message', r.message]]
    .filter(([, v]) => v);
  return `<div style="border:1px solid #e2e8f0;border-left:4px solid ${GOLD};margin:16px 0">${rows.map(([k, v]) =>
    `<div style="padding:9px 14px;border-bottom:1px solid #edf2f7"><div style="font-size:11px;color:#718096;text-transform:uppercase;letter-spacing:1px">${esc(k)}</div>
     <div style="font-size:15px;color:${TEXT};white-space:pre-wrap">${k === 'Email' ? `<a href="mailto:${esc(v)}" style="color:${NAVY}">${esc(v)}</a>` : esc(v)}</div></div>`).join('')}</div>`;
}
function buttons(links) {
  if (!links || !links.length) return '';
  return `<div style="margin:18px 0 6px;font-size:13px;color:#4a5568">One click to update us:</div>` + links.map(l =>
    `<a href="${esc(l.url)}" style="display:block;margin:0 0 8px;padding:11px 14px;background:${NAVY};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;text-align:center;border-radius:6px">${esc(l.label)}</a>`).join('');
}
const textDetails = r => [['Referral ID', r.ref], ['Interested in', r.interest], ['Name', [r.first_name, r.last_name].filter(Boolean).join(' ')],
  ['Organisation', r.organisation], ['Role', r.role], ['Email', r.email], ['Phone', r.phone], ['Message', r.message]]
  .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');

function partnerEmail(r, links, missingPartnerEmail) {
  const intro = missingPartnerEmail
    ? `<p style="background:#fff5e6;border:1px solid ${GOLD};padding:10px 12px"><b>Action needed:</b> ${esc(r.partner_name)} has no email address in the referral tracker yet, so this referral has <b>not</b> been sent to them. Add their email in the tracker (Partners tab), then press <b>Re-send</b> on this referral.</p>`
    : `<p>Hello ${esc(r.partner_name)} team,</p><p>Poulton Consultancy has referred a new enquiry to you through our website. The details are below. Please reply to the enquirer directly (replying to this email goes to them).</p>`;
  const html = shell('Referred by Poulton Consultancy', `${intro}${detailsTable(r)}${buttons(links)}
    <p style="font-size:13px;color:#718096;margin-top:16px">Please quote referral ID <b>${esc(r.ref)}</b> in any booking so it can be matched to our partnership agreement.</p>`);
  const text = `${missingPartnerEmail ? 'ACTION NEEDED: add a partner email in the tracker, then Re-send.\n\n' : `Hello ${r.partner_name} team,\n\nPoulton Consultancy has referred a new enquiry to you.\n\n`}${textDetails(r)}\n\n${(links || []).map(l => l.label + ': ' + l.url).join('\n')}\n\nCliff Poulton, Poulton Consultancy\ninfo@poultonconsults.com · +971 56 274 8890`;
  return { html, text };
}
function inboundEmail(r) {
  const html = shell(`Referred by ${r.partner_name}`, `<p><b>${esc(r.partner_name)}</b> has referred a new enquiry to Poulton Consultancy through the ${esc(r.partner_name)} website. ${esc(r.partner_name)} is copied in. Reply to this email to answer the enquirer directly.</p>${detailsTable(r)}
    ${r.page_url ? `<p style="font-size:12px;color:#718096">Sent from: ${esc(r.page_url)}</p>` : ''}`);
  return { html, text: `Referred by ${r.partner_name}\n\n${textDetails(r)}` };
}
function followupEmail(r, links, days) {
  const sent = r.sent_at ? new Date(r.sent_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dubai' }) : '';
  const html = shell('Referral follow-up', `<p>Hello ${esc(r.partner_name)} team,</p>
    <p>On ${esc(sent)} we referred <b>${esc([r.first_name, r.last_name].filter(Boolean).join(' '))}</b> from <b>${esc(r.organisation)}</b> to you about <b>${esc(r.interest)}</b>. It has been ${days} days, so we are checking in.</p>
    <p>Have you been able to get in touch? Please use a button below, or reply to this email with an update.</p>
    ${buttons(links)}${detailsTable(r)}`);
  return { html, text: `Hello ${r.partner_name} team,\n\nOn ${sent} we referred ${r.first_name} ${r.last_name} (${r.organisation}) about ${r.interest}. Have you been in touch?\n\n${(links || []).map(l => l.label + ': ' + l.url).join('\n')}\n\n${textDetails(r)}` };
}
function introEmail(r, body) {
  const html = shell('Introduction', `<div style="white-space:pre-wrap">${esc(body)}</div><p style="font-size:13px;color:#718096;margin-top:16px">Referral ID: ${esc(r.ref)}</p>`);
  return { html, text: `${body}\n\nReferral ID: ${r.ref}` };
}
const simple = msg => shell('Referral tracker', `<p>${msg}</p>`);

function page(title, msg) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
  <body style="margin:0;font-family:Arial,sans-serif;background:${OFF};display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px;box-sizing:border-box">
  <div style="max-width:440px;background:#fff;border-top:4px solid ${GOLD};border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,.1);padding:28px;text-align:center">
  <div style="font-family:Georgia,serif;font-size:22px;color:${NAVY};margin-bottom:10px">${esc(title)}</div><p style="color:${TEXT};line-height:1.6">${msg}</p>
  <p style="font-size:13px;color:#718096">Poulton Consultancy · info@poultonconsults.com</p></div></body></html>`;
}
function loginPage(err) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Referral Tracker · Sign in</title>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;600&display=swap" rel="stylesheet"></head>
  <body style="margin:0;font-family:'DM Sans',Arial,sans-serif;background:${NAVY};min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box">
  <form method="post" action="/login" style="background:#fff;border-radius:14px;padding:32px 28px;width:100%;max-width:360px;border-top:4px solid ${GOLD}">
  <div style="font-family:'Playfair Display',serif;font-size:24px;color:${NAVY}">Referral Tracker</div>
  <div style="color:#4a6785;font-size:14px;margin:4px 0 20px">Poulton Consultancy</div>
  ${err ? '<div style="color:#c53030;font-size:14px;margin-bottom:10px">Incorrect password.</div>' : ''}
  <label style="font-size:13px;font-weight:600;color:${NAVY}">Password</label>
  <input name="password" type="password" autofocus required style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border:1.5px solid #d9cba6;border-radius:8px;margin:6px 0 16px">
  <button style="width:100%;padding:13px;background:${GOLD};color:${NAVY};font-weight:700;font-size:15px;border:0;border-radius:8px;cursor:pointer">Sign in</button></form></body></html>`;
}

module.exports = { esc, partnerEmail, inboundEmail, followupEmail, introEmail, simple, page, loginPage };
