// Users Management Panel
// Utilities are loaded from utils.js

// Local state
if (typeof usersStore === 'undefined') {
    var usersStore = {
        users: [],
        currentPage: 1,
        pageSize: 20,
        total: 0,
        filters: {},
        currentUser: null,
        profileData: null
    };
}

const profileCategoryMap = {
    1: 'News',
    2: 'Projects',
    3: 'Articles',
    4: 'Experiments'
};

// Helper to extract error detail from API response
async function getErrorDetail(response) {
    try {
        const data = await response.json();
        return data.detail || `HTTP ${response.status}`;
    } catch (e) {
        return `HTTP ${response.status}`;
    }
}

// Make reload functions globally accessible for handlers
window.reloadUsersData = null;
window.reloadStatsData = null;
window.reloadRestrictionsData = null;

// === REAL API CALLS ===
async function apiGetUsers(filters = {}) {
    try {
        const params = new URLSearchParams({
            ...filters,
            limit: usersStore.pageSize,
            offset: (usersStore.currentPage - 1) * usersStore.pageSize
        });
        
        const response = await fetch(`${window.api}/admin/users/list?${params}`, {
            credentials: 'include'
        });
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [], total: data.total || 0 };
    } catch (error) {
        console.error('Error fetching users:', error);
        throw error;
    }
}

async function apiGetUserProfile(userId) {
    try {
        const response = await fetch(`${window.api}/admin/users/${userId}/profile`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error fetching user profile:', error);
        throw error;
    }
}

async function apiGetCurrentUserAccess() {
    try {
        const response = await fetch(`${window.api}/admin/check-rights`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error fetching current user access:', error);
        return { success: false, data: null };
    }
}

async function apiGetUserStats() {
    try {
        const response = await fetch(`${window.api}/admin/users/stats`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || {} };
    } catch (error) {
        console.error('Error fetching user stats:', error);
        return { success: false, data: {} };
    }
}

async function apiGetBannedUsers() {
    try {
        const response = await fetch(`${window.api}/admin/users/bans`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('Error fetching banned users:', error);
        return { success: false, data: [] };
    }
}

async function apiGetMutedUsers() {
    try {
        const response = await fetch(`${window.api}/admin/users/mutes`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('Error fetching muted users:', error);
        return { success: false, data: [] };
    }
}

async function apiBanUser(userId, reason = '') {
    try {
        const response = await fetch(`${window.api}/moderation/ban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ user_id: userId, reason })
        });
        
        if (!response.ok) {
            const errorDetail = await getErrorDetail(response);
            throw new Error(errorDetail);
        }
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error banning user:', error);
        throw error;
    }
}

async function apiUnbanUser(userId, reason = '') {
    try {
        const response = await fetch(`${window.api}/moderation/unban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ user_id: userId, reason })
        });
        
        if (!response.ok) {
            const errorDetail = await getErrorDetail(response);
            throw new Error(errorDetail);
        }
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error unbanning user:', error);
        throw error;
    }
}

async function apiMuteUser(userId, duration, reason = '') {
    try {
        const response = await fetch(`${window.api}/moderation/mute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ user_id: userId, duration, reason, comment_id: 0, comment_content: '' })
        });
        
        if (!response.ok) {
            const errorDetail = await getErrorDetail(response);
            throw new Error(errorDetail);
        }
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error muting user:', error);
        throw error;
    }
}

async function apiUnmuteUser(userId) {
    try {
        const response = await fetch(`${window.api}/moderation/unmute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ user_id: userId })
        });
        
        if (!response.ok) {
            const errorDetail = await getErrorDetail(response);
            throw new Error(errorDetail);
        }
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error unmuting user:', error);
        throw error;
    }
}

async function apiDeleteUser(userId) {
    try {
        const response = await fetch(`${window.api}/admin/users/${userId}/delete`, {
            method: 'POST',
            credentials: 'include'
        });

        if (!response.ok) {
            const errorDetail = await getErrorDetail(response);
            throw new Error(errorDetail);
        }
        const data = await response.json();
        return { success: true, data };
    } catch (error) {
        console.error('Error deleting user:', error);
        throw error;
    }
}

