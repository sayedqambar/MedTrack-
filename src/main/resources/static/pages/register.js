(function () {
  var form = document.getElementById("registerForm");
  var msgEl = document.getElementById("registerMsg");
  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setMsg(msgEl, "Creating account...");
    var fd = new FormData(form);
    var payload = {
      username: fd.get("username"),
      email: fd.get("email"),
      password: fd.get("password"),
      age: fd.get("age") ? Number(fd.get("age")) : null,
      role: "PATIENT",
    };
    var phone = (fd.get("phoneNumber") || "").toString().trim();
    if (phone) {
      payload.phoneNumber = phone;
    }
    apiFetch(API.register, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setToken(res.token);
        setMsg(msgEl, "Account created. Redirecting...", "ok");
        setTimeout(redirectToDashboard, 400);
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
      });
  });
})();
