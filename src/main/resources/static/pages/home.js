(function () {
  var body = document.getElementById("disclaimerBody");
  if (!body) return;

  apiFetch(API.disclaimer, { method: "GET" })
    .then(function (d) {
      var title = document.getElementById("disclaimerTitle");
      if (title && d.title) title.textContent = d.title;

      var html = "";

      if (d.intro) {
        html += '<p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 20px">' + esc(d.intro) + "</p>";
      }

      if (d.doesNotList && d.doesNotList.length) {
        html += '<div style="margin-bottom:20px">'
          + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">'
          + '<span style="background:#fef2f2;border-radius:6px;padding:4px 10px;font-size:12px;font-weight:700;color:#b91c1c;text-transform:uppercase;letter-spacing:.05em">'
          + '<i class="fa-solid fa-xmark" style="margin-right:4px"></i>This app does NOT</span></div>'
          + '<ul style="margin:0;padding:0;list-style:none;display:grid;gap:6px">'
          + d.doesNotList.map(function (item) {
              return '<li style="display:flex;align-items:center;gap:10px;font-size:14px;color:#374151">'
                + '<span style="width:20px;height:20px;background:#fef2f2;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0">'
                + '<i class="fa-solid fa-xmark" style="color:#dc2626;font-size:10px"></i></span>'
                + esc(item) + "</li>";
            }).join("")
          + "</ul></div>";
      }

      if (d.consultList && d.consultList.length) {
        html += '<div style="margin-bottom:20px">'
          + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">'
          + '<span style="background:#ecfdf5;border-radius:6px;padding:4px 10px;font-size:12px;font-weight:700;color:#065f46;text-transform:uppercase;letter-spacing:.05em">'
          + '<i class="fa-solid fa-stethoscope" style="margin-right:4px"></i>Always consult a doctor</span></div>'
          + '<ul style="margin:0;padding:0;list-style:none;display:grid;gap:6px">'
          + d.consultList.map(function (item) {
              return '<li style="display:flex;align-items:center;gap:10px;font-size:14px;color:#374151">'
                + '<span style="width:20px;height:20px;background:#ecfdf5;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0">'
                + '<i class="fa-solid fa-check" style="color:#16a34a;font-size:10px"></i></span>'
                + esc(item) + "</li>";
            }).join("")
          + "</ul></div>";
      }

      if (d.footer) {
        html += '<p style="margin:0;padding-top:16px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:12px;line-height:1.6">'
          + '<i class="fa-solid fa-circle-info" style="margin-right:5px"></i>' + esc(d.footer) + "</p>";
      }

      body.innerHTML = html;
    })
    .catch(function () {
      if (body) body.innerHTML = '<p style="color:#64748b;font-size:14px">Could not load disclaimer.</p>';
    });

  function esc(s) {
    return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }
})();
