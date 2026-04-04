(function () {
  if (!getToken()) { redirectToLogin(); return; }

  var authStatus = document.getElementById("authStatus");
  if (authStatus) authStatus.textContent = "Signed in: " + decodeJwtUsername(getToken());
  var adminLink = document.getElementById("adminNavLink");
  if (adminLink && decodeJwtRole(getToken()) === "ADMIN") adminLink.hidden = false;
  document.getElementById("btnLogout").addEventListener("click", function () { clearToken(); redirectToLogin(); });

  // ── Toast ──────────────────────────────────────────────────
  function showToast(msg, kind) {
    var container = document.getElementById("toastContainer");
    if (!container) return;
    var toast = document.createElement("div");
    toast.className = "toast toast--" + (kind || "ok");
    var icon = kind === "err" ? "fa-circle-xmark" : "fa-circle-check";
    toast.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' + msg;
    container.appendChild(toast);
    requestAnimationFrame(function () { toast.classList.add("toast--show"); });
    setTimeout(function () { toast.classList.remove("toast--show"); setTimeout(function () { toast.remove(); }, 350); }, 3500);
  }

  // ── state ──────────────────────────────────────────────────
  var currentView = "day";
  var currentDate = new Date();
  var dateInput = document.getElementById("schedDate");
  dateInput.value = toIso(currentDate);

  // ── view toggle ────────────────────────────────────────────
  document.getElementById("btnViewDay").addEventListener("click", function () { setView("day"); load(); });
  document.getElementById("btnViewWeek").addEventListener("click", function () { setView("week"); load(); });
  document.getElementById("btnLoadSchedule").addEventListener("click", load);
  document.getElementById("btnPrevDay").addEventListener("click", function () { shiftDate(-1); load(); });
  document.getElementById("btnNextDay").addEventListener("click", function () { shiftDate(1); load(); });
  document.getElementById("btnToday").addEventListener("click", function () { dateInput.value = toIso(new Date()); load(); });

  function shiftDate(delta) {
    var d = new Date((dateInput.value || toIso(new Date())) + "T00:00:00");
    d.setDate(d.getDate() + (currentView === "week" ? delta * 7 : delta));
    dateInput.value = toIso(d);
  }

  function setView(v) {
    currentView = v;
    var dayBtn  = document.getElementById("btnViewDay");
    var weekBtn = document.getElementById("btnViewWeek");
    if (dayBtn)  { dayBtn.className  = "user-btn " + (v === "day"  ? "user-btn--primary" : "user-btn--outline"); }
    if (weekBtn) { weekBtn.className = "user-btn " + (v === "week" ? "user-btn--primary" : "user-btn--outline"); }
    document.getElementById("dayView").hidden  = v !== "day";
    document.getElementById("weekView").hidden = v !== "week";
    document.getElementById("btnPrevDay").title = v === "week" ? "Previous week" : "Previous day";
    document.getElementById("btnNextDay").title = v === "week" ? "Next week"     : "Next day";
  }

  // ── helpers ────────────────────────────────────────────────
  function toIso(d) {
    // Use local date parts to avoid UTC offset shifting the date
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }
  function addDays(d, n) { var r = new Date(d); r.setDate(r.getDate() + n); return r; }
  function fmtDay(iso) {
    var d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  }
  function setBtnLoading(btn, loading) {
    if (!btn) return;
    if (loading) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; }
    else { btn.removeAttribute("aria-busy"); btn.disabled = false; }
  }
  function setMsg(text, kind) {
    var el = document.getElementById("schedMsg");
    if (!el) return;
    el.innerHTML = text || "";
    var base = "user-msg";
    el.className = base + (kind ? " " + base + "--" + kind : "");
    el.style.display = text ? "block" : "none";
  }

  // ── Mark as taken from schedule ────────────────────────────
  function markTaken(medicineId, slotKey, btn) {
    btn.disabled = true;
    var oldHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>';
    apiFetch(API.medicineTaken, { method: "POST", body: JSON.stringify({ medicineId: medicineId, slotKey: slotKey }) })
      .then(function () {
        showToast("Marked as taken!", "ok");
        btn.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Taken';
        btn.classList.remove("sched-take-btn");
        btn.classList.add("sched-take-btn--done");
        btn.disabled = true;
        var item = btn.closest(".sched-med-item");
        if (item) {
          item.classList.add("sched-med-item--taken");
          var badge = item.querySelector(".sched-pending-badge");
          if (badge) {
            badge.className = "sched-taken-badge";
            badge.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Taken';
          }
        }
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
        showToast(err.message || "Failed", "err");
      });
  }

  // ── load ───────────────────────────────────────────────────
  function load() {
    var dateVal = dateInput.value || toIso(new Date());
    currentDate = new Date(dateVal + "T00:00:00");
    var days = currentView === "week" ? 7 : 1;
    var loadBtn = document.getElementById("btnLoadSchedule");
    setMsg('<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Loading schedule…');
    setBtnLoading(loadBtn, true);
    apiFetch(API.schedule + "?date=" + dateVal + "&days=" + days, { method: "GET" })
      .then(function (slots) {
        if (currentView === "day") renderDay(slots, dateVal);
        else renderWeek(slots, dateVal);
        setMsg("");
      })
      .catch(function (e) {
        setMsg('<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i> ' + (e.message || "Failed to load"), "err");
        if (e.message && e.message.indexOf("401") !== -1) redirectToLogin();
      })
      .finally(function () { setBtnLoading(loadBtn, false); });
  }

  // ── day view ───────────────────────────────────────────────
  function renderDay(slots, dateStr) {
    var container = document.getElementById("dayTimeline");
    container.innerHTML = "";
    var daySlots = slots.filter(function (s) { return s.date === dateStr; });
    if (daySlots.length === 0) {
      container.innerHTML = '<div class="sched-empty"><i class="fa-solid fa-calendar-xmark" aria-hidden="true"></i><p>No reminders scheduled for this day.</p></div>';
      return;
    }
    var byTime = {};
    daySlots.forEach(function (s) { if (!byTime[s.time]) byTime[s.time] = []; byTime[s.time].push(s); });
    Object.keys(byTime).sort().forEach(function (time) {
      var group = byTime[time];
      var allTaken = group.every(function (s) { return s.taken; });
      var block = document.createElement("div");
      block.className = "sched-time-block" + (allTaken ? " sched-time-block--done" : "");
      var timeEl = document.createElement("div");
      timeEl.className = "sched-time-label";
      timeEl.innerHTML = '<i class="fa-solid fa-clock" aria-hidden="true"></i> ' + escapeHtml(time);
      block.appendChild(timeEl);
      var list = document.createElement("div");
      list.className = "sched-med-list";
      group.forEach(function (s) {
        var item = document.createElement("div");
        item.className = "sched-med-item" + (s.taken ? " sched-med-item--taken" : "");
        var risk = s.isHighRisk
          ? '<span class="tag tag--risk"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> HIGH RISK</span>'
          : '<span class="tag tag--safe"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> SAFE</span>';
        var takenBadge = s.taken
          ? '<span class="sched-taken-badge"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Taken</span>'
          : '<span class="sched-pending-badge"><i class="fa-regular fa-circle" aria-hidden="true"></i> Pending</span>';
        var takeBtn = s.taken
          ? '<button class="sched-take-btn sched-take-btn--done" disabled><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Taken</button>'
          : '<button class="sched-take-btn" data-mid="' + s.medicineId + '" data-slot="' + escapeHtml(s.slotKey) + '"><i class="fa-solid fa-check" aria-hidden="true"></i> Mark taken</button>';
        item.innerHTML =
          '<div class="sched-med-info">' +
            '<strong>' + escapeHtml(s.medicineName) + '</strong>' +
            '<span class="muted"> ' + escapeHtml(String(s.dosage)) + ' ' + escapeHtml(s.dosageUnit) + ' · ' + escapeHtml(s.frequency) + '</span>' +
          '</div>' +
          '<div class="sched-med-meta">' + risk + ' ' + takenBadge + ' ' + takeBtn + '</div>';
        list.appendChild(item);
      });
      block.appendChild(list);
      container.appendChild(block);
    });
    // Attach take handlers
    container.querySelectorAll(".sched-take-btn[data-mid]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        markTaken(Number(btn.getAttribute("data-mid")), btn.getAttribute("data-slot"), btn);
      });
    });
  }

  // ── week view ──────────────────────────────────────────────
  function renderWeek(slots, fromDate) {
    var grid = document.getElementById("weekGrid");
    grid.innerHTML = "";
    for (var i = 0; i < 7; i++) {
      var d = addDays(new Date(fromDate + "T00:00:00"), i);
      var iso = toIso(d);
      var isToday = iso === toIso(new Date());
      var col = document.createElement("div");
      col.className = "week-col" + (isToday ? " week-col--today" : "");
      var header = document.createElement("div");
      header.className = "week-col__header";
      header.textContent = fmtDay(iso);
      col.appendChild(header);
      var daySlots = slots.filter(function (s) { return s.date === iso; });
      if (daySlots.length === 0) {
        var empty = document.createElement("div");
        empty.className = "week-col__empty muted";
        empty.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Clear';
        col.appendChild(empty);
      } else {
        var taken = daySlots.filter(function (s) { return s.taken; }).length;
        var total = daySlots.length;
        var progress = document.createElement("div");
        progress.className = "week-col__progress";
        progress.innerHTML = '<div class="week-col__progress-bar" style="width:' + Math.round(taken / total * 100) + '%"></div>';
        progress.title = taken + " of " + total + " taken";
        col.appendChild(progress);
        daySlots.forEach(function (s) {
          var pill = document.createElement("div");
          pill.className = "week-pill" + (s.taken ? " week-pill--taken" : "") + (s.isHighRisk ? " week-pill--risk" : "");
          pill.innerHTML =
            '<span class="week-pill__time">' + escapeHtml(s.time) + '</span>' +
            '<span class="week-pill__name">' + escapeHtml(s.medicineName) + '</span>' +
            (s.taken ? '<i class="fa-solid fa-check week-pill__check" aria-hidden="true"></i>' : '');
          col.appendChild(pill);
        });
      }
      grid.appendChild(col);
    }
  }

  setView("day");
  load();
})();
