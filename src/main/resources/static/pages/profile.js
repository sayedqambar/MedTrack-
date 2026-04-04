(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });

  /* ── Toast ── */
  function showToast(msg, kind) {
    var c = document.getElementById("toastContainer");
    if (!c) return;
    var t = document.createElement("div");
    t.className = "toast toast--" + (kind || "ok");
    t.innerHTML = '<i class="fa-solid fa-' + (kind === "err" ? "circle-xmark" : "circle-check") + '"></i> ' + msg;
    c.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("toast--show"); });
    setTimeout(function () { t.classList.remove("toast--show"); setTimeout(function () { t.remove(); }, 350); }, 3500);
  }

  function setBtnLoading(btn, loading, defaultHtml) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true"); btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving…';
    } else {
      btn.removeAttribute("aria-busy"); btn.disabled = false;
      if (defaultHtml) btn.innerHTML = defaultHtml;
    }
  }

  function setMsg(elId, text, kind) {
    var el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = text || "";
    el.className = "user-msg" + (kind ? " user-msg--" + kind : "");
  }

  /* ── Password show/hide toggles ── */
  document.querySelectorAll(".toggle-pw-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var inp = document.getElementById(btn.dataset.target) || btn.closest("div").querySelector("input");
      if (!inp) return;
      var hide = inp.type === "password";
      inp.type = hide ? "text" : "password";
      btn.querySelector("i").className = hide ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
    });
  });

  /* ── Password strength ── */
  var newPwInput = document.getElementById("profileNewPassword");
  if (newPwInput) {
    var STRENGTH = [
      { label: "",            color: "#e2e8f0", pct: 0   },
      { label: "Very weak",   color: "#dc2626", pct: 20  },
      { label: "Weak",        color: "#f97316", pct: 40  },
      { label: "Fair",        color: "#f59e0b", pct: 60  },
      { label: "Strong",      color: "#16a34a", pct: 80  },
      { label: "Very strong", color: "#0891b2", pct: 100 }
    ];
    function calcStrength(pw) {
      var s = 0;
      if (pw.length >= 8) s++; if (pw.length >= 12) s++;
      if (/[A-Z]/.test(pw)) s++; if (/[0-9]/.test(pw)) s++;
      if (/[^A-Za-z0-9]/.test(pw)) s++;
      return s;
    }
    newPwInput.addEventListener("input", function () {
      var s = STRENGTH[calcStrength(this.value)];
      var fill = document.getElementById("pwStrengthFill");
      var label = document.getElementById("pwStrengthLabel");
      if (fill)  { fill.style.width = s.pct + "%"; fill.style.background = s.color; }
      if (label) { label.textContent = s.label; label.style.color = s.color; }
    });
  }

  /* ── Load profile ── */
  function loadProfile() {
    apiFetch(API.userProfile, { method: "GET" })
      .then(function (p) {
        // Avatar
        var initials = (p.username || "?").slice(0, 2).toUpperCase();
        var avatarImg = document.getElementById("avatarImg");
        var avatarIni = document.getElementById("avatarInitials");
        var removeBtn = document.getElementById("btnRemoveAvatar");
        if (document.getElementById("avatarName")) document.getElementById("avatarName").textContent = p.username || "";
        if (document.getElementById("avatarRole")) document.getElementById("avatarRole").textContent = (p.role || "") + (p.emailVerified ? " · ✓ Verified" : " · ✗ Not verified");

        if (p.avatarUrl && avatarImg) {
          avatarImg.src = p.avatarUrl + "?t=" + Date.now();
          avatarImg.hidden = false;
          if (avatarIni) avatarIni.style.display = "none";
          if (removeBtn) removeBtn.hidden = false;
        } else {
          if (avatarImg) avatarImg.hidden = true;
          if (avatarIni) { avatarIni.style.display = "flex"; avatarIni.textContent = initials; }
          if (removeBtn) removeBtn.hidden = true;
        }

        // Stats
        if (document.getElementById("statMeds"))   document.getElementById("statMeds").textContent   = p.medicineCount  != null ? p.medicineCount  : "—";
        if (document.getElementById("statTaken"))  document.getElementById("statTaken").textContent  = p.totalTaken     != null ? p.totalTaken     : "—";

        // Streak
        apiFetch(API.streak, { method: "GET" })
          .then(function (s) {
            if (document.getElementById("statStreak")) document.getElementById("statStreak").textContent = (s.currentStreak || 0) + "d";
          }).catch(function () {});

        // Info grid
        var infoEl = document.getElementById("profileInfo");
        function row(icon, label, value) {
          return '<div class="profile-info-row">'
            + '<span class="profile-info-label"><i class="fa-solid ' + icon + '"></i> ' + label + '</span>'
            + '<span>' + value + '</span></div>';
        }
        var verBadge = p.emailVerified
          ? '<span class="tag tag--safe" style="font-size:11px"><i class="fa-solid fa-circle-check"></i> Verified</span>'
          : '<span class="tag tag--risk" style="font-size:11px"><i class="fa-solid fa-circle-xmark"></i> Not verified</span>';
        infoEl.innerHTML =
          row("fa-user",          "Username",     escapeHtml(p.username || "—")) +
          row("fa-envelope",      "Email",        escapeHtml(p.email || "—") + " " + verBadge) +
          row("fa-mobile-screen", "Phone",        escapeHtml(p.phoneNumber || "—")) +
          row("fa-globe",         "Timezone",     escapeHtml(p.timezone || "Asia/Karachi")) +
          row("fa-id-badge",      "Role",         escapeHtml(p.role || "—")) +
          row("fa-calendar-plus", "Member since", p.createdAt ? new Date(p.createdAt).toLocaleDateString(undefined, { year:"numeric", month:"long", day:"numeric" }) : "—");

        // Form fields
        if (document.getElementById("profileEmail"))    document.getElementById("profileEmail").value    = p.email || "";
        if (document.getElementById("profilePhone"))    document.getElementById("profilePhone").value    = p.phoneNumber || "";
        if (document.getElementById("profileAge"))      document.getElementById("profileAge").value      = p.age != null ? p.age : "";
        var tzSel = document.getElementById("profileTimezone");
        if (tzSel) tzSel.value = p.timezone || "Asia/Karachi";

        var resendBtn = document.getElementById("btnResendVerification");
        if (resendBtn) resendBtn.hidden = Boolean(p.emailVerified);
      })
      .catch(function (e) {
        var infoEl = document.getElementById("profileInfo");
        if (infoEl) infoEl.innerHTML = '<p style="color:#b91c1c">Failed to load profile.</p>';
      });
  }

  /* ── Avatar upload ── */
  var avatarInput = document.getElementById("avatarInput");
  if (avatarInput) {
    avatarInput.addEventListener("change", function () {
      var file = this.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) { showToast("Only image files allowed.", "err"); return; }
      if (file.size > 5 * 1024 * 1024)    { showToast("Max 5 MB.", "err"); return; }
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = document.getElementById("avatarImg");
        var ini = document.getElementById("avatarInitials");
        if (img) { img.src = e.target.result; img.hidden = false; }
        if (ini) ini.style.display = "none";
      };
      reader.readAsDataURL(file);
      var fd = new FormData();
      fd.append("file", file);
      var token = getToken();
      fetch(API.avatar, { method: "POST", headers: token ? { "Authorization": "Bearer " + token } : {}, body: fd })
        .then(function (r) { return r.json(); })
        .then(function (body) {
          if (body.message && body.message.startsWith("/avatars/")) {
            var newUrl = body.message + "?t=" + Date.now();
            var img = document.getElementById("avatarImg");
            if (img) { img.src = newUrl; img.hidden = false; }
            var sidebarImg = document.getElementById("sidebarAvatarImg");
            if (sidebarImg) { sidebarImg.src = newUrl; sidebarImg.style.display = "block"; }
            showToast("Profile picture updated!", "ok");
            var removeBtn = document.getElementById("btnRemoveAvatar");
            if (removeBtn) removeBtn.hidden = false;
          } else { showToast(body.message || "Upload failed.", "err"); }
        })
        .catch(function () { showToast("Upload failed.", "err"); });
      this.value = "";
    });
  }

  /* ── Remove avatar ── */
  var removeBtn = document.getElementById("btnRemoveAvatar");
  if (removeBtn) {
    removeBtn.addEventListener("click", function () {
      if (!confirm("Remove your profile picture?")) return;
      apiFetch(API.avatar, { method: "DELETE" })
        .then(function () {
          showToast("Profile picture removed.", "ok");
          var img = document.getElementById("avatarImg");
          var ini = document.getElementById("avatarInitials");
          if (img) img.hidden = true;
          if (ini) ini.style.display = "flex";
          removeBtn.hidden = true;
          var sidebarImg = document.getElementById("sidebarAvatarImg");
          if (sidebarImg) sidebarImg.style.display = "none";
        })
        .catch(function (e) { showToast(e.message, "err"); });
    });
  }

  /* ── Save profile ── */
  document.getElementById("profileForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = document.getElementById("btnSaveProfile");
    var fd = new FormData(e.target);
    var payload = {
      email:       fd.get("email") || undefined,
      phoneNumber: fd.get("phoneNumber") || "",
      age:         fd.get("age") ? Number(fd.get("age")) : undefined,
      timezone:    fd.get("timezone") || "Asia/Karachi"
    };
    setBtnLoading(btn, true);
    apiFetch(API.userProfile, { method: "PUT", body: JSON.stringify(payload) })
      .then(function () {
        setMsg("profileMsg", '<i class="fa-solid fa-circle-check"></i> Profile updated.', "ok");
        showToast("Profile updated!", "ok");
        loadProfile();
      })
      .catch(function (err) { setMsg("profileMsg", '<i class="fa-solid fa-circle-xmark"></i> ' + err.message, "err"); })
      .finally(function () { setBtnLoading(btn, false, '<i class="fa-solid fa-floppy-disk"></i> Save changes'); });
  });

  /* ── Resend verification ── */
  document.getElementById("btnResendVerification").addEventListener("click", function () {
    var btn = this;
    setBtnLoading(btn, true);
    apiFetch(API.resendVerification, { method: "POST", body: "{}" })
      .then(function (r) { setMsg("profileMsg", '<i class="fa-solid fa-circle-check"></i> ' + (r.message || "Sent."), "ok"); })
      .catch(function (e) { setMsg("profileMsg", '<i class="fa-solid fa-circle-xmark"></i> ' + e.message, "err"); })
      .finally(function () { setBtnLoading(btn, false, '<i class="fa-solid fa-envelope-circle-check"></i> Resend verification'); });
  });

  /* ── Change password ── */
  document.getElementById("passwordForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = document.getElementById("btnChangePassword");
    var fd = new FormData(e.target);
    var newPw = fd.get("newPassword"), confirmPw = fd.get("confirmPassword");
    if (newPw !== confirmPw) { setMsg("passwordMsg", '<i class="fa-solid fa-circle-xmark"></i> Passwords do not match.', "err"); return; }
    setBtnLoading(btn, true);
    apiFetch(API.changePassword, { method: "POST", body: JSON.stringify({ currentPassword: fd.get("currentPassword"), newPassword: newPw }) })
      .then(function (r) {
        setMsg("passwordMsg", '<i class="fa-solid fa-circle-check"></i> ' + (r.message || "Password changed."), "ok");
        showToast("Password changed!", "ok");
        e.target.reset();
        document.getElementById("pwStrengthFill").style.width = "0%";
        document.getElementById("pwStrengthLabel").textContent = "";
      })
      .catch(function (e) { setMsg("passwordMsg", '<i class="fa-solid fa-circle-xmark"></i> ' + e.message, "err"); })
      .finally(function () { setBtnLoading(btn, false, '<i class="fa-solid fa-key"></i> Change password'); });
  });

  /* ── Delete account ── */
  document.getElementById("btnDeleteAccount").addEventListener("click", function () {
    if (!confirm("Are you absolutely sure? This will permanently delete your account and ALL your medicines. This cannot be undone.")) return;
    if (!confirm("Last chance — delete everything?")) return;
    apiFetch("/api/user/account", { method: "DELETE" })
      .then(function () { clearToken(); window.location.href = "/login.html"; })
      .catch(function (e) { showToast(e.message || "Failed to delete account.", "err"); });
  });

  loadProfile();
})();
