// Admins management page
// Utilities are loaded from utils.js

// In-memory storage for current data
if (typeof adminsStore === 'undefined') {
    var adminsStore = {
        admins: [],
        nextId: 100,
        editingAdminId: null,
        editingRoleId: null
    };
}

// Initialize function
function initAdminsPage() {
    // Initialize modals
    if (typeof ModalManager !== 'undefined') {
        ModalManager.initAll();
    }
    
    loadAdmins();
    updateStatsCards();

    // Create Admin button
    const createBtn = document.getElementById('create-admin-btn');
    if (createBtn) {
        createBtn.addEventListener('click', () => openAdminModal());
    }

    // Save Admin button
    const saveBtn = document.getElementById('save-admin-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveAdmin);
    }

    // Save Permissions button
    const savePermissionsBtn = document.getElementById('save-permissions-btn');
    if (savePermissionsBtn) {
        savePermissionsBtn.addEventListener('click', saveRolePermissions);
    }

    // Create Custom Role button
    const createRoleBtn = document.getElementById('create-role-btn');
    if (createRoleBtn) {
        createRoleBtn.addEventListener('click', () => {
            console.log('[ADMINS] Create Custom Role clicked');
            openPermissionsModal(null, null);
        });
    } else {
        console.warn('[ADMINS] Create role button not found');
    }

    // Role card Edit buttons
    document.querySelectorAll('.role-card .btn-small').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const role = e.target.dataset.role;
            if (role) {
                openPermissionsModal(null, role);
            }
        });
    });

    // Context menu
    document.addEventListener('click', hideContextMenu);

    // Search functionality
    const searchInput = document.getElementById('admin-search');
    if (searchInput) {
        searchInput.addEventListener('input', filterAdmins);
    }

    // Role filter
    const roleFilter = document.getElementById('filter-admin-role');
    if (roleFilter) {
        roleFilter.addEventListener('change', filterAdmins);
    }

    // Status filter
    const statusFilter = document.getElementById('filter-admin-status');
    if (statusFilter) {
        statusFilter.addEventListener('change', filterAdmins);
    }
}

// Run on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdminsPage);
} else {
    initAdminsPage();
}

// === REAL API CALLS ===
async function apiGetAdmins() {
    try {
        const response = await fetch(`${window.api}/admin/admins/list`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || [] };
    } catch (error) {
        console.error('[ADMINS] Error fetching admins:', error);
        // Return cached data or empty array
        return { success: true, data: adminsStore.admins };
    }
}

