// Dashboard page with real API calls and Chart.js
// Utilities are loaded from utils.js

// Local state for dashboard data
if (typeof dashboardStore === 'undefined') {
    var dashboardStore = {
    stats: null,
    activities: null,
    charts: {
        userGrowth: null,
        postsCategory: null,
        activityHeatmap: null
    }
    };
}

// Initialize immediately when script loads
function initIfDashboard() {
    if (document.querySelector('.dashboard-page')) {
        console.log('Dashboard detected, initializing...');
        // Wait a bit for Chart.js to load
        setTimeout(() => {
            if (typeof Chart !== 'undefined') {
                initDashboard();
            } else {
                console.error('Chart.js not loaded!');
            }
        }, 100);
    }
}

function initDashboard() {
    loadDashboardStats();
    loadRecentActivity();
    loadSystemHealth();
    // Initialize charts asynchronously
    initializeCharts();
}

// === REAL API CALLS ===
async function apiGetDashboardStats() {
    try {
        const response = await fetch(`${window.api}/admin/dashboard/stats`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data || {} };
    } catch (error) {
        console.error('[DASHBOARD] Error fetching stats:', error);
        return { success: true, data: { users: "Failed", active_users: "Failed", total_posts: "Failed", pending_requests: "Failed" } };
    }
}

async function apiGetActivities() {
    try {
        const response = await fetch(`${window.api}/admin/dashboard/activities`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.activities || data.data || [] };
    } catch (error) {
        console.error('[DASHBOARD] Error fetching activities:', error);
        return { success: true, data: [] };
    }
}
async function apiGetChartData() {
    try {
        const response = await fetch(`${window.api}/admin/dashboard/charts`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || data || {} };
    } catch (error) {
        console.error('[DASHBOARD] Error fetching chart data:', error);
        return { success: true, data: {} };
    }
}

async function apiGetSystemHealth() {
    try {
        const response = await fetch(`${window.api}/admin/dashboard/system-health`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || data || {} };
    } catch (error) {
        console.error('[DASHBOARD] Error fetching system health:', error);
        return { success: false, data: {} };
    }
}
// === LOAD FUNCTIONS ===
function loadDashboardStats() {
    apiGetDashboardStats()
        .then(response => {
            const stats = response.data;
            dashboardStore.stats = stats;
            
            if (!stats || Object.keys(stats).length === 0) {
                throw new Error('No data received');
            }
            
            const totalUsers = document.getElementById('stat-total-users');
            const activeUsers = document.getElementById('stat-active-users');
            const newUsers = document.getElementById('stat-new-users');
            const posts = document.getElementById('stat-posts');
            
            if (totalUsers) totalUsers.textContent = (stats.users || stats.total_users || "Failed").toLocaleString();
            if (activeUsers) activeUsers.textContent = (stats.active_users || "Failed").toLocaleString();
            if (newUsers) newUsers.textContent = (stats.new_users || stats.new_users === 0 ? stats.new_users : "Failed").toLocaleString();
            if (posts) posts.textContent = (stats.total_posts || stats.posts || "Failed").toLocaleString();
        })
        .catch(err => {
            console.error('[DASHBOARD] Stats error:', err);
            const elements = ['stat-total-users', 'stat-active-users', 'stat-new-users', 'stat-posts'];
            elements.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.textContent = 'Failed';
                    el.style.color = '#ff6b6b';
                }
            });
        });
}

function loadRecentActivity() {
    apiGetActivities()
        .then(response => {
            const activities = response.data || [];
            dashboardStore.activities = activities;
            
            const container = document.querySelector('.activity-list');
            if (!container) return;

            if (!activities || activities.length === 0) {
                container.innerHTML = '<div style="text-align: center; color: #999; padding: 20px; font-weight: 500;">Nothing to show</div>';
                return;
            }

            container.innerHTML = activities.map(activity => `
                <div class="activity-item">
                    <div class="activity-info">
                        <strong>${escapeHtml(activity.username || activity.user || 'Unknown')}(${escapeHtml(activity.ip_address || 'N/A')})</strong> ${escapeHtml(activity.action || 'unknown action')}
                        <span class="activity-resource">${escapeHtml(activity.resource || activity.target || '')}</span>
                    </div>
                    <div class="activity-time">${activity.time || 'recently'}</div>
                </div>
            `).join('');
        })
        .catch(err => {
            console.error('[DASHBOARD] Activity error:', err);
            const container = document.querySelector('.activity-list');
            if (!container) return;
            container.innerHTML = '<div style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">Failed to load activities</div>';
        });
}

function loadSystemHealth() {
    const dbStatus = document.getElementById('db-status');
    const apiResponse = document.getElementById('api-response');
    const diskUsage = document.getElementById('disk-usage');
    const memoryUsage = document.getElementById('memory-usage');

    apiGetSystemHealth()
        .then(response => {
            if (!response.success) {
                throw new Error('System health unavailable');
            }

            const health = response.data || {};
            if (dbStatus) dbStatus.textContent = health.db_status || '-';
            if (apiResponse) apiResponse.textContent = typeof health.api_response_ms === 'number' ? `${health.api_response_ms}ms` : (health.api_response_ms || '-');
            if (diskUsage) diskUsage.textContent = health.disk_usage || '-';
            if (memoryUsage) memoryUsage.textContent = health.memory_usage || '-';
        })
        .catch(err => {
            console.error('[DASHBOARD] System health error:', err);
            const elements = [dbStatus, apiResponse, diskUsage, memoryUsage];
            elements.forEach(el => {
                if (!el) return;
                el.textContent = 'Failed';
                el.style.color = '#ff6b6b';
            });
        });
}

