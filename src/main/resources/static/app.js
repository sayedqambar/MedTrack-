const API = {
  disclaimer: "/api/disclaimer",
  register: "/api/auth/register",
  login: "/api/auth/login",
  medicines: "/api/medicines",
};

function qs(sel){ return document.querySelector(sel); }
function getToken(){ return localStorage.getItem("token"); }
function setToken(t){ localStorage.setItem("token", t); }
function clearToken(){ localStorage.removeItem("token"); }

function setMsg(el, text, kind){
  if(!el) return;
  el.textContent = text || "";
  el.className = "msg" + (kind ? ` msg--${kind}` : "");
}

async function apiFetch(url, opts = {}){
  const headers = opts.headers ? {...opts.headers} : {};
  headers["Content-Type"] = "application/json";
  const token = getToken();
  if(token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(url, { ...opts, headers });
  const contentType = res.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await res.json().catch(() => ({})) : await res.text();
  if(!res.ok){
    const msg = (body && body.message) ? body.message : (typeof body === "string" ? body : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return body;
}

function parseTimes(text){
  return text
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function setAuthedUI(isAuthed, username){
  const pill = qs("#authStatus");
  const logout = qs("#btnLogout");
  const section = qs("#medicineSection");
  if(isAuthed){
    pill.textContent = `Signed in${username ? `: ${username}` : ""}`;
    pill.className = "pill pill--ok";
    logout.hidden = false;
    section.hidden = false;
  }else{
    pill.textContent = "Not signed in";
    pill.className = "pill pill--neutral";
    logout.hidden = true;
    section.hidden = true;
  }
}

function decodeJwtUsername(token){
  try{
    const [, payload] = token.split(".");
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return json.sub || "";
  }catch{
    return "";
  }
}

async function loadDisclaimer(){
  try{
    const data = await apiFetch(API.disclaimer, { method: "GET" });
    qs("#disclaimerText").textContent = data.disclaimer || "Disclaimer not available.";
  }catch(e){
    qs("#disclaimerText").textContent = "Could not load disclaimer.";
  }
}

function renderMedicines(items){
  const tb = qs("#medicineTableBody");
  tb.innerHTML = "";
  if(!items || items.length === 0){
    tb.innerHTML = `<tr><td colspan="6" class="muted">No medicines yet.</td></tr>`;
    return;
  }

  for(const m of items){
    const times = (m.reminderTimes || []).join(", ");
    const risk = m.isHighRisk ? `<span class="tag tag--risk">HIGH RISK</span>` : `<span class="tag tag--safe">SAFE</span>`;
    const warn = m.warningMessage ? m.warningMessage : "";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${escapeHtml(m.name || "")}</strong><div class="muted">${escapeHtml(m.frequency || "")}</div></td>
      <td>${escapeHtml(String(m.dosage ?? ""))} ${escapeHtml(m.dosageUnit || "")}</td>
      <td>${escapeHtml(times)}</td>
      <td>${risk}</td>
      <td class="muted">${escapeHtml(warn)}</td>
      <td><button class="smallBtn" data-del="${m.medicineId}">Delete</button></td>
    `;
    tb.appendChild(tr);
  }

  tb.querySelectorAll("button[data-del]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-del");
      if(!confirm("Delete this medicine?")) return;
      try{
        await apiFetch(`${API.medicines}/${id}`, { method: "DELETE" });
        await refreshMedicines();
      }catch(e){
        alert(e.message);
      }
    });
  });
}

function escapeHtml(s){
  return String(s)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

async function refreshMedicines(){
  const msg = qs("#medicineMsg");
  setMsg(msg, "Loading medicines...");
  try{
    const items = await apiFetch(API.medicines, { method: "GET" });
    renderMedicines(items);
    setMsg(msg, "Medicines loaded.", "ok");
  }catch(e){
    setMsg(msg, e.message, "err");
  }
}

async function init(){
  await loadDisclaimer();

  // restore session
  const token = getToken();
  if(token){
    setAuthedUI(true, decodeJwtUsername(token));
    refreshMedicines();
  }else{
    setAuthedUI(false);
  }

  qs("#btnLogout").addEventListener("click", () => {
    clearToken();
    setAuthedUI(false);
    renderMedicines([]);
    setMsg(qs("#loginMsg"), "Logged out.", "ok");
  });

  qs("#btnRefresh").addEventListener("click", refreshMedicines);

  qs("#registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = qs("#registerMsg");
    setMsg(msg, "Creating account...");
    const fd = new FormData(e.target);
    const payload = {
      username: fd.get("username"),
      email: fd.get("email"),
      password: fd.get("password"),
      age: fd.get("age") ? Number(fd.get("age")) : null,
      role: "PATIENT"
    };
    try{
      const res = await apiFetch(API.register, { method: "POST", body: JSON.stringify(payload) });
      setToken(res.token);
      setAuthedUI(true, res.username);
      setMsg(msg, "Account created & logged in.", "ok");
      setMsg(qs("#loginMsg"), "");
      await refreshMedicines();
    }catch(err){
      setMsg(msg, err.message, "err");
    }
  });

  qs("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = qs("#loginMsg");
    setMsg(msg, "Signing in...");
    const fd = new FormData(e.target);
    const payload = {
      username: fd.get("username"),
      password: fd.get("password"),
    };
    try{
      const res = await apiFetch(API.login, { method: "POST", body: JSON.stringify(payload) });
      setToken(res.token);
      setAuthedUI(true, res.username);
      setMsg(msg, "Logged in.", "ok");
      setMsg(qs("#registerMsg"), "");
      await refreshMedicines();
    }catch(err){
      setMsg(msg, err.message, "err");
    }
  });

  qs("#medicineForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = qs("#medicineMsg");
    setMsg(msg, "Saving...");
    const fd = new FormData(e.target);

    const reminderTimes = parseTimes(fd.get("reminderTimes") || "");
    const payload = {
      name: fd.get("name"),
      dosage: Number(fd.get("dosage")),
      dosageUnit: fd.get("dosageUnit"),
      frequency: fd.get("frequency"),
      startDate: fd.get("startDate"),
      endDate: fd.get("endDate") || null,
      reminderTimes,
      safeDosageMin: fd.get("safeDosageMin") ? Number(fd.get("safeDosageMin")) : null,
      safeDosageMax: fd.get("safeDosageMax") ? Number(fd.get("safeDosageMax")) : null,
      sideEffects: fd.get("sideEffects") || null,
    };

    try{
      await apiFetch(API.medicines, { method: "POST", body: JSON.stringify(payload) });
      setMsg(msg, "Medicine saved.", "ok");
      e.target.reset();
      await refreshMedicines();
    }catch(err){
      setMsg(msg, err.message, "err");
    }
  });
}

init();

