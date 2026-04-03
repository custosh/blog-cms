// Audit Logs Panel
// Utilities are loaded from utils.js

// Local state
if (typeof auditStore === 'undefined') {
    var auditStore = {
        logs: [],
        currentPage: 1,
        pageSize: 20,
        totalPages: 1,
        filters: {}
    };
}

// === REAL API CALLS ===
async function apiGetAuditLogs(filters = {}, page = 1) {
    try {
        const params = new URLSearchParams({
            ...filters,
            limit: auditStore.pageSize,
            offset: (page - 1) * auditStore.pageSize
        });
        
        const response = await fetch(`${window.api}/admin/audit-logs?${params}`, {
            credentials: 'include'
        });
        
        if (!response.ok) {
            // Fallback if endpoint doesn't exist
            if (response.status === 404) {
                return { success: true, data: [], total: 0 };
            }
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        return { success: true, data: data.data || [], total: data.total || 0 };
    } catch (error) {
        console.error('[AUDIT] Error fetching logs:', error);
        return { success: true, data: [], total: 0 };
    }
}

// === INITIALIZATION ===
function initAuditPage() {
    // Initialize modals
    if (typeof ModalManager !== 'undefined') {
        ModalManager.initAll();
    }
    
    loadSecurityEvents();
    loadAuditLog();

    const applyBtn = document.getElementById('apply-filters');
    if (applyBtn) applyBtn.addEventListener('click', applyFilters);

    const clearBtn = document.getElementById('clear-filters');
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);

    const exportCsvBtn = document.getElementById('export-csv');
    if (exportCsvBtn) exportCsvBtn.addEventListener('click', () => exportLogs('csv'));

    const exportJsonBtn = document.getElementById('export-json');
    if (exportJsonBtn) exportJsonBtn.addEventListener('click', () => exportLogs('json'));

    const exportPdfBtn = document.getElementById('export-pdf');
    if (exportPdfBtn) exportPdfBtn.addEventListener('click', () => exportLogs('pdf'));

    const pageSizeSelect = document.getElementById('page-size');
    if (pageSizeSelect) {
        pageSizeSelect.addEventListener('change', () => {
            auditStore.pageSize = parseInt(pageSizeSelect.value, 10);
            auditStore.currentPage = 1;
            loadAuditLog();
        });
    }

    // Pagination
    const firstBtn = document.getElementById('first-page');
    if (firstBtn) firstBtn.addEventListener('click', () => goToPage(1));

    const prevBtn = document.getElementById('prev-page');
    if (prevBtn) prevBtn.addEventListener('click', () => goToPage(auditStore.currentPage - 1));

    const nextBtn = document.getElementById('next-page');
    if (nextBtn) nextBtn.addEventListener('click', () => goToPage(auditStore.currentPage + 1));

    const lastBtn = document.getElementById('last-page');
    if (lastBtn) lastBtn.addEventListener('click', () => goToPage(auditStore.totalPages));

    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal && typeof ModalManager !== 'undefined') {
                ModalManager.hide(modal.id);
            }
        });
    });

    const closeDetailsBtn = document.getElementById('close-log-details');
    if (closeDetailsBtn) {
        closeDetailsBtn.addEventListener('click', () => {
            if (typeof ModalManager !== 'undefined') {
                ModalManager.hide('log-details-modal');
            }
        });
    }

    // Close modal on backdrop click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal && typeof ModalManager !== 'undefined') {
                ModalManager.hide(modal.id);
            }
        });
    });
}

// Run on DOM ready or immediately if already loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuditPage);
} else {
    initAuditPage();
}

// === LOAD FUNCTIONS ===
function loadSecurityEvents() {
    document.getElementById('failed-logins').textContent = '-';
    document.getElementById('permission-denials').textContent = '-';
    document.getElementById('suspicious-events').textContent = '-';
    document.getElementById('total-events').textContent = '-';
}

function loadAuditLog() {
    apiGetAuditLogs(auditStore.filters, auditStore.currentPage)
        .then(response => {
            auditStore.logs = response.data;
            auditStore.totalPages = Math.max(1, Math.ceil((response.total || 0) / auditStore.pageSize));
            if (response.data.length === 0) {
                showEmptyState('audit-tbody', 7);
            } else {
                renderAuditTable();
            }

            updateSummary(response.data);
        })
        .catch(err => {
            console.error('[AUDIT] Error:', err);
            showNotification('translated translated translated', 'error');
            showLoadingError('audit-tbody', 7, 'Failed to load audit logs');
        });
}

function renderAuditTable() {
    const tbody = document.getElementById('audit-tbody');
    if (!tbody) return;

    tbody.innerHTML = auditStore.logs.map(log => `
        <tr>
            <td>${log.timestamp || '-'}</td>
            <td>${escapeHtml(log.user || 'Unknown')}</td>
            <td><span class="badge action-${log.action || ''}">${log.action || '-'}</span></td>
            <td>${escapeHtml(log.resource || '-')}</td>
            <td>${escapeHtml((log.details || '').substring(0, 30))}</td>
            <td>${log.ip_address || '-'}</td>
            <td><span class="badge status-${log.status || ''}">${log.status || '-'}</span></td>
            <td>
                <button class="btn-small btn-secondary" onclick="window.viewLogDetails(${log.id})">
                    View
                </button>
            </td>
        </tr>
    `).join('');

    updatePageInfo();
}

