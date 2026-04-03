function loadPosts(category) {
  const categoryMap = {
    1: "news",
    2: "projects",
    3: "articles",
    4: "experiments"
  };
  category = window.posts_selector;

  function formatDate(dateStr) {
    const date = new Date(dateStr);
    if (isNaN(date)) return dateStr;
    const options = { day: "2-digit", month: "short", year: "numeric" };
    return date.toLocaleDateString("en-US", options);
  }

  function escapeHTML(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  const container = document.getElementById("posts-container");
  if (!container) return console.error('Container with id "posts-container" not found');

  fetch(`${window.api}/posts?category=${encodeURIComponent(category)}`)
    .then(res => {
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return res.json();
    })
    .then(data => {
      console.log(data)
      if (!data || data.data.length === 0) {
        container.innerHTML += `
          <h2 class="posts-title pulse">Publications List</h2>
          <p>There's nothing here yet.</p>`;
      } else {
        container.innerHTML = `
            <h2 class="posts-title pulse">Publications List</h2>
            <p class="nothing">There's nothing here yet.</p>
        `;
      }

      data.data.forEach(post => {
        const catName = categoryMap[post.category_id] || "unknown";

        const article = document.createElement("article");
        article.className = `post-card ${catName}`;

        article.innerHTML = `
          <div class="post-header">
            <h3><a href="/posts/${post.id}">${post.title}</a></h3>
            <span class="post-date">${formatDate(post.created_at)}</span>
            <span class="post-date">Category: <a style="color: #5effd1;" href="/${catName}">${catName.charAt(0).toUpperCase() + catName.slice(1)}</a></span>
            <h6>&nbsp;</h6>
            <p>${post.description}</p>
          </div>
          <a href="/posts/${post.id}" class="read-more">Read more →</a>
        `;

        container.appendChild(article);
      });
    })
    .catch(e => {
      console.error("Failed to load posts:", e);
    });
}