function initUsersPage() {
    console.log('[USERS] Initializing users page...');

    const page = document.querySelector('.users-page');
    if (!page) return;

    // Initialize modals
    if (typeof ModalManager !== 'undefined') {
        setTimeout(() => ModalManager.initAll(), 100);
    }

    loadCurrentUserAccess()
        .finally(() => {
            loadUsers();
            loadStatistics();
            loadRestrictions();
        });

    // Event Listeners
    document.getElementById('apply-filters-btn')?.addEventListener('click', applyFilters);
    document.getElementById('users-search')?.addEventListener('input', debounce(applyFilters, 300));
    document.getElementById('select-all')?.addEventListener('change', handleSelectAll);
    document.getElementById('prev-page')?.addEventListener('click', () => changePage(-1));
    document.getElementById('next-page')?.addEventListener('click', () => changePage(1));

    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) ModalManager.hide(modal.id);
        });
    });

    function saveMute() {
        const duration = document.getElementById('mute-duration')?.value || '24h';
        const reason = document.getElementById('mute-reason')?.value.trim() || '';

        if (!reason) {
            showNotification('translated translated, translated translated translated', 'error');
            return;
        }

        if (!window.currentMuteUserId) return;

        apiMuteUser(window.currentMuteUserId, duration, reason)
            .then(() => {
                showNotification(`translated translated translated ${duration}`, 'success');
                if (typeof ModalManager !== 'undefined') {
                    ModalManager.hide('mute-modal');
                }
                loadUsers();
                loadRestrictions();
                refreshProfileIfOpen(window.currentMuteUserId);
            })
            .catch(err => {
                console.error('Mute error:', err);
                showNotification('translated translated translated translated', 'error');
            });
    }

    window.saveMute = saveMute;

    // Save mute button
    document.getElementById('save-mute-btn')?.addEventListener('click', saveMute);

    document.getElementById('close-profile-btn')?.addEventListener('click', () => {
        if (typeof ModalManager !== 'undefined') {
            ModalManager.hide('user-profile-modal');
        }
    });

    document.querySelectorAll('#user-profile-modal .tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#user-profile-modal .tab-btn').forEach(tab => {
                tab.classList.toggle('active', tab === btn);
            });
            const tabName = btn.dataset.tab;
            if (usersStore.profileData) {
                renderProfileTab(tabName, usersStore.profileData);
            }
        });
    });

    // Functions
    function loadUsers() {
        const apiFilters = buildApiFilters(usersStore.filters);
        apiGetUsers(apiFilters)
            .then(response => {
                if (response.success) {
                    usersStore.users = applyClientFilters(response.data, usersStore.filters);
                    renderUsers(usersStore.users);
                    updatePagination(response.total || usersStore.users.length);
                }
            })
            .catch(err => {
                usersStore.users = null;
                console.error('[USERS] Error loading users:', err);
                const tbody = document.querySelector('tbody');
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #ff6b6b;">Failed to load users</td></tr>';
                }
            });
    }
    
    // Make accessible globally
    window.reloadUsersData = loadUsers;
    window.reloadStatsData = loadStatistics;

    function renderUsers(users) {
        const tbody = document.getElementById('users-tbody');
        if (!tbody) return;

        tbody.innerHTML = users.map(user => {
            // Determine status - System takes priority, then banned, then muted, then status
            let displayStatus = user.status;
            let roleClass = getRoleClass(user.role_id);
            
            if (user.is_system) {
                displayStatus = 'system';
                roleClass = 'system';
            } else if (user.is_banned) {
                displayStatus = 'banned';
            } else if (user.is_muted) {
                displayStatus = 'muted';
            }
            
            return `
            <tr data-user-id="${user.id}">
                <td><input type="checkbox" class="user-checkbox" value="${user.id}"></td>
                <td>
                    <div class="user-cell">
                        <div class="user-avatar">${user.username[0].toUpperCase()}</div>
                        <strong>${escapeHtml(user.username)}</strong>
                    </div>
                </td>
                <td>${escapeHtml(user.email)}</td>
                <td><span class="badge status-${displayStatus}">${displayStatus}</span></td>
                <td><span class="badge role-${roleClass}">${getRoleName(user.role_id)}</span></td>
                <td>${user.created_at}</td>
                <td>
                    <button class="btn btn-icon action-menu-btn" data-user-id="${user.id}" title="More options">⋮</button>
                </td>
            </tr>
        `;
        }).join('');

        // Attach context menu to action buttons
        tbody.querySelectorAll('.action-menu-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const userId = parseInt(btn.dataset.userId);
                showUserContextMenu(btn, userId);
            });
        });
    }

    function loadStatistics() {
        apiGetUserStats()
            .then(response => {
                if (!response.success) return;
                const stats = response.data || {};

                if (document.getElementById('card-total')) document.getElementById('card-total').textContent = formatNumber(stats.total || 0);
                if (document.getElementById('card-active')) document.getElementById('card-active').textContent = formatNumber(stats.active || 0);
                if (document.getElementById('card-banned')) document.getElementById('card-banned').textContent = formatNumber(stats.banned || 0);
                if (document.getElementById('card-moderators')) document.getElementById('card-moderators').textContent = formatNumber(stats.moderators || 0);
            })
            .catch(err => {
                console.error('[USERS] Error loading stats:', err);
            });
    }

    function loadRestrictions() {
        // Load bans from dedicated endpoint
        apiGetBannedUsers()
            .then(response => {
                const bansBody = document.getElementById('bans-tbody');
                if (bansBody) {
                    if (!response.success || response.data.length === 0) {
                        bansBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999; padding: 20px; font-weight: 500;">Nothing to show</td></tr>';
                    } else {
                        bansBody.innerHTML = response.data.map(user => `
                            <tr>
                                <td>${escapeHtml(user.username)}</td>
                                <td>-</td>
                                <td>-</td>
                                <td><button class="btn btn-small" onclick="window.unbanUserAction(${user.id})">Unban</button></td>
                            </tr>
                        `).join('');
                    }
                }
            })
            .catch(err => {
                console.error('[USERS] Error loading bans:', err);
            });

        // Load mutes from dedicated endpoint
        apiGetMutedUsers()
            .then(response => {
                const mutesBody = document.getElementById('mutes-tbody');
                if (mutesBody) {
                    if (!response.success || response.data.length === 0) {
                        mutesBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999; padding: 20px; font-weight: 500;">Nothing to show</td></tr>';
                    } else {
                        mutesBody.innerHTML = response.data.map(mute => `
                            <tr>
                                <td>${escapeHtml(mute.username)}</td>
                                <td>-</td>
                                <td>${mute.expires_at ? new Date(mute.expires_at).toLocaleDateString() : 'Never'}</td>
                                <td><button class="btn btn-small" onclick="window.unmuteUserAction(${mute.user_id})">Unmute</button></td>
                            </tr>
                        `).join('');
                    }
                }
            })
            .catch(err => {
                console.error('[USERS] Error loading mutes:', err);
            });
    }
    
    // Make accessible globally
    window.reloadRestrictionsData = loadRestrictions;

    function loadCurrentUserAccess() {
        return apiGetCurrentUserAccess()
            .then(response => {
                if (!response.success || !response.data) {
                    usersStore.currentUser = null;
                    return;
                }

                const data = response.data;
                usersStore.currentUser = {
                    uid: data.uid,
                    role_id: data.role_id,
                    permissions: Array.isArray(data.permissions) ? data.permissions : []
                };
            })
            .catch(() => {
                usersStore.currentUser = null;
            });
    }

    function applyFilters() {
        const searchValue = (document.getElementById('users-search')?.value || '').toLowerCase();
        const statusValue = document.getElementById('filter-status')?.value || '';
        const roleValue = document.getElementById('filter-role')?.value || '';
        const dateFrom = document.getElementById('filter-date-from')?.value || '';
        const dateTo = document.getElementById('filter-date-to')?.value || '';

        usersStore.filters = {
            search: searchValue,
            status: statusValue,
            role: roleValue,
            date_from: dateFrom,
            date_to: dateTo
        };

        usersStore.currentPage = 1;
        loadUsers();
    }

    function handleSelectAll(e) {
        const checkboxes = document.querySelectorAll('.user-checkbox');
        checkboxes.forEach(cb => cb.checked = e.target.checked);
    }

    function changePage(delta) {
        const nextPage = usersStore.currentPage + delta;
        if (nextPage < 1) return;
        usersStore.currentPage = nextPage;
        loadUsers();
    }

    function updatePagination(total) {
        const totalPages = Math.max(1, Math.ceil(total / usersStore.pageSize));
        const pageInfo = document.getElementById('page-info');
        if (pageInfo) {
            pageInfo.textContent = `Page ${usersStore.currentPage} of ${totalPages}`;
        }
    }

    function getRoleName(roleId) {
        const roles = {
            0: 'Guest',
            1: 'User',
            2: 'Contributor',
            3: 'Editor',
            4: 'Moderator',
            5: 'Admin',
            6: 'API',
            7: 'Owner'
        };
        return roles[roleId] || 'Unknown';
    }

    function getRoleClass(roleId) {
        if (roleId >= 5) return 'admin';
        if (roleId >= 4) return 'mod';
        return 'user';
    }

    // Context menu actions
    window.unbanUserAction = (userId) => {
        if (confirm('translated translated, translated translated translated translated?')) {
            apiUnbanUser(userId)
                .then(() => {
                    showNotification('translated translated', 'success');
                    if (window.reloadUsersData) window.reloadUsersData();
                    if (window.reloadStatsData) window.reloadStatsData();
                    if (window.reloadRestrictionsData) window.reloadRestrictionsData();
                })
                .catch(err => {
                    console.error('Unban error:', err);
                    showNotification(`translated translated translated: ${err.message}`, 'error');
                });
        }
    };

    window.unmuteUserAction = (userId) => {
        apiUnmuteUser(userId)
            .then(() => {
                showNotification('translated translated', 'success');
                if (window.reloadUsersData) window.reloadUsersData();
                if (window.reloadRestrictionsData) window.reloadRestrictionsData();
            })
            .catch(err => {
                console.error('Unmute error:', err);
                showNotification(`translated translated translated translated: ${err.message}`, 'error');
            });
    };
}

