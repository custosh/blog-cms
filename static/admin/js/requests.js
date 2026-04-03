// Requests & Reports page

// Local state
if (typeof requestsStore === 'undefined') {
    var requestsStore = {
        requests: [],
        statistics: {
            total: "Failed",
            approved: "Failed",
            rejected: "Failed",
            pending: "Failed"
        },
        filters: {},
        currentRequestId: null
    };
}

// === REAL API CALLS ===
async function apiGetRequests(filters = {}) {
    try {
        const allowedTypes = ['ban', 'unban', 'report'];
        const params = new URLSearchParams({
            status: filters.status || 'pending'
        });

        if (filters.type && allowedTypes.includes(filters.type)) {
            params.set('type', filters.type);
        }

        if (filters.user_id) {
            params.set('user_id', filters.user_id);
        }
        
        const response = await fetch(`${window.api}/moderation/get-requests?${params}`, {
            credentials: 'include'
        });
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.requests || [] };
    } catch (error) {
        console.error('[REQUESTS] Error fetching requests:', error);
        return { success: true, data: [] };
    }
}

async function apiActionRequest(id, action, data = {}) {
    try {
        const response = await fetch(`${window.api}/moderation/request-action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ id, action, ...data })
        });
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        return { success: true, data: result };
    } catch (error) {
        console.error('[REQUESTS] Error taking action:', error);
        throw error;
    }
}

function loadStatistics() {
    // Quick stats - can be updated from API or kept as summary
    document.getElementById('total-reports').textContent = requestsStore.statistics.total || 'Failed';
    document.getElementById('approved-reports').textContent = requestsStore.statistics.approved || 'Failed';
    document.getElementById('rejected-reports').textContent = requestsStore.statistics.rejected || 'Failed';
    document.getElementById('pending-reports').textContent = requestsStore.statistics.pending || 'Failed';
}

function loadRequests() {
    apiGetRequests(requestsStore.filters)
        .then(response => {
            const normalized = response.data.map(normalizeRequest);
            requestsStore.requests = applyRequestFilters(normalized, requestsStore.filters);
            
            // Update statistics
            requestsStore.statistics.total = requestsStore.requests.length;
            requestsStore.statistics.pending = requestsStore.requests.filter(r => r.status === 'pending').length;
            requestsStore.statistics.approved = requestsStore.requests.filter(r => r.status === 'approved').length;
            requestsStore.statistics.rejected = requestsStore.requests.filter(r => r.status === 'rejected').length;
            
            loadStatistics();
            renderRequests();
        })
        .catch(err => {
            console.error('[REQUESTS] Error:', err);
            showNotification('translated translated translated', 'error');
            const container = document.querySelector('.requests-list') || document.querySelector('tbody');
            if (container) {
                showLoadingError(container, 6, 'Failed to load requests');
            }
        });
}

function applyFilters() {
    const sourceValue = document.getElementById('filter-source')?.value || '';
    const typeValue = mapRequestType(document.getElementById('filter-type')?.value || '');
    const statusValue = document.getElementById('filter-status')?.value || 'pending';

    requestsStore.filters = {
        source: sourceValue,
        type: typeValue,
        status: statusValue
    };
    loadRequests();
}

function mapRequestType(value) {
    if (!value) return '';
    const allowed = ['ban', 'unban', 'report'];
    if (allowed.includes(value)) return value;
    return 'report';
}

function applyRequestFilters(requests, filters) {
    let filtered = requests;

    if (filters.source) {
        filtered = filtered.filter(req => req.source === filters.source);
    }

    return filtered;
}

function normalizeRequest(request) {
    const type = request.type || 'report';
    const title = request.title || `${type.toUpperCase()} request`;
    const source = request.source || 'user';
    const priority = request.priority || 'medium';
    const reportedBy = request.reported_by || request.requested_by || 'Unknown';
    const reportedUser = request.reported_user || request.user_id || 'Unknown';
    const createdAt = request.created_at || request.requested_at || null;
    const reason = request.reason || '';

    return {
        ...request,
        title,
        source,
        priority,
        reported_by: reportedBy,
        reported_user: reportedUser,
        created_at: createdAt,
        reason,
        content: request.content || reason
    };
}

function renderRequests() {
    const container = document.getElementById('requestList');
    if (!container) return;

    if (!requestsStore.requests.length) {
        container.innerHTML = '<div class="empty-state">No requests found</div>';
        return;
    }

    container.innerHTML = requestsStore.requests.map(request => `
        <div class="request-card-minimal" data-id="${request.id}">
            <div class="request-card__title">${escapeHtml(request.title)}</div>
            <div class="request-card__meta">
                <span class="meta-badge priority-${escapeHtml(request.priority)}">${escapeHtml(request.priority)}</span>
                <span class="meta-badge">${escapeHtml(request.type || '')}</span>
                <span class="meta-muted">#${request.id}</span>
            </div>
            <div class="request-card__desc">${escapeHtml(request.reason || 'No details')}</div>
        </div>
    `).join('');

    container.querySelectorAll('.request-card-minimal').forEach(card => {
        card.addEventListener('click', () => {
            const id = parseInt(card.dataset.id);
            openRequestSidebar(id);
        });
    });
}

// === INITIALIZATION ===
function initRequestsPage() {
    loadStatistics();
    loadRequests();

    // Filters
    const filterSource = document.getElementById('filter-source');
    if (filterSource) filterSource.addEventListener('change', applyFilters);

    const filterType = document.getElementById('filter-type');
    if (filterType) filterType.addEventListener('change', applyFilters);

    const filterStatus = document.getElementById('filter-status');
    if (filterStatus) filterStatus.addEventListener('change', applyFilters);

    const searchInput = document.getElementById('search-reports');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(() => {
            requestsStore.filters.search = searchInput.value;
            loadRequests();
        }, 500));
    }
}

// Run on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRequestsPage);
} else {
    initRequestsPage();
}

// === SIDEBAR FUNCTIONS ===

function openRequestSidebar(id) {
    const request = requestsStore.requests.find(r => r.id == id);
    if (!request) return;

    requestsStore.currentRequestId = id;

    // Check if sidebar already exists in body (from previous clone)
    let sidebar = document.body.querySelector('.request-sidebar');
    
    // If not in body, find original and clone it
    if (!sidebar) {
        const originalSidebar = document.getElementById('requestSidebar');
        if (originalSidebar) {
            sidebar = originalSidebar.cloneNode(true);
            document.body.appendChild(sidebar);
            
            // Bind close button
            const closeBtn = sidebar.querySelector('.sidebar-close');
            if (closeBtn) {
                closeBtn.onclick = closeRequestSidebar;
            }
        }
    }
    
    if (!sidebar) return;
    sidebar.classList.add('active');

    // Build sidebar content
    const sidebarBody = sidebar.querySelector('#sidebarBody');
    const sidebarFooter = sidebar.querySelector('#sidebarFooter');

    if (sidebarBody) {
        sidebarBody.innerHTML = `
            <div class="sidebar-section">
                <div class="sidebar-section-title">Basic Information</div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Request ID</div>
                    <div class="sidebar-info-value">#${request.id}</div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Title</div>
                    <div class="sidebar-info-value">${escapeHtml(request.title || 'Untitled')}</div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Source</div>
                    <div class="sidebar-info-value">
                            <span class="meta-badge ${request.source === 'admin' ? 'priority-high' : 'priority-medium'}">${request.source === 'admin' ? 'Admin Request' : 'User Report'}</span>
                    </div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Type</div>
                    <div class="sidebar-info-value">${escapeHtml(request.type || 'N/A')}</div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Priority</div>
                    <div class="sidebar-info-value">
                            <span class="meta-badge priority-${request.priority}">${escapeHtml(request.priority)}</span>
                    </div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Status</div>
                    <div class="sidebar-info-value">
                            <span class="meta-badge priority-medium">${escapeHtml(request.status || '')}</span>
                    </div>
                </div>
            </div>

            <div class="sidebar-section">
                <div class="sidebar-section-title">${request.source === 'admin' ? 'Created By' : 'Reporter & Target'}</div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">${request.source === 'admin' ? 'Admin' : 'Reported by'}</div>
                    <div class="sidebar-info-value">${escapeHtml(request.reported_by || 'Unknown')}${request.created_by_role ? ` (${escapeHtml(request.created_by_role)})` : ''}</div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Target</div>
                    <div class="sidebar-info-value">${escapeHtml(request.reported_user || 'Unknown')}</div>
                </div>
                <div class="sidebar-info-row">
                    <div class="sidebar-info-label">Created</div>
                    <div class="sidebar-info-value">${escapeHtml(request.created_at || 'Unknown')}</div>
                </div>
            </div>

            <div class="sidebar-section">
                <div class="sidebar-section-title">Reason</div>
                <div class="sidebar-content-preview">
                    ${escapeHtml(request.reason || '')}
                </div>
            </div>

            <div class="sidebar-section">
                <div class="sidebar-section-title">Content Preview</div>
                <div class="sidebar-content-preview">
                    <blockquote>${escapeHtml(request.content || '')}</blockquote>
                </div>
            </div>

            ${request.evidence ? `
                <div class="sidebar-section">
                    <div class="sidebar-section-title">Evidence</div>
                    <div class="sidebar-content-preview">
                        ${request.evidence}
                    </div>
                </div>
            ` : ''}

            ${request.post || request.comment_link || request.user_link || request.post_link ? `
                <div class="sidebar-section">
                    <div class="sidebar-section-title">Related Links</div>
                    ${request.post ? `
                        <div class="sidebar-info-row">
                            <div class="sidebar-info-label">Post</div>
                            <div class="sidebar-info-value">
                                <a href="${request.post_link || '#'}" class="sidebar-link" target="_blank">${request.post}</a>
                            </div>
                        </div>
                    ` : ''}
                    ${request.comment_link ? `
                        <div class="sidebar-info-row">
                            <div class="sidebar-info-label">Comment</div>
                            <div class="sidebar-info-value">
                                <a href="${request.comment_link}" class="sidebar-link" target="_blank">View Comment</a>
                            </div>
                        </div>
                    ` : ''}
                    ${request.user_link ? `
                        <div class="sidebar-info-row">
                            <div class="sidebar-info-label">User Profile</div>
                            <div class="sidebar-info-value">
                                <a href="${request.user_link}" class="sidebar-link" target="_blank">View Profile</a>
                            </div>
                        </div>
                    ` : ''}
                </div>
            ` : ''}
        `;
    }

    // Show footer and check permissions
    if (sidebarFooter) {
        sidebarFooter.style.display = 'flex';
        
        // Check user permissions (assuming role >= 4 can approve/reject)
        const currentUserRole = window.currentUser?.role || 2; // Default: Editor (role 2)
        const canApprove = currentUserRole >= 4; // Moderator or higher

        const approveBtn = sidebarFooter.querySelector('.btn-approve');
        const rejectBtn = sidebarFooter.querySelector('.btn-reject');

        if (approveBtn) approveBtn.disabled = !canApprove;
        if (rejectBtn) rejectBtn.disabled = !canApprove;
    }
}

function closeRequestSidebar() {
    // Find sidebar in body or anywhere
    const sidebar = document.body.querySelector('.request-sidebar') || document.querySelector('.request-sidebar');
    if (sidebar) {
        sidebar.classList.remove('active');
    }

    const sidebarBody = sidebar ? sidebar.querySelector('#sidebarBody') : null;
    if (sidebarBody) {
        sidebarBody.innerHTML = '<div class="sidebar-empty">Select a request to view details</div>';
    }

    const sidebarFooter = sidebar ? sidebar.querySelector('#sidebarFooter') : null;
    if (sidebarFooter) {
        sidebarFooter.style.display = 'none';
    }

    currentRequestId = null;
}

function approveCurrentRequest() {
    if (!requestsStore.currentRequestId) return;

    if (confirm('translated translated translated?')) {
        const request = requestsStore.requests.find(r => r.id === requestsStore.currentRequestId);
        if (request) {
            apiActionRequest(request.id, 'approve')
                .then(() => {
                    request.status = 'approved';
                    requestsStore.statistics.pending--;
                    requestsStore.statistics.approved++;
                    loadStatistics();
                    showNotification(`translated #${requestsStore.currentRequestId} translated!`, 'success');
                    closeRequestSidebar();
                })
                .catch(err => {
                    console.error('[REQUESTS] Error approving:', err);
                    showNotification('translated translated translated translated', 'error');
                });
        }
    }
}

