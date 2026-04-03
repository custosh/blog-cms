console.log("router loaded");

// === translated translated ===
fetch(`${window.api}/admin/check-rights`, { credentials: 'include' })
  .then(r => {
    if (!r.ok) throw new Error('Failed to check rights');
    return r.json();
  })
  .then(data => {
    if (data.redirect) window.location.href = data.redirect;
  })
  .catch(err => {
    console.error('Fetch error (rights):', err);
    window.location.href = '/login';
  });

// === translated translated translated ===
fetch(`${window.api}/admin/get-pages`, { credentials: 'include' })
  .then(r => {
    if (!r.ok) throw new Error('Failed to get pages');
    return r.json();
  })
  .then(result => {
    if (result?.data) {
      result.data.forEach(id => {
        const el = document.querySelector(`[data-route="${id}"]`);
        if (el) el.style.display = "block";
      });
    }
  })
  .catch(err => {
    console.error('Fetch error (pages):', err);
  });

// === translated ===
const routes = {
  dashboard: {
    page: "dashboard",
    style: "/static/admin/css/dashboard.css",
    script: ["/static/libs/chart.min.js", "/static/admin/js/dashboard.js"]
  },
  users: {
    page: "users",
    style: "/static/admin/css/users.css",
    script: "/static/admin/js/users.js"
  },
  content: {
    page: "content",
    style: "/static/admin/css/content.css",
    script: "/static/admin/js/content.js"
  },
  analytics: {
    page: "analytics",
    style: "/static/admin/css/analytics.css",
    script: ["/static/libs/chart.min.js", "/static/admin/js/analytics.js"]
  },
  settings: {
    page: "settings",
    style: "/static/admin/css/settings.css",
    script: "/static/admin/js/settings.js"
  },
  audit: {
    page: "audit",
    style: "/static/admin/css/audit.css",
    script: "/static/admin/js/audit.js"
  },
  admins: {
    page: "admins",
    style: "/static/admin/css/admins.css",
    script: "/static/admin/js/admins.js"
  },
  requests: {
    page: "requests",
    style: "/static/admin/css/requests.css",
    script: "/static/admin/js/requests.js"
  },
};

// === translated translated ===
window.loadRoute = async function(name) {
  const route = routes[name];
  const contentArea = document.getElementById("content-area");
  const pageTitle = document.getElementById("page-title");
  const style = document.getElementById("page-style");

  if (!route) {
    contentArea.innerHTML = "<h1>404 - Route not found</h1>";
    style.href = "";
    removePageScripts();
    return;
  }

  // translated translated translated
  document.querySelectorAll(".sidebar-nav li").forEach(li => {
    li.classList.toggle("active", li.dataset.route === name);
  });

  try {
    const res = await fetch(`${window.api}/admin/getpage/${route.page}`, {
      method: "GET",
      credentials: "include"
    });
    if (!res.ok) throw new Error("Page fetch failed");

    const html = await res.text();
    contentArea.innerHTML = html;
    
    // Support multiple stylesheets
    if (Array.isArray(route.style)) {
      style.href = route.style[0] + '?v=2.0.0';
      // Load additional styles
      route.style.slice(1).forEach((styleUrl, index) => {
        let extraStyle = document.getElementById(`page-style-${index + 1}`);
        if (!extraStyle) {
          extraStyle = document.createElement('link');
          extraStyle.id = `page-style-${index + 1}`;
          extraStyle.rel = 'stylesheet';
          document.head.appendChild(extraStyle);
        }
        extraStyle.href = styleUrl + '?v=2.0.0';
      });
    } else {
      style.href = route.style + '?v=2.0.0';
    }
    
    pageTitle.textContent = route.page.charAt(0).toUpperCase() + route.page.slice(1);

    removePageScripts();

    if (route.script) {
      const scripts = Array.isArray(route.script) ? route.script : [route.script];

      // Load scripts sequentially to ensure dependencies are loaded first
      for (const scriptPath of scripts) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = scriptPath + `?v=2.0.0&t=${Date.now()}`;
          script.dataset.dynamic = "true";
          script.type = "text/javascript";
          
          script.onload = () => {
            console.log(`Loaded: ${scriptPath}`);
            resolve();
          };
          script.onerror = () => {
            console.error(`Failed to load: ${scriptPath}`);
            reject(new Error(`Script load failed: ${scriptPath}`));
          };
          
          document.body.appendChild(script);
        });
      }
    }
  } catch (err) {
    console.error(err);
    contentArea.innerHTML = "<h1>404 - Error loading page</h1>";
    style.href = "";
    removePageScripts();
  }
};

// === translated translated translated ===
function removePageScripts() {
  document.querySelectorAll('script[data-dynamic="true"]').forEach(s => s.remove());
}

// === translated ===
document.addEventListener("DOMContentLoaded", () => {
  // translated translated translated
  document.querySelector(".sidebar-nav")?.addEventListener("click", (e) => {
    const item = e.target.closest("li[data-route]");
    if (!item) return;
    loadRoute(item.dataset.route);
  });

  // translated translated
  loadRoute("dashboard");

  // translated Logout
  document.getElementById("logout-button")?.addEventListener("click", logoutUser);
});

// === translated ===
function logoutUser() {
  fetch('/auth/logout', {
    method: 'POST',
    credentials: 'include'
  })
  .then(response => {
    if (!response.ok) throw new Error('Logout failed');
    window.location.href = '/login';
  })
  .catch(err => {
    console.error('Logout error:', err);
    // translated translated translated translated translated
    window.location.href = '/login';
  });
}

