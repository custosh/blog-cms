/**
 * Admin Panel Utilities
 * translated translated translated translated translated translated translated
 */

// === HTML Sanitization ===
/**
 * translated HTML translated translated translated translated translated XSS
 * @param {string} text - translated translated translated
 * @returns {string} translated translated
 */
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

/**
 * translated HTML, translated translated translated translated
 * @param {string} html - HTML translated translated
 * @returns {string} translated HTML
 */
function sanitizeHtml(html) {
    const temp = document.createElement('div');
    temp.textContent = html;
    return temp.innerHTML;
}

// === Modal Manager ===
/**
 * translated translated translated
 */
class ModalManager {
    /**
     * translated translated translated
     * @param {string} modalId - ID translated translated
     */
    static show(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            console.log(`[MODAL] Showing modal: ${modalId}`, modal);
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        } else {
            console.warn(`[MODAL] Modal not found: ${modalId}`);
        }
    }

    /**
     * translated translated translated
     * @param {string} modalId - ID translated translated
     */
    static hide(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            console.log(`[MODAL] Hiding modal: ${modalId}`);
            modal.classList.remove('active');
            document.body.style.overflow = '';
        } else {
            console.warn(`[MODAL] Modal not found: ${modalId}`);
        }
    }

    /**
     * translated translated translated translated
     * @param {string} modalId - ID translated translated
     */
    static toggle(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            if (modal.classList.contains('active')) {
                ModalManager.hide(modalId);
            } else {
                ModalManager.show(modalId);
            }
        }
    }

    /**
     * translated translated translated translated translated translated
     */
    static initAll() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            // translated translated translated translated backdrop
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    ModalManager.hide(modal.id);
                }
            });

            // translated translated translated translated .modal-close
            const closeBtns = modal.querySelectorAll('.modal-close');
            closeBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    ModalManager.hide(modal.id);
                });
            });
        });

        // translated translated ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                modals.forEach(modal => {
                    if (modal.classList.contains('active')) {
                        ModalManager.hide(modal.id);
                    }
                });
            }
        });
    }
}

// === Date Formatting ===
/**
 * translated translated translated translated translated
 * @param {string|Date} dateString - translated translated translated
 * @param {string} locale - translated (translated translated 'uk-UA')
 * @returns {string} translated translated
 */
function formatDate(dateString, locale = 'uk-UA') {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    
    return date.toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

/**
 * translated translated translated translated
 * @param {string|Date} dateString - translated translated translated
 * @param {string} locale - translated
 * @returns {string} translated translated translated translated
 */
function formatDateTime(dateString, locale = 'uk-UA') {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    
    return date.toLocaleString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * translated translated translated (translated, "5 translated translated")
 * @param {string|Date} dateString - translated
 * @returns {string} translated translated
 */
function getRelativeTime(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'translated';
    if (diffMin < 60) return `${diffMin} translated translated`;
    if (diffHour < 24) return `${diffHour} translated translated`;
    if (diffDay < 7) return `${diffDay} translated translated`;
    
    return formatDate(dateString);
}

// === Number Formatting ===
/**
 * translated translated translated translated translated
 * @param {number} num - translated translated translated
 * @returns {string} translated translated
 */
function formatNumber(num) {
    if (num === null || num === undefined) return '0';
    return Number(num).toLocaleString('uk-UA');
}

/**
 * translated translated translated
 * @param {number} bytes - translated translated translated
 * @returns {string} translated translated
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// === Validation ===
/**
 * translated email translated
 * @param {string} email - Email translated translated
 * @returns {boolean} true translated email translated
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * translated URL
 * @param {string} url - URL translated translated
 * @returns {boolean} true translated URL translated
 */
function isValidUrl(url) {
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

/**
 * translated translated
 * @param {string} password - translated translated translated
 * @param {Object} requirements - translated translated translated
 * @returns {Object} translated translated
 */
function validatePassword(password, requirements = {}) {
    const {
        minLength = 8,
        requireUppercase = true,
        requireLowercase = true,
        requireNumbers = true,
        requireSpecial = true
    } = requirements;

    const errors = [];

    if (password.length < minLength) {
        errors.push(`translated ${minLength} translated`);
    }
    if (requireUppercase && !/[A-Z]/.test(password)) {
        errors.push('translated translated translated translated');
    }
    if (requireLowercase && !/[a-z]/.test(password)) {
        errors.push('translated translated translated translated');
    }
    if (requireNumbers && !/[0-9]/.test(password)) {
        errors.push('translated translated translated');
    }
    if (requireSpecial && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
        errors.push('translated translated translated translated');
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

// === Debounce & Throttle ===
/**
 * Debounce translated - translated translated translated translated translated
 * @param {Function} func - translated translated debounce
 * @param {number} wait - translated translated translated translated
 * @returns {Function} Debounced translated
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Throttle translated - translated translated translated
 * @param {Function} func - translated translated throttle
 * @param {number} limit - translated translated translated
 * @returns {Function} Throttled translated
 */
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// === API Helpers ===
/**
 * translated translated translated API
 * @param {Response} response - Fetch response
 * @returns {Promise} Promise translated translated translated translated
 */
async function handleApiResponse(response) {
    if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Network error' }));
        throw new Error(error.detail || `HTTP error ${response.status}`);
    }
    return response.json();
}

/**
 * translated API translated translated translated translated
 * @param {string} url - URL translated translated
 * @param {Object} options - Fetch options
 * @returns {Promise} Promise translated translated
 */
async function apiRequest(url, options = {}) {
    try {
        const response = await fetch(url, {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        return await handleApiResponse(response);
    } catch (error) {
        console.error('API Request Error:', error);
        throw error;
    }
}

// === Notification System ===
/**
 * translated translated translated
 * @param {string} message - translated
 * @param {string} type - translated: success, error, warning, info
 * @param {number} duration - translated translated (translated)
 */
function showNotification(message, type = 'info', duration = 3000) {
    const container = document.getElementById('notification-container') || createNotificationContainer();
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span class="notification-message">${escapeHtml(message)}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    container.appendChild(notification);
    
    // Auto remove
    if (duration > 0) {
        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => notification.remove(), 300);
        }, duration);
    }
}

/**
 * translated translated translated translated
 */
function createNotificationContainer() {
    const container = document.createElement('div');
    container.id = 'notification-container';
    container.className = 'notification-container';
    document.body.appendChild(container);
    return container;
}

// === Storage Helpers ===
/**
 * translated translated translated localStorage
 * @param {string} key - translated
 * @param {any} value - translated
 */
function setStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error('Storage error:', error);
        return false;
    }
}

/**
 * translated translated translated localStorage
 * @param {string} key - translated
 * @param {any} defaultValue - translated translated translated
 * @returns {any} translated translated translated defaultValue
 */
function getStorage(key, defaultValue = null) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
        console.error('Storage error:', error);
        return defaultValue;
    }
}

