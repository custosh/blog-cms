let username = null;
let userRole = null;
let replyingTo = null;
let editingComment = null;
let originalTextBeforeEdit = "";
const textarea = document.getElementById("comment-textarea");
const submitBtn = document.getElementById("comment-submit");
const group = document.querySelector('.report-left');
const otherInputContainer = document.querySelector('.report-other-input');
const otherInput = otherInputContainer.querySelector('input');
const sendButton = document.querySelector('.report-right button[type="submit"]');

function navigateToHome() {
  window.location.href = '/';
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch(`${window.api}/user`, { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      if (data?.user?.sub) {
        const authBtn = document.getElementById('auth-btn');
        if (authBtn) {
          const usernameSpan = document.createElement('span');
          usernameSpan.className = 'user-greeting';
          usernameSpan.textContent = `Logged in as ${data.user.username}`;
          authBtn.replaceWith(usernameSpan);
          username = data.user.sub;
          userRole = data.user.role_id || 0;
        }
      }
    }
  } catch (error) {
    console.error('Error fetching user info:', error);
  }

  const postId = window.location.pathname.split('/')[2];

  async function fetchComments(postId) {
    try {
      const response = await fetch(`${window.api}/posts/${postId}/comments`);
      if (!response.ok) throw new Error('Failed to fetch comments');
      const data = await response.json();
      return data.messages.map(msg => ({
        author: msg.data.username,
        date: msg.data.time,
        text: msg.data.content?.trim() || "API Error - Comment without text",
        isEdited: msg.data.is_edited,
        updated: msg.data.updated,
        userId: msg.data.user_id,
        userRole: msg.data.user_role,
        commentId: msg.data.comment_id,
        parentId: msg.data.parent_id
      }));
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  const comments = await fetchComments(postId);
  const commentsContainer = document.getElementById("comments-container");
  const replyingIndicator = document.getElementById("replying-to");

  function formatDate(date) {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }

  function createParentPreview(comment) {
    const preview = document.createElement("div");
    preview.classList.add("comment", "comment-preview");

    const header = document.createElement("div");
    header.classList.add("comment-header");

    const a = document.createElement("span");
    a.classList.add("comment-author");
    a.textContent = comment.author;

    const d = document.createElement("span");
    d.classList.add("comment-date");
    d.textContent = comment.date;

    header.appendChild(a);
    header.appendChild(d);

    const body = document.createElement("div");
    body.classList.add("comment-body");
    body.textContent = comment.text;

    preview.appendChild(header);
    preview.appendChild(body);

    return preview;
  }

  function createOptionsButton(comment) {
    const btn = document.createElement("button");
    btn.classList.add("comment-options-btn");
    btn.textContent = "⋯";

    const menu = document.createElement("div");
    menu.classList.add("comment-options-menu");

    const isOwner = comment.author === username;

    if (isOwner) {
      menu.appendChild(createOptionItem("Modify", () => {
        editingComment = {
          commentId: comment.commentId,
          originalText: comment.text
        };
        originalTextBeforeEdit = textarea.value;
        textarea.value = comment.text;
        updateReplyIndicator();
        textarea.scrollIntoView({ behavior: "smooth", block: "center" });
      }));
      menu.appendChild(createOptionItem("Delete", () => deleteComment(comment.commentId)));
    } else {
      if (userRole <= 5) {
        menu.appendChild(createOptionItem("Report", () => openReport(comment.commentId)));
      }
    }

    if (userRole >= 2 && !isOwner) {
      menu.appendChild(createOptionItem("Mute", () => alert("Muted user " + comment.userId)));
      menu.appendChild(createOptionItem("Delete", () => deleteComment(comment.commentId)));
    }
    if (userRole >= 5 && !isOwner) {
      menu.appendChild(createOptionItem("Ban", () => alert("Banned user " + comment.userId)));
    }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isVisible = menu.classList.contains("visible");

      // translated translated translated translated
      document.querySelectorAll(".comment-options-menu.visible").forEach(m => m.classList.remove("visible"));

      // translated translated translated translated translated translated
      if (!isVisible) {
        menu.classList.add("visible");
      }
    });

    const wrapper = document.createElement("div");
    wrapper.classList.add("comment-options-wrapper");
    wrapper.appendChild(btn);
    wrapper.appendChild(menu);

    return wrapper;
  }

  function createOptionItem(label, action) {
    const item = document.createElement("div");
    item.classList.add("comment-option-item");
    item.textContent = label;
    item.onclick = action;
    return item;
  }

  async function submitComment(content, postId, parentId) {
    try {
      const response = await fetch(`${window.api}/posts/${postId}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({
          content,
          parent_id: parentId
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "translated translated translated translated");
      }

      return data;
    } catch (err) {
      console.error("translated translated translated translated:", err);
      alert("translated translated translated translated.");
      return null;
    }
  }

  async function modifyComment(commentId, content) {
    try {
      const res = await fetch(`${window.api}/comments/${commentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({ content })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || "translated translated");
      }

      location.reload();
    } catch (err) {
      alert("translated translated translated translated");
      console.error(err);
    }
  }

  async function deleteComment(commentId) {
    try {
      const res = await fetch(`${window.api}/comments/${commentId}`, {
        method: "DELETE",
        credentials: "include"
      });

      const data = await res.json();
      location.reload();
    } catch (err) {
      alert("translated translated translated translated");
      console.error(err);
    }
  }

  function updateReplyIndicator() {
    if (replyingTo || editingComment) {
      replyingIndicator.classList.remove("hidden");

      if (replyingTo) {
        replyingIndicator.innerHTML = `
          <div class="replying-author">@${replyingTo.author}</div>
          <div class="replying-text">${replyingTo.text}</div>
          <span class="replying-cancel" title="translated translated">&times;</span>
        `;
        replyingIndicator.querySelector(".replying-cancel").addEventListener("click", () => {
          replyingTo = null;
          updateReplyIndicator();
        });
      }

      if (editingComment) {
        replyingIndicator.innerHTML = `
          <div class="replying-author">Editing comment</div>
          <div class="replying-text">${editingComment.originalText}</div>
          <span class="replying-cancel" title="translated translated">&times;</span>
        `;
        replyingIndicator.querySelector(".replying-cancel").addEventListener("click", () => {
          textarea.value = originalTextBeforeEdit;
          editingComment = null;
          updateReplyIndicator();
        });
      }

    } else {
      replyingIndicator.classList.add("hidden");
      replyingIndicator.innerHTML = "";
    }
  }

  function renderComments() {
    [...commentsContainer.querySelectorAll('.comment')].forEach(c => c.remove());

    comments.forEach((comment) => {
      const commentEl = document.createElement("div");
      commentEl.classList.add("comment");
      commentEl.dataset.commentId = comment.commentId;
      commentEl.dataset.userId = comment.userId;

      const headerEl = document.createElement("div");
      headerEl.classList.add("comment-header");

      const authorEl = document.createElement("span");
      authorEl.classList.add("comment-author");
      authorEl.textContent = comment.author;

      // translated translated, translated translated translated
      const badge = document.createElement("span");
      badge.classList.add("role-badge", "has-tooltip");

      const tooltip = document.createElement("span");
      tooltip.classList.add("custom-tooltip");

      switch (comment.userRole) {
        case 99:
          badge.textContent = "👑";
          tooltip.textContent = "Badge of the Creator — site owner and lead";
          break;
        case 98:
          badge.textContent = "🤖"; // API
          tooltip.textContent = "Automated Service Badge — system-generated";
          break;
        case 5:
          badge.textContent = "🛡️"; // admin
          tooltip.textContent = "Admin Badge — full control over the platform";
          break;
        case 4:
          badge.textContent = "🔧"; // moderator
          tooltip.textContent = "Moderator Badge — keeps community safe";
          break;
        case 3:
          badge.textContent = "✏️"; // editor
          tooltip.textContent = " Editor Badge — manages content and posts";
          break;
        case 2:
          badge.textContent = "📝"; // author
          tooltip.textContent = " Author Badge — published content contributor";
          break;
        default:
          badge.textContent = ""; // no badge
          tooltip.textContent = "";
      }

      badge.appendChild(tooltip);
      
      if (badge.textContent) {
        badge.classList.add("visible");
        authorEl.appendChild(document.createTextNode(" "));
        authorEl.appendChild(badge);
      }

      const dateEl = document.createElement("span");
      dateEl.classList.add("comment-date");
      dateEl.textContent = comment.isEdited ? `${comment.date}(edited ${comment.updated})` : comment.date;

      const optionsEl = createOptionsButton(comment);

      headerEl.appendChild(authorEl);
      headerEl.appendChild(dateEl);
      headerEl.appendChild(optionsEl);

      commentEl.appendChild(headerEl);

      const bodyWrapper = document.createElement("div");
      bodyWrapper.classList.add("comment-body-wrapper");

      const bodyEl = document.createElement("div");
      bodyEl.classList.add("comment-body");
      bodyEl.textContent = comment.text;

      const replyBtn = document.createElement("button");
      replyBtn.classList.add("comment-reply-btn");
      replyBtn.textContent = "Reply";
      replyBtn.addEventListener("click", () => {
        replyingTo = {
          author: comment.author,
          text: comment.text,
          commentId: comment.commentId
        };
        updateReplyIndicator();
      });

      bodyWrapper.appendChild(bodyEl);
      bodyWrapper.appendChild(replyBtn);

      if (comment.parentId) {
        const parent = comments.find(c => c.commentId === comment.parentId);
        if (parent) {
          const preview = createParentPreview(parent);
          preview.classList.add("reply-preview");
          commentEl.appendChild(preview);
        }
      }

      commentEl.appendChild(bodyWrapper);

      const inputArea = commentsContainer.querySelector(".comment-input-area");
      commentsContainer.insertBefore(commentEl, inputArea);
    });
  }

  renderComments();

  document.addEventListener("click", (e) => {
    document.querySelectorAll(".comment-options-menu.visible").forEach(menu => {
      if (!menu.closest(".comment-options-wrapper").contains(e.target)) {
        menu.classList.remove("visible");
      }
    });
  });

  submitBtn.addEventListener("click", async () => {
    const text = textarea.value.trim();
    if (!text) return alert("translated translated translated translated translated.");

    if (editingComment) {
      await modifyComment(editingComment.commentId, text);
    } else if (replyingTo) {
      const result = await submitComment(text, postId, replyingTo.commentId);
      if (result) location.reload();
    } else {
      const result = await submitComment(text, postId, null);
      if (result) location.reload();
    }
  });
  otherInputContainer.style.display = 'none';
  sendButton.disabled = true;
  sendButton.style.opacity = 0.5;

  function updateSendButton() {
    const checked = group.querySelector('input[type="checkbox"]:checked');

    if (!checked) {
      sendButton.disabled = true;
      sendButton.style.opacity = 0.5;
      otherInputContainer.style.display = 'none';
      return;
    }

    if (checked.value === 'other') {
      otherInputContainer.style.display = 'flex';
      const filled = otherInput.value.trim() !== '';
      sendButton.disabled = !filled;
      sendButton.style.opacity = filled ? 1 : 0.5;
    } else {
      otherInputContainer.style.display = 'none';
      sendButton.disabled = false;
      sendButton.style.opacity = 1;
    }
  }

  group.addEventListener('change', (e) => {
    const target = e.target;
    if (!target.matches('input[type="checkbox"]')) return;

    if (target.checked) {
      group.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        if (cb !== target) cb.checked = false;
      });
    }

    updateSendButton();
  });

  otherInput.addEventListener('input', updateSendButton);
});

function openReport(commentId) {
  document.getElementById('report-container').style.display = 'flex';
}

function closeReport() {
  document.getElementById('report-container').style.display = 'none';
}
