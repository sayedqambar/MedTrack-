(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });

  function showToast(msg, kind) {
    var container = document.getElementById("toastContainer");
    if (!container) return;
    var toast = document.createElement("div");
    toast.className = "toast toast--" + (kind || "ok");
    var icon = kind === "err" ? "fa-circle-xmark" : "fa-circle-check";
    toast.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' + msg;
    container.appendChild(toast);
    requestAnimationFrame(function () { toast.classList.add("toast--show"); });
    setTimeout(function () { toast.classList.remove("toast--show"); setTimeout(function () { toast.remove(); }, 350); }, 3500);
  }

  function setBtnLoading(btn, loading, defaultHtml) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Saving…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      if (defaultHtml) btn.innerHTML = defaultHtml;
    }
  }

  function setMsg(elId, text, kind) {
    var el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = text || "";
    el.className = "msg" + (kind ? " msg--" + kind : "");
  }

  // ── Load profile ───────────────────────────────────────────
  function loadProfile() {
    apiFetch(API.userProfile, { method: "GET" })
      .then(function (p) {
        // ── Avatar ──────────────────────────────────────────
        var initials = (p.username || "?").slice(0, 2).toUpperCase();
        var avatarImg      = document.getElementById("avatarImg");
        var avatarInitials = document.getElementById("avatarInitials");
        var avatarName     = document.getElementById("avatarName");
        var avatarRole     = document.getElementById("avatarRole");
        var removeBtn      = document.getElementById("btnRemoveAvatar");

        if (avatarName) avatarName.textContent = p.username || "";
        if (avatarRole) avatarRole.textContent = p.role || "";

        if (p.avatarUrl && avatarImg) {
          avatarImg.src = p.avatarUrl + "?t=" + Date.now();
          avatarImg.hidden = false;
          if (avatarInitials) avatarInitials.style.display = "none";
          if (removeBtn) removeBtn.hidden = false;
        } else {
          if (avatarImg) avatarImg.hidden = true;
          if (avatarInitials) { avatarInitials.style.display = "flex"; avatarInitials.textContent = initials; }
          if (removeBtn) removeBtn.hidden = true;
        }

        // ── Info grid ────────────────────────────────────────
        var infoEl = document.getElementById("profileInfo");
        var verBadge = p.emailVerified
          ? '<span class="tag tag--safe"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Verified</span>'
          : '<span class="tag tag--risk"><i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Not verified</span>';

        function row(icon, label, value) {
          return '<div class="profile-info-row">'
            + '<span class="profile-info-label"><i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' + label + '</span>'
            + '<span>' + value + '</span>'
            + '</div>';
        }

        infoEl.innerHTML =
          row('fa-user',         'Username',     escapeHtml(p.username || '—')) +
          row('fa-envelope',     'Email',        escapeHtml(p.email || '—') + ' ' + verBadge) +
          row('fa-mobile-screen','Phone',        escapeHtml(p.phoneNumber || '—')) +
          row('fa-id-badge',     'Role',         escapeHtml(p.role || '—')) +
          row('fa-calendar-plus','Member since', p.createdAt ? escapeHtml(new Date(p.createdAt).toLocaleDateString()) : '—');

        var emailInput = document.getElementById("profileEmail");
        var phoneInput = document.getElementById("profilePhone");
        var ageInput   = document.getElementById("profileAge");
        if (emailInput) emailInput.value = p.email || "";
        if (phoneInput) phoneInput.value = p.phoneNumber || "";
        if (ageInput)   ageInput.value   = p.age != null ? p.age : "";

        var resendBtn = document.getElementById("btnResendVerification");
        if (resendBtn) resendBtn.hidden = Boolean(p.emailVerified);
      })
      .catch(function (e) {
        var infoEl = document.getElementById("profileInfo");
        if (infoEl) infoEl.innerHTML = '<p style="color:#b91c1c">Failed to load profile: ' + escapeHtml(e.message || 'Unknown error') + '</p>';
      });
  }

  // ── Avatar upload ──────────────────────────────────────────
  var avatarInput = document.getElementById("avatarInput");
  if (avatarInput) {
    avatarInput.addEventListener("change", function () {
      var file = this.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Only image files are allowed.", "err"); return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast("File too large. Max 5 MB.", "err"); return;
      }

      // Preview immediately
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = document.getElementById("avatarImg");
        var ini = document.getElementById("avatarInitials");
        if (img) { img.src = e.target.result; img.hidden = false; }
        if (ini) ini.style.display = "none";
      };
      reader.readAsDataURL(file);

      // Upload
      var msgEl = document.getElementById("avatarMsg");
      setMsg(msgEl, "Uploading...");
      var fd = new FormData();
      fd.append("file", file);

      var token = getToken();
      fetch(API.avatar, {
        method: "POST",
        headers: token ? { "Authorization": "Bearer " + token } : {},
        body: fd
      })
        .then(function (res) { return res.json(); })
        .then(function (body) {
          if (body.message && body.message.startsWith("/avatars/")) {
            var newUrl = body.message + "?t=" + Date.now();
            // Update profile page avatar immediately
            var img = document.getElementById("avatarImg");
            var ini = document.getElementById("avatarInitials");
            if (img) { img.src = newUrl; img.hidden = false; }
            if (ini) ini.style.display = "none";
            // Update sidebar avatar on this page too
            var sidebarImg = document.getElementById("sidebarAvatarImg");
            var sidebarIni = document.getElementById("sidebarAvatarInitials");
            if (sidebarImg) { sidebarImg.src = newUrl; sidebarImg.style.display = "block"; }
            if (sidebarIni) sidebarIni.style.display = "none";
            setMsg(msgEl, "");
            showToast("Profile picture updated!", "ok");
            var removeBtn = document.getElementById("btnRemoveAvatar");
            if (removeBtn) removeBtn.hidden = false;
          } else {
            setMsg(msgEl, body.message || "Upload failed.", "err");
            showToast(body.message || "Upload failed.", "err");
          }
        })
        .catch(function () { setMsg(msgEl, "Upload failed.", "err"); });

      // Reset input so same file can be re-selected
      this.value = "";
    });
  }

  // ── Remove avatar ──────────────────────────────────────────
  var removeBtn = document.getElementById("btnRemoveAvatar");
  if (removeBtn) {
    removeBtn.addEventListener("click", function () {
      if (!confirm("Remove your profile picture?")) return;
      apiFetch(API.avatar, { method: "DELETE" })
        .then(function () {
          showToast("Profile picture removed.", "ok");
          // Update profile page avatar
          var img = document.getElementById("avatarImg");
          var ini = document.getElementById("avatarInitials");
          if (img) img.hidden = true;
          if (ini) { ini.style.display = "flex"; }
          removeBtn.hidden = true;
          // Update sidebar avatar
          var sidebarImg = document.getElementById("sidebarAvatarImg");
          var sidebarIni = document.getElementById("sidebarAvatarInitials");
          if (sidebarImg) sidebarImg.style.display = "none";
          if (sidebarIni) sidebarIni.style.display = "flex";
        })
        .catch(function (err) { showToast(err.message, "err"); });
    });
  }

  // ── Save profile ───────────────────────────────────────────
  document.getElementById("profileForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = document.getElementById("btnSaveProfile");
    var fd = new FormData(e.target);
    var payload = {
      email: fd.get("email") || undefined,
      phoneNumber: fd.get("phoneNumber") || "",
      age: fd.get("age") ? Number(fd.get("age")) : undefined,
    };
    setBtnLoading(btn, true);
    apiFetch(API.userProfile, { method: "PUT", body: JSON.stringify(payload) })
      .then(function () {
        setMsg("profileMsg", '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Profile updated.', "ok");
        showToast("Profile updated!", "ok");
        loadProfile();
      })
      .catch(function (err) {
        setMsg("profileMsg", '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err");
      })
      .finally(function () {
        setBtnLoading(btn, false, '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save changes');
      });
  });

  // ── Resend verification ────────────────────────────────────
  document.getElementById("btnResendVerification").addEventListener("click", function () {
    var btn = this;
    setBtnLoading(btn, true);
    apiFetch(API.resendVerification, { method: "POST", body: "{}" })
      .then(function (res) {
        setMsg("profileMsg", '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ' + (res.message || "Verification email sent."), "ok");
      })
      .catch(function (err) {
        setMsg("profileMsg", '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err");
      })
      .finally(function () {
        setBtnLoading(btn, false, '<i class="fa-solid fa-envelope-circle-check" aria-hidden="true"></i> Resend verification');
      });
  });

  // ── Change password ────────────────────────────────────────
  document.getElementById("passwordForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = document.getElementById("btnChangePassword");
    var fd = new FormData(e.target);
    var newPw = fd.get("newPassword");
    var confirmPw = fd.get("confirmPassword");
    if (newPw !== confirmPw) {
      setMsg("passwordMsg", '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Passwords do not match.', "err");
      return;
    }
    var payload = { currentPassword: fd.get("currentPassword"), newPassword: newPw };
    setBtnLoading(btn, true);
    apiFetch(API.changePassword, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setMsg("passwordMsg", '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ' + (res.message || "Password changed."), "ok");
        showToast("Password changed successfully!", "ok");
        e.target.reset();
      })
      .catch(function (err) {
        setMsg("passwordMsg", '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err");
      })
      .finally(function () {
        setBtnLoading(btn, false, '<i class="fa-solid fa-key" aria-hidden="true"></i> Change password');
      });
  });

  loadProfile();
})();
