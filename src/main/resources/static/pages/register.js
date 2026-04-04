(function () {
  var form      = document.getElementById("registerForm");
  var msgEl     = document.getElementById("registerMsg");
  var submitBtn = document.getElementById("registerSubmitBtn");
  if (!form) return;

  /* ── Password toggle ── */
  document.getElementById("togglePw").addEventListener("click", function () {
    var inp  = document.getElementById("regPassword");
    var icon = document.getElementById("togglePwIcon");
    var hide = inp.type === "password";
    inp.type = hide ? "text" : "password";
    icon.className = hide ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
  });

  /* ── Inline strength meter ── */
  var strengthFill  = document.getElementById("strengthFill");
  var strengthLabel = document.getElementById("strengthLabel");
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
    if (pw.length >= 8)  s++;
    if (pw.length >= 12) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  }
  document.getElementById("regPassword").addEventListener("input", function () {
    var s = STRENGTH[calcStrength(this.value)];
    if (strengthFill)  { strengthFill.style.width = s.pct + "%"; strengthFill.style.background = s.color; }
    if (strengthLabel) { strengthLabel.textContent = s.label; strengthLabel.style.color = s.color; }
  });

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
      submitBtn.innerHTML = '<i class="fa-solid fa-user-plus" aria-hidden="true"></i> Create account';
    }
  }

  /* ── Submit ── */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd       = new FormData(form);
    var password = fd.get("password") || "";

    if (password.length < 8) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Password must be at least 8 characters.';
      msgEl.className = "auth-msg auth-msg--err";
      shake("wrapPassword"); return;
    }

    msgEl.innerHTML = ""; msgEl.className = "auth-msg";
    setBtnLoading(true);

    var payload = {
      username: fd.get("username"),
      email:    fd.get("email"),
      password: password,
      age:      fd.get("age") ? Number(fd.get("age")) : null,
      role:     "PATIENT"
    };
    var phone = (fd.get("phoneNumber") || "").trim();
    if (phone) payload.phoneNumber = phone;

    apiFetch(API.register, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setToken(res.token);
        submitBtn.classList.add("is-success");
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Account created!';
        msgEl.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Welcome to MedTrack! Redirecting…';
        msgEl.className = "auth-msg auth-msg--ok";
        setTimeout(redirectToDashboard, 800);
      })
      .catch(function (err) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (err.message || "Registration failed.");
        msgEl.className = "auth-msg auth-msg--err";
        setBtnLoading(false);
        if (err.message && err.message.toLowerCase().indexOf("username") !== -1) shake("wrapUsername");
        else if (err.message && err.message.toLowerCase().indexOf("email") !== -1) shake("wrapEmail");
      });
  });
})();