function buildApiFilters(filters) {
    const apiFilters = {};

    if (filters.search) {
        apiFilters.search = filters.search;
    }

    if (filters.role) {
        apiFilters.role = filters.role;
    }

    if (filters.status && filters.status !== 'muted') {
        apiFilters.status = filters.status;
    }

    return apiFilters;
}

function applyClientFilters(users, filters) {
    let filtered = users;

    if (filters.status === 'muted') {
        filtered = filtered.filter(user => user.is_muted);
    }

    if (filters.status === 'banned') {
        filtered = filtered.filter(user => user.is_banned);
    }

    if (filters.date_from) {
        const fromDate = new Date(filters.date_from);
        filtered = filtered.filter(user => {
            const created = user.created_at ? new Date(user.created_at) : null;
            return created && created >= fromDate;
        });
    }

    if (filters.date_to) {
        const toDate = new Date(filters.date_to);
        toDate.setHours(23, 59, 59, 999);
        filtered = filtered.filter(user => {
            const created = user.created_at ? new Date(user.created_at) : null;
            return created && created <= toDate;
        });
    }

    return filtered;
}


// Utility functions
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('uk-UA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// debounce is now loaded from utils.js

// === GLOBAL ACTION FUNCTIONS ===
function showUserContextMenu(anchorEl, userId) {
    const menu = document.getElementById('user-context-menu');
    if (!menu) return;

    const targetUser = usersStore.users.find(u => u.id === userId);
    if (!targetUser) {
        showNotification('translated translated translated', 'error');
        return;
    }

    const rect = anchorEl.getBoundingClientRect();
    const container = document.querySelector('.users-page') || document.body;
    const containerRect = container.getBoundingClientRect();
    const left = rect.left - containerRect.left + container.scrollLeft;
    const top = rect.bottom - containerRect.top + container.scrollTop + 6;

    menu.style.display = 'block';
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.dataset.userId = userId;

    if (!updateUserContextMenu(menu, targetUser)) {
        menu.style.display = 'none';
        showNotification('translated translated translated translated translated translated translated', 'info');
        return;
    }

    if (!menu.hasAttribute('tabindex')) menu.setAttribute('tabindex', '-1');
    menu.focus();

    // Attach handlers to menu items
    menu.querySelectorAll('[data-action]').forEach(item => {
        item.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            handleUserAction(item.dataset.action, userId);
        };
    });

    // Close menu on outside click
    setTimeout(() => {
        document.addEventListener('click', () => {
            menu.style.display = 'none';
        }, { once: true });

        menu.addEventListener('blur', () => {
            menu.style.display = 'none';
        }, { once: true });
    }, 0);
}

