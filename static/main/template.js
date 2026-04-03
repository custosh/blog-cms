document.addEventListener('DOMContentLoaded', () => {
  fetch(`${window.api}/user`, { credentials: 'include' })
    .then(res => res.ok ? res.json() : null)
    .then(data => {
      if (data && data.user && data.user.sub) {
        const authBtn = document.getElementById('auth-btn');
        if (authBtn) {
          const usernameSpan = document.createElement('span');
          usernameSpan.className = 'user-greeting';
          usernameSpan.textContent = `Logged in as ${data.user.sub}`;
          authBtn.replaceWith(usernameSpan);
        }
      }
    });
});

function navigateToHome() {
  window.location.href = '/';
}
