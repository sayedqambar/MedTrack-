(function () {
  var params = new URLSearchParams(window.location.search);
  var token = params.get("token");
  var invalidMsg = document.getElementById("invalidTokenMsg");
  var form = document.getElementById("resetForm");
  var msgEl = document.getElementById("resetMsg");

  if (!token || token.length < 10) {
    if (invalidMsg) invalidMsg.style.display = "block";
    if (form) form.style.display = "none";
    return;
  }
  if (form) form.style.display = "none";
  apiFetch(API.validateResetToken + "?token=" + encodeURIComponent(token), { method: "GET" })
    .then(function () {
      if (invalidMsg) invalidMsg.style.display = "none";
      if (form) form.style.display = "block";
    })
    .catch(function (err) {
      if (invalidMsg) {
        invalidMsg.style.display = "block";
        invalidMsg.textContent = err.message || "Invalid or expired token.";
      }
      if (form) form.style.display = "none";
    });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    var newPassword = fd.get("newPassword");
    var confirmPassword = fd.get("confirmPassword");
    if (newPassword !== confirmPassword) {
      setMsg(msgEl, "Passwords do not match.", "err");
      return;
    }
    setMsg(msgEl, "Resetting...");
    var payload = { token: token, newPassword: newPassword };
    apiFetch(API.resetPassword, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setMsg(msgEl, (res.message || "Password reset. Redirecting to login..."), "ok");
        setTimeout(function () {
          window.location.href = "/login.html";
        }, 1500);
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
      });
  });
})();