function canPerformUserAction(action, targetUser) {
    const currentUser = usersStore.currentUser;
    const permissions = new Set((currentUser && currentUser.permissions) ? currentUser.permissions : []);
    if (!currentUser) {
        return action === 'view-profile';
    }
    const canManageTarget = () => {
        if (!currentUser) return false;
        if (targetUser.is_system) return false;
        if (currentUser.uid === targetUser.id) return false;
        if (typeof targetUser.role_id === 'number' && typeof currentUser.role_id === 'number') {
            if (targetUser.role_id > currentUser.role_id) return false;
        }
        return true;
    };

    switch (action) {
        case 'view-profile':
            return permissions.has('user.view.profile') || permissions.has('admin.users.manage');
        case 'ban':
            return canManageTarget() && permissions.has('user.ban') && !targetUser.is_banned;
        case 'unban':
            return canManageTarget() && permissions.has('user.unban') && targetUser.is_banned;
        case 'mute':
            return canManageTarget() && permissions.has('user.mute') && !targetUser.is_muted;
        case 'unmute':
            return canManageTarget() && permissions.has('user.unmute') && targetUser.is_muted;
        case 'reset-password':
            return canManageTarget() && permissions.has('user.password.reset.any');
        case 'delete':
            return canManageTarget() && (permissions.has('admin.users.manage') || permissions.has('user.delete.any'));
        default:
            return false;
    }
}

