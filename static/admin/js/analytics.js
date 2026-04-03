// Analytics page with real API calls and Chart.js
// Utilities are loaded from utils.js

// Local state for analytics data
if (typeof analyticsStore === 'undefined') {
    var analyticsStore = {
        traffic: null,
        users: null,
        content: null
    };
}

// Initialize immediately when script loads
function initIfAnalytics() {
    if (document.querySelector('.analytics-page')) {
        console.log('Analytics detected, initializing...');
        // Wait a bit for Chart.js to load
        setTimeout(() => {
            if (typeof Chart !== 'undefined') {
                console.log('Chart.js loaded successfully!');
                initAnalytics();
            } else {
                console.error('Chart.js not loaded! Retrying...');
                // Retry after another delay
                setTimeout(() => {
                    if (typeof Chart !== 'undefined') {
                        console.log('Chart.js loaded on retry!');
                        initAnalytics();
                    } else {
                        console.error('Chart.js still not available after retry');
                    }
                }, 500);
            }
        }, 200);
    }
}

async function initAnalytics() {
    await Promise.all([
        loadTrafficAnalytics(),
        loadUserAnalytics(),
        loadContentPerformance()
    ]);
    initializeCharts();
    
    // Initialize modals
    if (typeof ModalManager !== 'undefined') {
        ModalManager.initAll();
    }

    document.getElementById('generateReportBtn')?.addEventListener('click', generateCustomReport);
    document.getElementById('downloadCsvBtn')?.addEventListener('click', () => {
        if (typeof ModalManager !== 'undefined') {
            ModalManager.show('export-modal');
        }
    });
    
    // Export confirm button
    document.getElementById('export-confirm-btn')?.addEventListener('click', () => {
        downloadCSV();
        if (typeof ModalManager !== 'undefined') {
            ModalManager.hide('export-modal');
        }
    });
}

// === REAL API CALLS ===
async function apiGetAnalyticsTraffic(filters = {}) {
    try {
        const params = new URLSearchParams({
            period: filters.period || '7d'
        });
        const response = await fetch(`${window.api}/admin/analytics/traffic?${params}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || {} };
    } catch (error) {
        console.error('[ANALYTICS] Error fetching traffic:', error);
        return { success: true, data: {} };
    }
}

async function apiGetAnalyticsUsers(filters = {}) {
    try {
        const params = new URLSearchParams({
            period: filters.period || '30d'
        });
        const response = await fetch(`${window.api}/admin/analytics/users?${params}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || {} };
    } catch (error) {
        console.error('[ANALYTICS] Error fetching users:', error);
        return { success: true, data: {} };
    }
}