function applyFilters() {
    auditStore.filters = {
        user: document.getElementById('filter-user')?.value || '',
        action: document.getElementById('filter-action')?.value || '',
        resource: document.getElementById('filter-resource')?.value || '',
        ip: document.getElementById('filter-ip')?.value || '',
        date_from: document.getElementById('filter-date-from')?.value || '',
        date_to: document.getElementById('filter-date-to')?.value || ''
    };
    auditStore.currentPage = 1;
    loadAuditLog();
    showNotification('translated translated', 'success');
}

function resetFilters() {
    document.getElementById('filter-user').value = '';
    document.getElementById('filter-action').value = '';
    document.getElementById('filter-resource').value = '';
    document.getElementById('filter-ip').value = '';
    document.getElementById('filter-date-from').value = '';
    document.getElementById('filter-date-to').value = '';
    auditStore.filters = {};
    auditStore.currentPage = 1;
    loadAuditLog();
    showNotification('translated translated', 'success');
}

function goToPage(page) {
    if (page < 1 || page > auditStore.totalPages) return;
    auditStore.currentPage = page;
    loadAuditLog();
}

function updatePageInfo() {
    const pageInfo = document.getElementById('page-info');
    if (pageInfo) {
        pageInfo.textContent = `Page ${auditStore.currentPage} of ${auditStore.totalPages}`;
    }
}

function updateSummary(logs) {
    const failedLogins = logs.filter(log => (log.action || '').includes('auth_login') && log.status === 'error').length;
    const permissionDenials = logs.filter(log => (log.action || '').includes('permission')).length;
    const suspiciousEvents = logs.filter(log => log.status === 'error').length;

    const totalEventsEl = document.getElementById('total-events');
    const failedLoginsEl = document.getElementById('failed-logins');
    const permissionDenialsEl = document.getElementById('permission-denials');
    const suspiciousEventsEl = document.getElementById('suspicious-events');

    if (totalEventsEl) totalEventsEl.textContent = logs.length.toString();
    if (failedLoginsEl) failedLoginsEl.textContent = failedLogins.toString();
    if (permissionDenialsEl) permissionDenialsEl.textContent = permissionDenials.toString();
    if (suspiciousEventsEl) suspiciousEventsEl.textContent = suspiciousEvents.toString();
}

function exportLogs(format) {
    const data = auditStore.logs;
    if (data.length === 0) {
        showNotification('translated translated translated translated translated', 'warning');
        return;
    }

    if (format === 'csv') {
        exportToCSV(data);
    } else if (format === 'json') {
        exportToJSON(data);
    } else if (format === 'pdf') {
        showNotification('PDF translated translated translated', 'info');
    }
}

function exportToCSV(data) {
    const headers = ['ID', 'Timestamp', 'User', 'Action', 'Resource', 'Status'];
    const csv = [
        headers.join(','),
        ...data.map(log => 
            `${log.id || ''},"${log.timestamp || ''}","${log.user || ''}","${log.action || ''}","${log.resource || ''}","${log.status || ''}"` 
        )
    ].join('\n');

    downloadFile(csv, 'audit-logs.csv', 'text/csv');
}

function exportToJSON(data) {
    const json = JSON.stringify(data, null, 2);
    downloadFile(json, 'audit-logs.json', 'application/json');
}

function downloadFile(content, filename, mimetype) {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:' + mimetype + ';charset=utf-8,' + encodeURIComponent(content));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
}

window.viewLogDetails = (logId) => {
    const log = auditStore.logs.find(l => l.id === logId);
    if (!log) {
        console.warn('[AUDIT] Log not found:', logId);
        return;
    }

    const content = document.getElementById('log-details-content');
    if (content) {
        content.innerHTML = `
            <div class="log-detail-row">
                <strong>Timestamp:</strong>
                <span>${escapeHtml(log.timestamp || '')}</span>
            </div>
            <div class="log-detail-row">
                <strong>User:</strong>
                <span>${escapeHtml(log.user || '')}</span>
            </div>
            <div class="log-detail-row">
                <strong>Action:</strong>
                <span class="badge action-${log.action || ''}">${log.action || '-'}</span>
            </div>
            <div class="log-detail-row">
                <strong>Resource:</strong>
                <span>${escapeHtml(log.resource || '')}</span>
            </div>
            <div class="log-detail-row">
                <strong>Details:</strong>
                <span>${escapeHtml(log.details || '')}</span>
            </div>
            <div class="log-detail-row">
                <strong>IP Address:</strong>
                <span>${log.ip_address || '-'}</span>
            </div>
            <div class="log-detail-row">
                <strong>Status:</strong>
                <span class="badge status-${log.status || ''}">${log.status || '-'}</span>
            </div>
        `;
    }

    if (typeof ModalManager !== 'undefined') {
        ModalManager.show('log-details-modal');
    }
};

