(function () {
  var params    = new URLSearchParams(window.location.search);
  var token     = params.get("token");
  var invalidMsg = document.getElementById("invalidTokenMsg");
  var form      = document.getElementById("resetForm");
  var msgEl     = document.getElementById("resetMsg");
  var submitBtn = document.getElementById("resetSubmitBtn");

  function showInvalid(text) {
    if (invalidMsg) {
      invalidMsg.style.display = "block";
      invalidMsg.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> '
        + (text || "Invalid or expired reset link. Please request a new one.");
    }
    if (form) form.style.display = "none";
  }

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Resetting…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Set new password';
    }
  }

  // No token in URL at all
  if (!token || token.trim().length < 10) {
    showInvalid("No reset token found. Please use the link from your email or request a new one.");
    return;
  }

  // Hide form while validating
  if (form) form.style.display = "none";
  if (invalidMsg) invalidMsg.style.display = "none";

  // Use plain fetch — no JWT needed, this is a public endpoint
  fetch(API.validateResetToken + "?token=" + encodeURIComponent(token.trim()), {
    method: "GET",
    headers: { "Content-Type": "application/json" }
  })
    .then(function (res) {
      if (res.ok) {
        if (invalidMsg) invalidMsg.style.display = "none";
        if (form) form.style.display = "block";
        // Init strength widget after form is visible
        if (window.initPwStrength) initPwStrength("resetNewPassword", "pwStrength");
      } else {
        return res.json().then(function (body) {
          showInvalid(body.message || "Invalid or expired reset link.");
        }).catch(function () {
          showInvalid("Invalid or expired reset link.");
        });
      }
    })
    .catch(function () {
      showInvalid("Could not validate the reset link. Please check your connection.");
    });

  // Submit new password
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var newPassword     = fd.get("newPassword");
      var confirmPassword = fd.get("confirmPassword");

      if (newPassword !== confirmPassword) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Passwords do not match.';
        msgEl.className = "msg msg--err";
        return;
      }

      if (window.validatePwStrength && !validatePwStrength(newPassword, "pwStrength")) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please meet all password requirements.';
        msgEl.className = "msg msg--err";
        return;
      }

      msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Resetting...';
      msgEl.className = "msg";
      setBtnLoading(submitBtn, true);

      // Also use plain fetch here — user may not be logged in
      fetch(API.resetPassword, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), newPassword: newPassword })
      })
        .then(function (res) {
          return res.json().then(function (body) {
            if (res.ok) {
              msgEl.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> '
                + (body.message || "Password reset successfully. Redirecting to login…");
              msgEl.className = "msg msg--ok";
              setTimeout(function () { window.location.href = "/login.html"; }, 1800);
            } else {
              msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> '
                + (body.message || "Failed to reset password.");
              msgEl.className = "msg msg--err";
              setBtnLoading(submitBtn, false);
            }
          });
        })
        .catch(function () {
          msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Network error. Please try again.';
          msgEl.className = "msg msg--err";
          setBtnLoading(submitBtn, false);
        });
    });
  }
})();