async function apiCreateAdmin(data) {
    try {
        const response = await fetch(`${window.api}/admin/admins/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        return { success: true, data: result.data };
    } catch (error) {
        console.error('[ADMINS] Error creating admin:', error);
        throw error;
    }
}

async function apiUpdateAdmin(id, data) {
    try {
        const response = await fetch(`${window.api}/admin/admins/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        return { success: true, data: result.data };
    } catch (error) {
        console.error('[ADMINS] Error updating admin:', error);
        throw error;
    }
}

async function apiDeleteAdmin(id) {
    try {
        const response = await fetch(`${window.api}/admin/admins/${id}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return { success: true };
    } catch (error) {
        console.error('[ADMINS] Error deleting admin:', error);
        throw error;
    }
}

function loadAdmins() {
    apiGetAdmins().then(response => {
        if (response.success) {
            adminsStore.admins = response.data;
            if (response.data.length === 0) {
                showEmptyState('admins-tbody', 9);
            } else {
                renderAdminsTable(response.data);
            }
            updateStatsCards();
        }
    }).catch(err => {
        console.error('[ADMINS] Error loading admins:', err);
        showNotification('translated translated translated', 'error');
        showLoadingError('admins-tbody', 9, 'Failed to load admins');
    });
}

function renderAdminsTable(admins) {
    const tbody = document.getElementById('admins-tbody');
    if (!tbody) return;

    tbody.innerHTML = admins.map(admin => `
        <tr>
            <td><input type="checkbox"></td>
            <td>
                <div class="user-cell">
                    <div class="user-avatar">${admin.username[0].toUpperCase()}</div>
                    <strong>${escapeHtml(admin.username)}</strong>
                </div>
            </td>
            <td>${escapeHtml(admin.email)}</td>
            <td><span class="badge role-${getRoleSlug(admin.role)}">${getRoleName(admin.role)}</span></td>
            <td><span class="badge status-${admin.status}">${admin.status}</span></td>
            <td>${admin.last_login}</td>
            <td><span class="twofa-${admin.twofa_enabled ? 'enabled' : 'disabled'}">${admin.twofa_enabled ? '✅ Enabled' : '❌ Disabled'}</span></td>
            <td>
                <button class="btn btn-icon action-menu-btn" data-admin-id="${admin.id}" title="More options">⋮</button>
            </td>
        </tr>
    `).join('');

    // Attach context menu to action buttons
    tbody.querySelectorAll('.action-menu-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const adminId = parseInt(btn.dataset.adminId);
            showContextMenu(btn, adminId);
        });
    });
}

function updateStatsCards() {
    const admins = adminsStore.admins;
    const totalAdmins = admins.length || 0;
    const activeAdmins = admins.filter(a => a.status === 'active').length;
    const superAdmins = admins.filter(a => a.role_id === 99 || a.role === 99).length;
    const twoFaEnabled = admins.filter(a => a.twofa_enabled).length;
    const twoFaPercentage = totalAdmins > 0 ? Math.round((twoFaEnabled / totalAdmins) * 100) : 0;

    const totalEl = document.getElementById('total-admins');
    const activeEl = document.getElementById('active-admins');
    const superEl = document.getElementById('super-admins');
    const twoFaEl = document.getElementById('twofa-admins');
    const twoFaPercentEl = document.querySelector('.stat-sub');

    if (totalEl) totalEl.textContent = formatNumber(totalAdmins);
    if (activeEl) activeEl.textContent = formatNumber(activeAdmins);
    if (superEl) superEl.textContent = formatNumber(superAdmins);
    if (twoFaEl) twoFaEl.textContent = formatNumber(twoFaEnabled);
    if (twoFaPercentEl) twoFaPercentEl.textContent = twoFaPercentage + '%';
}

function filterAdmins() {
    const searchValue = (document.getElementById('admin-search')?.value || '').toLowerCase();
    const roleValue = document.getElementById('filter-admin-role')?.value || '';
    const statusValue = document.getElementById('filter-admin-status')?.value || '';

    const filtered = adminsStore.admins.filter(admin => {
        const matchesSearch = admin.username.toLowerCase().includes(searchValue) || 
                            admin.email.toLowerCase().includes(searchValue);
        const matchesRole = !roleValue || admin.role === parseInt(roleValue);
        const matchesStatus = !statusValue || admin.status === statusValue;
        
        return matchesSearch && matchesRole && matchesStatus;
    });

    renderAdminsTable(filtered);
}

function getRoleName(roleLevel) {
    const roles = {
        0: 'Guest',
        1: 'User',
        2: 'Content Manager',
        3: 'Editor',
        4: 'Moderator',
        5: 'Administrator',
        98: 'API User',
        99: 'Super Admin'
    };
    return roles[roleLevel] || 'Unknown';
}

function getRoleSlug(roleLevel) {
    const slugs = {
        0: 'guest',
        1: 'user',
        2: 'content',
        3: 'editor',
        4: 'mod',
        5: 'admin',
        98: 'api',
        99: 'superadmin'
    };
    return slugs[roleLevel] || 'unknown';
}

function openAdminModal(adminId = null) {
    const modal = document.getElementById('admin-modal');
    if (!modal) {
        console.error('[ADMINS] Modal element not found: admin-modal');
        showNotification('translated: translated translated translated translated', 'error');
        return;
    }
    
    const title = document.getElementById('admin-modal-title');
    const saveBtn = document.getElementById('save-admin-btn');
    
    // Reset form
    adminsStore.editingAdminId = null;
    title.textContent = 'Grant Admin Access';
    saveBtn.textContent = 'Grant Access';
    
    document.getElementById('admin-user-select').value = '';
    document.getElementById('admin-role').value = '';
    
    // Load users and roles
    loadUsersForSelect();
    loadRolesForSelect();
    
    ModalManager.show('admin-modal');
}

// Load users for select dropdown
async function loadUsersForSelect() {
    try {
        const response = await fetch(`${window.api}/admin/users/non-admin`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        const users = result.data || [];
        
        const select = document.getElementById('admin-user-select');
        // Clear all except first option
        while (select.options.length > 1) {
            select.remove(1);
        }
        
        // Add users
        users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = `${user.username} (${user.email}) - ${user.status}`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('[ADMINS] Error loading users:', error);
        showNotification('translated translated translated translated', 'error');
    }
}

// Load roles for select dropdown
async function loadRolesForSelect() {
    try {
        const response = await fetch(`${window.api}/admin/roles/list`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        const roles = result.data || [];
        
        const select = document.getElementById('admin-role');
        // Clear all except first option
        while (select.options.length > 1) {
            select.remove(1);
        }
        
        // Add roles
        roles.forEach(role => {
            const option = document.createElement('option');
            option.value = role.id;
            option.textContent = role.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('[ADMINS] Error loading roles:', error);
        showNotification('translated translated translated translated', 'error');
    }
}

function saveAdmin() {
    const userId = document.getElementById('admin-user-select').value.trim();
    const roleId = document.getElementById('admin-role').value.trim();
    
    // Validation
    if (!userId || !roleId) {
        showNotification('translated translated, translated translated translated translated', 'error');
        return;
    }
    
    // Assign role to user
    fetch(`${window.api}/admin/users/assign-role`, {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            user_id: parseInt(userId),
            role_id: parseInt(roleId)
        })
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(err => {
                throw new Error(err.detail || 'Error assigning role');
            });
        }
        return response.json();
    })
    .then(data => {
        showNotification('translated translated translated translated', 'success');
        if (typeof ModalManager !== 'undefined') {
            ModalManager.hide('admin-modal');
        }
        loadAdmins();
    })
    .catch(err => {
        console.error('[ADMINS] Error assigning role:', err);
        showNotification(`translated: ${err.message}`, 'error');
    });
}


function showContextMenu(anchorEl, adminId) {
    const menu = document.getElementById('admin-context-menu');
    if (!menu) return;

    const rect = anchorEl.getBoundingClientRect();
    const container = document.querySelector('.admins-page') || document.body;
    const containerRect = container.getBoundingClientRect();
    const left = rect.left - containerRect.left + container.scrollLeft;
    const top = rect.bottom - containerRect.top + container.scrollTop + 6;

    menu.style.display = 'block';
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.dataset.adminId = adminId;

    if (!menu.hasAttribute('tabindex')) menu.setAttribute('tabindex', '-1');
    menu.focus();

    // Remove old handlers
    menu.querySelectorAll('.context-menu-item').forEach(item => {
        item.onclick = null;
    });

    // Add click handlers for menu items
    menu.querySelectorAll('.context-menu-item').forEach(item => {
        item.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            handleContextAction(item.dataset.action, adminId);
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

function hideContextMenu() {
    const menu = document.getElementById('admin-context-menu');
    if (menu) menu.style.display = 'none';
}

function handleContextAction(action, adminId) {
    hideContextMenu();
    
    switch (action) {
        case 'view':
            showAdminDetailsModal(adminId);
            break;
        case 'edit-permissions':
            openPermissionsModal(adminId);
            break;
        case 'change-role':
            openAdminModal(adminId);
            break;
        case '2fa-status':
            toggle2FAStatus(adminId);
            break;
        case 'last-login':
            showLastLoginInfo(adminId);
            break;
        case 'deactivate':
            deactivateAdmin(adminId);
            break;
        case 'remove':
            removeAdminAccess(adminId);
            break;
        default:
            console.log('Unknown action:', action);
    }
}

function showAdminDetailsModal(adminId) {
    const admin = adminsStore.admins.find(a => a.id === adminId);
    
    if (!admin) {
        showNotification('translated translated translated', 'error');
        return;
    }
    
    document.getElementById('detail-username').textContent = admin.username || '-';
    document.getElementById('detail-email').textContent = admin.email || '-';
    document.getElementById('detail-role').textContent = getRoleName(admin.role);
    document.getElementById('detail-status').textContent = admin.status || '-';
    document.getElementById('detail-created').textContent = admin.created || '-';
    document.getElementById('detail-last-login').textContent = admin.last_login || '-';
    document.getElementById('detail-2fa').textContent = admin.twofa_enabled ? '✅ Enabled' : '❌ Disabled';
    
    if (typeof ModalManager !== 'undefined') {
        ModalManager.show('admin-details-modal');
    }
}

function toggle2FAStatus(adminId) {
    const admin = adminsStore.admins.find(a => a.id === adminId);
    if (!admin) return;
    
    const newStatus = !admin.twofa_enabled;
    
    apiUpdateAdmin(adminId, { twofa_enabled: newStatus })
        .then(() => {
            admin.twofa_enabled = newStatus;
            const statusText = newStatus ? 'translated' : 'translated';
            showNotification(`2FA translated translated translated: ${statusText}`, 'success');
            loadAdmins();
        })
        .catch(err => {
            console.error('[ADMINS] Error toggling 2FA:', err);
            showNotification('translated translated translated 2FA translated', 'error');
        });
}

function showLastLoginInfo(adminId) {
    const admin = adminsStore.admins.find(a => a.id === adminId);
    if (admin) {
        showNotification(`translated translated: ${admin.last_login || '-'}`, 'info');
    }
}

function deactivateAdmin(adminId) {
    if (confirm('translated translated translated?')) {
        apiUpdateAdmin(adminId, { status: 'inactive' })
            .then(() => {
                showNotification('translated translated', 'success');
                loadAdmins();
            })
            .catch(err => {
                console.error('[ADMINS] Error deactivating:', err);
                showNotification('translated translated translated translated', 'error');
            });
    }
}

function removeAdminAccess(adminId) {
    if (confirm('translated! translated translated translated translated. translated?')) {
        apiDeleteAdmin(adminId)
            .then(() => {
                showNotification('translated translated translated', 'success');
                loadAdmins();
            })
            .catch(err => {
                console.error('[ADMINS] Error removing:', err);
                showNotification('translated translated translated translated', 'error');
            });
    }
}

function openPermissionsModal(adminId, roleLevel = null) {
    adminsStore.editingRoleId = roleLevel;
    
    let roleName = '';
    if (adminId) {
        // Admin-specific permissions
        const admin = adminsStore.admins.find(a => a.id === adminId);
        if (admin) {
            roleName = getRoleName(admin.role);
            setupPermissionsModal(roleName, admin.role);
        }
    } else if (roleLevel) {
        // Role-specific permissions
        roleName = getRoleName(parseInt(roleLevel));
        setupPermissionsModal(roleName, parseInt(roleLevel));
    } else {
        // Create new custom role
        roleName = 'Custom Role';
        setupPermissionsModal(roleName, null);
    }
}

function setupPermissionsModal(roleName, roleId) {
    document.getElementById('permissions-role-name').textContent = roleName;
    
    // Set up default permissions based on role
    const rolePermissions = roleId !== null ? getRolePermissions(roleId) : [];
    
    const checkboxes = document.querySelectorAll('#permissions-modal input[name="perm"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = rolePermissions.includes(checkbox.value);
    });
    
    ModalManager.show('permissions-modal');
}

function getRolePermissions(roleId) {
    // Map of role to permissions
    const permissions = {
        2: ['posts.view', 'posts.create'],
        3: ['posts.view', 'posts.create', 'posts.edit', 'comments.manage', 'categories.manage'],
        4: ['posts.view', 'users.ban', 'users.mute', 'audit.view'],
        5: ['posts.view', 'posts.create', 'posts.edit', 'posts.delete', 'users.view', 'users.ban', 'users.mute', 'audit.view'],
        6: ['posts.create', 'posts.edit', 'posts.delete', 'users.ban'],
        7: ['posts.view', 'posts.create', 'posts.edit', 'posts.delete', 'users.view', 'users.ban', 'users.mute', 'audit.view', 'settings.edit']
    };
    return permissions[roleId] || [];
}

function saveRolePermissions() {
    const selectedPerms = [];
    document.querySelectorAll('#permissions-modal input[name="perm"]:checked').forEach(checkbox => {
        selectedPerms.push(checkbox.value);
    });
    
    // In a real app, this would save to backend
    // For now, we just show a notification
    showNotification(`translated translated: ${selectedPerms.length} translated translated`, 'success');
    ModalManager.hide('permissions-modal');
}

// Make functions globally accessible for onclick handlers in HTML
window.showContextMenu = showContextMenu;
window.openAdminModal = openAdminModal;
window.openPermissionsModal = openPermissionsModal;