function updateUserContextMenu(menu, targetUser) {
    const allowAction = (action) => canPerformUserAction(action, targetUser);

    const actionItems = Array.from(menu.querySelectorAll('.context-menu-item[data-action]'));
    let visibleCount = 0;

    actionItems.forEach(item => {
        const action = item.dataset.action;
        const allowed = allowAction(action);
        item.style.display = allowed ? 'block' : 'none';
        if (allowed) visibleCount += 1;
    });

    const items = Array.from(menu.children);
    items.forEach((node, index) => {
        if (!node.classList.contains('context-menu-divider')) return;

        const hasVisibleBefore = items.slice(0, index).some(el =>
            el.classList.contains('context-menu-item') && el.style.display !== 'none'
        );
        const hasVisibleAfter = items.slice(index + 1).some(el =>
            el.classList.contains('context-menu-item') && el.style.display !== 'none'
        );
        node.style.display = (hasVisibleBefore && hasVisibleAfter) ? 'block' : 'none';
    });

    return visibleCount > 0;
}

function handleUserAction(action, userId) {
    const menu = document.getElementById('user-context-menu');
    if (menu) menu.style.display = 'none';

    const targetUser = usersStore.users.find(u => u.id === userId);
    if (!targetUser || !canPerformUserAction(action, targetUser)) {
        showNotification('translated translated translated translated translated', 'error');
        return;
    }

    switch (action) {
        case 'view-profile':
            showUserProfileModal(userId);
            break;
        case 'ban':
            confirmBanUser(userId);
            break;
        case 'unban':
            confirmUnbanUser(userId);
            break;
        case 'mute':
            showMuteModal(userId);
            break;
        case 'unmute':
            unmuteUserAction(userId);
            break;
        case 'reset-password':
            confirmResetPassword(userId);
            break;
        case 'delete':
            confirmDeleteUser(userId);
            break;
    }
}