function rejectCurrentRequest() {
    if (!requestsStore.currentRequestId) return;

    if (confirm('translated translated translated?')) {
        const request = requestsStore.requests.find(r => r.id === requestsStore.currentRequestId);
        if (request) {
            apiActionRequest(request.id, 'reject', { reason: 'Rejected by moderator' })
                .then(() => {
                    request.status = 'rejected';
                    requestsStore.statistics.pending--;
                    requestsStore.statistics.rejected++;
                    loadStatistics();
                    showNotification(`translated #${requestsStore.currentRequestId} translated!`, 'success');
                    closeRequestSidebar();
                })
                .catch(err => {
                    console.error('[REQUESTS] Error rejecting:', err);
                    showNotification('translated translated translated translated', 'error');
                });
        }
    }
}

// Utility function
function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
    };
}

// === CREATE ADMIN REQUEST FUNCTIONS ===

function openCreateRequestModal() {
    const modal = document.getElementById('createRequestModal');
    if (modal) {
        modal.style.display = 'flex';
        // Reset form
        document.getElementById('createRequestForm').reset();
    }
}

function closeCreateRequestModal() {
    const modal = document.getElementById('createRequestModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function submitAdminRequest() {
    const form = document.getElementById('createRequestForm');
    
    // Validate form
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    // Get form values
    const type = document.getElementById('requestType').value;
    const priority = document.getElementById('requestPriority').value;
    const title = document.getElementById('requestTitle').value;
    const target = document.getElementById('requestTarget').value;
    const reason = document.getElementById('requestReason').value;
    const evidence = document.getElementById('requestEvidence').value;

    // Create new request object
    const newRequest = {
        id: (requestsStore.requests[0]?.id || 0) + 1,
        title: title,
        type: type,
        source: 'admin',
        priority: priority,
        status: 'pending',
        reported_by: window.currentUser?.username || 'CurrentAdmin',
        created_by_role: window.currentUser?.role_name || 'Admin',
        reported_user: target || 'N/A',
        created_at: 'Just now',
        reason: reason,
        content: reason,
        evidence: evidence || null
    };

    // Add to requestsStore
    requestsStore.requests.unshift(newRequest); // Add to beginning

    // Update statistics
    requestsStore.statistics.pending++;
    requestsStore.statistics.total++;
    loadStatistics();

    // Close modal
    closeCreateRequestModal();

    // Show success message
    alert(`Admin request created successfully! Request #${newRequest.id}`);

    // Reload requests list (in future, this would re-render the list)
    console.log('New admin request created:', newRequest);
}

// Make sidebar functions globally accessible for onclick handlers in HTML
window.openRequestSidebar = openRequestSidebar;
window.closeRequestSidebar = closeRequestSidebar;
window.approveCurrentRequest = approveCurrentRequest;
window.rejectCurrentRequest = rejectCurrentRequest;
window.openCreateRequestModal = openCreateRequestModal;
window.closeCreateRequestModal = closeCreateRequestModal;
window.submitAdminRequest = submitAdminRequest;

