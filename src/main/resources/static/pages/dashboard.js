(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });
  document.getElementById("btnRefresh").addEventListener("click", refreshMedicines);

  /* ── Time picker ────────────────────────────────────────── */
  var selectedTimesSet = new Set();

  function renderTimeTags() {
    var container = document.getElementById("selectedTimes");
    var hidden    = document.getElementById("reminderTimesHidden");
    if (!container || !hidden) return;
    container.innerHTML = "";
    selectedTimesSet.forEach(function (t) {
      var tag = document.createElement("span");
      tag.className = "time-tag";
      tag.innerHTML = escapeHtml(t) + '<button type="button" class="time-tag__remove" data-t="' + escapeHtml(t) + '" aria-label="Remove ' + escapeHtml(t) + '">×</button>';
      container.appendChild(tag);
    });
    hidden.value = Array.from(selectedTimesSet).join(", ");
    // Sync quick-btn active states
    document.querySelectorAll(".time-quick-btn").forEach(function (btn) {
      btn.classList.toggle("active", selectedTimesSet.has(btn.dataset.time));
    });
  }

  function addTime(t) {
    if (!t || !/^\d{2}:\d{2}$/.test(t)) return;
    selectedTimesSet.add(t);
    renderTimeTags();
  }

  document.querySelectorAll(".time-quick-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var t = btn.dataset.time;
      if (selectedTimesSet.has(t)) { selectedTimesSet.delete(t); }
      else { selectedTimesSet.add(t); }
      renderTimeTags();
    });
  });

  var addCustomBtn = document.getElementById("btnAddCustomTime");
  if (addCustomBtn) {
    addCustomBtn.addEventListener("click", function () {
      var inp = document.getElementById("customTimeInput");
      if (inp && inp.value) { addTime(inp.value); inp.value = ""; }
    });
  }

  document.getElementById("selectedTimes") && document.getElementById("selectedTimes").addEventListener("click", function (e) {
    var btn = e.target.closest(".time-tag__remove");
    if (btn) { selectedTimesSet.delete(btn.dataset.t); renderTimeTags(); }
  });

  /* ── Share with caregiver ───────────────────────────────── */
  var shareBtn = document.getElementById("btnShareCaregiver");
  if (shareBtn) {
    shareBtn.addEventListener("click", function () {
      setBtnLoading(shareBtn, true);
      apiFetch("/api/caregiver/share-token", { method: "POST" })
        .then(function (r) {
          var url = window.location.origin + r.shareUrl;

          // Mobile: use native Web Share sheet
          if (navigator.share) {
            return navigator.share({
              title: "My medicine list — MedTrack",
              text: "Here is my medicine list shared via MedTrack. You can view it as my caregiver.",
              url: url
            }).catch(function () {});
          }

          // Desktop: show a proper share modal
          showShareModal(url);
        })
        .catch(function (e) { showToast(e.message || "Failed to generate share link", "err"); })
        .finally(function () { setBtnLoading(shareBtn, false); });
    });
  }

  function showShareModal(url) {
    var existing = document.getElementById("shareModal");
    if (existing) existing.remove();

    var modal = document.createElement("div");
    modal.id = "shareModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:20px";
    modal.innerHTML =
      '<div style="background:#fff;border-radius:16px;max-width:480px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.25);overflow:hidden">' +
        '<div style="background:linear-gradient(135deg,#0f2744,#0891b2);padding:20px 24px;display:flex;align-items:center;justify-content:space-between">' +
          '<div>' +
            '<div style="color:rgba(255,255,255,.7);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em">Caregiver access</div>' +
            '<h2 style="margin:4px 0 0;color:#fff;font-size:1.1rem;font-weight:800"><i class="fa-solid fa-share-nodes" style="margin-right:8px"></i>Share your medicine list</h2>' +
          '</div>' +
          '<button id="btnCloseShare" style="background:none;border:none;color:#fff;font-size:1.4rem;cursor:pointer;line-height:1">×</button>' +
        '</div>' +
        '<div style="padding:24px">' +
          '<p style="margin:0 0 14px;font-size:14px;color:#475569">Anyone with this link can view your medicine list in read-only mode. No account needed.</p>' +
          '<div style="display:flex;gap:8px;align-items:center">' +
            '<input id="shareLinkInput" type="text" readonly value="' + url + '" ' +
              'style="flex:1;padding:10px 12px;border-radius:9px;border:1.5px solid #e2e8f0;font-size:13px;color:#0f172a;background:#f8fafc;outline:none;cursor:text" />' +
            '<button id="btnCopyLink" style="padding:10px 16px;background:linear-gradient(135deg,#0891b2,#0e7490);color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;display:flex;align-items:center;gap:6px">' +
              '<i class="fa-solid fa-copy"></i> Copy' +
            '</button>' +
          '</div>' +
          '<div id="shareCopyMsg" style="margin-top:8px;font-size:12px;color:#0891b2;font-weight:600;min-height:18px"></div>' +
          '<div style="margin-top:16px;padding-top:16px;border-top:1px solid #e2e8f0;display:flex;gap:8px;flex-wrap:wrap">' +
            '<a id="shareWhatsApp" href="https://wa.me/?text=' + encodeURIComponent("View my medicine list on MedTrack: " + url) + '" target="_blank" rel="noopener" ' +
              'style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:#25d366;color:#fff;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none">' +
              '<i class="fa-brands fa-whatsapp"></i> WhatsApp' +
            '</a>' +
            '<a id="shareEmail" href="mailto:?subject=My medicine list — MedTrack&body=' + encodeURIComponent("Hi,\n\nYou can view my medicine list here:\n" + url + "\n\nNo account needed.") + '" ' +
              'style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:#f1f5f9;color:#0f172a;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none;border:1px solid #e2e8f0">' +
              '<i class="fa-solid fa-envelope"></i> Email' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    document.getElementById("btnCopyLink").addEventListener("click", function () {
      var input = document.getElementById("shareLinkInput");
      var msg = document.getElementById("shareCopyMsg");
      input.select();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () {
          msg.textContent = "✓ Link copied to clipboard!";
          setTimeout(function () { msg.textContent = ""; }, 3000);
        });
      } else {
        document.execCommand("copy");
        msg.textContent = "✓ Link copied!";
        setTimeout(function () { msg.textContent = ""; }, 3000);
      }
    });

    document.getElementById("btnCloseShare").addEventListener("click", function () { modal.remove(); });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.remove(); });

    // Auto-select the input
    setTimeout(function () { document.getElementById("shareLinkInput").select(); }, 50);
  }

  /* ── Print medicine card ────────────────────────────────── */
  var printBtn = document.getElementById("btnPrint");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      if (!allMeds.length) { showToast("No medicines to print.", "warn"); return; }
      var win = window.open("", "_blank");
      var rows = allMeds.map(function (m) {
        return '<tr style="border-bottom:1px solid #e2e8f0">'
          + '<td style="padding:10px 12px;font-weight:700">' + escapeHtml(m.name || "") + (m.category ? ' <span style="background:#f0f9ff;color:#0891b2;border-radius:4px;padding:1px 6px;font-size:11px">' + escapeHtml(m.category) + '</span>' : '') + '</td>'
          + '<td style="padding:10px 12px">' + (m.dosage || "") + " " + escapeHtml(m.dosageUnit || "") + '</td>'
          + '<td style="padding:10px 12px">' + escapeHtml(m.frequency || "") + '</td>'
          + '<td style="padding:10px 12px">' + (m.reminderTimes || []).join(", ") + '</td>'
          + '<td style="padding:10px 12px">' + (m.isHighRisk ? '<span style="color:#b91c1c;font-weight:700">⚠ HIGH RISK</span>' : '<span style="color:#15803d">✓ Safe</span>') + '</td>'
          + '<td style="padding:10px 12px;color:#64748b;font-size:12px">' + escapeHtml(m.doctorNotes || m.sideEffects || "") + '</td>'
          + '</tr>';
      }).join("");
      win.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>MedTrack — Medicine List</title>'
        + '<style>body{font-family:system-ui,sans-serif;margin:32px;color:#0f172a}h1{color:#0f2744;margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:16px}th{background:#0f2744;color:#bae6fd;padding:10px 12px;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.05em}@media print{button{display:none}}</style>'
        + '</head><body>'
        + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">'
        + '<div style="font-size:28px">💊</div>'
        + '<div><h1 style="margin:0">Medicine List</h1><p style="margin:0;color:#64748b;font-size:13px">Printed: ' + new Date().toLocaleDateString() + ' · MedTrack</p></div>'
        + '</div>'
        + '<table><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Times</th><th>Risk</th><th>Notes</th></tr></thead><tbody>' + rows + '</tbody></table>'
        + '<p style="margin-top:24px;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:12px">MedTrack — Not a substitute for professional medical advice. Always consult your doctor.</p>'
        + '<button onclick="window.print()" style="margin-top:12px;padding:10px 20px;background:#0891b2;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-weight:700">🖨 Print</button>'
        + '</body></html>');
      win.document.close();
    });
  }
  document.getElementById("btnExportPdf").addEventListener("click", function () {
    if (!allMeds.length) { showToast("No medicines to export.", "warn"); return; }
    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) { showToast("PDF library not loaded yet, try again.", "err"); return; }
    var doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    var pageW = doc.internal.pageSize.getWidth();
    var margin = 14;
    var y = 20;

    // Header
    doc.setFillColor(15, 39, 68);
    doc.rect(0, 0, pageW, 28, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("MedTrack — Medicine List", margin, 16);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text("Generated: " + new Date().toLocaleString(), margin, 23);
    y = 36;

    // Column headers
    doc.setTextColor(14, 116, 144);
    doc.setFontSize(8); doc.setFont("helvetica", "bold");
    doc.text("MEDICINE", margin, y);
    doc.text("DOSAGE", 80, y);
    doc.text("FREQUENCY", 110, y);
    doc.text("TIMES", 150, y);
    doc.text("RISK", 185, y);
    y += 4;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageW - margin, y);
    y += 5;

    // Rows
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    allMeds.forEach(function (m, i) {
      if (y > 270) { doc.addPage(); y = 20; }
      if (i % 2 === 0) { doc.setFillColor(248, 250, 252); doc.rect(margin - 2, y - 4, pageW - margin * 2 + 4, 8, "F"); }
      doc.setTextColor(15, 23, 42);
      doc.text((m.name || "").slice(0, 28), margin, y);
      doc.text((m.dosage || "") + " " + (m.dosageUnit || ""), 80, y);
      doc.text((m.frequency || "").slice(0, 18), 110, y);
      doc.text(((m.reminderTimes || []).join(", ") || "—").slice(0, 16), 150, y);
      if (m.isHighRisk) {
        doc.setTextColor(185, 28, 28); doc.setFont("helvetica", "bold");
        doc.text("HIGH RISK", 185, y);
        doc.setFont("helvetica", "normal"); doc.setTextColor(15, 23, 42);
      } else {
        doc.setTextColor(4, 120, 87); doc.text("SAFE", 185, y);
        doc.setTextColor(15, 23, 42);
      }
      y += 9;
    });

    // Footer
    doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text("MedTrack — Not a substitute for medical advice. Always consult your doctor.", margin, 290);

    doc.save("medtrack-medicines-" + new Date().toISOString().slice(0, 10) + ".pdf");
    showToast("PDF exported!", "ok");
  });

  /* ── Medicine interaction warnings — powered by OpenFDA ── */
  function showInteractionBanner(warnings) {
    var existing = document.getElementById("interactionBanner");
    if (existing) existing.remove();
    if (!warnings || !warnings.length) return;
    var banner = document.createElement("div");
    banner.id = "interactionBanner";
    banner.style.cssText = "background:#fef2f2;border:1.5px solid #fecaca;border-radius:10px;padding:12px 16px;margin-bottom:14px;color:#991b1b;font-size:13px;font-weight:600";
    banner.innerHTML = '<i class="fa-solid fa-triangle-exclamation" style="margin-right:6px;color:#dc2626"></i>'
      + '<strong>Potential drug interactions detected (via OpenFDA):</strong>'
      + '<ul style="margin:6px 0 0 18px;padding:0">'
      + warnings.map(function (w) { return "<li>" + escapeHtml(w) + "</li>"; }).join("")
      + "</ul>"
      + '<div style="margin-top:8px;font-size:11px;font-weight:400;color:#b91c1c;opacity:.8">Always consult your doctor before making any changes to your medication.</div>';
    var listCard = document.querySelector("#medicineTableBody");
    var card = listCard && listCard.closest(".user-card");
    if (card) card.parentNode.insertBefore(banner, card);
  }

  function checkInteractionsViaApi(meds) {
    if (!meds || meds.length < 2) return;
    var allWarnings = [];
    var pending = meds.length;
    meds.forEach(function (med) {
      fetch("/api/medicines/interactions/check?drug=" + encodeURIComponent(med.name), {
        headers: { "Authorization": "Bearer " + getToken() }
      })
        .then(function (r) { return r.ok ? r.json() : { warnings: [] }; })
        .then(function (data) {
          (data.warnings || []).forEach(function (w) {
            if (allWarnings.indexOf(w) === -1) allWarnings.push(w);
          });
        })
        .catch(function () {})
        .finally(function () {
          pending--;
          if (pending === 0) showInteractionBanner(allWarnings);
        });
    });
  }

  /* ── Toast ─────────────────────────────────────────────── */
  function showToast(msg, kind) {
    var c = document.getElementById("toastContainer");
    if (!c) return;
    var t = document.createElement("div");
    t.className = "toast toast--" + (kind || "ok");
    t.textContent = msg;
    c.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("toast--show"); });
    setTimeout(function () { t.classList.remove("toast--show"); setTimeout(function () { t.remove(); }, 350); }, 3500);
  }

  /* ── Collapsible form ───────────────────────────────────── */
  var formWrap = document.getElementById("medicineFormWrap");
  var toggleBtn = document.getElementById("btnToggleForm");
  toggleBtn.addEventListener("click", function () {
    var nowOpen = !formWrap.hidden;
    formWrap.hidden = nowOpen;
    toggleBtn.setAttribute("aria-expanded", String(!nowOpen));
    toggleBtn.textContent = nowOpen ? "Expand" : "Collapse";
  });

  /* ── Button loading ─────────────────────────────────────── */
  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; btn.style.opacity = "0.65"; btn.style.pointerEvents = "none"; }
    else { btn.removeAttribute("aria-busy"); btn.disabled = false; btn.style.opacity = ""; btn.style.pointerEvents = ""; }
  }

  /* ── Alarm ──────────────────────────────────────────────── */
  var alarmCtx = null;
  var alarmOpen = false;
  var modalMedIds = [];
  var takenInModal = new Set();
  var medSlotKeys = {};

  // Create AudioContext eagerly on first user interaction so it's ready when alarm fires
  function ensureAudioCtx() {
    if (!alarmCtx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        alarmCtx = new AC();
      } catch (e) {}
    }
    if (alarmCtx && alarmCtx.state === "suspended") {
      alarmCtx.resume();
    }
  }

  // Unlock on any interaction — this is the key fix
  document.addEventListener("click",    ensureAudioCtx, { once: false, capture: true });
  document.addEventListener("keydown",  ensureAudioCtx, { once: false, capture: true });
  document.addEventListener("touchstart", ensureAudioCtx, { once: false, capture: true });

  function beep(ctx, t, dur, freq) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq || 880;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + dur);
    o.start(t); o.stop(t + dur);
  }

  function playAlarm() {
    try {
      ensureAudioCtx();
      if (!alarmCtx) return;
      if (alarmCtx.state === "suspended") {
        // Resume first, then play after context is running
        alarmCtx.resume().then(function () {
          // Small delay to let context stabilize
          setTimeout(doBeeps, 50);
        });
      } else {
        doBeeps();
      }
    } catch (e) { console.warn("alarm sound failed", e); }
  }

  function doBeeps() {
    try {
      if (!alarmCtx || alarmCtx.state !== "running") return;
      var t = alarmCtx.currentTime + 0.05; // small offset so beeps don't start at 0
      for (var i = 0; i < 3; i++) {
        beep(alarmCtx, t, 0.18, 880);
        beep(alarmCtx, t + 0.3, 0.18, 1100);
        beep(alarmCtx, t + 0.6, 0.18, 880);
        t += 1.1;
      }
    } catch (e) { console.warn("beep failed", e); }
  }

  function showAlarm(dueAt, meds) {
    var overlay = document.getElementById("alarmOverlay");
    var listEl = document.getElementById("alarmList");
    var sub = document.getElementById("alarmSubtitle");
    if (!overlay || !listEl) return;

    modalMedIds = (meds || []).map(function (m) { return m.medicineId; });
    takenInModal = new Set();

    // Store per-medicine slotKey (backend now sends slotKey per medicine)
    medSlotKeys = {};
    meds.forEach(function (m) {
      medSlotKeys[m.medicineId] = m.slotKey || "";
    });

    if (sub) sub.textContent = "Scheduled for " + (dueAt || "now");
    listEl.innerHTML = "";

    meds.forEach(function (m) {
      var li = document.createElement("li");
      li.className = "alarm-list__item";

      var info = document.createElement("div");
      info.className = "alarm-list__info";
      info.innerHTML = escapeHtml((m.name || "Medicine"))
        + (m.isHighRisk ? ' <span class="tag tag--risk" style="font-size:10px;margin-left:4px">HIGH RISK</span>' : '')
        + '<div class="muted">' + escapeHtml((m.dosage != null ? m.dosage : "") + " " + (m.dosageUnit || "") + " · " + (m.frequency || "")) + '</div>';

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "smallBtn smallBtn--take";
      btn.textContent = "Mark taken";
      btn.setAttribute("data-take", m.medicineId);
      btn.setAttribute("aria-label", "Mark " + (m.name || "medicine") + " as taken");

      li.appendChild(info);
      li.appendChild(btn);
      listEl.appendChild(li);
    });

    overlay.hidden = false;
    overlay.style.display = "flex";
    alarmOpen = true;
    document.getElementById("alarmStopBtn").focus();

    listEl.querySelectorAll("button[data-take]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mid = Number(btn.getAttribute("data-take"));
        // Use the per-medicine slotKey — this is the key fix
        var sk = medSlotKeys[mid] || "";
        btn.disabled = true;
        var oldText = btn.textContent;
        btn.textContent = "Saving...";
        apiFetch(API.medicineTaken, {
          method: "POST",
          body: JSON.stringify({ medicineId: mid, slotKey: sk })
        })
          .then(function () {
            takenInModal.add(mid);
            btn.textContent = "Done!";
            btn.classList.add("smallBtn--done");
            showToast("Marked as taken!", "ok");
            if (takenInModal.size === modalMedIds.length) hideAlarm();
          })
          .catch(function (err) {
            btn.disabled = false;
            btn.textContent = oldText;
            showToast(err.message || "Failed to mark as taken", "err");
          });
      });
    });
  }

  var snoozedUntil = 0; // timestamp — don't re-show alarm before this time

  function hideAlarm(snoozed) {
    var o = document.getElementById("alarmOverlay");
    if (o) { o.hidden = true; o.style.display = "none"; }
    alarmOpen = false;
    if (snoozed) {
      // Manual dismiss — snooze for 2 minutes so it re-fires next slot
      snoozedUntil = Date.now() + 2 * 60 * 1000;
      alarmShownForKey = ""; // allow re-show after snooze
    }
    // If called after all taken (snoozed=false), keep alarmShownForKey set
    // so it doesn't re-fire for the same slot
  }

  document.getElementById("alarmTakeAllBtn").addEventListener("click", function () {
    document.getElementById("alarmList")
      .querySelectorAll("button[data-take]:not(:disabled)")
      .forEach(function (b) { b.click(); });
  });
  document.getElementById("alarmStopBtn").addEventListener("click", function (e) {
    e.preventDefault(); e.stopPropagation(); hideAlarm(true);
  });
  document.getElementById("alarmSnoozeBtn").addEventListener("click", function (e) {
    e.preventDefault(); e.stopPropagation();
    snoozedUntil = Date.now() + 10 * 60 * 1000; // 10 minutes
    alarmShownForKey = "";
    hideAlarm(false);
    showToast("Snoozed for 10 minutes", "ok");
  });
  document.getElementById("alarmOverlay").addEventListener("click", function (e) {
    if (e.target === this) hideAlarm(true);
  });

  /* ── Poll for due reminders every 15 seconds ────────────── */
  var lastDueKey = "";
  var alarmShownForKey = "";   // tracks which key we already showed the alarm for

  function checkDue() {
    apiFetch(API.remindersDueNow, { method: "GET" })
      .then(function (data) {
        console.log("[MedTrack] due-now poll — serverTime:", data.serverTime, "medicines:", (data.medicines || []).length);
        var meds = data.medicines || [];

        // No medicines due — hide alarm if open
        if (!meds.length) {
          if (alarmOpen) hideAlarm();
          lastDueKey = "";
          return;
        }

        // Build a stable key from dueAt + sorted medicine IDs
        var key = (data.dueAt || "") + "|" + meds.map(function (m) { return m.medicineId; }).sort().join(",");
        lastDueKey = key;

        // Don't show if snoozed
        if (Date.now() < snoozedUntil) return;

        if (key !== alarmShownForKey) {
          alarmShownForKey = key;
          playAlarm();
          showAlarm(data.dueAt, meds);
        }

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("MedTrack — Medicine reminder", {
              body: "Time to take: " + meds.map(function (m) { return m.name; }).join(", "),
              icon: "/images/medtrack-logo.png"
            });
          } catch (e) {}
        }
      })
      .catch(function (err) { console.error("due-now check failed", err); });
  }

  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
  checkDue();
  setInterval(checkDue, 15000);

  /* ── Add medicine ───────────────────────────────────────── */
  document.getElementById("medicineForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target;
    var msgEl = document.getElementById("medicineMsg");
    var addBtn = document.getElementById("btnAddMedicine");
    setMsg(msgEl, "Saving...");
    setBtnLoading(addBtn, true);
    var fd = new FormData(form);
    var payload = {
      name: fd.get("name"),
      dosage: Number(fd.get("dosage")),
      dosageUnit: fd.get("dosageUnit"),
      frequency: fd.get("frequency"),
      startDate: fd.get("startDate"),
      endDate: fd.get("endDate") || null,
      reminderTimes: parseTimes(fd.get("reminderTimes") || ""),
      safeDosageMin: fd.get("safeDosageMin") ? Number(fd.get("safeDosageMin")) : null,
      safeDosageMax: fd.get("safeDosageMax") ? Number(fd.get("safeDosageMax")) : null,
      sideEffects: fd.get("sideEffects") || null,
      category: fd.get("category") || null,
      doctorNotes: fd.get("doctorNotes") || null
    };
    apiFetch(API.medicines, { method: "POST", body: JSON.stringify(payload) })
      .then(function () {
        setMsg(msgEl, "Medicine added.", "ok");
        showToast("Medicine added!", "ok");
        form.reset();
        selectedTimesSet.clear();
        renderTimeTags();
        refreshMedicines(); // will re-run interaction check
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
        showToast(err.message, "err");
      })
      .finally(function () { setBtnLoading(addBtn, false); });
  });

  /* ── Search ─────────────────────────────────────────────── */
  var allMeds = [];

  document.getElementById("medicineSearch").addEventListener("input", debounce(function () {
    renderMedicines(filterMeds(allMeds, this.value));
  }, 200));

  function filterMeds(items, q) {
    if (!q || !q.trim()) return items;
    var lq = q.trim().toLowerCase();
    return items.filter(function (m) {
      return (m.name || "").toLowerCase().indexOf(lq) !== -1
          || (m.frequency || "").toLowerCase().indexOf(lq) !== -1
          || (m.dosageUnit || "").toLowerCase().indexOf(lq) !== -1;
    });
  }

  /* ── Render table ───────────────────────────────────────── */
  function renderMedicines(items) {
    var tb = document.getElementById("medicineTableBody");
    tb.innerHTML = "";
    if (!items || !items.length) {
      var empty = document.createElement("tr");
      empty.className = "empty-state-row";
      var td = document.createElement("td");
      td.colSpan = 7;
      td.textContent = allMeds.length
        ? "No medicines match your search."
        : "No medicines yet. Add your first one above.";
      empty.appendChild(td);
      tb.appendChild(empty);
      return;
    }
    items.forEach(function (m) {
      var times = (m.reminderTimes || []).join(", ");
      var active = (m.startDate || "") + (m.endDate ? " to " + m.endDate : " (ongoing)");
      var tr = document.createElement("tr");

      var tdName = document.createElement("td");
      tdName.innerHTML = "<strong>" + escapeHtml(m.name || "") + "</strong>"
        + "<div class='muted' style='font-size:12px'>" + escapeHtml(m.frequency || "") + "</div>"
        + (m.category ? "<span style='background:#f0f9ff;color:#0891b2;border:1px solid #bae6fd;border-radius:4px;padding:1px 6px;font-size:10px;font-weight:700;margin-top:2px;display:inline-block'>" + escapeHtml(m.category) + "</span>" : "")
        + (m.doctorNotes ? "<div style='font-size:11px;color:#7c3aed;margin-top:2px'><i class='fa-solid fa-user-doctor' style='margin-right:3px'></i>" + escapeHtml(m.doctorNotes.slice(0, 50)) + (m.doctorNotes.length > 50 ? "…" : "") + "</div>" : "")
        + (m.refillDueSoon ? "<div style='font-size:11px;color:#d97706;font-weight:700;margin-top:2px'><i class='fa-solid fa-box-open' style='margin-right:3px'></i>Refill soon — est. " + escapeHtml(m.refillDate || "") + "</div>" : "");

      var tdDosage = document.createElement("td");
      tdDosage.textContent = (m.dosage != null ? m.dosage : "") + " " + (m.dosageUnit || "");

      var tdTimes = document.createElement("td");
      var timesBadge = document.createElement("span");
      timesBadge.className = "times-badge";
      timesBadge.textContent = times || "—";
      tdTimes.appendChild(timesBadge);

      var tdActive = document.createElement("td");
      tdActive.className = "muted";
      tdActive.style.fontSize = "12px";
      tdActive.textContent = active;

      var tdRisk = document.createElement("td");
      var riskSpan = document.createElement("span");
      riskSpan.className = m.isHighRisk ? "tag tag--risk" : "tag tag--safe";
      riskSpan.textContent = m.isHighRisk ? "HIGH RISK" : "SAFE";
      tdRisk.appendChild(riskSpan);

      var tdWarn = document.createElement("td");
      if (m.warningMessage) {
        var warnSpan = document.createElement("span");
        warnSpan.className = "warn-cell";
        warnSpan.title = m.warningMessage;
        warnSpan.textContent = m.warningMessage.slice(0, 38) + (m.warningMessage.length > 38 ? "..." : "");
        tdWarn.appendChild(warnSpan);
      } else {
        tdWarn.className = "muted";
        tdWarn.textContent = "—";
      }

      var tdActions = document.createElement("td");
      tdActions.className = "table-actions";
      var editBtn = document.createElement("button");
      editBtn.className = "smallBtn smallBtn--edit";
      editBtn.setAttribute("data-edit", m.medicineId);
      editBtn.title = "Edit";
      editBtn.textContent = "Edit";
      var delBtn = document.createElement("button");
      delBtn.className = "smallBtn smallBtn--del";
      delBtn.setAttribute("data-del", m.medicineId);
      delBtn.title = "Delete";
      delBtn.textContent = "Delete";
      tdActions.appendChild(editBtn);
      tdActions.appendChild(delBtn);

      tr.appendChild(tdName); tr.appendChild(tdDosage); tr.appendChild(tdTimes);
      tr.appendChild(tdActive); tr.appendChild(tdRisk); tr.appendChild(tdWarn); tr.appendChild(tdActions);
      tb.appendChild(tr);
    });

    tb.querySelectorAll("button[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del");
        var row = btn.closest("tr");
        var nameEl = row ? row.querySelector("strong") : null;
        var name = nameEl ? nameEl.textContent : "this medicine";
        if (!confirm("Delete \"" + name + "\"? This cannot be undone.")) return;
        btn.disabled = true;
        btn.textContent = "...";
        apiFetch(API.medicines + "/" + id, { method: "DELETE" })
          .then(function () { showToast("\"" + name + "\" deleted.", "ok"); refreshMedicines(); })
          .catch(function (e) { btn.disabled = false; btn.textContent = "Delete"; showToast(e.message, "err"); });
      });
    });

    tb.querySelectorAll("button[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = Number(btn.getAttribute("data-edit"));
        var med = allMeds.find(function (m) { return m.medicineId === id; });
        if (med) openEdit(med);
      });
    });
  }

  /* ── Edit modal ─────────────────────────────────────────── */
  function openEdit(med) {
    document.getElementById("editMedicineId").value = med.medicineId;
    document.getElementById("editName").value = med.name || "";
    document.getElementById("editDosage").value = med.dosage != null ? med.dosage : "";
    document.getElementById("editDosageUnit").value = med.dosageUnit || "";
    document.getElementById("editFrequency").value = med.frequency || "";
    document.getElementById("editStartDate").value = med.startDate || "";
    document.getElementById("editEndDate").value = med.endDate || "";
    document.getElementById("editReminderTimes").value = (med.reminderTimes || []).join(", ");
    document.getElementById("editSafeMin").value = med.safeDosageMin != null ? med.safeDosageMin : "";
    document.getElementById("editSafeMax").value = med.safeDosageMax != null ? med.safeDosageMax : "";
    document.getElementById("editSideEffects").value = med.sideEffects || "";
    setMsg(document.getElementById("editMsg"), "");
    var ov = document.getElementById("editOverlay");
    ov.hidden = false; ov.style.display = "flex";
    document.getElementById("editName").focus();
  }

  function closeEdit() {
    var ov = document.getElementById("editOverlay");
    ov.hidden = true; ov.style.display = "none";
  }

  document.getElementById("btnCancelEdit").addEventListener("click", closeEdit);
  document.getElementById("editOverlay").addEventListener("click", function (e) {
    if (e.target === this) closeEdit();
  });

  document.getElementById("editForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var id = fd.get("medicineId");
    var msgEl = document.getElementById("editMsg");
    var saveBtn = document.getElementById("btnSaveEdit");
    setMsg(msgEl, "Saving...");
    setBtnLoading(saveBtn, true);
    var payload = {
      name: fd.get("name"),
      dosage: Number(fd.get("dosage")),
      dosageUnit: fd.get("dosageUnit"),
      frequency: fd.get("frequency"),
      startDate: fd.get("startDate"),
      endDate: fd.get("endDate") || null,
      reminderTimes: parseTimes(fd.get("reminderTimes") || ""),
      safeDosageMin: fd.get("safeDosageMin") ? Number(fd.get("safeDosageMin")) : null,
      safeDosageMax: fd.get("safeDosageMax") ? Number(fd.get("safeDosageMax")) : null,
      sideEffects: fd.get("sideEffects") || null
    };
    apiFetch(API.medicines + "/" + id, { method: "PUT", body: JSON.stringify(payload) })
      .then(function () { showToast("Medicine updated!", "ok"); closeEdit(); refreshMedicines(); })
      .catch(function (err) { setMsg(msgEl, err.message, "err"); showToast(err.message, "err"); })
      .finally(function () { setBtnLoading(saveBtn, false); });
  });

  /* ── Skeleton rows ──────────────────────────────────────── */
  function showSkeleton(tbodyId, cols) {
    var tb = document.getElementById(tbodyId);
    if (!tb) return;
    tb.innerHTML = "";
    for (var i = 0; i < 4; i++) {
      var tr = document.createElement("tr");
      tr.className = "skeleton-row";
      var cells = "";
      for (var c = 0; c < cols; c++) {
        var w = [65, 45, 55, 40, 35, 70, 30][c % 7];
        cells += "<td><span class='skeleton-cell' style='width:" + w + "%'></span></td>";
      }
      tr.innerHTML = cells;
      tb.appendChild(tr);
    }
  }

  /* ── Refresh ────────────────────────────────────────────── */
  function refreshMedicines() {
    var msgEl = document.getElementById("medicineMsg");
    var refreshBtn = document.getElementById("btnRefresh");
    setMsg(msgEl, "Loading...");
    setBtnLoading(refreshBtn, true);
    showSkeleton("medicineTableBody", 7);
    apiFetchWithRetry(API.medicines, { method: "GET" })
      .then(function (items) {
        allMeds = items || [];
        var q = document.getElementById("medicineSearch").value;
        renderMedicines(filterMeds(allMeds, q));
        setMsg(msgEl, "");
        // Check for drug interactions via OpenFDA after loading
        checkInteractionsViaApi(allMeds);
      })
      .catch(function (e) {
        setMsg(msgEl, e.message, "err");
        showToast(e.message, "err");
        if (e.message && e.message.indexOf("401") !== -1) redirectToLogin();
      })
      .finally(function () { setBtnLoading(refreshBtn, false); });
  }

  refreshMedicines();
  loadAdherence();

  /* ── Adherence panel ────────────────────────────────────── */
  function loadAdherence() {
    apiFetch(API.adherence, { method: "GET" })
      .then(function (data) {
        renderAdherenceStats(data);
        renderAdherenceHeatmap(data.days || []);
      })
      .catch(function () {});
  }

  function renderAdherenceStats(data) {
    var badge = document.getElementById("adherenceWeeklyBadge");
    var pct = data.weeklyAdherencePct || 0;
    var color = pct >= 80 ? "#065f46" : pct >= 50 ? "#92400e" : "#991b1b";
    var bg    = pct >= 80 ? "#ecfdf5" : pct >= 50 ? "#fffbeb" : "#fef2f2";
    if (badge) {
      badge.textContent = pct + "% this week";
      badge.style.cssText = "background:" + bg + ";color:" + color + ";border-color:" + color + "33;font-size:13px;font-weight:800";
    }
    var row = document.getElementById("adhStatsRow");
    if (!row) return;
    row.innerHTML = [
      { value: pct + "%",                     label: "Weekly rate",    icon: "fa-percent" },
      { value: data.totalTakenLast7Days || 0, label: "Doses taken",    icon: "fa-pills" },
      { value: (data.currentStreak || 0) + "d", label: "Current streak", icon: "fa-fire" }
    ].map(function (s) {
      return '<div class="adh-stat">'
        + '<div class="adh-stat__value">' + s.value + '</div>'
        + '<div class="adh-stat__label"><i class="fa-solid ' + s.icon + '" style="margin-right:3px"></i>' + s.label + '</div>'
        + '</div>';
    }).join("");
  }

  function renderAdherenceHeatmap(days) {
    var wrap = document.getElementById("adhHeatmap");
    if (!wrap) return;
    var todayIso = new Date().toISOString().slice(0, 10);
    wrap.innerHTML = days.map(function (d) {
      var pct = d.pct || 0;
      var barClass = pct >= 100 ? "adh-day__bar--full" : pct > 0 ? "adh-day__bar--partial" : "adh-day__bar--none";
      var barH = Math.max(3, Math.round(pct * 0.6));
      var dayLabel = new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" });
      var isToday = d.date === todayIso;
      return '<div class="adh-day' + (isToday ? " adh-day--today" : "") + '">'
        + '<div class="adh-day__pct">' + pct + '%</div>'
        + '<div class="adh-day__bar-wrap"><div class="adh-day__bar ' + barClass + '" style="height:' + barH + 'px"></div></div>'
        + '<div class="adh-day__label">' + dayLabel + '</div>'
        + '</div>';
    }).join("");
  }
})();

  /* ── AI dosage suggestions ──────────────────────────────── */
  var DOSAGE_DB = {
    "metformin":     { min: 500,  max: 2000, unit: "mg", note: "Take with meals" },
    "aspirin":       { min: 75,   max: 325,  unit: "mg", note: "Take with food or milk" },
    "warfarin":      { min: 1,    max: 10,   unit: "mg", note: "Take at same time daily" },
    "lisinopril":    { min: 5,    max: 40,   unit: "mg", note: "May cause dizziness initially" },
    "atorvastatin":  { min: 10,   max: 80,   unit: "mg", note: "Take in the evening" },
    "omeprazole":    { min: 20,   max: 40,   unit: "mg", note: "Take 30 min before meals" },
    "amoxicillin":   { min: 250,  max: 500,  unit: "mg", note: "Complete the full course" },
    "paracetamol":   { min: 500,  max: 1000, unit: "mg", note: "Max 4g per day" },
    "ibuprofen":     { min: 200,  max: 400,  unit: "mg", note: "Take with food" },
    "amlodipine":    { min: 5,    max: 10,   unit: "mg", note: "Take at same time daily" },
    "simvastatin":   { min: 10,   max: 40,   unit: "mg", note: "Take in the evening" },
    "losartan":      { min: 25,   max: 100,  unit: "mg", note: "May take 3-6 weeks for full effect" },
    "levothyroxine": { min: 25,   max: 200,  unit: "mcg", note: "Take on empty stomach" },
    "insulin":       { min: 4,    max: 100,  unit: "units", note: "Dose varies — consult doctor" },
    "prednisolone":  { min: 5,    max: 60,   unit: "mg", note: "Take with food" }
  };

  var nameInput = document.querySelector('input[name="name"]');
  var suggestionBox = document.createElement("div");
  suggestionBox.id = "dosageSuggestion";
  suggestionBox.style.cssText = "display:none;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:8px 12px;font-size:12px;color:#0e7490;margin-top:4px;line-height:1.5";

  if (nameInput) {
    nameInput.parentNode.appendChild(suggestionBox);
    nameInput.addEventListener("input", debounce(function () {
      var val = this.value.trim().toLowerCase();
      var match = Object.keys(DOSAGE_DB).find(function (k) { return val.indexOf(k) !== -1 || k.indexOf(val) !== -1; });
      if (match && val.length >= 3) {
        var d = DOSAGE_DB[match];
        suggestionBox.innerHTML = '<i class="fa-solid fa-lightbulb" style="margin-right:5px;color:#f59e0b"></i>'
          + '<strong>Suggested:</strong> ' + d.min + '–' + d.max + ' ' + d.unit
          + ' &nbsp;·&nbsp; <em>' + d.note + '</em>'
          + '<br><small style="color:#64748b">Always confirm with your doctor. Pre-filling safe range fields.</small>';
        suggestionBox.style.display = "block";
        // Auto-fill safe range
        var minInput = document.querySelector('input[name="safeDosageMin"]');
        var maxInput = document.querySelector('input[name="safeDosageMax"]');
        var unitInput = document.querySelector('input[name="dosageUnit"]');
        if (minInput && !minInput.value) minInput.value = d.min;
        if (maxInput && !maxInput.value) maxInput.value = d.max;
        if (unitInput && !unitInput.value) unitInput.value = d.unit;
      } else {
        suggestionBox.style.display = "none";
      }
    }, 400));
  }