function showUserProfileModal(userId) {
    // Find user from local state
    const user = usersStore.users.find(u => u.id === userId);
    if (!user) {
        showNotification('translated translated translated', 'error');
        return;
    }

    const modal = document.getElementById('user-profile-modal');
    if (!modal) {
        console.error('[USERS] User profile modal not found');
        return;
    }

    document.getElementById('profile-name').textContent = user.username || '-';
    document.getElementById('profile-email').textContent = user.email || '-';
    document.getElementById('profile-avatar').textContent = (user.username || 'U')[0].toUpperCase();
    document.getElementById('profile-id').textContent = user.id;
    document.getElementById('profile-created').textContent = formatDate(user.created_at);
    document.getElementById('profile-posts-count').textContent = '...';
    document.getElementById('profile-comments-count').textContent = '...';
    document.getElementById('profile-last-activity').textContent = '-';
    document.getElementById('profile-actions').innerHTML = '';
    document.getElementById('tab-content').innerHTML = '<div class="profile-empty">Loading...</div>';

    setProfileBadges(user);

    if (typeof ModalManager !== 'undefined') {
        ModalManager.show('user-profile-modal');
    }

    apiGetUserProfile(userId)
        .then(response => {
            usersStore.profileData = response.data;
            renderProfileModal(response.data);
        })
        .catch(err => {
            console.error('[USERS] Profile load error:', err);
            document.getElementById('tab-content').innerHTML = '<div class="profile-empty">Failed to load profile</div>';
        });
}

function setProfileBadges(user) {
    const statusBadge = document.getElementById('profile-status-badge');
    const roleBadge = document.getElementById('profile-role-badge');
    if (!statusBadge || !roleBadge) return;

    let displayStatus = user.status || 'unknown';
    let roleClass = getRoleClass(user.role_id);

    if (user.is_system) {
        displayStatus = 'system';
        roleClass = 'system';
    } else if (user.is_banned) {
        displayStatus = 'banned';
    } else if (user.is_muted) {
        displayStatus = 'muted';
    }

    statusBadge.className = `badge status-${displayStatus}`;
    statusBadge.textContent = displayStatus;

    roleBadge.className = `badge role-${roleClass}`;
    roleBadge.textContent = getRoleName(user.role_id);
}

function renderProfileModal(profile) {
    const user = profile.user;
    if (!user) return;

    document.getElementById('profile-name').textContent = user.username || '-';
    document.getElementById('profile-email').textContent = user.email || '-';
    document.getElementById('profile-avatar').textContent = (user.username || 'U')[0].toUpperCase();
    document.getElementById('profile-id').textContent = user.id;
    document.getElementById('profile-created').textContent = formatDate(user.created_at);

    document.getElementById('profile-posts-count').textContent = profile.stats?.posts ?? 0;
    document.getElementById('profile-comments-count').textContent = profile.stats?.comments ?? 0;
    document.getElementById('profile-last-activity').textContent = profile.logs?.[0]?.created_at
        ? formatDate(profile.logs[0].created_at)
        : '-';

    setProfileBadges(user);
    renderProfileActions(user);

    const tabs = document.querySelectorAll('#user-profile-modal .tab-btn');
    tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.tab === 'posts'));
    renderProfileTab('posts', profile);
}

function renderProfileActions(targetUser) {
    const container = document.getElementById('profile-actions');
    if (!container) return;

    const actions = [];

    if (canPerformUserAction('ban', targetUser)) {
        actions.push({ label: 'Ban', className: 'btn btn-small', onClick: () => confirmBanUser(targetUser.id) });
    }
    if (canPerformUserAction('unban', targetUser)) {
        actions.push({ label: 'Unban', className: 'btn btn-small', onClick: () => confirmUnbanUser(targetUser.id) });
    }
    if (canPerformUserAction('mute', targetUser)) {
        actions.push({ label: 'Mute', className: 'btn btn-small', onClick: () => showMuteModal(targetUser.id) });
    }
    if (canPerformUserAction('unmute', targetUser)) {
        actions.push({ label: 'Unmute', className: 'btn btn-small', onClick: () => unmuteUserAction(targetUser.id) });
    }
    if (canPerformUserAction('reset-password', targetUser)) {
        actions.push({ label: 'Reset Password', className: 'btn btn-small', onClick: () => confirmResetPassword(targetUser.id) });
    }
    if (canPerformUserAction('delete', targetUser)) {
        actions.push({ label: 'Delete', className: 'btn btn-small btn-danger', onClick: () => confirmDeleteUser(targetUser.id) });
    }

    container.innerHTML = '';
    if (actions.length === 0) {
        container.innerHTML = '<span class="profile-email">No actions available</span>';
        return;
    }

    actions.forEach(action => {
        const btn = document.createElement('button');
        btn.className = action.className;
        btn.textContent = action.label;
        btn.addEventListener('click', action.onClick);
        container.appendChild(btn);
    });
}

