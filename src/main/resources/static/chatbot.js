/**
 * MedBot — Smart Medicine Assistant
 * Knows the user's actual medicines, detects interactions,
 * answers dosage questions, and shows upcoming reminders.
 */
(function () {
  'use strict';

  /* ── User medicine context ──────────────────────────────── */
  var userMeds = [];
  var medsLoaded = false;

  function loadUserMeds() {
    var token = typeof getToken === 'function' ? getToken() : localStorage.getItem('token');
    if (!token) return;
    fetch('/api/medicines', { headers: { 'Authorization': 'Bearer ' + token } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (meds) { userMeds = meds || []; medsLoaded = true; })
      .catch(function () {});
  }

  /* ── Drug interaction database ──────────────────────────── */
  var INTERACTIONS = [
    { a: 'warfarin',    b: 'aspirin',      severity: 'HIGH',   msg: '⚠️ <b>Warfarin + Aspirin</b>: Significantly increased bleeding risk. Consult your doctor immediately.' },
    { a: 'warfarin',    b: 'ibuprofen',    severity: 'HIGH',   msg: '⚠️ <b>Warfarin + Ibuprofen</b>: Increased bleeding risk. Avoid NSAIDs with warfarin.' },
    { a: 'warfarin',    b: 'naproxen',     severity: 'HIGH',   msg: '⚠️ <b>Warfarin + Naproxen</b>: Increased bleeding risk.' },
    { a: 'metformin',   b: 'alcohol',      severity: 'HIGH',   msg: '⚠️ <b>Metformin + Alcohol</b>: Risk of lactic acidosis. Avoid alcohol.' },
    { a: 'simvastatin', b: 'amiodarone',   severity: 'HIGH',   msg: '⚠️ <b>Simvastatin + Amiodarone</b>: Risk of myopathy/rhabdomyolysis.' },
    { a: 'digoxin',     b: 'amiodarone',   severity: 'HIGH',   msg: '⚠️ <b>Digoxin + Amiodarone</b>: Digoxin toxicity risk. Monitor levels closely.' },
    { a: 'clopidogrel', b: 'omeprazole',   severity: 'MEDIUM', msg: '⚠️ <b>Clopidogrel + Omeprazole</b>: Reduced antiplatelet effect.' },
    { a: 'lisinopril',  b: 'potassium',    severity: 'MEDIUM', msg: '⚠️ <b>Lisinopril + Potassium</b>: Risk of hyperkalemia (high potassium).' },
    { a: 'ssri',        b: 'tramadol',     severity: 'HIGH',   msg: '⚠️ <b>SSRI + Tramadol</b>: Serotonin syndrome risk.' },
    { a: 'methotrexate',b: 'ibuprofen',    severity: 'HIGH',   msg: '⚠️ <b>Methotrexate + Ibuprofen</b>: Increased methotrexate toxicity.' },
    { a: 'lithium',     b: 'ibuprofen',    severity: 'HIGH',   msg: '⚠️ <b>Lithium + Ibuprofen</b>: Lithium toxicity risk.' },
    { a: 'ciprofloxacin',b:'antacid',      severity: 'MEDIUM', msg: '⚠️ <b>Ciprofloxacin + Antacids</b>: Reduced antibiotic absorption. Take 2h apart.' }
  ];

  function checkInteractions(meds) {
    var names = meds.map(function (m) { return (m.name || '').toLowerCase(); });
    var found = [];
    INTERACTIONS.forEach(function (pair) {
      var hasA = names.some(function (n) { return n.indexOf(pair.a) !== -1; });
      var hasB = names.some(function (n) { return n.indexOf(pair.b) !== -1; });
      if (hasA && hasB) found.push(pair);
    });
    return found;
  }

  /* ── Smart reply engine ─────────────────────────────────── */
  var WELCOME = '👋 Hi! I\'m <b>MedBot</b>, your personal medicine assistant.<br>I know your medicines and can help with interactions, dosages, reminders, and more. What can I help you with?';
  var FALLBACK = '🤔 I\'m not sure about that. Try asking about your medicines, interactions, upcoming reminders, or dosage info.';

  function smartReply(text) {
    var lower = text.trim().toLowerCase();
    if (!lower) return FALLBACK;

    /* ── My medicines ── */
    if (/my medicine|what.*taking|list.*med|show.*med|med.*list/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading your medicines... please try again in a moment.';
      if (!userMeds.length) return '💊 You haven\'t added any medicines yet. Go to <b>My medicines</b> on the dashboard to add some.';
      var lines = userMeds.map(function (m) {
        return '• <b>' + esc(m.name) + '</b> — ' + m.dosage + ' ' + esc(m.dosageUnit)
          + ' (' + esc(m.frequency) + ')'
          + (m.isHighRisk ? ' <span style="color:#dc2626;font-weight:700">⚠ HIGH RISK</span>' : '');
      });
      return '💊 You\'re currently taking <b>' + userMeds.length + ' medicine(s)</b>:<br>' + lines.join('<br>');
    }

    /* ── Interaction check ── */
    if (/interact|conflict|safe.*together|combine|mix.*med|dangerous/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading your medicines...';
      if (!userMeds.length) return '✅ You have no medicines added yet, so no interactions to check.';
      var issues = checkInteractions(userMeds);
      if (!issues.length) return '✅ <b>No known interactions</b> detected between your current medicines. Always consult your doctor for a full review.';
      return '⚠️ <b>' + issues.length + ' potential interaction(s) found:</b><br><br>' + issues.map(function (i) { return i.msg; }).join('<br><br>') + '<br><br>⚕️ Please consult your doctor.';
    }

    /* ── High risk medicines ── */
    if (/high risk|dangerous|risky|warning|unsafe/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading...';
      var risky = userMeds.filter(function (m) { return m.isHighRisk; });
      if (!risky.length) return '✅ None of your current medicines are flagged as high risk.';
      return '⚠️ <b>' + risky.length + ' HIGH RISK medicine(s):</b><br>' + risky.map(function (m) {
        return '• <b>' + esc(m.name) + '</b> — ' + m.dosage + ' ' + esc(m.dosageUnit) + (m.warningMessage ? '<br><small style="color:#92400e">' + esc(m.warningMessage.slice(0, 80)) + '</small>' : '');
      }).join('<br>');
    }

    /* ── Dosage question ── */
    if (/dosage|dose|how much|mg|ml|tablet/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading...';
      if (!userMeds.length) return '💊 You have no medicines added yet.';
      // Check if asking about a specific medicine
      var matched = userMeds.filter(function (m) {
        return lower.indexOf((m.name || '').toLowerCase()) !== -1;
      });
      if (matched.length) {
        return matched.map(function (m) {
          return '💊 <b>' + esc(m.name) + '</b>: ' + m.dosage + ' ' + esc(m.dosageUnit) + ', ' + esc(m.frequency)
            + (m.safeDosageMin && m.safeDosageMax ? '<br>Safe range: ' + m.safeDosageMin + '–' + m.safeDosageMax + ' ' + esc(m.dosageUnit) : '')
            + (m.isHighRisk ? '<br><span style="color:#dc2626">⚠ Currently flagged HIGH RISK</span>' : '');
        }).join('<br><br>');
      }
      return '💊 Your medicines and dosages:<br>' + userMeds.map(function (m) {
        return '• <b>' + esc(m.name) + '</b>: ' + m.dosage + ' ' + esc(m.dosageUnit);
      }).join('<br>');
    }

    /* ── Reminder times ── */
    if (/reminder|alarm|time|when.*take|schedule|next dose/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading...';
      if (!userMeds.length) return '🔔 No medicines added yet. Add medicines with reminder times on the dashboard.';
      var withTimes = userMeds.filter(function (m) { return m.reminderTimes && m.reminderTimes.length; });
      if (!withTimes.length) return '🔔 None of your medicines have reminder times set. Edit them on the dashboard to add times.';
      return '🔔 <b>Your reminder schedule:</b><br>' + withTimes.map(function (m) {
        return '• <b>' + esc(m.name) + '</b>: ' + m.reminderTimes.join(', ');
      }).join('<br>');
    }

    /* ── Side effects ── */
    if (/side effect|effect|symptom/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading...';
      var withEffects = userMeds.filter(function (m) { return m.sideEffects; });
      if (!withEffects.length) return '📋 No side effect notes recorded for your medicines. You can add notes when editing a medicine.';
      return '📋 <b>Side effect notes:</b><br>' + withEffects.map(function (m) {
        return '• <b>' + esc(m.name) + '</b>: ' + esc(m.sideEffects);
      }).join('<br>');
    }

    /* ── Count ── */
    if (/how many|count|number of/.test(lower)) {
      if (!medsLoaded) return '⏳ Loading...';
      return '💊 You have <b>' + userMeds.length + ' medicine(s)</b> in your list.';
    }

    /* ── General FAQ ── */
    var FAQ = [
      { r: /add.*med|new.*med|create.*med/, a: '💊 Go to <b>My medicines</b> on the dashboard. Fill in name, dosage, unit, frequency, start date, and reminder times. Click <b>Add medicine</b>.' },
      { r: /edit|update|change.*med|modify/, a: '✏️ On the dashboard, click the <b>Edit</b> button on any medicine row to update it.' },
      { r: /delete|remove.*med/, a: '🗑️ Click the red <b>Delete</b> button on any medicine row. This cannot be undone.' },
      { r: /streak|adherence|history/, a: '🔥 Check the <b>Taken history</b> page for your current streak, longest streak, and full dose history.' },
      { r: /profile|account|password/, a: '👤 Go to <b>Profile</b> to update your info or change your password.' },
      { r: /notification|email|sms|quiet/, a: '🔕 Go to <b>Alerts</b> to toggle email/SMS reminders and set quiet hours.' },
      { r: /share|caregiver|family/, a: '👨‍👩‍👧 Click the <b>Share</b> button on the dashboard to generate a read-only link for a caregiver.' },
      { r: /export|pdf|download/, a: '📄 Click <b>Export PDF</b> on the dashboard to download your medicine list as a PDF.' },
      { r: /login|sign in/, a: '🔐 Go to <a href="/login.html">login.html</a> and enter your username and password.' },
      { r: /logout|sign out/, a: '👋 Click <b>Logout</b> in the sidebar or top bar.' },
      { r: /disclaimer|doctor|medical advice/, a: '⚕️ MedTrack does <b>NOT</b> replace your doctor. Always consult a healthcare professional for medical decisions.' },
      { r: /hello|hi|hey|help|what can/, a: WELCOME }
    ];
    for (var i = 0; i < FAQ.length; i++) {
      if (FAQ[i].r.test(lower)) return FAQ[i].a;
    }
    return FALLBACK;
  }

  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  /* ── Styles ─────────────────────────────────────────────── */
  function injectStyles() {
    if (document.getElementById('medbot-styles')) return;
    var s = document.createElement('style');
    s.id = 'medbot-styles';
    s.textContent = [
      '.medbot-wrap{position:fixed;bottom:22px;right:22px;z-index:99999;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
      '.medbot-capsule{display:flex;align-items:center;cursor:pointer;border:none;padding:0;background:none;outline:none}',
      '.medbot-capsule-inner{display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;border-radius:999px;padding:10px 12px;box-shadow:0 6px 24px rgba(8,145,178,.45);transition:padding .3s ease,box-shadow .3s ease,transform .2s ease;position:relative;overflow:hidden}',
      '.medbot-capsule:hover .medbot-capsule-inner{padding:12px 20px 12px 12px;transform:translateY(-2px);box-shadow:0 10px 30px rgba(8,145,178,.55)}',
      '.medbot-capsule-text{max-width:0;overflow:hidden;opacity:0;transition:max-width .35s ease,opacity .25s ease;white-space:nowrap}',
      '.medbot-capsule:hover .medbot-capsule-text{max-width:140px;opacity:1}',
      '.medbot-capsule-label{font-size:14px;font-weight:800;line-height:1}',
      '.medbot-capsule-sub{font-size:11px;font-weight:500;opacity:.8;margin-top:2px}',
      '.medbot-pulse{position:absolute;inset:-4px;border-radius:999px;border:2px solid rgba(56,189,248,.5);animation:medbot-pulse 2s ease-out infinite}',
      '@keyframes medbot-pulse{0%{transform:scale(1);opacity:.8}70%{transform:scale(1.18);opacity:0}100%{transform:scale(1.18);opacity:0}}',
      '.medbot-dot{position:absolute;top:-2px;right:-2px;width:10px;height:10px;background:#f97316;border-radius:50%;border:2px solid #fff;animation:medbot-blink 1.5s ease-in-out infinite}',
      '@keyframes medbot-blink{0%,100%{opacity:1}50%{opacity:.3}}',
      '.medbot-panel{width:360px;max-width:calc(100vw - 44px);background:#fff;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.22);border:1px solid rgba(8,145,178,.15);display:flex;flex-direction:column;overflow:hidden;transform-origin:bottom right;animation:medbot-open .22s cubic-bezier(.34,1.56,.64,1)}',
      '@keyframes medbot-open{from{opacity:0;transform:scale(.85) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}',
      '.medbot-panel[hidden]{display:none!important}',
      '.medbot-header{background:linear-gradient(135deg,#0f2744,#0891b2);color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px}',
      '.medbot-header-icon{width:36px;height:36px;background:rgba(255,255,255,.15);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}',
      '.medbot-header-text{flex:1}',
      '.medbot-header-title{font-size:15px;font-weight:800;line-height:1.2}',
      '.medbot-header-sub{font-size:11px;opacity:.75;margin-top:1px}',
      '.medbot-header-close{background:rgba(255,255,255,.15);border:none;color:#fff;width:28px;height:28px;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;transition:background .15s;flex-shrink:0}',
      '.medbot-header-close:hover{background:rgba(255,255,255,.28)}',
      '.medbot-status{background:#f0f9ff;padding:6px 14px;font-size:11px;color:#0e7490;font-weight:600;display:flex;align-items:center;gap:5px;border-bottom:1px solid #e0f2fe}',
      '.medbot-status-dot{width:7px;height:7px;background:#22c55e;border-radius:50%;animation:medbot-blink 2s ease-in-out infinite}',
      '.medbot-messages{flex:1;overflow-y:auto;padding:14px 12px;min-height:200px;max-height:320px;display:flex;flex-direction:column;gap:10px;background:#fafafa}',
      '.medbot-msg{max-width:90%;padding:10px 13px;border-radius:14px;font-size:13.5px;line-height:1.55;word-break:break-word;animation:medbot-msg-in .18s ease}',
      '@keyframes medbot-msg-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
      '.medbot-msg--bot{align-self:flex-start;background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-bottom-left-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,.06)}',
      '.medbot-msg--user{align-self:flex-end;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;border-bottom-right-radius:4px}',
      '.medbot-typing{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-radius:14px;border-bottom-left-radius:4px;padding:10px 14px;display:flex;gap:5px;align-items:center}',
      '.medbot-typing span{width:7px;height:7px;background:#94a3b8;border-radius:50%;animation:medbot-bounce .9s ease-in-out infinite}',
      '.medbot-typing span:nth-child(2){animation-delay:.15s}.medbot-typing span:nth-child(3){animation-delay:.3s}',
      '@keyframes medbot-bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}',
      '.medbot-suggestions{padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px;background:#fff;border-top:1px solid #f1f5f9}',
      '.medbot-chip{padding:5px 11px;border-radius:999px;border:1.5px solid #bae6fd;background:#f0f9ff;color:#0e7490;font-size:12px;font-weight:700;cursor:pointer;transition:background .15s,transform .1s;white-space:nowrap}',
      '.medbot-chip:hover{background:#e0f2fe;transform:translateY(-1px)}',
      '.medbot-input-wrap{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e2e8f0;background:#fff}',
      '.medbot-input{flex:1;padding:9px 13px;border-radius:10px;border:1.5px solid #e2e8f0;font-size:13px;outline:none;transition:border-color .18s,box-shadow .18s;color:#0f172a}',
      '.medbot-input:focus{border-color:#0891b2;box-shadow:0 0 0 3px rgba(8,145,178,.1)}',
      '.medbot-input::placeholder{color:#94a3b8}',
      '.medbot-send{width:36px;height:36px;border-radius:10px;border:none;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;transition:filter .15s,transform .1s}',
      '.medbot-send:hover{filter:brightness(1.1);transform:scale(1.05)}',
      '.medbot-messages::-webkit-scrollbar{width:4px}',
      '.medbot-messages::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:4px}',
      /* 3D robot icon */
      '.medbot-robot-icon{flex-shrink:0;filter:drop-shadow(0 4px 8px rgba(8,145,178,0.6)) drop-shadow(0 0 12px rgba(56,189,248,0.4))}',
      '.medbot-robot-svg{animation:medbot-float 3s ease-in-out infinite}',
      '@keyframes medbot-float{0%,100%{transform:translateY(0) rotateY(0deg)}25%{transform:translateY(-3px) rotateY(8deg)}75%{transform:translateY(-3px) rotateY(-8deg)}}',
      '.medbot-eye{animation:medbot-glow 2s ease-in-out infinite}',
      '@keyframes medbot-glow{0%,100%{opacity:1;r:2}50%{opacity:0.3;r:1.2}}',
      '.medbot-antenna-dot{animation:medbot-ping 1.5s ease-in-out infinite}',
      '@keyframes medbot-ping{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.5;transform:scale(1.4)}}',
      '.medbot-chest-dot{animation:medbot-blink 1.2s ease-in-out infinite}',
      '.medbot-chest-dot2{animation:medbot-blink 1.2s ease-in-out infinite;animation-delay:.4s}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ── Build widget ───────────────────────────────────────── */
  function createWidget() {
    if (!document.body) { window.addEventListener('DOMContentLoaded', createWidget); return; }
    injectStyles();
    loadUserMeds();

    var wrap = document.createElement('div');
    wrap.className = 'medbot-wrap';

    /* Panel */
    var panel = document.createElement('div');
    panel.className = 'medbot-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'MedTrack assistant');

    var header = document.createElement('div');
    header.className = 'medbot-header';
    header.innerHTML =
      '<div class="medbot-header-icon"><i class="fa-solid fa-heart-pulse"></i></div>'
      + '<div class="medbot-header-text"><div class="medbot-header-title">MedBot ✨</div>'
      + '<div class="medbot-header-sub">Smart medicine assistant</div></div>'
      + '<button class="medbot-header-close" aria-label="Close" type="button"><i class="fa-solid fa-xmark"></i></button>';

    var statusBar = document.createElement('div');
    statusBar.className = 'medbot-status';
    statusBar.innerHTML = '<span class="medbot-status-dot"></span> Online · Knows your medicines';

    var messages = document.createElement('div');
    messages.className = 'medbot-messages';
    messages.setAttribute('aria-live', 'polite');

    var suggestions = document.createElement('div');
    suggestions.className = 'medbot-suggestions';
    [
      { label: '💊 My medicines', q: 'show my medicines' },
      { label: '⚠️ Interactions', q: 'check interactions' },
      { label: '🔔 Reminders',    q: 'show my reminder times' },
      { label: '⚡ High risk',    q: 'high risk medicines' },
      { label: '📋 Side effects', q: 'side effects' },
      { label: '📅 Schedule',     q: 'schedule' }
    ].forEach(function (item) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'medbot-chip';
      chip.textContent = item.label;
      chip.addEventListener('click', function () { handleSend(item.q); });
      suggestions.appendChild(chip);
    });

    var inputWrap = document.createElement('div');
    inputWrap.className = 'medbot-input-wrap';
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'medbot-input';
    input.placeholder = 'Ask about your medicines…';
    input.setAttribute('aria-label', 'Your question');
    var sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'medbot-send';
    sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
    inputWrap.appendChild(input);
    inputWrap.appendChild(sendBtn);

    panel.appendChild(header);
    panel.appendChild(statusBar);
    panel.appendChild(messages);
    panel.appendChild(suggestions);
    panel.appendChild(inputWrap);

    /* Capsule toggle */
    var capsule = document.createElement('button');
    capsule.type = 'button';
    capsule.className = 'medbot-capsule';
    capsule.setAttribute('aria-label', 'Open MedTrack assistant');
    capsule.innerHTML =
      '<div class="medbot-capsule-inner">'
      + '<div class="medbot-pulse"></div>'
      + '<div class="medbot-robot-icon">'
      + '<svg viewBox="0 0 40 44" width="36" height="40" xmlns="http://www.w3.org/2000/svg" class="medbot-robot-svg">'
      // Antenna
      + '<line x1="20" y1="2" x2="20" y2="8" stroke="rgba(255,255,255,0.7)" stroke-width="2" stroke-linecap="round"/>'
      + '<circle cx="20" cy="2" r="2.5" fill="#38bdf8" class="medbot-antenna-dot"/>'
      // Head
      + '<rect x="8" y="8" width="24" height="18" rx="5" fill="url(#rh)" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>'
      // Head shine
      + '<rect x="10" y="10" width="10" height="4" rx="2" fill="rgba(255,255,255,0.18)"/>'
      // Eyes
      + '<circle cx="15" cy="18" r="3.5" fill="#0f172a"/>'
      + '<circle cx="25" cy="18" r="3.5" fill="#0f172a"/>'
      + '<circle cx="15" cy="18" r="2" fill="#38bdf8" class="medbot-eye"/>'
      + '<circle cx="25" cy="18" r="2" fill="#38bdf8" class="medbot-eye"/>'
      + '<circle cx="15.8" cy="17.2" r=".7" fill="#fff"/>'
      + '<circle cx="25.8" cy="17.2" r=".7" fill="#fff"/>'
      // Mouth
      + '<path d="M14 23 Q20 27 26 23" stroke="rgba(255,255,255,0.6)" stroke-width="1.5" fill="none" stroke-linecap="round"/>'
      // Body
      + '<rect x="10" y="28" width="20" height="14" rx="4" fill="url(#rb)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>'
      // Chest panel
      + '<rect x="14" y="31" width="12" height="7" rx="2" fill="rgba(0,0,0,0.25)"/>'
      + '<circle cx="17" cy="34.5" r="1.5" fill="#22c55e" class="medbot-chest-dot"/>'
      + '<circle cx="20" cy="34.5" r="1.5" fill="#f59e0b" class="medbot-chest-dot2"/>'
      + '<circle cx="23" cy="34.5" r="1.5" fill="#38bdf8"/>'
      // Arms
      + '<rect x="2" y="29" width="7" height="10" rx="3.5" fill="url(#ra)"/>'
      + '<rect x="31" y="29" width="7" height="10" rx="3.5" fill="url(#ra)"/>'
      // Gradients
      + '<defs>'
      + '<linearGradient id="rh" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e40af"/><stop offset="100%" stop-color="#0891b2"/></linearGradient>'
      + '<linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0e7490"/><stop offset="100%" stop-color="#0f2744"/></linearGradient>'
      + '<linearGradient id="ra" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0891b2"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient>'
      + '</defs>'
      + '</svg>'
      + '</div>'
      + '<div class="medbot-capsule-text"><div class="medbot-capsule-label">MedBot</div>'
      + '<div class="medbot-capsule-sub">Ask about your meds</div></div>'
      + '<div class="medbot-dot"></div></div>';

    wrap.appendChild(panel);
    wrap.appendChild(capsule);

    /* Message helpers */
    function addMsg(isUser, html) {
      var div = document.createElement('div');
      div.className = 'medbot-msg ' + (isUser ? 'medbot-msg--user' : 'medbot-msg--bot');
      if (isUser) div.textContent = html;
      else div.innerHTML = html;
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
    }

    function showTyping() {
      var t = document.createElement('div');
      t.className = 'medbot-typing';
      t.innerHTML = '<span></span><span></span><span></span>';
      messages.appendChild(t);
      messages.scrollTop = messages.scrollHeight;
      return t;
    }

    addMsg(false, WELCOME);

    function handleSend(text) {
      text = (text || input.value).trim();
      if (!text) return;
      input.value = '';
      addMsg(true, text);
      var typing = showTyping();
      // Reload meds if stale
      if (!medsLoaded) loadUserMeds();
      var delay = medsLoaded ? 350 : 800;
      setTimeout(function () {
        typing.remove();
        addMsg(false, smartReply(text));
      }, delay);
    }

    function openPanel() {
      panel.hidden = false;
      panel.style.display = 'flex';
      var dot = capsule.querySelector('.medbot-dot');
      if (dot) dot.style.display = 'none';
      setTimeout(function () { input.focus(); }, 50);
    }

    function closePanel() {
      panel.hidden = true;
      panel.style.display = 'none';
    }

    capsule.addEventListener('click', function () { panel.hidden ? openPanel() : closePanel(); });
    header.querySelector('.medbot-header-close').addEventListener('click', closePanel);
    sendBtn.addEventListener('click', function () { handleSend(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') handleSend(); });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !wrap.contains(e.target)) closePanel();
    });

    document.body.appendChild(wrap);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createWidget);
  } else {
    createWidget();
  }
})();
