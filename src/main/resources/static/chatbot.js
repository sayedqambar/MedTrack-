(function () {
  var WELCOME = "Hi! I'm your MedTrack guide. Ask me anything — try \"How do I add a medicine?\", \"Reminders\", \"Forgot password\", or \"Disclaimer\".";
  var FALLBACK = "I'm not sure about that. Try asking: \"How to add medicine?\", \"How do reminders work?\", \"Forgot password\", or \"Disclaimer\".";

  var RESPONSES = [
    { keywords: ["help", "hi", "hello", "hey", "what can you"], reply: WELCOME },
    { keywords: ["add medicine", "add a medicine", "new medicine", "create medicine"], reply: "To add a medicine: 1) Log in and go to My medicines (dashboard). 2) Fill in the form: name, dosage, unit (e.g. mg), frequency, start/end date, and reminder times (e.g. 09:00, 21:00). 3) Optionally add safe min/max for dosage checks. 4) Click \"Add medicine\". You can add multiple reminder times separated by commas." },
    { keywords: ["reminder", "reminders", "alarm", "ring", "notification"], reply: "Reminders work like this: When you add a medicine, you set reminder times (e.g. 09:00, 21:00). If you're on the dashboard when that time comes, an alarm will ring and a popup will show which medicine to take. The app checks every 30 seconds. Keep the dashboard tab open to hear the alarm." },
    { keywords: ["forgot password", "reset password", "lost password"], reply: "On the login page, click \"Forgot password?\". Enter the email for your account. You'll get a reset link (shown on the page for testing). Open that link and set a new password. The link expires in 1 hour." },
    { keywords: ["dosage", "safe range", "safe min", "safe max", "high risk"], reply: "When adding a medicine, you can optionally enter a safe min and safe max dosage. The app will compare your dosage to that range and show a warning if it's below or above. If it's outside the range, the medicine is marked as high-risk and you should confirm with your doctor." },
    { keywords: ["disclaimer", "medical", "doctor", "prescription", "replace"], reply: "This app does NOT prescribe medicine or replace your doctor. It only helps you remember to take your medicines and learn about safe dosage ranges. Always consult a healthcare professional before changing or starting any medication." },
    { keywords: ["login", "log in", "sign in"], reply: "Click \"Login\" in the header or go to the login page. Enter your username and password. After logging in, you'll be taken to your dashboard (My medicines)." },
    { keywords: ["register", "sign up", "create account", "new account"], reply: "Click \"Create account\" and fill in username, email, password, and optionally your age. After registering, you're automatically logged in and can add medicines on the dashboard." },
    { keywords: ["dashboard", "my medicines", "medicines list"], reply: "The dashboard (My medicines) shows all your medicines. You can add new ones with the form and delete any from the table. Reminder alarms only run when the dashboard page is open." },
    { keywords: ["delete medicine", "remove medicine"], reply: "On the dashboard, each medicine row has a \"Delete\" button. Click it and confirm to remove that medicine from your list." },
    { keywords: ["unit", "mg", "ml", "tablet"], reply: "When adding a medicine, enter the dosage unit in the \"Unit\" field — for example mg, ml, or tablet. This is shown next to the dosage amount (e.g. 100 mg)." }
  ];

  function getReply(text) {
    if (!text || typeof text !== "string") return FALLBACK;
    var lower = text.trim().toLowerCase();
    if (lower.length === 0) return FALLBACK;
    for (var i = 0; i < RESPONSES.length; i++) {
      var keywords = RESPONSES[i].keywords;
      for (var j = 0; j < keywords.length; j++) {
        if (lower.indexOf(keywords[j]) !== -1) return RESPONSES[i].reply;
      }
    }
    return FALLBACK;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function createWidget() {
    if (!document.body) {
      window.addEventListener("DOMContentLoaded", createWidget);
      return;
    }
    var wrap = document.createElement("div");
    wrap.className = "chatbot-widget";
    wrap.id = "chatbot-widget";
    wrap.setAttribute("aria-label", "Guidance chatbot");
    wrap.style.cssText = "position:fixed;bottom:20px;right:20px;z-index:9999;";

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "chatbot-toggle";
    toggle.setAttribute("aria-label", "Open chat");
    toggle.style.cssText = "width:56px;height:56px;border-radius:50%;border:none;background:#2563eb;color:#fff;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.25);";
    toggle.textContent = "Chat";

    var panel = document.createElement("div");
    panel.className = "chatbot-panel";
    panel.hidden = true;

    var header = document.createElement("div");
    header.className = "chatbot-header";
    header.textContent = "MedTrack Guide";

    var messages = document.createElement("div");
    messages.className = "chatbot-messages";

    var botMsg = document.createElement("div");
    botMsg.className = "chatbot-msg chatbot-msg--bot";
    botMsg.textContent = WELCOME;
    messages.appendChild(botMsg);

    var inputWrap = document.createElement("div");
    inputWrap.className = "chatbot-input-wrap";
    var input = document.createElement("input");
    input.type = "text";
    input.className = "chatbot-input";
    input.placeholder = "Ask something...";
    input.setAttribute("aria-label", "Your message");
    var sendBtn = document.createElement("button");
    sendBtn.type = "button";
    sendBtn.className = "chatbot-send";
    sendBtn.textContent = "Send";
    inputWrap.appendChild(input);
    inputWrap.appendChild(sendBtn);

    panel.appendChild(header);
    panel.appendChild(messages);
    panel.appendChild(inputWrap);
    wrap.appendChild(toggle);
    wrap.appendChild(panel);

    toggle.addEventListener("click", function () {
      var open = panel.hidden;
      panel.hidden = !open;
      panel.style.display = open ? "flex" : "none";
      if (open) input.focus();
    });
    panel.style.display = "none";

    function addMessage(isUser, content) {
      var div = document.createElement("div");
      div.className = "chatbot-msg " + (isUser ? "chatbot-msg--user" : "chatbot-msg--bot");
      div.textContent = content;
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
    }

    function send() {
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      addMessage(true, text);
      var reply = getReply(text);
      addMessage(false, reply);
    }

    sendBtn.addEventListener("click", send);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") send();
    });

    document.body.appendChild(wrap);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createWidget);
  } else {
    createWidget();
  }
})();