function renderProfileTab(tabName, profile) {
    const container = document.getElementById('tab-content');
    if (!container) return;

    if (tabName === 'posts') {
        container.innerHTML = renderPostsTab(profile.posts || []);
        return;
    }

    if (tabName === 'comments') {
        container.innerHTML = renderCommentsTab(profile.comments || []);
        return;
    }

    container.innerHTML = renderLogsTab(profile.logs || [], profile.user?.username || '');
    container.querySelectorAll('.audit-link-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const username = btn.dataset.username || '';
            window.openAuditForUser(username);
        });
    });
}

function renderPostsTab(posts) {
    if (!posts.length) {
        return '<div class="profile-empty">No posts yet</div>';
    }

    return posts.map(post => {
        const status = (post.status || 'draft').toLowerCase();
        const statusClass = `profile-pill pill-${status}`;
        const categoryName = profileCategoryMap[post.category_id] || 'Unknown';
        const postUrl = `/posts/${post.id}`;
        return `
            <div class="profile-list-item">
                <div class="profile-item-left">
                    <a class="profile-item-link" href="${postUrl}" target="_blank" rel="noopener">${escapeHtml(post.title || '-')}</a>
                    <div class="profile-item-meta">${categoryName} • ${formatDate(post.created_at)}</div>
                </div>
                <span class="${statusClass}">${status}</span>
            </div>
        `;
    }).join('');
}

function renderCommentsTab(comments) {
    if (!comments.length) {
        return '<div class="profile-empty">No comments yet</div>';
    }

    return comments.map(comment => {
        const snippet = escapeHtml((comment.content || '').slice(0, 120)) || '-';
        const postUrl = `/posts/${comment.post_id || ''}#comments`;
        return `
            <div class="profile-list-item">
                <div class="profile-item-left">
                    <a class="profile-item-link" href="${postUrl}" target="_blank" rel="noopener">${snippet}</a>
                    <div class="profile-item-meta">Post #${comment.post_id || '-'} • ${formatDate(comment.created_at)}</div>
                </div>
            </div>
        `;
    }).join('');
}

function renderLogsTab(logs, username) {
    if (!logs.length) {
        return '<div class="profile-empty">No activity logs</div>';
    }

    return logs.map(log => {
        const action = escapeHtml(log.action || '-');
        const resource = escapeHtml(log.resource || '-');
        return `
            <div class="profile-list-item">
                <div class="profile-item-left">
                    <div class="profile-item-title">${action}</div>
                    <div class="profile-item-meta">${resource} • ${formatDate(log.created_at)}</div>
                </div>
                <button class="btn btn-small audit-link-btn" data-username="${escapeHtml(username)}">Open Audit</button>
            </div>
        `;
    }).join('');
}

window.openAuditForUser = (username) => {
    if (!username || typeof window.loadRoute !== 'function') {
        return;
    }

    window.loadRoute('audit');

    const tryApplyFilter = (attemptsLeft = 10) => {
        const input = document.getElementById('filter-user');
        const applyBtn = document.getElementById('apply-filters');
        if (input && applyBtn) {
            input.value = username;
            applyBtn.click();
            return;
        }
        if (attemptsLeft > 0) {
            setTimeout(() => tryApplyFilter(attemptsLeft - 1), 150);
        }
    };

    tryApplyFilter();
};

