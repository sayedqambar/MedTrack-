/**
 * user-common.js — runs on every authenticated user page.
 * Loads the user's avatar + username into the sidebar.
 */
(function () {
  function initUserSidebar() {
    var token = getToken();
    if (!token) return;

    // Inject the avatar widget into the sidebar brand area
    var brand = document.querySelector('.user-brand');
    if (!brand) return;

    // Create avatar element after the logo
    var avatarEl = document.createElement('div');
    avatarEl.id = 'sidebarAvatar';
    avatarEl.className = 'sidebar-avatar-wrap';
    avatarEl.innerHTML =
      '<div class="sidebar-avatar" id="sidebarAvatarCircle">'
        + '<span class="sidebar-avatar__initials" id="sidebarAvatarInitials">?</span>'
        + '<img class="sidebar-avatar__img" id="sidebarAvatarImg" src="" alt="Avatar" style="display:none" />'
      + '</div>'
      + '<div class="sidebar-avatar__info">'
        + '<div class="sidebar-avatar__name" id="sidebarAvatarName"></div>'
        + '<a href="/profile.html" class="sidebar-avatar__link">View profile</a>'
      + '</div>';

    // Insert after the brand link
    brand.parentNode.insertBefore(avatarEl, brand.nextSibling);

    // Load profile data
    apiFetch(API.userProfile, { method: 'GET' })
      .then(function (p) {
        var nameEl     = document.getElementById('sidebarAvatarName');
        var initialsEl = document.getElementById('sidebarAvatarInitials');
        var imgEl      = document.getElementById('sidebarAvatarImg');

        if (nameEl) nameEl.textContent = p.username || '';

        var initials = (p.username || '?').slice(0, 2).toUpperCase();
        if (initialsEl) initialsEl.textContent = initials;

        if (p.avatarUrl && imgEl) {
          imgEl.src = p.avatarUrl + '?t=' + Date.now();
          imgEl.style.display = 'block';
          if (initialsEl) initialsEl.style.display = 'none';
          imgEl.onerror = function () {
            imgEl.style.display = 'none';
            if (initialsEl) initialsEl.style.display = 'flex';
          };
        }
      })
      .catch(function () {}); // silently ignore — sidebar avatar is non-critical
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUserSidebar);
  } else {
    initUserSidebar();
  }
})();

/**
 * Sidebar live clock — ticks every second, shown in the sidebar footer on all pages.
 */
(function () {
  function initClock() {
    var foot = document.querySelector('.user-sidebar__foot');
    if (!foot) return;

    var clockEl = document.createElement('div');
    clockEl.className = 'sidebar-clock';
    clockEl.setAttribute('aria-live', 'off');
    clockEl.setAttribute('aria-label', 'Current time');
    foot.parentNode.insertBefore(clockEl, foot);

    function tick() {
      var now = new Date();
      var h = now.getHours();
      var m = now.getMinutes();
      var s = now.getSeconds();
      var ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      clockEl.innerHTML =
        '<i class="fa-regular fa-clock" aria-hidden="true"></i> '
        + pad(h) + ':' + pad(m) + ':' + pad(s) + ' ' + ampm
        + '<div class="sidebar-clock__date">' + formatDate(now) + '</div>';
    }

    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function formatDate(d) {
      var days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return days[d.getDay()] + ', ' + months[d.getMonth()] + ' ' + d.getDate();
    }

    tick();
    setInterval(tick, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initClock);
  } else {
    initClock();
  }
})();


/**
 * Dark mode toggle — persists to localStorage, injected into sidebar footer.
 */
(function () {
  function initDarkMode() {
    var foot = document.querySelector('.user-sidebar__foot');
    if (!foot) return;

    // Apply saved preference immediately
    if (localStorage.getItem('darkMode') === '1') document.body.classList.add('dark-mode');

    var btn = document.createElement('button');
    btn.className = 'dark-toggle';
    btn.title = 'Toggle dark mode';
    btn.setAttribute('aria-label', 'Toggle dark mode');
    btn.innerHTML = document.body.classList.contains('dark-mode')
      ? '<i class="fa-solid fa-sun"></i>'
      : '<i class="fa-solid fa-moon"></i>';

    btn.addEventListener('click', function () {
      var isDark = document.body.classList.toggle('dark-mode');
      localStorage.setItem('darkMode', isDark ? '1' : '0');
      btn.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    });

    foot.parentNode.insertBefore(btn, foot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDarkMode);
  } else {
    initDarkMode();
  }
})();


/**
 * Theme picker — 5 colour themes, persisted to localStorage.
 * Injected into the sidebar above the footer.
 */
