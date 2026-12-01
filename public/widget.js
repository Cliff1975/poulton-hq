/*!
 * Poulton Consultancy partner widget
 * One floating icon on a partner's website. Click → Poulton's three services → Enquire → form.
 * Enquiries go to info@poultonconsults.com with the partner in copy, and are logged on the referral tracker.
 *
 * Usage (paste before </body> on the partner site):
 *   <script src="https://YOUR-TRACKER.onrender.com/widget.js" data-partner="kidsology" defer></script>
 * Optional: data-position="right" (default "left"), data-label="Poulton Consultancy"
 */
(function () {
  'use strict';
  var script = document.currentScript || (function () { var s = document.querySelectorAll('script[src*="widget.js"]'); return s[s.length - 1]; })();
  if (!script || window.__poultonWidget) return; window.__poultonWidget = true;
  var PARTNER = (script.getAttribute('data-partner') || '').toLowerCase();
  var API = script.getAttribute('data-api') || new URL(script.src).origin;
  var SIDE = script.getAttribute('data-position') === 'right' ? 'right' : 'left';
  var PARTNER_NAME = script.getAttribute('data-partner-name') || ({ kidsology: 'Kidsology' })[PARTNER] || 'our partner';
  var FALLBACK_KEY = '3231b6c6-e92c-4e45-9fbf-e4f5fb2d85d4'; // Web3Forms → info@poultonconsults.com, used only if the tracker is unreachable

  var SERVICES = [
    { id: 'Educational & Recreational Activities', title: 'Educational & Recreational Activities', sub: 'School trips & learning adventures',
      text: 'Curriculum-aligned school trips and hands-on learning at leading UAE venues, from STEM and sustainability to arts, sport and adventure.',
      img: 'https://static.wixstatic.com/media/4b34b9_c1e86b29a58b4e23911ea4189eec4208~mv2.jpeg', link: 'https://www.poultonconsults.com/career-pathways-and-school-trips' },
    { id: 'Student Career Pathways', title: 'Student Career Pathways', sub: 'Mainstream & Students of Determination',
      text: 'A 12-week programme placing students aged 12+ at partner venues one day a week, to discover their strengths and explore real careers.',
      img: API + '/img/career-pathways.jpg', link: 'https://poultonconsults.com/discover-pathways' },
    { id: 'Corporate Activities', title: 'Corporate Activities', sub: 'Team building, wellbeing & CSR',
      text: 'Team building, leadership development, wellbeing programmes, CSR initiatives and celebrations at premier UAE venues.',
      img: 'https://static.wixstatic.com/media/4b34b9_9dbd606c25a64808911b7328e31cf220~mv2.jpg', link: 'https://www.poultonconsults.com/corporate-programs' }
  ];

  var css = '' +
  ':host{all:initial}*{box-sizing:border-box;margin:0;padding:0}' +
  '.w{font-family:"DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#2d3748;-webkit-text-size-adjust:100%}' +
  '.fab{position:fixed;bottom:max(20px,env(safe-area-inset-bottom));' + SIDE + ':20px;z-index:2147483000;display:flex;align-items:center;gap:10px;flex-direction:' + (SIDE === 'left' ? 'row' : 'row-reverse') + ';border:0;background:none;cursor:pointer;padding:0}' +
  '.dot{width:62px;height:62px;border-radius:50%;background:#1a3a5c;border:3px solid #c8aa6e;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 15px rgba(0,0,0,.25);transition:transform .2s,box-shadow .2s;flex-shrink:0}' +
  '.dot span{font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:22px;color:#c8aa6e;letter-spacing:.5px;line-height:1}' +
  '.fab:hover .dot,.fab:focus-visible .dot{transform:scale(1.06);box-shadow:0 8px 25px rgba(0,0,0,.3)}.fab:focus-visible{outline:none}.fab:focus-visible .dot{outline:3px solid #d4be7f;outline-offset:3px}' +
  '.tag{background:#fff;color:#1a3a5c;font-weight:700;font-size:13px;padding:8px 12px;border-radius:99px;box-shadow:0 4px 15px rgba(0,0,0,.15);white-space:nowrap;border:1px solid #e8dcc0;transition:opacity .3s,transform .3s}' +
  '.tag small{display:block;font-weight:500;color:#4a6785;font-size:11px}' +
  '.tag.off{opacity:0;transform:translateX(' + (SIDE === 'left' ? '-8px' : '8px') + ');pointer-events:none}' +
  '.ov{position:fixed;inset:0;background:rgba(15,28,46,.5);z-index:2147483001;opacity:0;visibility:hidden;transition:opacity .25s}.ov.on{opacity:1;visibility:visible}' +
  '.pn{position:fixed;bottom:96px;' + SIDE + ':20px;width:400px;max-width:calc(100vw - 24px);max-height:calc(100vh - 120px);background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);z-index:2147483002;display:flex;flex-direction:column;overflow:hidden;opacity:0;visibility:hidden;transform:translateY(12px);transition:opacity .25s,transform .25s}' +
  '.pn.on{opacity:1;visibility:visible;transform:none}' +
  '@media(max-width:520px){.pn{left:0;right:0;bottom:0;width:100%;max-width:100%;max-height:92vh;border-radius:16px 16px 0 0;padding-bottom:env(safe-area-inset-bottom)}.tag{display:none}}' +
  '.hd{background:#1a3a5c;color:#fff;padding:16px 18px;border-bottom:3px solid #c8aa6e;display:flex;gap:10px;align-items:flex-start}' +
  '.hd .t{font-family:"Playfair Display",Georgia,serif;font-size:19px;font-weight:700;line-height:1.2}.hd .s{font-size:12px;color:#c8aa6e;margin-top:3px;letter-spacing:.3px}' +
  '.x,.bk{background:rgba(255,255,255,.12);border:0;color:#fff;width:34px;height:34px;border-radius:8px;font-size:18px;cursor:pointer;flex-shrink:0;line-height:1}.x{margin-left:auto}.x:hover,.bk:hover{background:rgba(200,170,110,.35)}' +
  '.bd{overflow-y:auto;padding:14px;flex:1;-webkit-overflow-scrolling:touch}' +
  '.intro{font-size:13px;color:#4a5568;margin:2px 2px 12px;line-height:1.5}' +
  '.c{border:1px solid #ece4d0;border-radius:12px;overflow:hidden;margin-bottom:12px;background:#fff;box-shadow:0 4px 15px rgba(0,0,0,.06)}' +
  '.c img{display:block;width:100%;height:120px;object-fit:cover;background:#e9edf2}' +
  '.c .in{padding:12px 14px 14px}.c h3{font-family:"Playfair Display",Georgia,serif;font-size:16px;color:#1a3a5c;line-height:1.25}' +
  '.c .sub{font-size:11px;color:#b08f4f;font-weight:700;text-transform:uppercase;letter-spacing:.8px;margin:3px 0 6px}.c p{font-size:13px;line-height:1.55;color:#4a5568}' +
  '.row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}' +
  '.btn{display:inline-block;background:#c8aa6e;color:#1a3a5c;font-weight:700;font-size:14px;padding:10px 16px;border-radius:8px;border:0;cursor:pointer;text-decoration:none;font-family:inherit}.btn:hover{background:#d4be7f}' +
  '.lnk{display:inline-block;color:#1a3a5c;font-weight:600;font-size:13px;padding:10px 6px;text-decoration:underline;text-decoration-color:#c8aa6e}' +
  'label{display:block;font-size:12px;font-weight:700;color:#1a3a5c;margin:10px 0 4px}' +
  'input,select,textarea{width:100%;font-family:inherit;font-size:16px;padding:10px 12px;border:1.5px solid #ddd0b0;border-radius:9px;background:#fff;color:#2d3748;-webkit-appearance:none;appearance:none}' +
  'input:focus,select:focus,textarea:focus{outline:none;border-color:#c8aa6e;box-shadow:0 0 0 3px rgba(200,170,110,.18)}textarea{min-height:84px;resize:vertical}' +
  '.g2{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}@media(max-width:380px){.g2{grid-template-columns:1fr}}' +
  '.sel{background:#f8f9fa;border-left:3px solid #c8aa6e;padding:9px 12px;border-radius:0 8px 8px 0;font-size:13px;color:#1a3a5c;margin-bottom:4px}.sel b{display:block;font-size:14px}' +
  '.sub2{width:100%;margin-top:14px;background:#1a3a5c;color:#fff;font-size:15px;padding:13px}.sub2:hover{background:#2c4f73}.sub2[disabled]{opacity:.6;cursor:wait}' +
  '.note{font-size:11px;color:#718096;margin-top:8px;line-height:1.5;text-align:center}.err{color:#c53030;font-size:13px;margin-top:8px;min-height:1em}' +
  '.ok{text-align:center;padding:26px 10px}.ok .ic{width:56px;height:56px;border-radius:50%;background:#c8aa6e;color:#1a3a5c;font-size:28px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-weight:700}' +
  '.ok h3{font-family:"Playfair Display",Georgia,serif;color:#1a3a5c;font-size:20px;margin-bottom:8px}.ok p{font-size:14px;color:#4a5568;line-height:1.6}' +
  '.ft{border-top:1px solid #eee;padding:10px 14px;font-size:12px;color:#4a6785;text-align:center;background:#f8f9fa}.ft a{color:#1a3a5c;font-weight:600}' +
  '.hp{position:absolute;left:-9999px}';

  // Load brand fonts once (harmless if the host already has them)
  if (!document.querySelector('link[data-pc-fonts]')) {
    var lf = document.createElement('link'); lf.rel = 'stylesheet'; lf.setAttribute('data-pc-fonts', '1');
    lf.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;500;600;700&display=swap';
    document.head.appendChild(lf);
  }

  var host = document.createElement('div'); host.id = 'poulton-partner-widget';
  document.body.appendChild(host);
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  root.innerHTML = '<style>' + css + '</style><div class="w">' +
    '<button class="fab" type="button" aria-haspopup="dialog" aria-label="Poulton Consultancy services">' +
      '<span class="dot" aria-hidden="true"><span>PC</span></span>' +
      '<span class="tag" aria-hidden="true">Poulton Consultancy<small>Trips · Career Pathways · Corporate</small></span></button>' +
    '<div class="ov"></div>' +
    '<div class="pn" role="dialog" aria-modal="true" aria-label="Poulton Consultancy">' +
      '<div class="hd"><button class="bk" type="button" aria-label="Back" style="display:none">&#8592;</button><div><div class="t">Poulton Consultancy</div><div class="s">Recommended by ' + esc(PARTNER_NAME) + '</div></div><button class="x" type="button" aria-label="Close">&times;</button></div>' +
      '<div class="bd"></div>' +
      '<div class="ft"><a href="https://www.poultonconsults.com" target="_blank" rel="noopener">poultonconsults.com</a> · <a href="mailto:info@poultonconsults.com">info@poultonconsults.com</a></div>' +
    '</div></div>';

  var $ = function (s) { return root.querySelector(s); };
  var fab = $('.fab'), ov = $('.ov'), pn = $('.pn'), bd = $('.bd'), bk = $('.bk'), tag = $('.tag');
  setTimeout(function () { tag.classList.add('off'); }, 6000);
  fab.addEventListener('mouseenter', function () { tag.classList.remove('off'); });
  fab.addEventListener('mouseleave', function () { tag.classList.add('off'); });

  function list() {
    bk.style.display = 'none';
    bd.innerHTML = '<p class="intro">Poulton Consultancy connects schools, students and organisations with hands-on experiences at leading UAE venues. Choose a service to enquire.</p>' +
      SERVICES.map(function (s, i) {
        return '<div class="c"><img src="' + esc(s.img) + '" alt="' + esc(s.title) + '" loading="lazy" width="400" height="120"><div class="in"><h3>' + esc(s.title) + '</h3><div class="sub">' + esc(s.sub) + '</div><p>' + esc(s.text) + '</p>' +
          '<div class="row"><button class="btn" type="button" data-i="' + i + '">Enquire</button><a class="lnk" href="' + esc(s.link) + '" target="_blank" rel="noopener">Learn more</a></div></div></div>';
      }).join('');
    bd.scrollTop = 0;
  }
  function form(i) {
    var s = SERVICES[i]; bk.style.display = '';
    bd.innerHTML = '<div class="sel">Enquiring about<b>' + esc(s.title) + '</b></div>' +
      '<form novalidate><input class="hp" name="website" tabindex="-1" autocomplete="off">' +
      '<div class="g2"><div><label>First name *</label><input name="first_name" autocomplete="given-name" required></div><div><label>Last name</label><input name="last_name" autocomplete="family-name"></div></div>' +
      '<label>School / Organisation *</label><input name="organisation" autocomplete="organization" required>' +
      '<label>Your role</label><input name="role" placeholder="e.g. Head of Year, HR Manager">' +
      '<div class="g2"><div><label>Email *</label><input name="email" type="email" autocomplete="email" required></div><div><label>Phone / WhatsApp</label><input name="phone" type="tel" autocomplete="tel" placeholder="+971"></div></div>' +
      '<label>Service *</label><select name="interest" required>' + SERVICES.map(function (x) { return '<option' + (x.id === s.id ? ' selected' : '') + '>' + esc(x.id) + '</option>'; }).join('') + '<option>Not sure yet, please advise</option></select>' +
      '<label>Message</label><textarea name="message" placeholder="Group size, year groups, preferred dates or anything else…"></textarea>' +
      '<button class="btn sub2" type="submit">Send enquiry</button><div class="err" role="alert"></div>' +
      '<p class="note">Your enquiry goes to Poulton Consultancy, with ' + esc(PARTNER_NAME) + ' copied in. We reply within 24 hours.</p></form>';
    bd.scrollTop = 0;
    var f = bd.querySelector('form'); f.first_name.focus({ preventScroll: true });
    f.addEventListener('submit', function (e) { e.preventDefault(); submit(f); });
  }
  function done(ref) {
    bk.style.display = 'none';
    bd.innerHTML = '<div class="ok"><div class="ic">&#10003;</div><h3>Thank you</h3><p>Your enquiry has reached Poulton Consultancy' + (ref ? ' (ref ' + esc(ref) + ')' : '') + '. Cliff will be in touch within 24 hours.</p>' +
      '<div class="row" style="justify-content:center;margin-top:16px"><a class="btn" href="https://calendly.com/poultonconsults-info/poulton-consultancy" target="_blank" rel="noopener">Book a free call</a></div></div>';
  }
  function submit(f) {
    var err = f.querySelector('.err'), btn = f.querySelector('.sub2');
    var d = {}; Array.prototype.forEach.call(f.elements, function (el) { if (el.name) d[el.name] = el.value.trim(); });
    if (!d.first_name || !d.organisation || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) { err.textContent = 'Please add your first name, organisation and a valid email.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = 'Sending…';
    d.partner = PARTNER; d.direction = 'inbound'; d.page_url = location.href.slice(0, 380);
    fetch(API + '/api/referrals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.success) done(j.ref); else throw new Error(j.message || 'fail'); })
      .catch(function () {
        // Tracker unreachable: make sure the lead still reaches Poulton
        var fd = new FormData();
        fd.append('access_key', FALLBACK_KEY); fd.append('subject', 'Enquiry via ' + PARTNER_NAME + ' website: ' + d.interest + ' (tracker offline, please log manually)');
        fd.append('from_name', PARTNER_NAME + ' website'); fd.append('email', d.email);
        ['first_name', 'last_name', 'organisation', 'role', 'phone', 'interest', 'message', 'page_url'].forEach(function (k) { fd.append(k, d[k] || '-'); });
        fd.append('partner', PARTNER_NAME);
        fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }).then(function (r) { return r.json(); })
          .then(function (j) { if (j.success) done(''); else throw 0; })
          .catch(function () { btn.disabled = false; btn.textContent = 'Send enquiry'; err.innerHTML = 'Sorry, that didn\'t send. Please email <a href="mailto:info@poultonconsults.com">info@poultonconsults.com</a> or WhatsApp +971 56 274 8890.'; });
      });
  }
  function open() { list(); ov.classList.add('on'); pn.classList.add('on'); fab.setAttribute('aria-expanded', 'true'); setTimeout(function () { var b = bd.querySelector('.btn'); if (b) b.focus({ preventScroll: true }); }, 250); }
  function close() { ov.classList.remove('on'); pn.classList.remove('on'); fab.setAttribute('aria-expanded', 'false'); fab.focus(); }
  fab.addEventListener('click', function () { pn.classList.contains('on') ? close() : open(); });
  ov.addEventListener('click', close); $('.x').addEventListener('click', close); bk.addEventListener('click', list);
  bd.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-i]'); if (b) form(+b.getAttribute('data-i')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pn.classList.contains('on')) close(); });
})();