/**
 * translated translated localStorage
 * @param {string} key - translated
 */
function removeStorage(key) {
    try {
        localStorage.removeItem(key);
        return true;
    } catch (error) {
        console.error('Storage error:', error);
        return false;
    }
}

// === DOM Helpers ===
/**
 * translated querySelector translated translated
 * @param {string} selector - CSS translated
 * @param {Element} parent - translated translated
 * @returns {Element|null} translated translated
 */
function $(selector, parent = document) {
    return parent.querySelector(selector);
}

/**
 * translated querySelectorAll
 * @param {string} selector - CSS translated
 * @param {Element} parent - translated translated
 * @returns {Array} translated translated
 */
function $$(selector, parent = document) {
    return Array.from(parent.querySelectorAll(selector));
}

/**
 * translated translated translated translated
 * @param {string} tag - translated translated
 * @param {Object} attrs - translated
 * @param {string} content - translated
 * @returns {Element} translated translated
 */
function createElement(tag, attrs = {}, content = '') {
    const element = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
        if (key === 'class') {
            element.className = value;
        } else if (key === 'style' && typeof value === 'object') {
            Object.assign(element.style, value);
        } else {
            element.setAttribute(key, value);
        }
    });
    if (content) {
        element.innerHTML = content;
    }
    return element;
}

/**
 * translated translated translated translated translated translated
 * @param {string} elementIdOrSelector - ID translated selector translated
 * @param {number} colspan - translated translated translated translated
 * @param {string} message - translated translated (translated)
 */
function showLoadingError(elementIdOrSelector, colspan = 8, message = 'Failed to load data') {
    const element = typeof elementIdOrSelector === 'string' 
        ? (elementIdOrSelector.startsWith('#') || elementIdOrSelector.startsWith('.') 
            ? document.querySelector(elementIdOrSelector) 
            : document.getElementById(elementIdOrSelector))
        : elementIdOrSelector;
    
    if (!element) {
        console.warn('[UTILS] Element not found:', elementIdOrSelector);
        return;
    }

    if (element.tagName === 'TBODY') {
        element.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</td></tr>`;
    } else if (element.tagName === 'TABLE') {
        const tbody = element.querySelector('tbody') || element;
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</td></tr>`;
        }
    } else {
        element.innerHTML = `<div style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</div>`;
    }
}

/**
 * translated translated translated translated
 * @param {string} elementIdOrSelector - ID translated selector translated
 * @param {number} colspan - translated translated translated translated
 */
function showEmptyState(elementIdOrSelector, colspan = 8) {
    showLoadingError(elementIdOrSelector, colspan, 'Nothing to show');
}

// translated translated translated
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        escapeHtml,
        sanitizeHtml,
        ModalManager,
        formatDate,
        formatDateTime,
        getRelativeTime,
        formatNumber,
        formatFileSize,
        isValidEmail,
        isValidUrl,
        validatePassword,
        debounce,
        throttle,
        handleApiResponse,
        apiRequest,
        showNotification,
        setStorage,
        getStorage,
        removeStorage,
        showLoadingError,
        showEmptyState,
        $,
        $$,
        createElement
    };
}

/**
 * translated translated translated translated translated translated
 * @param {string} elementIdOrSelector - ID translated selector translated
 * @param {number} colspan - translated translated translated translated
 * @param {string} message - translated translated (translated)
 */
function showLoadingError(elementIdOrSelector, colspan = 8, message = 'Failed to load data') {
    const element = typeof elementIdOrSelector === 'string' 
        ? (elementIdOrSelector.startsWith('#') || elementIdOrSelector.startsWith('.') 
            ? document.querySelector(elementIdOrSelector) 
            : document.getElementById(elementIdOrSelector))
        : elementIdOrSelector;
    
    if (!element) {
        console.warn('[UTILS] Element not found:', elementIdOrSelector);
        return;
    }

    if (element.tagName === 'TBODY') {
        element.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</td></tr>`;
    } else if (element.tagName === 'TABLE') {
        const tbody = element.querySelector('tbody') || element;
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</td></tr>`;
        }
    } else {
        element.innerHTML = `<div style="text-align: center; color: #ff6b6b; padding: 20px; font-weight: 500;">${escapeHtml(message)}</div>`;
    }
}

/**
 * translated translated translated translated
 * @param {string} elementIdOrSelector - ID translated selector translated
 * @param {number} colspan - translated translated translated translated
 */
function showEmptyState(elementIdOrSelector, colspan = 8) {
    showLoadingError(elementIdOrSelector, colspan, 'Nothing to show');
}

