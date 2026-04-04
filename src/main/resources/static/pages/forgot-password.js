(function () {
  var form      = document.getElementById("forgotForm");
  var msgEl     = document.getElementById("forgotMsg");
  var submitBtn = document.getElementById("forgotSubmitBtn");
  var emailWrap = document.getElementById("emailWrap");
  if (!form) return;

  function setBtnLoading(loading) {
    if (!submitBtn) return;
    if (loading) {
      submitBtn.setAttribute("aria-busy", "true");
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="dot-loader"><span></span><span></span><span></span></span>';
    } else {
      submitBtn.removeAttribute("aria-busy");
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Send reset link';
    }
  }

  function shakeEmail() {
    if (!emailWrap) return;
    emailWrap.classList.remove("shake");
    void emailWrap.offsetWidth;
    emailWrap.classList.add("shake");
    setTimeout(function () { emailWrap.classList.remove("shake"); }, 500);
  }

  function showSuccess(email) {
    // Animate icon flying away then swap to success state
    var icon = document.getElementById("cardIcon");
    if (icon) {
      icon.style.animation = "envelopeFly .5s ease forwards";
    }
    setTimeout(function () {
      form.style.display = "none";
      var footer = document.getElementById("cardFooter");
      if (footer) footer.style.display = "none";
      var title = document.getElementById("cardTitle");
      var sub   = document.getElementById("cardSub");
      if (title) title.style.display = "none";
      if (sub)   sub.style.display   = "none";
      if (icon)  icon.style.display  = "none";

      var successText = document.getElementById("successText");
      if (successText) {
        successText.innerHTML = "If an account exists for <strong>" + escHtml(email) + "</strong>, we've sent a password reset link.";
      }
      var successState = document.getElementById("successState");
      if (successState) successState.classList.add("show");
    }, 400);
  }

  function escHtml(s) {
    return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = (form.querySelector('input[name="email"]') || {}).value;
    email = email ? email.trim() : "";

    if (!email) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please enter your email address.';
      msgEl.className = "auth-msg auth-msg--err";
      shakeEmail();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Please enter a valid email address.';
      msgEl.className = "auth-msg auth-msg--err";
      shakeEmail();
      return;
    }

    msgEl.innerHTML = "";
    msgEl.className = "auth-msg";
    setBtnLoading(true);

    fetch(API.forgotPassword, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email })
    })
      .then(function (res) {
        if (res.status === 429) {
          return res.json().then(function (body) {
            msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> '
              + (body.message || "Too many requests. Please wait a few minutes.");
            msgEl.className = "auth-msg auth-msg--err";
            setBtnLoading(false);
          });
        }
        showSuccess(email);
      })
      .catch(function () {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> Network error. Please try again.';
        msgEl.className = "auth-msg auth-msg--err";
        setBtnLoading(false);
        shakeEmail();
      });
  });
})();
