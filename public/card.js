/*!
 * Poulton Consultancy partner card
 * One card on a partner's home page. Click → Poulton's four services open in a panel → Enquire → form.
 * Enquiries go to info@poultonconsults.com, referred by the partner (partner in copy), logged on the referral tracker.
 *
 * Usage: put this where the card should appear on the partner's page:
 *   <div id="poulton-card"></div>
 *   <script src="https://poulton-referral-tracker.onrender.com/card.js" data-partner="kidsology" defer></script>
 */
(function () {
  'use strict';
  var script = document.currentScript || (function () { var s = document.querySelectorAll('script[src*="card.js"]'); return s[s.length - 1]; })();
  if (!script) return;
  var PARTNER = (script.getAttribute('data-partner') || 'kidsology').toLowerCase();
  var ORIGIN = new URL(script.src).origin;
  var PAGE = ORIGIN + '/p/' + encodeURIComponent(PARTNER);
  var BG = 'https://static.wixstatic.com/media/4b34b9_0920be26563f447a9c8c3e622c25c252~mv2.jpg/v1/fill/w_700,h_520,al_c,q_85,enc_auto/4b34b9_0920be26563f447a9c8c3e622c25c252~mv2.jpg';

  var mount = document.getElementById(script.getAttribute('data-target') || 'poulton-card');
  if (!mount) { mount = document.createElement('div'); script.parentNode.insertBefore(mount, script); }
  if (script.getAttribute('data-card') === 'none') mount.style.display = 'none';
  var root = mount.attachShadow ? mount.attachShadow({ mode: 'open' }) : mount;

  if (!document.querySelector('link[data-pc-fonts]')) {
    var lf = document.createElement('link'); lf.rel = 'stylesheet'; lf.setAttribute('data-pc-fonts', '1');
    lf.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;600;700&display=swap';
    document.head.appendChild(lf);
  }

  root.innerHTML = '<style>' +
    ':host{display:block}*{box-sizing:border-box;margin:0;padding:0}' +
    '.card{display:flex;flex-direction:column;gap:8px;width:100%;max-width:300px;min-height:200px;padding:20px 18px;border-radius:14px;border:0;border-top:3px solid #c8aa6e;text-align:left;cursor:pointer;font-family:"DM Sans",Arial,sans-serif;color:#fff;' +
      'background:linear-gradient(rgba(17,28,66,.35),rgba(17,28,66,.85)),url("' + BG + '") 50% 40%/cover no-repeat;box-shadow:0 4px 15px rgba(0,0,0,.1);transition:transform .25s,box-shadow .25s;text-decoration:none}' +
    '.card:hover{transform:translateY(-4px);box-shadow:0 8px 25px rgba(0,0,0,.15)}.card:focus-visible{outline:3px solid #c8aa6e;outline-offset:3px}' +
    '.top{display:flex;align-items:center;gap:12px}' +
    '.bm{flex:0 0 46px;width:46px;height:46px;border-radius:10px;background:#c8aa6e;color:#1a3a5c;display:flex;align-items:center;justify-content:center;font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;font-size:1.25rem}' +
    'h3{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:1.35rem;line-height:1.15;color:#fff;text-shadow:0 1px 3px rgba(10,20,50,.9)}' +
    '.bl{font-size:.78rem;color:#fff;text-shadow:0 1px 3px rgba(10,20,50,.9)}' +
    '.bt{font-size:.9rem;flex-grow:1;min-height:2.6em;color:#fff;text-shadow:0 1px 3px rgba(10,20,50,.9),0 0 10px rgba(10,20,50,.6)}' +
    '.bgo{font-size:.88rem;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(10,20,50,.9)}.bgo::after{content:" \\2192";color:#c8aa6e}' +
    '.ov{position:fixed;inset:0;z-index:2147483000;background:rgba(15,28,46,.6);display:none;align-items:center;justify-content:center;padding:24px}' +
    '.ov.on{display:flex}' +
    '.win{position:relative;width:100%;max-width:1200px;height:100%;max-height:92vh;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '.win iframe{display:block;width:100%;height:100%;border:0;background:#f8f9fa}' +
    '.x{position:absolute;top:10px;right:10px;z-index:2;width:40px;height:40px;border-radius:50%;border:2px solid #c8aa6e;background:#1a3a5c;color:#fff;font-size:22px;line-height:1;cursor:pointer;box-shadow:0 4px 15px rgba(0,0,0,.25)}' +
    '@media(max-width:600px){.ov{padding:0}.win{max-height:none;border-radius:0}.card{max-width:none}}' +
    '</style>' +
    '<a class="card" href="' + PAGE + '" target="_blank" rel="noopener" aria-haspopup="dialog">' +
      '<div class="top"><div class="bm" aria-hidden="true">P</div><div><h3>Poulton Consultancy</h3><div class="bl">Dubai, UAE</div></div></div>' +
      '<div class="bt">School trips, career pathways, corporate activities and sponsorship</div>' +
      '<span class="bgo">View services</span></a>' +
    '<div class="ov" role="dialog" aria-modal="true" aria-label="Poulton Consultancy services"><div class="win">' +
      '<button class="x" type="button" aria-label="Close">&times;</button><iframe title="Poulton Consultancy services" loading="lazy"></iframe></div></div>';

  var card = root.querySelector('.card'), ov = root.querySelector('.ov'), fr = root.querySelector('iframe'), x = root.querySelector('.x');
  var prevOverflow = '';
  function open(e) {
    e.preventDefault();
    if (!fr.getAttribute('src')) fr.src = PAGE + '?embed=1';
    ov.classList.add('on'); prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { x.focus(); }, 50);
  }
  function close() { ov.classList.remove('on'); document.documentElement.style.overflow = prevOverflow; card.focus(); }
  card.addEventListener('click', open);
  // Any other element on the page can open the panel too, e.g. the Poulton logo in a partners row:
  //   <a href="#" data-poulton-services>…</a>
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-poulton-services]');
    if (t) open(e);
  });
  x.addEventListener('click', close);
  ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) close(); });
})();
