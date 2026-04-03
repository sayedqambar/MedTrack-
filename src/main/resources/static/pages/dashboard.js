(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });
  document.getElementById("btnRefresh").addEventListener("click", refreshMedicines);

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
    else { btn.removeAttribute("aria-busy"); btn.disabled = false; }
  }

  /* ── Alarm ──────────────────────────────────────────────── */
  var lastDueKey = "";
  var alarmCtx = null;
  var alarmOpen = false;
  var modalMedIds = [];
  var takenInModal = new Set();
  // Map medicineId -> slotKey (each medicine may have its own slot)
  var medSlotKeys = {};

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
      var AC = window.AudioContext || window.webkitAudioContext;
      alarmCtx = alarmCtx || new AC();
      if (alarmCtx.state === "suspended") alarmCtx.resume();
      var t = alarmCtx.currentTime;
      for (var i = 0; i < 3; i++) {
        beep(alarmCtx, t, 0.18, 880);
        beep(alarmCtx, t + 0.3, 0.18, 1100);
        beep(alarmCtx, t + 0.6, 0.18, 880);
        t += 1.1;
      }
    } catch (e) { console.warn("alarm sound failed", e); }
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
      info.textContent = (m.name || "Medicine") + " — " + (m.dosage != null ? m.dosage : "") + " " + (m.dosageUnit || "") + " (" + (m.frequency || "") + ")";
      if (m.isHighRisk) {
        var badge = document.createElement("span");
        badge.className = "tag tag--risk";
        badge.style.cssText = "font-size:11px;margin-left:6px";
        badge.textContent = "HIGH RISK";
        info.appendChild(badge);
      }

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

  function hideAlarm() {
    var o = document.getElementById("alarmOverlay");
    if (o) { o.hidden = true; o.style.display = "none"; }
    alarmOpen = false;
  }

  document.getElementById("alarmTakeAllBtn").addEventListener("click", function () {
    document.getElementById("alarmList")
      .querySelectorAll("button[data-take]:not(:disabled)")
      .forEach(function (b) { b.click(); });
  });
  document.getElementById("alarmStopBtn").addEventListener("click", function (e) {
    e.preventDefault(); e.stopPropagation(); hideAlarm();
  });
  document.getElementById("alarmOverlay").addEventListener("click", function (e) {
    if (e.target === this) hideAlarm();
  });

  /* ── Poll for due reminders every 15 seconds ────────────── */
  function checkDue() {
    apiFetch(API.remindersDueNow, { method: "GET" })
      .then(function (data) {
        var meds = data.medicines || [];
        if (!meds.length) {
          if (alarmOpen) hideAlarm();
          return;
        }
        // Key includes dueAt + sorted medicine IDs
        var key = (data.dueAt || "") + "-" + meds.map(function (m) { return m.medicineId; }).sort().join(",");
        if (key === lastDueKey && alarmOpen) return;

        if (key !== lastDueKey && !alarmOpen) {
          lastDueKey = key;
          playAlarm();
          showAlarm(data.dueAt, meds);
        } else if (alarmOpen) {
          lastDueKey = key;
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
      sideEffects: fd.get("sideEffects") || null
    };
    apiFetch(API.medicines, { method: "POST", body: JSON.stringify(payload) })
      .then(function () {
        setMsg(msgEl, "Medicine added.", "ok");
        showToast("Medicine added!", "ok");
        form.reset();
        refreshMedicines();
      })
      .catch(function (err) {
        setMsg(msgEl, err.message, "err");
        showToast(err.message, "err");
      })
      .finally(function () { setBtnLoading(addBtn, false); });
  });

  /* ── Search ─────────────────────────────────────────────── */
  var allMeds = [];

  document.getElementById("medicineSearch").addEventListener("input", function () {
    renderMedicines(filterMeds(allMeds, this.value));
  });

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
        + "<div class='muted' style='font-size:12px'>" + escapeHtml(m.frequency || "") + "</div>";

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
    apiFetch(API.medicines, { method: "GET" })
      .then(function (items) {
        allMeds = items || [];
        var q = document.getElementById("medicineSearch").value;
        renderMedicines(filterMeds(allMeds, q));
        setMsg(msgEl, "");
      })
      .catch(function (e) {
        setMsg(msgEl, e.message, "err");
        showToast(e.message, "err");
        if (e.message && e.message.indexOf("401") !== -1) redirectToLogin();
      })
      .finally(function () { setBtnLoading(refreshBtn, false); });
  }

  refreshMedicines();
})();