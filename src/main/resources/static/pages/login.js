(function () {
  var form = document.getElementById("loginForm");
  var msgEl = document.getElementById("loginMsg");
  var submitBtn = document.getElementById("loginSubmitBtn");
  if (!form) return;

  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.innerHTML = '<span class="dot-loader"><span></span><span></span><span></span></span>';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Sign in';
    }
  }

  function setBtnSuccess(btn) {
    btn.removeAttribute("aria-busy");
    btn.disabled = true;
    btn.classList.add("is-success");
    btn.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Signed in!';
  }

  function shakeField(inputId) {
    var wrap = document.querySelector('[for="' + inputId + '"]');
    var inputWrap = document.getElementById(inputId);
    if (inputWrap) {
      var parent = inputWrap.closest(".auth-input-wrap");
      if (parent) {
        parent.classList.remove("shake");
        void parent.offsetWidth; // reflow to restart animation
        parent.classList.add("shake");
        setTimeout(function () { parent.classList.remove("shake"); }, 500);
      }
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    msgEl.innerHTML = "";
    msgEl.className = "auth-msg";
    setBtnLoading(submitBtn, true);

    var fd = new FormData(form);
    apiFetch(API.login, {
      method: "POST",
      body: JSON.stringify({ username: fd.get("username"), password: fd.get("password") })
    })
      .then(function (res) {
        setToken(res.token);
        setBtnSuccess(submitBtn);
        msgEl.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Signed in! Redirecting…';
        msgEl.className = "auth-msg auth-msg--ok";
        var dest = res.role === "ADMIN" ? redirectToAdmin : redirectToDashboard;
        setTimeout(dest, 700);
      })
      .catch(function (err) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (err.message || "Login failed");
        msgEl.className = "auth-msg auth-msg--err";
        setBtnLoading(submitBtn, false);
        shakeField("loginUsername");
        shakeField("loginPassword");
      });
  });
})();
