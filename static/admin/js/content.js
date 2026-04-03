// Content Management Panel
// Utilities are loaded from utils.js

// Local state
if (typeof contentStore === 'undefined') {
    var contentStore = {
        posts: [],
        categories: [],
        comments: [],
        users: [],
        filters: {},
        currentTags: [],
        currentPostId: null,
        transferPostId: null
    };
}

const categoryMap = {
    News: 1,
    Projects: 2,
    Articles: 3,
    Tutorials: 3,
    Experiments: 4
};

const categoryNameMap = {
    1: 'News',
    2: 'Projects',
    3: 'Articles',
    4: 'Experiments'
};

const categoryKeyMap = {
    1: 'news',
    2: 'projects',
    3: 'articles',
    4: 'experiments'
};

// === MARKDOWN TO HTML CONVERTER ===
function convertMarkdownToHTML(markdown) {
    if (!markdown) return '';

    let html = markdown;

    // Handle raw HTML images and preserve them
    const imgRegex = /<img[^>]*>/g;
    const images = [];
    html = html.replace(imgRegex, (match) => {
        images.push(match);
        return `__IMG_PLACEHOLDER_${images.length - 1}__`;
    });

    // Parse and process line by line
    let lines = html.split('\n');
    let result = [];
    let inCodeBlock = false;
    let inList = false;
    let listType = null; // 'ul' or 'ol'
    let inBlockquote = false;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        const trimmedLine = line.trim();

        // Code block handling (```...```)
        if (trimmedLine.startsWith('```')) {
            if (inCodeBlock) {
                result.push('</pre>');
                inCodeBlock = false;
            } else {
                result.push('<pre><code>');
                inCodeBlock = true;
            }
            continue;
        }

        if (inCodeBlock) {
            result.push(escapeHtml(line));
            continue;
        }

        // Headings (# ## ###)
        if (trimmedLine.match(/^#{1,6}\s/)) {
            const match = trimmedLine.match(/^(#{1,6})\s(.+)$/);
            if (match) {
                const level = match[1].length;
                const content = match[2];
                result.push(`<h${level}>${content}</h${level}>`);
                continue;
            }
        }

        // Blockquotes (> ...)
        if (trimmedLine.startsWith('> ')) {
            const content = trimmedLine.substring(2);
            if (!inBlockquote) {
                result.push('<blockquote>');
                inBlockquote = true;
            }
            result.push(`<p>${content}</p>`);
            
            // Check if next line is also blockquote
            if (i + 1 < lines.length && !lines[i + 1].trim().startsWith('> ')) {
                result.push('</blockquote>');
                inBlockquote = false;
            }
            continue;
        }

        // Unordered list (- ...)
        if (trimmedLine.match(/^-\s/)) {
            const content = trimmedLine.substring(2);
            if (!inList || listType !== 'ul') {
                if (inList) result.push(`</${listType}>`);
                result.push('<ul>');
                inList = true;
                listType = 'ul';
            }
            result.push(`<li>${content}</li>`);
            continue;
        }

        // Ordered list (1. 2. ...)
        if (trimmedLine.match(/^\d+\.\s/)) {
            const content = trimmedLine.replace(/^\d+\.\s/, '');
            if (!inList || listType !== 'ol') {
                if (inList) result.push(`</${listType}>`);
                result.push('<ol>');
                inList = true;
                listType = 'ol';
            }
            result.push(`<li>${content}</li>`);
            continue;
        }

        // Close list if we encounter a non-list line
        if (inList && !trimmedLine.match(/^(-|\d+\.)\s/)) {
            result.push(`</${listType}>`);
            inList = false;
            listType = null;
        }

        // Horizontal rule
        if (trimmedLine === '---' || trimmedLine === '***' || trimmedLine === '___') {
            result.push('<hr>');
            continue;
        }

        // Empty line
        if (trimmedLine === '') {
            result.push('<br>');
            continue;
        }

        // Regular text line
        if (trimmedLine.includes('<img') || trimmedLine.includes('__IMG_PLACEHOLDER_')) {
            result.push(trimmedLine);
        } else {
            result.push(`<p>${trimmedLine}</p>`);
        }
    }

    // Close any open tags
    if (inList) result.push(`</${listType}>`);
    if (inBlockquote) result.push('</blockquote>');
    if (inCodeBlock) result.push('</code></pre>');

    html = result.join('\n');

    // Apply inline formatting
    // Convert markdown images ![alt](url) to <img> tags
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width: 100%; height: auto; border-radius: 6px; margin: 12px 0;">');

    // Convert markdown links [text](url) to <a> tags
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // Convert **bold** to <strong>
    html = html.replace(/\*\*([^\*\*]+)\*\*/g, '<strong>$1</strong>');
    
    // Convert ~~strikethrough~~ to <s>
    html = html.replace(/~~([^~]+)~~/g, '<s>$1</s>');
    
    // Convert *italic* to <em>
    html = html.replace(/(?<!\*)\*([^\*]+)\*(?!\*)/g, '<em>$1</em>');
    
    // Convert __underline__ to <u>
    html = html.replace(/__([^_]+)__/g, '<u>$1</u>');

    // Convert `code` to <code>
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Restore preserved images
    images.forEach((img, idx) => {
        const styled = img.includes('style=') ? img : img.replace('<img', '<img style="max-width: 100%; height: auto; border-radius: 6px; margin: 12px 0;"');
        html = html.replace(`__IMG_PLACEHOLDER_${idx}__`, styled);
    });

    return html;
}

// === UTILITY FUNCTIONS ===
function generateSlug(text) {
    return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '') // Remove special chars
        .replace(/\s+/g, '-')      // Replace spaces with -
        .replace(/-+/g, '-')       // Replace multiple - with single -
        .trim();
}

function buildCopySlug(baseSlug) {
    const safeBase = (baseSlug || '').trim() || `post-${Date.now().toString(36)}`;
    let slug = `${safeBase}-copy`;
    if (slug.length > 64) {
        slug = slug.slice(0, 64).replace(/-+$/g, '');
    }
    return slug || `post-${Date.now().toString(36)}`;
}

function toggleSplitView() {
    const wrapper = document.querySelector('.editor-content-wrapper');
    const preview = document.getElementById('livePreview');
    const btn = document.getElementById('togglePreviewBtn');
    
    if (!wrapper || !preview || !btn) return;
    
    if (preview.style.display === 'none') {
        preview.style.display = 'block';
        wrapper.classList.add('split-active');
        btn.textContent = '👁️ Editor Only';
        updateLivePreview();
    } else {
        preview.style.display = 'none';
        wrapper.classList.remove('split-active');
        btn.textContent = '👁️ Split View';
    }
}

function updateLivePreview() {
    const content = document.getElementById('postContent')?.value || '';
    const previewContent = document.querySelector('#livePreview .preview-content');
    
    if (!previewContent) return;
    
    const htmlContent = convertMarkdownToHTML(content);
    previewContent.innerHTML = htmlContent || '<p style="color: var(--muted);">Start typing to see preview...</p>';
}

// === STATISTICS ===
function loadStatistics() {
    const statTotalEl = document.getElementById('stat-total-posts');
    const statPublishedEl = document.getElementById('stat-published-posts');
    const statDraftEl = document.getElementById('stat-draft-posts');
    const statCategoriesEl = document.getElementById('stat-categories');

    if (!statTotalEl) return;

    // Calculate from current data
    const total = contentStore.posts.length;
    const published = contentStore.posts.filter(p => p.status === 'published').length;
    const drafts = contentStore.posts.filter(p => p.status === 'draft').length;
    const categories = contentStore.categories.length;

    statTotalEl.textContent = total;
    statPublishedEl.textContent = published;
    statDraftEl.textContent = drafts;
    statCategoriesEl.textContent = categories;
}


// === REAL API CALLS ===
async function apiGetPosts(filters = {}) {
    try {
        const params = new URLSearchParams(filters);
        const response = await fetch(`${window.api}/admin/posts/list?${params}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('[CONTENT] Error fetching posts:', error);
        return { success: true, data: [] };
    }
}

async function apiGetPost(postId) {
    try {
        const response = await fetch(`${window.api}/admin/posts/detail/${postId}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        return { success: true, data: result.data };
    } catch (error) {
        console.error('[CONTENT] Error fetching post:', error);
        throw error;
    }
}

async function apiDeletePost(postId) {
    try {
        const response = await fetch(`${window.api}/posts/delete-post`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ post_id: postId })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return { success: true };
    } catch (error) {
        console.error('[CONTENT] Error deleting post:', error);
        throw error;
    }
}

async function apiCreatePost(payload) {
    try {
        // Send raw content to server - server will handle markdown conversion
        const response = await fetch(`${window.api}/posts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('[CONTENT] Error creating post:', error);
        throw error;
    }
}

async function apiUpdatePost(postId, payload) {
    try {
        // Send raw content to server - server will handle markdown conversion
        const response = await fetch(`${window.api}/posts/${postId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('[CONTENT] Error updating post:', error);
        throw error;
    }
}

async function apiCreateDraftPreview(payload) {
    try {
        const response = await fetch(`${window.api}/posts/preview/draft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('[CONTENT] Error creating draft preview:', error);
        throw error;
    }
}
async function apiGetPostComments(postId) {
    try {
        const response = await fetch(`${window.api}/posts/${postId}/comments`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.messages || [] };
    } catch (error) {
        console.error('[CONTENT] Error fetching comments:', error);
        return { success: true, data: [] };
    }
}

async function apiDeleteComment(commentId) {
    try {
        const response = await fetch(`${window.api}/comments/${commentId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return { success: true };
    } catch (error) {
        console.error('[CONTENT] Error deleting comment:', error);
        throw error;
    }
}

async function apiGetCategories() {
    try {
        const response = await fetch(`${window.api}/admin/categories/list`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('[CONTENT] Error fetching categories:', error);
        return { success: true, data: [] };
    }
}

async function apiGetUsers(params = {}) {
    try {
        const defaultParams = { limit: 200, offset: 0 };
        const query = new URLSearchParams({ ...defaultParams, ...params });
        const response = await fetch(`${window.api}/admin/users/list?${query}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('[CONTENT] Error fetching users:', error);
        return { success: true, data: [] };
    }
}

async function apiTransferPost(postId, payload) {
    try {
        const response = await fetch(`${window.api}/admin/posts/transfer/${postId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('[CONTENT] Error transferring post:', error);
        throw error;
    }
}

async function apiCreateCategory(payload) {
    try {
        const response = await fetch(`${window.api}/admin/categories/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || {} };
    } catch (error) {
        console.error('[CONTENT] Error creating category:', error);
        throw error;
    }
}

// Content management page
function initContentPage() {
    console.log('[CONTENT] Initializing content page...');
    
    // Initialize statistics with zeros
    if (document.getElementById('stat-total-posts')) {
        document.getElementById('stat-total-posts').textContent = '...';
        document.getElementById('stat-published-posts').textContent = '...';
        document.getElementById('stat-draft-posts').textContent = '...';
        document.getElementById('stat-categories').textContent = '...';
    }
    
    loadPosts();
    loadCategories();
    
    // Initialize modals
    if (typeof ModalManager !== 'undefined') {
        setTimeout(() => ModalManager.initAll(), 100);
    }

    // Event listeners
    document.getElementById('addPostBtn')?.addEventListener('click', () => openPostEditor());
    document.getElementById('searchInput')?.addEventListener('input', debounce(applyFilters, 300));
    document.getElementById('statusFilter')?.addEventListener('change', applyFilters);
    document.getElementById('categoryFilter')?.addEventListener('change', applyFilters);

    document.getElementById('addCategoryBtn')?.addEventListener('click', () => {
        document.getElementById('categoryName').value = '';
        document.getElementById('categoryDescription').value = '';
        ModalManager.show('categoryEditorModal');
    });

    document.getElementById('saveCategoryBtn')?.addEventListener('click', saveCategory);
    document.getElementById('publishPostBtn')?.addEventListener('click', publishPost);
    document.getElementById('saveDraftBtn')?.addEventListener('click', saveDraft);
    document.getElementById('previewPostBtn')?.addEventListener('click', previewPost);
    document.getElementById('togglePreviewBtn')?.addEventListener('click', toggleSplitView);
    document.getElementById('addTagBtn')?.addEventListener('click', addTag);
    document.getElementById('confirmTransferBtn')?.addEventListener('click', submitTransfer);
    document.getElementById('cancelTransferBtn')?.addEventListener('click', () => {
        contentStore.transferPostId = null;
        if (typeof ModalManager !== 'undefined') {
            ModalManager.hide('transferPostModal');
        }
    });
    
    // Auto-generate slug from title
    document.getElementById('postTitle')?.addEventListener('input', debounce((e) => {
        const title = e.target.value.trim();
        const slugInput = document.getElementById('postSlug');
        if (slugInput && !slugInput.dataset.manualEdit) {
            slugInput.value = generateSlug(title);
        }
    }, 300));
    
    // Mark slug as manually edited
    document.getElementById('postSlug')?.addEventListener('input', (e) => {
        e.target.dataset.manualEdit = 'true';
    });
    
    // Live preview in split view
    document.getElementById('postContent')?.addEventListener('input', debounce(() => {
        updateLivePreview();
    }, 500));
    
    document.getElementById('tagInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addTag();
        }
    });

    // Editor toolbar buttons
    document.querySelectorAll('.editor-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const action = btn.dataset.action;
            applyEditorAction(action);
        });
    });

    // Modal close buttons
    document.querySelectorAll('.modal .modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal && typeof ModalManager !== 'undefined') {
                ModalManager.hide(modal.id);
            }
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContentPage);
} else {
    initContentPage();
}

function loadPosts() {
    const apiFilters = buildPostFilters(contentStore.filters);
    apiGetPosts(apiFilters)
        .then(response => {
            contentStore.posts = response.data;
            if (response.data.length === 0) {
                showEmptyState('postsBody', 8);
            } else {
                renderPosts(response.data);
            }

            loadStatistics(); // Update stats

            const firstPostId = response.data[0]?.id;
            if (firstPostId) {
                loadComments(firstPostId);
            } else {
                showEmptyState('commentsBody', 6);
            }
        })
        .catch(err => {
            console.error('[CONTENT] Error:', err);
            showNotification('translated translated translated', 'error');
            showLoadingError('postsBody', 8, 'Failed to load posts');
        });
}

function renderPosts(posts) {
    const tbody = document.getElementById('postsBody');
    if (!tbody) return;

    tbody.innerHTML = posts.map(post => {
        const statusValue = (post.status || 'unknown').toLowerCase();
        const isArchived = statusValue === 'archived';
        const archiveAction = isArchived
            ? `<button class="action-item" onclick="window.unarchivePost(${post.id})"><span>📦</span> Unarchive</button>`
            : `<button class="action-item" onclick="window.archivePost(${post.id})"><span>📦</span> Archive</button>`;

        return `
        <tr style="cursor: pointer;" onclick="window.selectPost(${post.id})">
            <td><input type="checkbox" onclick="event.stopPropagation()"></td>
            <td>${post.id || '-'}</td>
            <td>${escapeHtml(post.title || '')}</td>
            <td><span class="status ${statusValue || 'unknown'}">${statusValue || 'unknown'}</span></td>
            <td>${escapeHtml(post.author || 'Unknown')}</td>
            <td>${escapeHtml(post.category || categoryNameMap[post.category_id] || '-')}</td>
            <td>${post.views || 0}</td>
            <td onclick="event.stopPropagation()" style="position: relative;">
                <button class="btn-icon btn-more" onclick="window.togglePostActions(event, ${post.id})" title="More actions">⋮</button>
                <div class="action-dropdown" id="actions-${post.id}" style="display: none;">
                    <button class="action-item" onclick="window.editPost(${post.id})"><span>✏️</span> Edit</button>
                    <button class="action-item" onclick="window.duplicatePost(${post.id})"><span>📋</span> Duplicate</button>
                    ${archiveAction}
                    <button class="action-item" onclick="window.transferPost(${post.id})"><span>🔄</span> Transfer</button>
                    <div class="action-divider"></div>
                    <button class="action-item action-danger" onclick="window.deletePost(${post.id})"><span>🗑️</span> Delete</button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
}

function loadCategories() {
    apiGetCategories()
        .then(response => {
            contentStore.categories = response.data;
            loadStatistics(); // Update stats
            
            const container = document.querySelector('.categories-list');
            if (!container) return;

            if (response.data.length === 0) {
                container.innerHTML = '<div style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;"><h2>Failed to load</h2></div>';
            } else {
                container.innerHTML = response.data.map(cat => `
                    <div class="category-item">
                        <span class="category-name">${escapeHtml(cat.name || '')}</span>
                        <span class="category-count">${cat.count || 0}</span>
                        <button class="btn-small" onclick="window.editCategory(${cat.id})">Edit</button>
                    </div>
                `).join('');
            }
        })
        .catch(err => {
            console.error('[CONTENT] Error loading categories:', err);
            showNotification('translated translated translated', 'error');
            const container = document.querySelector('.categories-list');
            if (container) {
                container.innerHTML = '<div style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">Failed to load categories</div>';
            }
        });
}

function loadComments(postId = null) {
    const tbody = document.getElementById('commentsBody');
    if (!tbody) return;

    if (!postId) {
        // Show all comments or empty state
        if (contentStore.comments.length === 0) {
            showEmptyState('commentsBody', 6);
        } else {
            renderComments();
        }
        return;
    }

    contentStore.currentPostId = postId;
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">Loading...</td></tr>';
    
    apiGetPostComments(postId)
        .then(response => {
            contentStore.comments = response.data || [];
            renderComments();
        })
        .catch(err => {
            console.error('[CONTENT] Error loading comments:', err);
            showNotification('translated translated translated', 'error');
            showLoadingError('commentsBody', 6, 'Failed to load comments');
        });
}

function renderComments() {
    const tbody = document.getElementById('commentsBody');
    if (!tbody) return;

    if (contentStore.comments.length === 0) {
        showEmptyState('commentsBody', 6);
        return;
    }

    tbody.innerHTML = contentStore.comments.map(comment => {
        const commentId = comment.comment_id || comment.id;
        return `
        <tr>
            <td>${commentId}</td>
            <td>${comment.post || comment.post_id || '-'}</td>
            <td>${escapeHtml(comment.username || comment.author || 'Unknown')}</td>
            <td title="${escapeHtml(comment.content || '')}">${escapeHtml((comment.content || '').substring(0, 50))}</td>
            <td><span class="status ${comment.status || 'pending'}">${comment.status || 'pending'}</span></td>
            <td>
                <button class="btn-small btn-approve" onclick="window.approveComment(${commentId})" title="Approve">✓</button>
                <button class="btn-small btn-reject" onclick="window.deleteComment(${commentId})" title="Delete">✗</button>
            </td>
        </tr>
        `;
    }).join('');
}

function applyFilters() {
    const query = document.getElementById('searchInput')?.value.toLowerCase() || '';
    const status = document.getElementById('statusFilter')?.value || '';
    const category = document.getElementById('categoryFilter')?.value || '';

    contentStore.filters = { query, status, category };
    loadPosts();
}

function buildPostFilters(filters) {
    const apiFilters = {};
    if (filters.query) {
        apiFilters.search = filters.query;
    }

    if (filters.status && filters.status !== '') {
        apiFilters.status = filters.status;
    }

    if (filters.category && categoryMap[filters.category]) {
        const categoryId = categoryMap[filters.category];
        apiFilters.category = categoryKeyMap[categoryId];
    }

    return apiFilters;
}

function openPostEditor(postId = null) {
    contentStore.currentTags = [];
    contentStore.currentPostId = postId;
    resetPostEditor();
    
    if (postId) {
        // Load post data from API
        apiGetPost(postId)
            .then(response => {
                const post = response.data;
                
                // Populate form with post data
                document.getElementById('postTitle').value = post.title || '';
                document.getElementById('postSlug').value = post.slug || '';
                document.getElementById('postSlug').dataset.manualEdit = 'true'; // Prevent auto-generation
                document.getElementById('postDescription').value = post.description || '';
                document.getElementById('postContent').value = post.content || '';
                document.getElementById('postStatus').value = post.status || 'published';
                
                // Set category
                const categoryName = categoryNameMap[post.category_id] || 'Articles';
                document.getElementById('postCategory').value = categoryName;
                
                // Set tags if they exist
                if (post.tags && Array.isArray(post.tags)) {
                    contentStore.currentTags = [...post.tags];
                    renderTags();
                }

                // Update modal title
                const modalTitle = document.getElementById('postModalTitle');
                if (modalTitle) modalTitle.textContent = 'translated translated';
            })
            .catch(err => {
                console.error('[CONTENT] Error loading post:', err);
                showNotification('translated translated translated', 'error');
            });
    } else {
        // Reset modal title for new post
        const modalTitle = document.getElementById('postModalTitle');
        if (modalTitle) modalTitle.textContent = 'translated translated';
    }
    
    ModalManager.show('postEditorModal');
}

function resetPostEditor() {
    document.getElementById('postTitle').value = '';
    document.getElementById('postSlug').value = '';
    document.getElementById('postSlug').dataset.manualEdit = 'false';
    document.getElementById('postDescription').value = '';
    document.getElementById('postContent').value = '';
    document.getElementById('postCategory').value = 'Articles';
    document.getElementById('postStatus').value = 'published';
    document.getElementById('tagInput').value = '';
    const tagsContainer = document.getElementById('tagsContainer');
    if (tagsContainer) tagsContainer.innerHTML = '';
    
    // Clear live preview if split view is active
    const livePreview = document.getElementById('livePreview');
    if (livePreview) {
        const previewContent = livePreview.querySelector('.preview-content');
        if (previewContent) previewContent.innerHTML = '<p style="color: var(--muted);">Live preview will appear here...</p>';
    }
}

function addTag() {
    const input = document.getElementById('tagInput');
    const tagText = input.value.trim();
    
    if (!tagText) return;
    if (contentStore.currentTags.includes(tagText)) {
        showNotification('translated translated translated translated', 'info');
        return;
    }

    contentStore.currentTags.push(tagText);
    renderTags();
    input.value = '';
}

function renderTags() {
    const container = document.getElementById('tagsContainer');
    if (!container) return;

    container.innerHTML = contentStore.currentTags.map((tag, idx) => `
        <span class="tag">
            ${escapeHtml(tag)}
            <button type="button" class="tag-remove" onclick="window.removeTag(${idx})">×</button>
        </span>
    `).join('');
}

window.removeTag = (idx) => {
    contentStore.currentTags.splice(idx, 1);
    renderTags();
};

function applyEditorAction(action) {
    const textarea = document.getElementById('postContent');
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end) || 'text';

    let insertText = '';
    let newCursorPos = start;

    switch (action) {
        case 'bold':
            insertText = `**${selectedText}**`;
            newCursorPos = start + 2 + selectedText.length;
            break;
        case 'italic':
            insertText = `*${selectedText}*`;
            newCursorPos = start + 1 + selectedText.length;
            break;
        case 'underline':
            insertText = `__${selectedText}__`;
            newCursorPos = start + 2 + selectedText.length;
            break;
        case 'strike':
            insertText = `~~${selectedText}~~`;
            newCursorPos = start + 2 + selectedText.length;
            break;
        case 'h1':
            insertText = `# ${selectedText || 'Heading 1'}`;
            newCursorPos = start + insertText.length;
            break;
        case 'h2':
            insertText = `## ${selectedText || 'Heading 2'}`;
            newCursorPos = start + insertText.length;
            break;
        case 'h3':
            insertText = `### ${selectedText || 'Heading 3'}`;
            newCursorPos = start + insertText.length;
            break;
        case 'link':
            insertText = `[${selectedText || 'link text'}](https://example.com)`;
            newCursorPos = start + insertText.length;
            break;
        case 'image':
            insertText = `![alt text](https://example.com/image.jpg)`;
            newCursorPos = start + insertText.length;
            break;
        case 'code':
            insertText = `\`${selectedText}\``;
            newCursorPos = start + 1 + selectedText.length;
            break;
        case 'quote':
            insertText = `> ${selectedText || 'quote text'}`;
            newCursorPos = start + insertText.length;
            break;
        case 'ul':
            insertText = `\n- ${selectedText || 'list item'}\n- list item`;
            newCursorPos = start + insertText.length;
            break;
        case 'ol':
            insertText = `\n1. ${selectedText || 'list item'}\n2. list item`;
            newCursorPos = start + insertText.length;
            break;
        case 'align-left':
            insertText = `<div class="left">${selectedText || 'text'}</div>`;
            newCursorPos = start + insertText.length;
            break;
        case 'align-center':
            insertText = `<div class="center">${selectedText || 'text'}</div>`;
            newCursorPos = start + insertText.length;
            break;
        case 'align-right':
            insertText = `<div class="right">${selectedText || 'text'}</div>`;
            newCursorPos = start + insertText.length;
            break;
        case 'separator':
            insertText = `\n<hr class="section-separator">\n`;
            newCursorPos = start + insertText.length;
            break;
        case 'hero':
            insertText = `<div class="hero">\n${selectedText || 'Hero content'}\n</div>`;
            newCursorPos = start + insertText.length;
            break;
        case 'infobox':
            insertText = `<div class="updates">\n<p>${selectedText || 'Important information'}</p>\n</div>`;
            newCursorPos = start + insertText.length;
            break;
        case 'pulse':
            insertText = `<span class="pulse">${selectedText || 'animated text'}</span>`;
            newCursorPos = start + insertText.length;
            break;
        default:
            return;
    }

    textarea.value = text.substring(0, start) + insertText + text.substring(end);
    textarea.focus();
    textarea.setSelectionRange(newCursorPos, newCursorPos);
}

function previewPost() {
    const title = document.getElementById('postTitle').value.trim();
    const description = document.getElementById('postDescription').value.trim();
    const content = document.getElementById('postContent').value.trim();
    const categoryName = document.getElementById('postCategory').value;
    const categoryId = categoryMap[categoryName];
    const slug = document.getElementById('postSlug').value.trim() || generateSlug(title);

    if (!title || !content) {
        showNotification('translated translated translated translated', 'error');
        return;
    }

    // Create preview data payload
    const previewPayload = {
        title,
        slug,
        description,
        content,
        category_id: categoryId,
        tags: contentStore.currentTags
    };

    // Send to backend to generate preview token
    apiCreateDraftPreview(previewPayload)
        .then(result => {
            const draftToken = result.data.draft_token;
            
            // Show preview modal
            ModalManager.show('previewModalIframe');
            
            // Function to set iframe src with retry logic
            function setIframeSrc(token, retries = 5, delay = 100) {
                const iframe = document.getElementById('previewIframe');
                
                if (iframe) {
                    try {
                        iframe.src = `${window.api}/posts/preview/${token}`;
                        console.log('[CONTENT] Preview iframe src set successfully:', token);
                        return;
                    } catch (e) {
                        console.error('[CONTENT] Error setting iframe src:', e);
                    }
                }
                
                // Retry if iframe not found or error occurred
                if (retries > 0) {
                    console.log(`[CONTENT] Retrying to set iframe src (${retries} retries left)`);
                    setTimeout(() => setIframeSrc(token, retries - 1, delay + 50), delay);
                } else {
                    console.error('[CONTENT] Failed to set iframe after retries');
                    showNotification('translated: iframe translated translated. translated translated translated', 'error');
                }
            }
            
            // Start setting iframe src
            setIframeSrc(draftToken);
        })
        .catch(err => {
            console.error('[CONTENT] Preview error:', err);
            showNotification(`translated translated: ${err.message}`, 'error');
        });
}



function saveDraft() {
    const title = document.getElementById('postTitle').value.trim();
    const description = document.getElementById('postDescription').value.trim();
    const content = document.getElementById('postContent').value.trim();
    const categoryName = document.getElementById('postCategory').value;
    const categoryId = categoryMap[categoryName];
    let slug = document.getElementById('postSlug').value.trim();

    if (!title || !content || !categoryId) {
        showNotification('translated translated, translated translated translated', 'error');
        return;
    }

    // Auto-generate slug if not manually set
    if (!slug) {
        slug = generateSlug(title);
    }

    const payload = {
        title,
        slug,
        description,
        content,
        category_id: categoryId,
        status: 'draft',  // IMPORTANT: Always set status to 'draft' for saveDraft
        tags: contentStore.currentTags
    };

    // Determine if creating or updating
    const apiCall = contentStore.currentPostId 
        ? apiUpdatePost(contentStore.currentPostId, payload)
        : apiCreatePost(payload);

    apiCall
        .then(() => {
            showNotification('translated translated', 'success');
            ModalManager.hide('postEditorModal');
            contentStore.currentPostId = null; // Reset after saving
            loadPosts();
        })
        .catch(err => {
            console.error('[CONTENT] Save draft error:', err);
            showNotification(`translated translated translated: ${err.message}`, 'error');
        });
}

function publishPost() {
    const title = document.getElementById('postTitle').value.trim();
    const description = document.getElementById('postDescription').value.trim();
    const content = document.getElementById('postContent').value.trim();
    const categoryName = document.getElementById('postCategory').value;
    const categoryId = categoryMap[categoryName];
    let slug = document.getElementById('postSlug').value.trim();

    if (!title || !content || !categoryId) {
        showNotification('translated translated, translated translated translated', 'error');
        return;
    }

    // Auto-generate slug if not manually set
    if (!slug) {
        slug = generateSlug(title);
    }

    const payload = {
        title,
        slug,
        description,
        content,
        category_id: categoryId,
        status: 'published',  // IMPORTANT: Always set status to 'published' for publishPost
        tags: contentStore.currentTags
    };

    // Determine if creating or updating
    const apiCall = contentStore.currentPostId 
        ? apiUpdatePost(contentStore.currentPostId, payload)
        : apiCreatePost(payload);

    apiCall
        .then(() => {
            const message = contentStore.currentPostId ? 'translated translated' : 'translated translated';
            showNotification(message, 'success');
            ModalManager.hide('postEditorModal');
            contentStore.currentPostId = null; // Reset after saving
            loadPosts();
        })
        .catch(err => {
            console.error('[CONTENT] Create/update error:', err);
            showNotification(`translated: ${err.message}`, 'error');
        });
}

function saveCategory() {
    const name = document.getElementById('categoryName').value.trim();
    const description = document.getElementById('categoryDescription').value.trim();

    if (!name) {
        showNotification('translated translated translated\'translated', 'error');
        return;
    }

    apiCreateCategory({ name, description })
        .then(() => {
            showNotification('translated translated', 'success');
            ModalManager.hide('categoryEditorModal');
            loadCategories();
        })
        .catch(err => {
            console.error('[CONTENT] Category create error:', err);
            showNotification(`translated translated translated: ${err.message}`, 'error');
        });
}

// Global window functions for onclick and actions
window.selectPost = (postId) => {
    loadComments(postId);
};

// === POST ACTIONS DROPDOWN ===
window.togglePostActions = (event, postId) => {
    event.stopPropagation();
    
    // Close all other dropdowns
    document.querySelectorAll('.action-dropdown').forEach(dropdown => {
        if (dropdown.id !== `actions-${postId}`) {
            dropdown.style.display = 'none';
        }
    });
    
    // Toggle current dropdown
    const dropdown = document.getElementById(`actions-${postId}`);
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    }
};

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.btn-more') && !e.target.closest('.action-dropdown')) {
        document.querySelectorAll('.action-dropdown').forEach(dropdown => {
            dropdown.style.display = 'none';
        });
    }
});

function populateTransferCategorySelect(select, currentCategoryId) {
    if (!select) return;
    const categories = contentStore.categories.length
        ? contentStore.categories
        : Object.keys(categoryNameMap).map(id => ({ id: Number(id), name: categoryNameMap[id] }));

    const currentName = categoryNameMap[currentCategoryId] || 'Unknown';
    select.innerHTML = `<option value="">translated translated (${currentName})</option>`;

    categories.forEach(cat => {
        const name = cat.name ? cat.name.charAt(0).toUpperCase() + cat.name.slice(1) : 'Unknown';
        const option = document.createElement('option');
        option.value = String(cat.id);
        option.textContent = name;
        select.appendChild(option);
    });
}

function populateTransferAuthorSelect(select, users, currentAuthorName) {
    if (!select) return;
    select.innerHTML = `<option value="">translated translated (${currentAuthorName || 'Unknown'})</option>`;
    users.forEach(user => {
        const option = document.createElement('option');
        option.value = String(user.id);
        option.textContent = `${user.username} (#${user.id})`;
        select.appendChild(option);
    });
}

function openTransferModal(post) {
    contentStore.transferPostId = post.id;

    const authorSelect = document.getElementById('transferAuthor');
    const categorySelect = document.getElementById('transferCategory');
    populateTransferCategorySelect(categorySelect, post.category_id);

    if (contentStore.users.length > 0) {
        populateTransferAuthorSelect(authorSelect, contentStore.users, post.author);
        ModalManager.show('transferPostModal');
        return;
    }

    apiGetUsers({ status: 'active' })
        .then(response => {
            contentStore.users = response.data || [];
            populateTransferAuthorSelect(authorSelect, contentStore.users, post.author);
            ModalManager.show('transferPostModal');
        })
        .catch(err => {
            console.error('[CONTENT] Load users error:', err);
            showNotification('translated translated translated translated translated', 'error');
        });
}

function submitTransfer() {
    const postId = contentStore.transferPostId;
    const authorValue = document.getElementById('transferAuthor')?.value || '';
    const categoryValue = document.getElementById('transferCategory')?.value || '';

    if (!postId) {
        showNotification('translated translated translated', 'error');
        return;
    }

    if (!authorValue && !categoryValue) {
        showNotification('translated translated translated translated translated translated', 'info');
        return;
    }

    const payload = {};
    if (authorValue) payload.author_id = Number(authorValue);
    if (categoryValue) payload.category_id = Number(categoryValue);

    apiTransferPost(postId, payload)
        .then(() => {
            showNotification('translated translated', 'success');
            contentStore.transferPostId = null;
            ModalManager.hide('transferPostModal');
            loadPosts();
        })
        .catch(err => {
            console.error('[CONTENT] Transfer error:', err);
            showNotification(`translated translated: ${err.message}`, 'error');
        });
}

window.editPost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';
    
    openPostEditor(id);
};

window.duplicatePost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';
    
    const post = contentStore.posts.find(p => p.id === id);
    if (!post) {
        showNotification('translated translated translated', 'error');
        return;
    }
    
    if (confirm(`translated translated "${post.title}"?`)) {
        apiGetPost(id)
            .then(response => {
                const fullPost = response.data;
                const baseSlug = fullPost.slug || generateSlug(fullPost.title);
                const payload = {
                    title: `${fullPost.title} (Copy)`,
                    slug: buildCopySlug(baseSlug),
                    description: fullPost.description || '',
                    content: fullPost.content || '',
                    category_id: fullPost.category_id,
                    status: 'draft',
                    tags: fullPost.tags || []
                };
                return apiCreatePost(payload);
            })
            .then(() => {
                showNotification('translated translated translated translated', 'success');
                loadPosts();
            })
            .catch(err => {
                console.error('[CONTENT] Duplicate error:', err);
                showNotification(`translated translated: ${err.message}`, 'error');
            });
    }
};

window.archivePost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';
    
    const post = contentStore.posts.find(p => p.id === id);
    if (!post) {
        showNotification('translated translated translated', 'error');
        return;
    }
    
    if (confirm(`translated translated "${post.title}"?`)) {
        apiGetPost(id)
            .then(response => {
                const fullPost = response.data;
                const payload = {
                    title: fullPost.title,
                    slug: fullPost.slug,
                    description: fullPost.description || '',
                    content: fullPost.content || '',
                    category_id: fullPost.category_id,
                    status: 'archived',
                    tags: fullPost.tags || []
                };
                return apiUpdatePost(id, payload);
            })
            .then(() => {
                showNotification('translated translated', 'success');
                loadPosts();
            })
            .catch(err => {
                console.error('[CONTENT] Archive error:', err);
                showNotification(`translated translated: ${err.message}`, 'error');
            });
    }
};

window.unarchivePost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';

    const post = contentStore.posts.find(p => p.id === id);
    if (!post) {
        showNotification('translated translated translated', 'error');
        return;
    }

    if (confirm(`translated translated "${post.title}"?`)) {
        apiGetPost(id)
            .then(response => {
                const fullPost = response.data;
                const payload = {
                    title: fullPost.title,
                    slug: fullPost.slug,
                    description: fullPost.description || '',
                    content: fullPost.content || '',
                    category_id: fullPost.category_id,
                    status: 'published',
                    tags: fullPost.tags || []
                };
                return apiUpdatePost(id, payload);
            })
            .then(() => {
                showNotification('translated translated', 'success');
                loadPosts();
            })
            .catch(err => {
                console.error('[CONTENT] Unarchive error:', err);
                showNotification(`translated translated: ${err.message}`, 'error');
            });
    }
};

window.transferPost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';
    
    const post = contentStore.posts.find(p => p.id === id);
    if (!post) {
        showNotification('translated translated translated', 'error');
        return;
    }
    
    openTransferModal(post);
};

window.deletePost = (id) => {
    // Close dropdown
    const dropdown = document.getElementById(`actions-${id}`);
    if (dropdown) dropdown.style.display = 'none';
    
    if (confirm('translated translated translated?')) {
        apiDeletePost(id)
            .then(() => {
                showNotification('translated translated', 'success');
                loadPosts();
            })
            .catch(err => {
                console.error('[CONTENT] Delete error:', err);
                showNotification(`translated translated: ${err.message}`, 'error');
            });
    }
};

window.editCategory = (id) => {
    showNotification(`translated translated #${id} translated translated translated`, 'info');
};

window.approveComment = (id) => {
    showNotification('translated translated (translated)', 'success');
    loadComments(contentStore.currentPostId);
};

window.deleteComment = (id) => {
    if (confirm('translated translated translated?')) {
        apiDeleteComment(id)
            .then(() => {
                showNotification('translated translated', 'success');
                loadComments(contentStore.currentPostId);
            })
            .catch(err => {
                console.error('[CONTENT] Delete comment error:', err);
                showNotification(`translated translated translated: ${err.message}`, 'error');
            });
    }
};