(function () {
  var THEMES = [
    { id: "theme-ocean",   color: "#0891b2", label: "Ocean (default)" },
    { id: "theme-forest",  color: "#16a34a", label: "Forest" },
    { id: "theme-sunset",  color: "#f97316", label: "Sunset" },
    { id: "theme-rose",    color: "#e11d48", label: "Rose" },
    { id: "theme-slate",   color: "#3b82f6", label: "Slate" },
    { id: "theme-medical", color: "#0e9f6e", label: "Medical White" },
    { id: "theme-medark",  color: "#10b981", label: "Medical Dark" }
  ];

  var ALL_THEME_CLASSES = THEMES.map(function (t) { return t.id; });

  function applyTheme(id) {
    document.body.classList.remove.apply(document.body.classList, ALL_THEME_CLASSES);
    if (id && id !== "theme-ocean") document.body.classList.add(id);
    localStorage.setItem("appTheme", id || "theme-ocean");
    // Update active swatch
    document.querySelectorAll(".theme-swatch").forEach(function (s) {
      s.classList.toggle("is-active", s.dataset.theme === id);
    });
  }

  function initThemePicker() {
    var foot = document.querySelector(".user-sidebar__foot");
    if (!foot) return;

    // Apply saved theme immediately
    var saved = localStorage.getItem("appTheme") || "theme-ocean";
    applyTheme(saved);

    var picker = document.createElement("div");
    picker.className = "theme-picker";
    picker.innerHTML = '<div class="theme-picker__label"><i class="fa-solid fa-palette" style="margin-right:4px"></i>Theme</div>'
      + '<div class="theme-picker__swatches">'
      + THEMES.map(function (t) {
          return '<button class="theme-swatch' + (saved === t.id ? " is-active" : "") + '" '
            + 'data-theme="' + t.id + '" '
            + 'style="background:' + t.color + '" '
            + 'title="' + t.label + '" '
            + 'aria-label="' + t.label + ' theme"></button>';
        }).join("")
      + "</div>";

    foot.parentNode.insertBefore(picker, foot);

    picker.querySelectorAll(".theme-swatch").forEach(function (btn) {
      btn.addEventListener("click", function () { applyTheme(btn.dataset.theme); });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initThemePicker);
  } else {
    initThemePicker();
  }
})();


/**
 * Show admin announcement banner on all user pages if one is set.
 */
(function () {
  function initAnnouncement() {
    fetch("/api/admin/announcement")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.announcement) return;
        var main = document.querySelector(".user-main");
        if (!main) return;
        var banner = document.createElement("div");
        banner.style.cssText = "background:linear-gradient(135deg,#0891b2,#0e7490);color:#fff;border-radius:10px;padding:11px 16px;margin-bottom:14px;display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600";
        banner.innerHTML = '<i class="fa-solid fa-bullhorn" style="flex-shrink:0"></i><span style="flex:1">' + d.announcement.replace(/</g,"&lt;") + '</span>'
          + '<button onclick="this.parentElement.remove()" style="background:none;border:none;color:#fff;cursor:pointer;font-size:16px;padding:0 4px">×</button>';
        main.insertBefore(banner, main.firstChild);
      }).catch(function () {});
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAnnouncement);
  } else {
    initAnnouncement();
  }
})();


/**
 * Branded page loader — shows a splash screen while the page loads,
 * then fades out smoothly.
 */
(function () {
  // Only show on authenticated pages
  if (!document.querySelector('.user-shell')) return;

  var splash = document.createElement('div');
  splash.id = 'medtrack-splash';
  splash.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:99998',
    'background:linear-gradient(135deg,#0f2744 0%,#0e4a6e 55%,#0891b2 100%),radial-gradient(ellipse 60% 50% at 50% 40%,rgba(8,145,178,.18) 0%,transparent 70%)',
    'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
    'gap:20px', 'transition:opacity .4s ease', 'opacity:1'
  ].join(';');

  splash.innerHTML = [
    /* ── Glow ring behind logo ── */
    '<div style="position:relative;display:flex;align-items:center;justify-content:center;margin-bottom:4px">',
      '<div class="splash-ring"></div>',
      '<div class="splash-ring splash-ring--2"></div>',
      /* Logo card */
      '<div style="position:relative;z-index:1;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.18);border-radius:24px;padding:20px 32px;backdrop-filter:blur(8px);animation:splash-pop .55s cubic-bezier(.34,1.56,.64,1) both">',
        '<img src="/images/medtrack-logo-white.svg" width="200" height="48" alt="MedTrack" style="display:block;width:200px;height:auto;filter:drop-shadow(0 4px 18px rgba(8,145,178,.55))" />',
      '</div>',
    '</div>',
    /* Tagline */
    '<div style="font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:rgba(255,255,255,.45);animation:splash-fade-up .5s ease .3s both">Your medicine companion</div>',
    /* Dots */
    '<div style="display:flex;gap:7px;animation:splash-fade-up .5s ease .45s both">',
      '<div class="splash-dot" style="animation-delay:0s"></div>',
      '<div class="splash-dot" style="animation-delay:.18s"></div>',
      '<div class="splash-dot" style="animation-delay:.36s"></div>',
    '</div>'
  ].join('');

  var style = document.createElement('style');
  style.textContent = [
    '@keyframes splash-pop{from{opacity:0;transform:scale(.82) translateY(14px)}to{opacity:1;transform:scale(1) translateY(0)}}',
    '@keyframes splash-fade-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}',
    '@keyframes splash-bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-9px)}}',
    '@keyframes splash-ring-pulse{0%{transform:scale(.7);opacity:.6}70%{transform:scale(1.55);opacity:0}100%{transform:scale(.7);opacity:0}}',
    '.splash-dot{width:9px;height:9px;border-radius:50%;background:linear-gradient(135deg,#38bdf8,#0891b2);box-shadow:0 0 8px rgba(56,189,248,.6);animation:splash-bounce .9s ease-in-out infinite}',
    '.splash-ring{position:absolute;width:180px;height:180px;border-radius:50%;border:2px solid rgba(8,145,178,.35);animation:splash-ring-pulse 2s ease-out infinite}',
    '.splash-ring--2{animation-delay:.7s;border-color:rgba(56,189,248,.2)}'
  ].join('');
  document.head.appendChild(style);
  document.body.appendChild(splash);

  // Fade out after page is ready
  function hideSplash() {
    splash.style.opacity = '0';
    setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 450);
  }

  if (document.readyState === 'complete') {
    setTimeout(hideSplash, 900);
  } else {
    window.addEventListener('load', function () { setTimeout(hideSplash, 900); });
  }
})();