// === CHART INITIALIZATION ===

function createChartErrorDiv(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    // Create error div with proper sizing to fill chart-container
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        box-sizing: border-box;
    `;
    
    const errorText = document.createElement('h2');
    errorText.textContent = 'Failed to load';
    errorText.style.cssText = `
        color: var(--muted);
        margin: 0;
        font-size: 1.3rem;
        font-weight: 600;
    `;
    
    errorDiv.appendChild(errorText);
    
    // Replace canvas with error div
    canvas.replaceWith(errorDiv);
}

function initializeCharts() {
    // Attempt to load chart data
    apiGetChartData().then(response => {
        const charts = response.data || {};
        const userGrowth = charts.user_growth || null;
        const postsByCategory = charts.posts_by_category || null;
        const activityHeatmap = charts.activity_heatmap || null;

        if (response.success && hasChartData(userGrowth)) {
            initUserGrowthChart(userGrowth);
        } else {
            createChartErrorDiv('userGrowthChart');
        }

        if (response.success && hasChartData(postsByCategory)) {
            initPostsByCategoryChart(postsByCategory);
        } else {
            createChartErrorDiv('postsByCategoryChart');
        }

        if (response.success && hasChartData(activityHeatmap)) {
            initActivityHeatmapChart(activityHeatmap);
        } else {
            createChartErrorDiv('activityHeatmapChart');
        }
    }).catch(err => {
        console.error('[Dashboard] Chart initialization error:', err);
        // On error - show error divs
        createChartErrorDiv('userGrowthChart');
        createChartErrorDiv('postsByCategoryChart');
        createChartErrorDiv('activityHeatmapChart');
    });
}

function hasChartData(series) {
    if (!series || !Array.isArray(series.labels) || !Array.isArray(series.data)) return false;
    return series.labels.length > 0 && series.data.length > 0;
}

function normalizeSeries(series) {
    return {
        labels: Array.isArray(series.labels) ? series.labels : [],
        data: Array.isArray(series.data) ? series.data : []
    };
}

function initUserGrowthChart(series) {
    const ctx = document.getElementById('userGrowthChart');
    if (!ctx) return;

    const normalized = normalizeSeries(series);

    const chartData = {
        labels: normalized.labels,
        datasets: [{
            label: 'Users',
            data: normalized.data,
            borderColor: '#14ffb3',
            backgroundColor: 'rgba(20, 255, 179, 0.1)',
            tension: 0.4,
            fill: true,
            borderWidth: 2
        }]
    };

    try {
        new Chart(ctx, {
            type: 'line',
            data: chartData,
            options: chartOptions()
        });
    } catch (error) {
        console.error('[Dashboard] Chart.js error:', error);
        createChartErrorDiv('userGrowthChart');
    }
}

function initPostsByCategoryChart(series) {
    const ctx = document.getElementById('postsByCategoryChart');
    if (!ctx) return;

    const normalized = normalizeSeries(series);

    const chartData = {
        labels: normalized.labels,
        datasets: [{
            label: 'Posts',
            data: normalized.data,
            backgroundColor: [
                'rgba(20, 255, 179, 0.8)',
                'rgba(0, 255, 195, 0.8)',
                'rgba(20, 255, 179, 0.6)',
                'rgba(0, 255, 195, 0.6)'
            ],
            borderColor: '#14ffb3',
            borderWidth: 1
        }]
    };

    try {
        new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: chartOptions('bar')
        });
    } catch (error) {
        console.error('[Dashboard] Chart.js error:', error);
        createChartErrorDiv('postsByCategoryChart');
    }
}

function initActivityHeatmapChart(series) {
    const ctx = document.getElementById('activityHeatmapChart');
    if (!ctx) return;

    const normalized = normalizeSeries(series);

    const chartData = {
        labels: normalized.labels,
        datasets: [{
            label: 'Activities',
            data: normalized.data,
            backgroundColor: 'rgba(20, 255, 179, 0.8)',
            borderColor: '#14ffb3',
            borderWidth: 1
        }]
    };

    try {
        new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: chartOptions('bar')
        });
    } catch (error) {
        console.error('[Dashboard] Chart.js error:', error);
        createChartErrorDiv('activityHeatmapChart');
    }
}

function chartOptions(type = 'line') {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: {
                    color: 'rgba(20, 255, 179, 0.1)'
                },
                ticks: {
                    color: '#8ea0ba'
                }
            },
            x: {
                grid: {
                    display: type === 'bar' ? false : true,
                    color: 'rgba(20, 255, 179, 0.1)'
                },
                ticks: {
                    color: '#8ea0ba'
                }
            }
        }
    };
}

// Call initialization
initIfDashboard();
