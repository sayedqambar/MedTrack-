(function () {
  var form = document.getElementById("forgotForm");
  var msgEl = document.getElementById("forgotMsg");
  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setMsg(msgEl, "Sending...");
    var fd = new FormData(form);
    var payload = { email: fd.get("email") };
    apiFetch(API.forgotPassword, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) {
        setMsg(msgEl, res.message || "Done. Check the message below for the reset link.", "ok");
        var linkMatch = (res.message || "").match(/\/reset-password\.html\?token=[^\s]+/);
        if (linkMatch) {
          var link = document.createElement("p");
          link.className = "msg msg--ok";
          link.style.marginTop = "12px";
          link.innerHTML = 'Use this link to reset: <a href="' + linkMatch[0] + '">Reset password</a>';
          msgEl.parentNode.appendChild(link);
        }
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
      });
  });
})();
