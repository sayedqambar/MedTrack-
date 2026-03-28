(function () {
  var form = document.getElementById("loginForm");
  var msgEl = document.getElementById("loginMsg");
  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setMsg(msgEl, "Signing in...");
    var fd = new FormData(form);
    var payload = {
      username: fd.get("username"),
      password: fd.get("password"),
    };
    apiFetch(API.login, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setToken(res.token);
        setMsg(msgEl, "Logged in. Redirecting...", "ok");
        setTimeout(redirectToDashboard, 400);
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
      });
  });
})();
