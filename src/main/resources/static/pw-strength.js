/**
 * MedTrack — Password strength widget
 * Usage: call initPwStrength('inputId', 'widgetContainerId')
 * The widget shows a strength bar + live requirement checklist.
 */
(function () {
  var RULES = [
    { id: 'len',    label: 'At least 8 characters',          test: function (v) { return v.length >= 8; } },
    { id: 'upper',  label: 'One uppercase letter (A–Z)',      test: function (v) { return /[A-Z]/.test(v); } },
    { id: 'lower',  label: 'One lowercase letter (a–z)',      test: function (v) { return /[a-z]/.test(v); } },
    { id: 'digit',  label: 'One number (0–9)',                test: function (v) { return /[0-9]/.test(v); } },
    { id: 'special',label: 'One special character (!@#$…)',   test: function (v) { return /[^A-Za-z0-9]/.test(v); } }
  ];

  var LEVELS = [
    { label: 'Very weak', color: '#ef4444', bg: '#fef2f2' },
    { label: 'Weak',      color: '#f97316', bg: '#fff7ed' },
    { label: 'Fair',      color: '#eab308', bg: '#fefce8' },
    { label: 'Good',      color: '#22c55e', bg: '#f0fdf4' },
    { label: 'Strong',    color: '#16a34a', bg: '#dcfce7' }
  ];

  window.initPwStrength = function (inputId, containerId) {
    var input     = document.getElementById(inputId);
    var container = document.getElementById(containerId);
    if (!input || !container) return;

    // Build widget HTML
    container.innerHTML =
      '<div class="pws-bar-wrap"><div class="pws-bar" id="pws-bar-' + inputId + '"></div></div>'
      + '<div class="pws-label" id="pws-label-' + inputId + '"></div>'
      + '<ul class="pws-rules" id="pws-rules-' + inputId + '">'
      + RULES.map(function (r) {
          return '<li class="pws-rule" id="pws-rule-' + inputId + '-' + r.id + '">'
            + '<i class="fa-solid fa-circle pws-rule__dot" aria-hidden="true"></i>'
            + '<span>' + r.label + '</span></li>';
        }).join('')
      + '</ul>';

    var bar   = document.getElementById('pws-bar-'   + inputId);
    var label = document.getElementById('pws-label-' + inputId);

    function update() {
      var val    = input.value;
      var passed = RULES.filter(function (r) { return r.test(val); }).length;
      var pct    = val.length === 0 ? 0 : Math.round((passed / RULES.length) * 100);
      var lvl    = val.length === 0 ? null : LEVELS[Math.min(passed - 1, LEVELS.length - 1)];

      // Bar
      bar.style.width      = pct + '%';
      bar.style.background = lvl ? lvl.color : '#e2e8f0';
      bar.style.transition = 'width .3s ease, background .3s ease';

      // Label
      label.textContent  = lvl ? lvl.label : '';
      label.style.color  = lvl ? lvl.color : '';

      // Rules
      RULES.forEach(function (r) {
        var li  = document.getElementById('pws-rule-' + inputId + '-' + r.id);
        var dot = li.querySelector('.pws-rule__dot');
        var ok  = r.test(val);
        li.classList.toggle('pws-rule--ok',   ok);
        li.classList.toggle('pws-rule--fail',  val.length > 0 && !ok);
        dot.className = ok
          ? 'fa-solid fa-circle-check pws-rule__dot'
          : (val.length > 0 ? 'fa-solid fa-circle-xmark pws-rule__dot' : 'fa-solid fa-circle pws-rule__dot');
      });
    }

    input.addEventListener('input', update);
    update(); // run once in case field is pre-filled
  };

  /**
   * Returns true if the password passes all rules.
   * Shows inline error on the container if not.
   */
  window.validatePwStrength = function (value, containerId) {
    var failed = RULES.filter(function (r) { return !r.test(value); });
    return failed.length === 0;
  };
})();
