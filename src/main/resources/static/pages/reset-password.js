(function () {
  var params     = new URLSearchParams(window.location.search);
  var token      = params.get("token");
  var invalidMsg = document.getElementById("invalidTokenMsg");
  var form       = document.getElementById("resetForm");
  var msgEl      = document.getElementById("resetMsg");
  var submitBtn  = document.getElementById("resetSubmitBtn");
  var cardIcon   = document.getElementById("cardIcon");
  var cardTitle  = document.getElementById("cardTitle");
  var cardSub    = document.getElementById("cardSub");

  /* ── Password toggle ── */
  function initToggle(btnId, iconId, inputId) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var inp  = document.getElementById(inputId);
      var icon = document.getElementById(iconId);
      var hide = inp.type === "password";
      inp.type = hide ? "text" : "password";
      icon.className = hide ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
    });
  }
  initToggle("togglePw1", "togglePw1Icon", "resetNewPassword");
  initToggle("togglePw2", "togglePw2Icon", "resetConfirmPassword");

  /* ── Inline strength meter ── */
  var strengthFill  = document.getElementById("strengthFill");
  var strengthLabel = document.getElementById("strengthLabel");
  var newPwInput    = document.getElementById("resetNewPassword");

  function calcStrength(pw) {
    var score = 0;
    if (pw.length >= 8)  score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return score;
  }

  var STRENGTH = [
    { label: "",          color: "#e2e8f0", pct: 0   },
    { label: "Very weak", color: "#dc2626", pct: 20  },
    { label: "Weak",      color: "#f97316", pct: 40  },
    { label: "Fair",      color: "#f59e0b", pct: 60  },
    { label: "Strong",    color: "#16a34a", pct: 80  },
    { label: "Very strong",color:"#0891b2", pct: 100 }
  ];

  if (newPwInput) {
    newPwInput.addEventListener("input", function () {
      var s = STRENGTH[calcStrength(this.value)];
      if (strengthFill)  { strengthFill.style.width = s.pct + "%"; strengthFill.style.background = s.color; }
      if (strengthLabel) { strengthLabel.textContent = s.label; strengthLabel.style.color = s.color; }
    });
  }

  /* ── Shake helper ── */
  function shake(wrapId) {
    var el = document.getElementById(wrapId);
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
    setTimeout(function () { el.classList.remove("shake"); }, 500);
  }

  /* ── Button states ── */
  function setBtnLoading(loading) {
    if (!submitBtn) return;
    if (loading) {
      submitBtn.setAttribute("aria-busy", "true");
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="dot-loader"><span></span><span></span><span></span></span>';
    } else {
      submitBtn.removeAttribute("aria-busy");
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Set new password';
    }
  }

  function showInvalid(text) {
    if (cardIcon)  { cardIcon.classList.add("invalid"); cardIcon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>'; }
    if (cardTitle) cardTitle.textContent = "Link expired";
    if (cardSub)   cardSub.textContent   = "This reset link is no longer valid.";
    if (invalidMsg) {
      invalidMsg.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> '
        + (text || "Invalid or expired reset link.")
        + ' <a href="/forgot-password.html" style="color:#991b1b;font-weight:700">Request a new one</a>.';
      invalidMsg.style.display = "block";
    }
    if (form) form.style.display = "none";
  }

  function showSuccess() {
    if (form) form.style.display = "none";
    var footer = document.getElementById("cardFooter");
    if (footer) footer.style.display = "none";
    if (cardTitle) cardTitle.style.display = "none";
    if (cardSub)   cardSub.style.display   = "none";
    if (cardIcon)  cardIcon.style.display  = "none";
    var s = document.getElementById("successState");
    if (s) s.classList.add("show");
  }

  /* ── Token validation ── */
  if (!token || token.trim().length < 10) {
    showInvalid("No reset token found. Please use the link from your email.");
    return;
  }

  // Show spinner while validating
  if (cardIcon) cardIcon.classList.add("validating");

  fetch(API.validateResetToken + "?token=" + encodeURIComponent(token.trim()), {
    method: "GET", headers: { "Content-Type": "application/json" }
  })
    .then(function (res) {
      if (cardIcon) cardIcon.classList.remove("validating");
      if (res.ok) {
        if (form) form.style.display = "flex";
      } else {
        return res.json().then(function (body) {
          showInvalid(body.message || "Invalid or expired reset link.");
        }).catch(function () { showInvalid(); });
      }
    })
    .catch(function () {
      if (cardIcon) cardIcon.classList.remove("validating");
      showInvalid("Could not validate the reset link. Please check your connection.");
    });

  /* ── Submit ── */
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var newPw     = fd.get("newPassword");
      var confirmPw = fd.get("confirmPassword");

      if (newPw.length < 8) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Password must be at least 8 characters.';
        msgEl.className = "auth-msg auth-msg--err";
        shake("newPwWrap"); return;
      }
      if (newPw !== confirmPw) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Passwords do not match.';
        msgEl.className = "auth-msg auth-msg--err";
        shake("confirmPwWrap"); return;
      }

      msgEl.innerHTML = ""; msgEl.className = "auth-msg";
      setBtnLoading(true);

      fetch(API.resetPassword, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), newPassword: newPw })
      })
        .then(function (res) {
          return res.json().then(function (body) {
            if (res.ok) {
              submitBtn.classList.add("is-success");
              submitBtn.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Done!';
              setTimeout(showSuccess, 600);
            } else {
              msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (body.message || "Failed to reset password.");
              msgEl.className = "auth-msg auth-msg--err";
              setBtnLoading(false);
              shake("newPwWrap");
            }
          });
        })
        .catch(function () {
          msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Network error. Please try again.';
          msgEl.className = "auth-msg auth-msg--err";
          setBtnLoading(false);
        });
    });
  }
})();
