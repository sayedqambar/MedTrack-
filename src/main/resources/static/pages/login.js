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
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Signing in…';
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Login';
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Signing in...';
    msgEl.className = "msg";
    setBtnLoading(submitBtn, true);
    var fd = new FormData(form);
    var payload = {
      username: fd.get("username"),
      password: fd.get("password"),
    };
    apiFetch(API.login, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setToken(res.token);
        msgEl.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Logged in. Redirecting...';
        msgEl.className = "msg msg--ok";
        var dest = res.role === "ADMIN" ? redirectToAdmin : redirectToDashboard;
        setTimeout(dest, 400);
      })
      .catch(function (err) {
        msgEl.innerHTML = '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + err.message;
        msgEl.className = "msg msg--err";
        setBtnLoading(submitBtn, false);
      });
  });
})();
