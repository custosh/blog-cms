function getPostIdFromUrl() {
  const parts = window.location.pathname.split("/"); // ["", "posts", "0"]
  const postId = parseInt(parts[2], 10); // translated translated translated

  return isNaN(postId) ? null : postId;
}

function loadPostContent(postId) {
  if (postId === null) {
    console.error("Invalid post ID in URL");
    return;
  }

function decodeHtml(html) {
    const txt = document.createElement('textarea');
    txt.innerHTML = html;
    return txt.value;
}

  fetch(`${window.api}/posts/${postId}`)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      return response.json();
    })
    .then(data => {
      const container = document.getElementById("post-container");
      const title = document.getElementById("title");

      if (!data.data) {
        container.innerHTML = "<p>Post not found.</p>";
        return;
      }

      title.innerText = decodeHtml(data.data.title);
      container.innerHTML = data.data.content;
    })
    .catch(error => {
      console.error("Failed to load post content:", error);
      document.getElementById("post-container").innerHTML = "<p>Error loading post.</p>";
    });
}

// translated
const postId = getPostIdFromUrl();
loadPostContent(postId);