function refreshProfileIfOpen(userId) {
    const modal = document.getElementById('user-profile-modal');
    if (!modal || !modal.classList.contains('active')) return;
    if (!usersStore.profileData || usersStore.profileData.user?.id !== userId) return;

    apiGetUserProfile(userId)
        .then(response => {
            usersStore.profileData = response.data;
            renderProfileModal(response.data);
        })
        .catch(err => {
            console.error('[USERS] Profile refresh error:', err);
        });
}

function closeProfileIfDeleted(userId) {
    const modal = document.getElementById('user-profile-modal');
    if (!modal || !modal.classList.contains('active')) return;
    if (!usersStore.profileData || usersStore.profileData.user?.id !== userId) return;

    if (typeof ModalManager !== 'undefined') {
        ModalManager.hide('user-profile-modal');
    }
    usersStore.profileData = null;
}

function showMuteModal(userId) {
    window.currentMuteUserId = userId;
    if (typeof ModalManager !== 'undefined') {
        ModalManager.show('mute-modal');
    } else {
        console.error('ModalManager not available');
    }
}

function confirmBanUser(userId) {
    if (confirm('translated translated translated? translated translated translated.')) {
        apiBanUser(userId, 'Admin action')
            .then(() => {
                showNotification('translated translated', 'success');
                if (window.reloadUsersData) window.reloadUsersData();
                if (window.reloadStatsData) window.reloadStatsData();
                if (window.reloadRestrictionsData) window.reloadRestrictionsData();
                refreshProfileIfOpen(userId);
            })
            .catch(err => {
                console.error('Ban error:', err);
                showNotification(`translated translated translated: ${err.message}`, 'error');
            });
    }
}

function confirmUnbanUser(userId) {
    if (confirm('translated translated translated?')) {
        apiUnbanUser(userId, 'Admin action')
            .then(() => {
                showNotification('translated translated', 'success');
                if (window.reloadUsersData) window.reloadUsersData();
                if (window.reloadStatsData) window.reloadStatsData();
                if (window.reloadRestrictionsData) window.reloadRestrictionsData();
                refreshProfileIfOpen(userId);
            })
            .catch(err => {
                console.error('Unban error:', err);
                showNotification('translated translated translated translated', 'error');
            });
    }
}

function unbanUserAction(userId) {
    confirmUnbanUser(userId);
}

function unmuteUserAction(userId) {
    if (confirm('translated translated translated translated translated?')) {
        apiUnmuteUser(userId)
            .then(() => {
                showNotification('translated translated', 'success');
                window.loadRoute('users');
                refreshProfileIfOpen(userId);
            })
            .catch(err => {
                console.error('[USERS] Error unmuting:', err);
                showNotification('translated translated translated translated', 'error');
            });
    }
}

function confirmResetPassword(userId) {
    if (confirm('translated translated translated translated translated? translated translated translated translated email.')) {
        showNotification('translated translated translated translated translated translated email', 'info');
    }
}

function confirmDeleteUser(userId) {
    if (confirm('translated! translated translated translated translated. translated?')) {
        apiDeleteUser(userId)
            .then(() => {
                showNotification('translated translated', 'success');
                if (window.reloadUsersData) window.reloadUsersData();
                if (window.reloadStatsData) window.reloadStatsData();
                if (window.reloadRestrictionsData) window.reloadRestrictionsData();
                closeProfileIfDeleted(userId);
            })
            .catch(err => {
                console.error('Delete user error:', err);
                showNotification(`translated translated translated: ${err.message}`, 'error');
            });
    }
}

function getRoleName(roleId) {
    const roles = {
        0: 'Guest',
        1: 'User',
        2: 'Contributor',
        3: 'Editor',
        4: 'Moderator',
        5: 'Admin',
        6: 'API',
        7: 'Owner'
    };
    return roles[roleId] || 'Unknown';
}

function getRoleClass(roleId) {
    if (roleId >= 5) return 'admin';
    if (roleId >= 4) return 'mod';
    return 'user';
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUsersPage);
} else {
    initUsersPage();
}

