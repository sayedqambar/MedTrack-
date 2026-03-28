(function () {
  var el = document.getElementById("disclaimerText");
  if (!el) return;
  apiFetch(API.disclaimer, { method: "GET" })
    .then(function (data) {
      el.textContent = data.disclaimer || "Disclaimer not available.";
    })
    .catch(function () {
      el.textContent = "Could not load disclaimer.";
    });
})();