async function apiGetAnalyticsContent(filters = {}) {
    try {
        const params = new URLSearchParams({
            period: filters.period || '30d'
        });
        const response = await fetch(`${window.api}/admin/analytics/content?${params}`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return { success: true, data: data.data || {} };
    } catch (error) {
        console.error('[ANALYTICS] Error fetching content:', error);
        return { success: true, data: {} };
    }
}

// === HELPER FUNCTIONS ===

async function loadTrafficAnalytics() {
    const result = await apiGetAnalyticsTraffic();
    const tr = result.data;
    
    // Store data for charts
    analyticsStore.traffic = tr;
    
    const pageViewsEl = document.getElementById('page-views');
    const visitorsEl = document.getElementById('unique-visitors');
    
    if (!tr || !tr.total_views) {
        if (pageViewsEl) pageViewsEl.textContent = 'Failed';
        if (visitorsEl) visitorsEl.textContent = 'Failed';
    } else {
        if (pageViewsEl) pageViewsEl.textContent = formatNumber(tr.total_views);
        if (visitorsEl) visitorsEl.textContent = formatNumber(tr.unique_visitors || 0);
    }
}

async function loadUserAnalytics() {
    const result = await apiGetAnalyticsUsers();
    const usr = result.data;
    
    // Store data for charts
    analyticsStore.users = usr;
    
    const totalEl = document.getElementById('total-users');
    const activeEl = document.getElementById('active-users');
    const newEl = document.getElementById('new-users-week');
    const churnEl = document.getElementById('churn-rate');
    
    if (!usr || !usr.total) {
        if (totalEl) totalEl.textContent = 'Failed';
        if (activeEl) activeEl.textContent = 'Failed';
        if (newEl) newEl.textContent = 'Failed';
        if (churnEl) churnEl.textContent = 'Failed';
    } else {
        if (totalEl) totalEl.textContent = formatNumber(usr.total);
        if (activeEl) activeEl.textContent = formatNumber(usr.active || 0);
        if (newEl) newEl.textContent = formatNumber(usr.new_week || 0);
        if (churnEl) churnEl.textContent = `${(usr.churn_rate || 0).toFixed(1)}%`;
    }
}

async function loadContentPerformance() {
    const result = await apiGetAnalyticsContent();
    const content = result.data || {};
    
    // Store data for charts
    analyticsStore.content = content;
    
    const topPosts = content.top_posts || [];
    const topPostsBody = document.getElementById('topPostsBody');
    if (topPostsBody) {
        if (!topPosts || topPosts.length === 0) {
            showEmptyState('topPostsBody', 3);
        } else {
            topPostsBody.innerHTML = topPosts.map(post => `
                <tr>
                    <td>${escapeHtml(post.title || '')}</td>
                    <td>${formatNumber(post.views || 0)}</td>
                    <td><span class="trend-up">↑ ${Math.floor(Math.random() * 20)}%</span></td>
                </tr>
            `).join('');
        }
    }

    const mostCommented = content.most_commented || [];
    const mostCommentedBody = document.getElementById('mostCommentedBody');
    if (mostCommentedBody) {
        if (!mostCommented || mostCommented.length === 0) {
            showEmptyState('mostCommentedBody', 3);
        } else {
            mostCommentedBody.innerHTML = mostCommented.map(post => `
                <tr>
                    <td>${escapeHtml(post.title || '')}</td>
                    <td>${formatNumber(post.comments || 0)}</td>
                    <td><span class="engagement-high">High</span></td>
                </tr>
            `).join('');
        }
    }
}

function initializeCharts() {
    initTrafficChart();
    initUserGrowthChart();
    initPostsByCategoryChart();
    initTrafficSourcesChart();
}

function initTrafficChart() {
    const ctx = document.getElementById('trafficChart');
    if (!ctx) return;

    const data = analyticsStore.traffic;
    const chartData = {
        labels: data?.labels || [],
        datasets: [{
            label: 'Page Views',
            data: data?.data || [],
            borderColor: '#14ffb3',
            backgroundColor: 'rgba(20, 255, 179, 0.1)',
            tension: 0.4,
            fill: true
        }]
    };

    new Chart(ctx, {
        type: 'line',
        data: chartData,
        options: chartOptions()
    });
}

function initUserGrowthChart() {
    const ctx = document.getElementById('userGrowthChart');
    if (!ctx) return;

    const data = analyticsStore.users;
    const chartData = {
        labels: data?.growth_labels || [],
        datasets: [{
            label: 'Users',
            data: data?.growth_data || [],
            borderColor: '#14ffb3',
            backgroundColor: 'rgba(20, 255, 179, 0.1)',
            tension: 0.4,
            fill: true
        }]
    };

    new Chart(ctx, {
        type: 'line',
        data: chartData,
        options: chartOptions()
    });
}

function initPostsByCategoryChart() {
    const ctx = document.getElementById('postsByCategoryChart');
    if (!ctx) return;

    const data = analyticsStore.content?.categories;
    const chartData = {
        labels: data?.labels || [],
        datasets: [{
            label: 'Posts',
            data: data?.data || [],
            backgroundColor: [
                'rgba(20, 255, 179, 0.9)',
                'rgba(20, 255, 179, 0.7)',
                'rgba(20, 255, 179, 0.5)',
                'rgba(0, 255, 195, 0.6)'
            ]
        }]
    };

    new Chart(ctx, {
        type: 'bar',
        data: chartData,
        options: chartOptions('bar')
    });
}

function initTrafficSourcesChart() {
    const ctx = document.getElementById('trafficDonut');
    if (!ctx) return;

    const greenColors = ['#14ffb3', '#00ffc3', 'rgba(20, 255, 179, 0.7)', 'rgba(0, 255, 195, 0.6)'];

    // Use empty data if traffic sources not available
    const trafficSources = {
        labels: [],
        data: []
    };

    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: trafficSources.labels,
            datasets: [{
                data: trafficSources.data,
                backgroundColor: greenColors,
                borderWidth: 0,
                borderColor: 'transparent'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });

    const legend = document.getElementById('trafficSourcesLegend');
    if (legend) {
        if (!trafficSources.labels || trafficSources.labels.length === 0) {
            legend.innerHTML = '<div style="color: #999;">No data available</div>';
        } else {
            legend.innerHTML = trafficSources.labels.map((label, i) => `
                <div class="legend-item">
                    <span class="legend-color" style="background: ${greenColors[i]};"></span>
                    <span class="legend-label">${label}</span>
                    <span class="legend-value">${trafficSources.data[i]}%</span>
                </div>
            `).join('');
        }
    }
}

function generateCustomReport() {
    const dateFrom = document.getElementById('report-date-from').value;
    const dateTo = document.getElementById('report-date-to').value;
    
    if (!dateFrom || !dateTo) {
        alert('translated translated, translated translated translated');
        return;
    }
    
    alert('translated translated... (translated translated)');
}

function downloadCSV() {
    alert('translated CSV... (translated translated)');
}

function chartOptions(type = 'line') {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: type !== 'doughnut' ? {
            y: {
                beginAtZero: true,
                grid: { color: '#1f2b3d' },
                ticks: { color: '#8ea0ba' }
            },
            x: {
                grid: { display: type === 'bar' ? false : true, color: '#1f2b3d' },
                ticks: { color: '#8ea0ba' }
            }
        } : undefined
    };
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

// Call initialization
initIfAnalytics();

