(function () {
  'use strict';

  /* ── Knowledge base ─────────────────────────────────────── */
  var WELCOME = "👋 Hi! I'm MedBot, your MedTrack assistant. Tap a topic below or ask me anything!";
  var FALLBACK = "🤔 I'm not sure about that. Try tapping a suggestion below, or ask about reminders, schedule, streak, profile, or notifications.";

  var KB = [
    { keys: ["help","hi","hello","hey","what can you","guide","start"],
      reply: WELCOME },
    { keys: ["add medicine","new medicine","create medicine","add a medicine"],
      reply: "💊 To add a medicine: go to <b>My medicines</b> (dashboard). Fill in name, dosage, unit, frequency, start date, and reminder times (e.g. 09:00, 21:00). Optionally set safe min/max for risk checks. Click <b>Add medicine</b>." },
    { keys: ["edit medicine","update medicine","change medicine","modify medicine"],
      reply: "✏️ On the dashboard, each medicine row has an <b>Edit</b> button. Click it to open the edit modal, change any field, and save." },
    { keys: ["delete medicine","remove medicine"],
      reply: "🗑️ On the dashboard, click the red <b>Delete</b> button on any medicine row. Confirm the prompt — this cannot be undone." },
    { keys: ["search medicine","find medicine","filter medicine"],
      reply: "🔍 Use the <b>search box</b> at the top of the medicines list. It filters by name, frequency, or unit in real time." },
    { keys: ["reminder","alarm","ring","alert","due now"],
      reply: "🔔 Reminders fire when you're on the dashboard. At the scheduled time an alarm sounds and a popup shows which medicines to take. Click <b>Mark taken</b> per medicine or <b>Mark all taken</b> at once. The app checks every 15 seconds." },
    { keys: ["schedule","calendar","upcoming","day view","week view"],
      reply: "📅 The <b>Schedule</b> page shows your full timetable. Switch between Day and Week views. Use ← → arrows to navigate, or click <b>Today</b>. In Day view you can mark medicines as taken directly." },
    { keys: ["mark taken","taken","mark as taken"],
      reply: "✅ Mark medicines as taken from: 1) The alarm popup on the dashboard. 2) The Schedule page Day view — each pending slot has a <b>Mark taken</b> button. 3) The alarm modal's <b>Mark all taken</b> button." },
    { keys: ["streak","history","adherence","consecutive","days"],
      reply: "🔥 The <b>Taken history</b> page shows your adherence streaks: current streak, longest streak ever, and total doses taken. Below is a full history table." },
    { keys: ["profile","account","username","email","phone","age"],
      reply: "👤 Go to <b>Profile</b> to see your account info and update your email, phone number, and age. Changing your email requires re-verification." },
    { keys: ["change password","new password","update password"],
      reply: "🔑 On the <b>Profile</b> page, scroll to <b>Change password</b>. Enter your current password, then your new password twice." },
    { keys: ["forgot password","lost password","reset link"],
      reply: "🔓 On the login page, click <b>Forgot password?</b>. Enter your email. You'll receive a reset link. Open it, set a new password, and log in." },
    { keys: ["verify email","verification","resend verification","otp","confirm email"],
      reply: "📧 After registering, verify your email via the OTP sent to your inbox. On the Profile page, click <b>Resend verification</b> if needed." },
    { keys: ["notification","email reminder","sms reminder","quiet hours","do not disturb","alerts"],
      reply: "🔕 Go to <b>Alerts</b> to control: Email reminders on/off, SMS reminders on/off (requires Twilio), and <b>Quiet hours</b> — set a window when no notifications are sent." },
    { keys: ["sms","twilio","text message"],
      reply: "📱 SMS reminders require Twilio credentials on the server. Enable SMS on the Alerts page and save your phone in E.164 format (e.g. +923001234567) on your Profile." },
    { keys: ["dosage","safe range","safe min","safe max","high risk","warning"],
      reply: "⚠️ When adding a medicine, enter a safe min and max dosage. If your dosage is outside that range, the medicine is flagged <b>HIGH RISK</b>. Always consult your doctor." },
    { keys: ["login","log in","sign in"],
      reply: "🔐 Click <b>Login</b> in the header. Enter your username and password. Admins go to the admin panel; patients go to the dashboard." },
    { keys: ["register","sign up","create account","new account"],
      reply: "🆕 Click <b>Get started free</b>. Fill in username, email, password, and optionally phone and age. You're automatically logged in after registering." },
    { keys: ["admin","admin panel"],
      reply: "🛡️ The admin panel is only for ADMIN role users. It shows stats, a searchable user table, and recent reminder logs." },
    { keys: ["disclaimer","medical","doctor","prescription"],
      reply: "⚕️ MedTrack does <b>NOT</b> prescribe medicine or replace your doctor. It helps you remember to take medicines. Always consult a healthcare professional." },
    { keys: ["logout","sign out","log out"],
      reply: "👋 Click the <b>Logout</b> button in the sidebar or top bar. Your session is cleared and you're redirected to the login page." }
  ];

  function getReply(text) {
    if (!text || typeof text !== 'string') return FALLBACK;
    var lower = text.trim().toLowerCase();
    if (!lower.length) return FALLBACK;
    for (var i = 0; i < KB.length; i++) {
      for (var j = 0; j < KB[i].keys.length; j++) {
        if (lower.indexOf(KB[i].keys[j]) !== -1) return KB[i].reply;
      }
    }
    return FALLBACK;
  }

  /* ── Inject CSS ─────────────────────────────────────────── */
  function injectStyles() {
    if (document.getElementById('medbot-styles')) return;
    var style = document.createElement('style');
    style.id = 'medbot-styles';
    style.textContent = [
      /* ── Capsule toggle button ── */
      '.medbot-wrap{position:fixed;bottom:22px;right:22px;z-index:99999;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',

      /* Capsule pill */
      '.medbot-capsule{display:flex;align-items:center;gap:0;cursor:pointer;border:none;padding:0;background:none;outline:none}',
      '.medbot-capsule-inner{display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;border-radius:999px;padding:12px 20px 12px 14px;box-shadow:0 6px 24px rgba(8,145,178,0.45);transition:transform .2s,box-shadow .2s;position:relative;overflow:hidden}',
      '.medbot-capsule-inner::before{content:"";position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,.15),transparent);border-radius:999px}',
      '.medbot-capsule:hover .medbot-capsule-inner{transform:translateY(-2px) scale(1.03);box-shadow:0 10px 30px rgba(8,145,178,0.55)}',
      '.medbot-capsule:active .medbot-capsule-inner{transform:translateY(0) scale(.98)}',

      /* Animated pill icon */
      '.medbot-pill-icon{width:32px;height:32px;position:relative;flex-shrink:0}',
      '.medbot-pill-icon svg{width:32px;height:32px;animation:medbot-spin 3s linear infinite}',
      '@keyframes medbot-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}',

      /* Capsule label */
      '.medbot-capsule-label{font-size:14px;font-weight:800;letter-spacing:.01em;line-height:1}',
      '.medbot-capsule-sub{font-size:11px;font-weight:500;opacity:.8;margin-top:2px}',

      /* Pulse ring on capsule */
      '.medbot-pulse{position:absolute;inset:-4px;border-radius:999px;border:2px solid rgba(56,189,248,.5);animation:medbot-pulse 2s ease-out infinite}',
      '@keyframes medbot-pulse{0%{transform:scale(1);opacity:.8}70%{transform:scale(1.18);opacity:0}100%{transform:scale(1.18);opacity:0}}',

      /* Notification dot */
      '.medbot-dot{position:absolute;top:-2px;right:-2px;width:10px;height:10px;background:#f97316;border-radius:50%;border:2px solid #fff;animation:medbot-blink 1.5s ease-in-out infinite}',
      '@keyframes medbot-blink{0%,100%{opacity:1}50%{opacity:.3}}',

      /* ── Chat panel ── */
      '.medbot-panel{width:340px;max-width:calc(100vw - 44px);background:#fff;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.22);border:1px solid rgba(8,145,178,.15);display:flex;flex-direction:column;overflow:hidden;transform-origin:bottom right;animation:medbot-open .22s cubic-bezier(.34,1.56,.64,1)}',
      '@keyframes medbot-open{from{opacity:0;transform:scale(.85) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}',
      '.medbot-panel[hidden]{display:none!important}',

      /* Panel header */
      '.medbot-header{background:linear-gradient(135deg,#0f2744,#0891b2);color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px}',
      '.medbot-header-icon{width:36px;height:36px;background:rgba(255,255,255,.15);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}',
      '.medbot-header-text{flex:1}',
      '.medbot-header-title{font-size:15px;font-weight:800;line-height:1.2}',
      '.medbot-header-sub{font-size:11px;opacity:.75;margin-top:1px}',
      '.medbot-header-close{background:rgba(255,255,255,.15);border:none;color:#fff;width:28px;height:28px;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;transition:background .15s;flex-shrink:0}',
      '.medbot-header-close:hover{background:rgba(255,255,255,.28)}',

      /* Status bar */
      '.medbot-status{background:#f0f9ff;padding:6px 14px;font-size:11px;color:#0e7490;font-weight:600;display:flex;align-items:center;gap:5px;border-bottom:1px solid #e0f2fe}',
      '.medbot-status-dot{width:7px;height:7px;background:#22c55e;border-radius:50%;animation:medbot-blink 2s ease-in-out infinite}',

      /* Messages */
      '.medbot-messages{flex:1;overflow-y:auto;padding:14px 12px;min-height:200px;max-height:300px;display:flex;flex-direction:column;gap:10px;background:#fafafa}',
      '.medbot-msg{max-width:88%;padding:10px 13px;border-radius:14px;font-size:13.5px;line-height:1.5;word-break:break-word;animation:medbot-msg-in .18s ease}',
      '@keyframes medbot-msg-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
      '.medbot-msg--bot{align-self:flex-start;background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-bottom-left-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,.06)}',
      '.medbot-msg--user{align-self:flex-end;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;border-bottom-right-radius:4px}',

      /* Typing indicator */
      '.medbot-typing{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-radius:14px;border-bottom-left-radius:4px;padding:10px 14px;display:flex;gap:5px;align-items:center}',
      '.medbot-typing span{width:7px;height:7px;background:#94a3b8;border-radius:50%;animation:medbot-bounce .9s ease-in-out infinite}',
      '.medbot-typing span:nth-child(2){animation-delay:.15s}',
      '.medbot-typing span:nth-child(3){animation-delay:.3s}',
      '@keyframes medbot-bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}',

      /* Suggestions */
      '.medbot-suggestions{padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px;background:#fff;border-top:1px solid #f1f5f9}',
      '.medbot-chip{padding:5px 11px;border-radius:999px;border:1.5px solid #bae6fd;background:#f0f9ff;color:#0e7490;font-size:12px;font-weight:700;cursor:pointer;transition:background .15s,transform .1s;white-space:nowrap}',
      '.medbot-chip:hover{background:#e0f2fe;transform:translateY(-1px)}',
      '.medbot-chip:active{transform:translateY(0)}',

      /* Input */
      '.medbot-input-wrap{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e2e8f0;background:#fff}',
      '.medbot-input{flex:1;padding:9px 13px;border-radius:10px;border:1.5px solid #e2e8f0;font-size:13px;outline:none;transition:border-color .18s,box-shadow .18s;color:#0f172a}',
      '.medbot-input:focus{border-color:#0891b2;box-shadow:0 0 0 3px rgba(8,145,178,.1)}',
      '.medbot-input::placeholder{color:#94a3b8}',
      '.medbot-send{width:36px;height:36px;border-radius:10px;border:none;background:linear-gradient(135deg,#0891b2,#1d4ed8);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;transition:filter .15s,transform .1s}',
      '.medbot-send:hover{filter:brightness(1.1);transform:scale(1.05)}',
      '.medbot-send:active{transform:scale(.95)}',

      /* Scrollbar */
      '.medbot-messages::-webkit-scrollbar{width:4px}',
      '.medbot-messages::-webkit-scrollbar-track{background:transparent}',
      '.medbot-messages::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:4px}'
    ].join('');
    document.head.appendChild(style);
  }

  /* ── Animated capsule SVG pill icon ─────────────────────── */
  function pillSVG() {
    return '<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<rect x="4" y="11" width="24" height="10" rx="5" fill="rgba(255,255,255,0.25)"/>'
      + '<rect x="4" y="11" width="12" height="10" rx="5" fill="rgba(255,255,255,0.55)"/>'
      + '<line x1="16" y1="11" x2="16" y2="21" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>'
      + '</svg>';
  }

  /* ── Build widget ───────────────────────────────────────── */
  function createWidget() {
    if (!document.body) { window.addEventListener('DOMContentLoaded', createWidget); return; }
    injectStyles();

    var wrap = document.createElement('div');
    wrap.className = 'medbot-wrap';

    /* ── Panel ── */
    var panel = document.createElement('div');
    panel.className = 'medbot-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'MedTrack assistant');

    /* Header */
    var header = document.createElement('div');
    header.className = 'medbot-header';
    header.innerHTML =
      '<div class="medbot-header-icon"><i class="fa-solid fa-heart-pulse"></i></div>'
      + '<div class="medbot-header-text">'
        + '<div class="medbot-header-title">MedBot</div>'
        + '<div class="medbot-header-sub">Your MedTrack assistant</div>'
      + '</div>'
      + '<button class="medbot-header-close" aria-label="Close" type="button">'
        + '<i class="fa-solid fa-xmark"></i>'
      + '</button>';

    /* Status bar */
    var statusBar = document.createElement('div');
    statusBar.className = 'medbot-status';
    statusBar.innerHTML = '<span class="medbot-status-dot"></span> Online · Ready to help';

    /* Messages */
    var messages = document.createElement('div');
    messages.className = 'medbot-messages';
    messages.setAttribute('aria-live', 'polite');

    /* Suggestions */
    var suggestions = document.createElement('div');
    suggestions.className = 'medbot-suggestions';
    ['💊 Add medicine','🔔 Reminders','📅 Schedule','🔥 Streak','🔕 Notifications','👤 Profile'].forEach(function (s) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'medbot-chip';
      chip.textContent = s;
      chip.addEventListener('click', function () { handleSend(s.replace(/^[^\s]+\s/, '')); });
      suggestions.appendChild(chip);
    });

    /* Input */
    var inputWrap = document.createElement('div');
    inputWrap.className = 'medbot-input-wrap';
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'medbot-input';
    input.placeholder = 'Ask me anything…';
    input.setAttribute('aria-label', 'Your question');
    var sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'medbot-send';
    sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
    sendBtn.setAttribute('aria-label', 'Send');
    inputWrap.appendChild(input);
    inputWrap.appendChild(sendBtn);

    panel.appendChild(header);
    panel.appendChild(statusBar);
    panel.appendChild(messages);
    panel.appendChild(suggestions);
    panel.appendChild(inputWrap);

    /* ── Animated capsule toggle ── */
    var capsule = document.createElement('button');
    capsule.type = 'button';
    capsule.className = 'medbot-capsule';
    capsule.setAttribute('aria-label', 'Open MedTrack assistant');
    capsule.setAttribute('aria-expanded', 'false');
    capsule.innerHTML =
      '<div class="medbot-capsule-inner">'
        + '<div class="medbot-pulse"></div>'
        + '<div class="medbot-pill-icon">' + pillSVG() + '</div>'
        + '<div>'
          + '<div class="medbot-capsule-label">MedBot</div>'
          + '<div class="medbot-capsule-sub">Ask me anything</div>'
        + '</div>'
        + '<div class="medbot-dot"></div>'
      + '</div>';

    wrap.appendChild(panel);
    wrap.appendChild(capsule);

    /* ── Message helpers ── */
    function addMsg(isUser, html) {
      var div = document.createElement('div');
      div.className = 'medbot-msg ' + (isUser ? 'medbot-msg--user' : 'medbot-msg--bot');
      if (isUser) {
        div.textContent = html;
      } else {
        div.innerHTML = html; // allow <b> tags in bot replies
      }
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
      return div;
    }

    function showTyping() {
      var t = document.createElement('div');
      t.className = 'medbot-typing';
      t.innerHTML = '<span></span><span></span><span></span>';
      messages.appendChild(t);
      messages.scrollTop = messages.scrollHeight;
      return t;
    }

    /* Welcome */
    addMsg(false, WELCOME);

    /* ── Send logic ── */
    function handleSend(text) {
      text = (text || input.value).trim();
      if (!text) return;
      input.value = '';
      addMsg(true, text);
      var typing = showTyping();
      setTimeout(function () {
        typing.remove();
        addMsg(false, getReply(text));
      }, 420);
    }

    /* ── Toggle panel ── */
    function openPanel() {
      panel.hidden = false;
      panel.style.display = 'flex';
      capsule.setAttribute('aria-expanded', 'true');
      // hide dot once opened
      var dot = capsule.querySelector('.medbot-dot');
      if (dot) dot.style.display = 'none';
      setTimeout(function () { input.focus(); }, 50);
    }

    function closePanel() {
      panel.hidden = true;
      panel.style.display = 'none';
      capsule.setAttribute('aria-expanded', 'false');
    }

    capsule.addEventListener('click', function () {
      panel.hidden ? openPanel() : closePanel();
    });

    header.querySelector('.medbot-header-close').addEventListener('click', closePanel);

    sendBtn.addEventListener('click', function () { handleSend(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') handleSend(); });

    // Close on outside click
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
