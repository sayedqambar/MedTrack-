(function () {
  var form      = document.getElementById("forgotForm");
  var msgEl     = document.getElementById("forgotMsg");
  var submitBtn = document.getElementById("forgotSubmitBtn");
  if (!form) return;

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Sending…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Send reset link';
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var emailInput = form.querySelector('input[name="email"]');
    var email = emailInput ? emailInput.value.trim() : "";

    if (!email) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please enter your email address.';
      msgEl.className = "msg msg--err";
      return;
    }

    // Basic email format check before sending
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please enter a valid email address.';
      msgEl.className = "msg msg--err";
      return;
    }

    msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Sending…';
    msgEl.className = "msg";
    setBtnLoading(submitBtn, true);

    fetch(API.forgotPassword, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email })
    })
      .then(function (res) {
        // Always show "check inbox" — never reveal if account exists (security)
        // Even on 4xx we show the same message (rate limit is the only real error)
        if (res.status === 429) {
          return res.json().then(function (body) {
            msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> '
              + (body.message || "Too many requests. Please wait a few minutes and try again.");
            msgEl.className = "msg msg--err";
            setBtnLoading(submitBtn, false);
          });
        }
        // For all other responses (200, 400, 404) show the same success UI
        form.style.display = "none";
        msgEl.innerHTML =
          '<div style="text-align:center;padding:8px 0">'
          + '<i class="fa-solid fa-envelope-circle-check" style="font-size:2.5rem;color:#0891b2;display:block;margin-bottom:12px"></i>'
          + '<strong style="font-size:16px;color:#0f2744">Check your inbox</strong>'
          + '<p style="margin:8px 0 0;color:#475569;font-size:14px">If an account exists for <strong>' + email + '</strong>, we\'ve sent a password reset link. Check your email and click the link to reset your password.</p>'
          + '<p style="margin:12px 0 0;color:#94a3b8;font-size:13px">The link expires in 20 minutes. Check your spam folder if you don\'t see it.</p>'
          + '<a href="/login.html" style="display:inline-block;margin-top:16px;color:#0891b2;font-weight:700;font-size:14px;text-decoration:none">'
          + '<i class="fa-solid fa-arrow-left"></i> Back to login</a>'
          + '</div>';
        msgEl.className = "msg msg--ok";
      })
      .catch(function () {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Network error. Please check your connection and try again.';
        msgEl.className = "msg msg--err";
        setBtnLoading(submitBtn, false);
      });
  });
})();
