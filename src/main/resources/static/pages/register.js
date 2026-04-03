(function () {
  var form      = document.getElementById("registerForm");
  var msgEl     = document.getElementById("registerMsg");
  var submitBtn = document.getElementById("registerSubmitBtn");
  if (!form) return;

  // Init password strength widget
  if (window.initPwStrength) initPwStrength("registerPassword", "pwStrength");

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Creating account…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-user-plus" aria-hidden="true"></i> Create account';
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    var password = fd.get("password") || "";

    // Validate password strength before sending
    if (window.validatePwStrength && !validatePwStrength(password, "pwStrength")) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please meet all password requirements below.';
      msgEl.className = "msg msg--err";
      document.getElementById("registerPassword").focus();
      return;
    }

    msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Creating account...';
    msgEl.className = "msg";
    setBtnLoading(submitBtn, true);

    var payload = {
      username: fd.get("username"),
      email: fd.get("email"),
      password: password,
      age: fd.get("age") ? Number(fd.get("age")) : null,
      role: "PATIENT",
    };
    var phone = (fd.get("phoneNumber") || "").toString().trim();
    if (phone) payload.phoneNumber = phone;

    apiFetch(API.register, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setToken(res.token);
        msgEl.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Account created. Redirecting...';
        msgEl.className = "msg msg--ok";
        setTimeout(redirectToDashboard, 400);
      })
      .catch(function (err) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message;
        msgEl.className = "msg msg--err";
        setBtnLoading(submitBtn, false);
      });
  });
})();
