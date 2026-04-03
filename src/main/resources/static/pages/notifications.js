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

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Saving…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save preferences';
    }
  }

  function setMsg(text, kind) {
    var el = document.getElementById("notifMsg");
    if (!el) return;
    el.innerHTML = text || "";
    el.className = "msg" + (kind ? " msg--" + kind : "");
  }

  // ── Load current prefs ─────────────────────────────────────
  apiFetch(API.notifPrefs, { method: "GET" })
    .then(function (p) {
      document.getElementById("notifEmail").checked = Boolean(p.notifEmailEnabled);
      document.getElementById("notifSms").checked   = Boolean(p.notifSmsEnabled);
      document.getElementById("quietStart").value   = p.quietHoursStart || "";
      document.getElementById("quietEnd").value     = p.quietHoursEnd   || "";
    })
    .catch(function (e) {
      setMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (e.message || "Failed to load preferences"), "err");
    });

  // ── Save ───────────────────────────────────────────────────
  document.getElementById("notifForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = document.getElementById("btnSaveNotif");
    var payload = {
      emailEnabled: document.getElementById("notifEmail").checked,
      smsEnabled:   document.getElementById("notifSms").checked,
      quietHoursStart: document.getElementById("quietStart").value || "",
      quietHoursEnd:   document.getElementById("quietEnd").value   || "",
    };
    setBtnLoading(btn, true);
    apiFetch(API.notifPrefs, { method: "PUT", body: JSON.stringify(payload) })
      .then(function () {
        setMsg('<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Preferences saved.', "ok");
        showToast("Notification preferences saved!", "ok");
      })
      .catch(function (err) {
        setMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message, "err");
      })
      .finally(function () { setBtnLoading(btn, false); });
  });
})();
