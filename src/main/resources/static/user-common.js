/**
 * user-common.js — runs on every authenticated user page.
 * Loads the user's avatar + username into the sidebar.
 */
(function () {
  function initUserSidebar() {
    var token = getToken();
    if (!token) return;

    // Inject the avatar widget into the sidebar brand area
    var brand = document.querySelector('.user-brand');
    if (!brand) return;

    // Create avatar element after the logo
    var avatarEl = document.createElement('div');
    avatarEl.id = 'sidebarAvatar';
    avatarEl.className = 'sidebar-avatar-wrap';
    avatarEl.innerHTML =
      '<div class="sidebar-avatar" id="sidebarAvatarCircle">'
        + '<span class="sidebar-avatar__initials" id="sidebarAvatarInitials">?</span>'
        + '<img class="sidebar-avatar__img" id="sidebarAvatarImg" src="" alt="Avatar" style="display:none" />'
      + '</div>'
      + '<div class="sidebar-avatar__info">'
        + '<div class="sidebar-avatar__name" id="sidebarAvatarName"></div>'
        + '<a href="/profile.html" class="sidebar-avatar__link">View profile</a>'
      + '</div>';

    // Insert after the brand link
    brand.parentNode.insertBefore(avatarEl, brand.nextSibling);

    // Load profile data
    apiFetch(API.userProfile, { method: 'GET' })
      .then(function (p) {
        var nameEl     = document.getElementById('sidebarAvatarName');
        var initialsEl = document.getElementById('sidebarAvatarInitials');
        var imgEl      = document.getElementById('sidebarAvatarImg');

        if (nameEl) nameEl.textContent = p.username || '';

        var initials = (p.username || '?').slice(0, 2).toUpperCase();
        if (initialsEl) initialsEl.textContent = initials;

        if (p.avatarUrl && imgEl) {
          imgEl.src = p.avatarUrl + '?t=' + Date.now();
          imgEl.style.display = 'block';
          if (initialsEl) initialsEl.style.display = 'none';
          imgEl.onerror = function () {
            imgEl.style.display = 'none';
            if (initialsEl) initialsEl.style.display = 'flex';
          };
        }
      })
      .catch(function () {}); // silently ignore — sidebar avatar is non-critical
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUserSidebar);
  } else {
    initUserSidebar();
  }
})();
