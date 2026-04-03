// /static/index.js
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.tab');
  const formLogin = document.getElementById('form-login');
  const formRegister = document.getElementById('form-register');
  const formVerify = document.getElementById('email-verification');

  const loginError = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');
  const verifyError = document.getElementById('verify-error');

  const codeInputs = document.querySelectorAll('.code-inputs input');

  let pendingEmail = null;  // translated email translated translated

  const ref = document.referrer;
  const fallback = '/'; // fallback, translated translated translated translated

  // translated translated
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.id === 'tab-login' ? 'login' : 'register';
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      formLogin.style.display = target === 'login' ? 'block' : 'none';
      formRegister.style.display = target === 'register' ? 'block' : 'none';
      formVerify.style.display = 'none';
    });
  });

  // LOGIN
  document.getElementById('btn-login').addEventListener('click', async () => {
    loginError.textContent = '';
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    try {
      const res = await fetch(`${window.api}/auth/login`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'include',
        body: JSON.stringify({ username, password })
      });
      if (!res.ok) {
        throw new Error((await res.json()).detail || res.statusText);
      }
      // translated translated — translated translated
      window.location.href = '/';
    } catch (err) {
      loginError.textContent = err.message;
    }
  });

  // REGISTER
  document.getElementById('btn-register').addEventListener('click', async () => {
    registerError.textContent = '';
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    try {
      // 1) translated
      let res = await fetch(`${window.api}/auth/register`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'include',
        body: JSON.stringify({ username, email, password, first_name: '', last_name: '' })
      });
      if (!res.ok) {
        throw new Error((await res.json()).detail || res.statusText);
      }
      // 2) translated translated translated
      res = await fetch(`${window.api}/auth/send-code`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ email })
      });
      if (!res.ok) {
        throw new Error((await res.json()).detail || res.statusText);
      }
      // translated translated translated
      pendingEmail = email;
      formRegister.style.display = 'none';
      formVerify.style.display = 'block';
    } catch (err) {
      registerError.textContent = err.message;
    }
  });

  // Inputs translated translated: translated translated translated/translated
  codeInputs.forEach((input, i) => {
    input.addEventListener('input', () => {
      if (input.value && i < codeInputs.length - 1) {
        codeInputs[i+1].focus();
      }
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !input.value && i > 0) {
        codeInputs[i-1].focus();
      }
    });
  });

  // RESEND CODE
  document.getElementById('btn-resend').addEventListener('click', async () => {
    verifyError.textContent = '';
    try {
      const res = await fetch(`${window.api}/auth/resend-code`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ email: pendingEmail })
      });
      if (!res.ok) throw new Error((await res.json()).detail);
    } catch (err) {
      verifyError.textContent = 'translated translated translated translated: ' + err.message;
    }
  });

  // VERIFY CODE
  document.getElementById('btn-verify').addEventListener('click', async () => {
    verifyError.textContent = '';
    const code = Array.from(codeInputs).map(i => i.value).join('');
    if (code.length !== codeInputs.length) {
      verifyError.textContent = 'translated translated translated translated';
      return;
    }
    try {
      const res = await fetch(`${window.api}/auth/verify-code`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'include',
        body: JSON.stringify({ email: pendingEmail, code })
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      // translated translated translated — translated, translated
      window.location.href = ref && ref !== window.location.href ? ref : fallback;
    } catch (err) {
      verifyError.textContent = 'translated translated: ' + err.message;
    }
  });
});

