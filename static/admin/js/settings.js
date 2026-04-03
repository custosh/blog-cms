// Settings Modal Management
// Handles modal windows for settings categories

function initSettingsPage() {
    if (!document.querySelector('.settings-page')) return;
    initializeSettingsModals();
    loadCurrentSettings();
    setupModalEventHandlers();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSettingsPage);
} else {
    initSettingsPage();
}

// Initialize modal system
function initializeSettingsModals() {
    // Add click handlers to category cards
    const categoryCards = document.querySelectorAll('.settings-category-card');
    
    categoryCards.forEach(card => {
        const button = card.querySelector('.btn');
        const modalId = card.getAttribute('data-modal');
        
        if (button && modalId) {
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                openModal(modalId);
            });
        }
        
        // Also allow clicking the whole card
        card.addEventListener('click', () => {
            const modalId = card.getAttribute('data-modal');
            if (modalId) {
                openModal(modalId);
            }
        });
    });
    
    // Setup modal close handlers
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        // Close button
        const closeBtn = modal.querySelector('.modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => closeModal(modal.id));
        }
        
        // Click outside modal
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal(modal.id);
            }
        });
        
        // ESC key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('active')) {
                closeModal(modal.id);
            }
        });
        
        // Cancel buttons
        const cancelBtns = modal.querySelectorAll('.btn-secondary.modal-close');
        cancelBtns.forEach(btn => {
            btn.addEventListener('click', () => closeModal(modal.id));
        });
    });
}

// Open modal
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevent background scroll
        
        // Load settings for this modal
        loadModalSettings(modalId);
    }
}

// Close modal
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = ''; // Restore scroll
    }
}

// Load current settings from API
async function loadCurrentSettings() {
    try {
        const response = await fetch(`${window.api}/admin/settings`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            const settings = await response.json();
            window.currentSettings = settings;
        }
    } catch (error) {
        console.error('Failed to load settings:', error);
    }
}

// Load settings into specific modal
function loadModalSettings(modalId) {
    if (!window.currentSettings) return;
    
    const modal = document.getElementById(modalId);
    if (!modal) return;
    
    // Map modal IDs to settings sections
    const settingsMap = {
        'site-settings-modal': loadSiteSettings,
        'email-settings-modal': loadEmailSettings,
        'moderation-settings-modal': loadModerationSettings,
        'security-settings-modal': loadSecuritySettings,
        'notifications-settings-modal': loadNotificationSettings,
        'api-settings-modal': loadApiSettings,
        'backup-settings-modal': loadBackupSettings,
        'advanced-settings-modal': loadAdvancedSettings,
        'appearance-settings-modal': loadAppearanceSettings,
        'seo-settings-modal': loadSeoSettings,
        'storage-settings-modal': loadStorageSettings,
        'localization-settings-modal': loadLocalizationSettings
    };
    
    const loadFunction = settingsMap[modalId];
    if (loadFunction) {
        loadFunction(modal);
    }
}

// Load specific setting sections
function loadSiteSettings(modal) {
    const settings = window.currentSettings?.site || {};
    setInputValue(modal, 'site-name', settings.name);
    setInputValue(modal, 'site-tagline', settings.tagline);
    setInputValue(modal, 'site-description', settings.description);
    setInputValue(modal, 'site-logo', settings.logo);
    setInputValue(modal, 'site-favicon', settings.favicon);
    setInputValue(modal, 'site-theme', settings.theme);
    setInputValue(modal, 'primary-color', settings.primaryColor);
    setInputValue(modal, 'api-url', settings.apiUrl);
    setInputValue(modal, 'site-url', settings.siteUrl);
    setInputValue(modal, 'contact-email', settings.contactEmail);
}

function loadEmailSettings(modal) {
    const settings = window.currentSettings?.email || {};
    setInputValue(modal, 'email-provider', settings.provider);
    setInputValue(modal, 'smtp-server', settings.smtpServer);
    setInputValue(modal, 'smtp-port', settings.smtpPort);
    setInputValue(modal, 'from-email', settings.fromEmail);
    setInputValue(modal, 'from-name', settings.fromName);
    setInputValue(modal, 'smtp-username', settings.username);
    setInputValue(modal, 'smtp-password', settings.password);
    setCheckboxValue(modal, 'smtp-tls', settings.useTls);
    setCheckboxValue(modal, 'enable-notifications', settings.enableNotifications);
}

function loadModerationSettings(modal) {
    const settings = window.currentSettings?.moderation || {};
    setCheckboxValue(modal, 'auto-moderation', settings.autoModeration);
    setInputValue(modal, 'spam-filter', settings.spamFilterLevel);
    setCheckboxValue(modal, 'profanity-filter', settings.profanityFilter);
    setInputValue(modal, 'report-threshold', settings.reportThreshold);
    setCheckboxValue(modal, 'comment-approval', settings.commentApproval);
    setCheckboxValue(modal, 'link-scanning', settings.linkScanning);
    
    // Load keywords
    if (settings.keywords && settings.keywords.length > 0) {
        const container = modal.querySelector('#keywords-list');
        if (container) {
            container.innerHTML = settings.keywords.map(kw => 
                `<span class="tag">${kw} <button class="tag-remove" onclick="removeTag(this)">&times;</button></span>`
            ).join('');
        }
    }
}

function loadSecuritySettings(modal) {
    const settings = window.currentSettings?.security || {};
    setInputValue(modal, 'password-min-length', settings.passwordMinLength);
    setCheckboxValue(modal, 'password-uppercase', settings.requireUppercase);
    setCheckboxValue(modal, 'password-numbers', settings.requireNumbers);
    setCheckboxValue(modal, 'password-special', settings.requireSpecial);
    setInputValue(modal, 'session-timeout', settings.sessionTimeout);
    setInputValue(modal, 'twofa-enforcement', settings.twofaEnforcement);
    setInputValue(modal, 'rate-login', settings.rateLogin);
    setInputValue(modal, 'rate-api', settings.rateApi);
    setCheckboxValue(modal, 'captcha-login', settings.captchaLogin);
    
    // Load IP whitelist
    if (settings.ipWhitelist && settings.ipWhitelist.length > 0) {
        const container = modal.querySelector('#ip-whitelist');
        if (container) {
            container.innerHTML = settings.ipWhitelist.map(ip => 
                `<span class="tag">${ip} <button class="tag-remove" onclick="removeTag(this)">&times;</button></span>`
            ).join('');
        }
    }
}

function loadNotificationSettings(modal) {
    const settings = window.currentSettings?.notifications || {};
    setCheckboxValue(modal, 'notify-comment', settings.newComment);
    setCheckboxValue(modal, 'notify-follower', settings.newFollower);
    setCheckboxValue(modal, 'notify-mention', settings.postMention);
    setCheckboxValue(modal, 'notify-registration', settings.newRegistration);
    setCheckboxValue(modal, 'notify-report', settings.newReport);
    setCheckboxValue(modal, 'notify-errors', settings.systemErrors);
    setInputValue(modal, 'notification-email', settings.notificationEmail);
    setInputValue(modal, 'digest-frequency', settings.digestFrequency);
}

function loadApiSettings(modal) {
    const settings = window.currentSettings?.api || {};
    setCheckboxValue(modal, 'api-enabled', settings.enabled);
    setInputValue(modal, 'api-key', settings.apiKey);
    setInputValue(modal, 'webhook-url', settings.webhookUrl);
    setInputValue(modal, 'cors-origins', settings.corsOrigins?.join('\n'));
    setInputValue(modal, 'github-token', settings.githubToken);
    setInputValue(modal, 'discord-webhook', settings.discordWebhook);
    
    // Load webhook events
    if (settings.webhookEvents) {
        settings.webhookEvents.forEach(event => {
            const checkbox = modal.querySelector(`input[name="webhook-event"][value="${event}"]`);
            if (checkbox) checkbox.checked = true;
        });
    }
}

function loadBackupSettings(modal) {
    const settings = window.currentSettings?.backup || {};
    setCheckboxValue(modal, 'auto-backup', settings.autoBackup);
    setInputValue(modal, 'backup-frequency', settings.frequency);
    setInputValue(modal, 'backup-time', settings.time);
    setInputValue(modal, 'retention-days', settings.retentionDays);
    setInputValue(modal, 'backup-location', settings.location);
    
    // Update backup info
    if (settings.lastBackup) {
        setTextContent(modal, 'last-backup-date', settings.lastBackup.date);
        setTextContent(modal, 'last-backup-size', settings.lastBackup.size);
    }
}

function loadAdvancedSettings(modal) {
    const settings = window.currentSettings?.advanced || {};
    setCheckboxValue(modal, 'debug-mode', settings.debugMode);
    setInputValue(modal, 'log-level', settings.logLevel);
    setCheckboxValue(modal, 'cache-enabled', settings.cacheEnabled);
    setInputValue(modal, 'cache-duration', settings.cacheDuration);
    setInputValue(modal, 'db-pool-size', settings.dbPoolSize);
    setInputValue(modal, 'max-request-size', settings.maxRequestSize);
    setCheckboxValue(modal, 'maintenance-mode', settings.maintenanceMode);
    setCheckboxValue(modal, 'compression', settings.compression);
}

function loadAppearanceSettings(modal) {
    const settings = window.currentSettings?.appearance || {};
    setInputValue(modal, 'appearance-theme', settings.theme);
    setInputValue(modal, 'appearance-accent', settings.accentColor);
    setInputValue(modal, 'appearance-density', settings.density);
    setInputValue(modal, 'appearance-font', settings.font);
    setInputValue(modal, 'appearance-radius', settings.radius);
}

function loadSeoSettings(modal) {
    const settings = window.currentSettings?.seo || {};
    setInputValue(modal, 'seo-title', settings.metaTitle);
    setInputValue(modal, 'seo-description', settings.metaDescription);
    setInputValue(modal, 'seo-keywords', settings.keywords);
    setCheckboxValue(modal, 'seo-robots', settings.robotsIndex);
    setInputValue(modal, 'analytics-id', settings.analyticsId);
}

function loadStorageSettings(modal) {
    const settings = window.currentSettings?.storage || {};
    setInputValue(modal, 'storage-provider', settings.provider);
    setInputValue(modal, 'storage-cdn-url', settings.cdnUrl);
    setInputValue(modal, 'upload-max-size', settings.maxUploadSize);
    setInputValue(modal, 'upload-allowed', settings.allowedTypes);
    setCheckboxValue(modal, 'image-optimization', settings.imageOptimization);
}

function loadLocalizationSettings(modal) {
    const settings = window.currentSettings?.localization || {};
    setInputValue(modal, 'locale-language', settings.language);
    setInputValue(modal, 'locale-timezone', settings.timezone);
    setInputValue(modal, 'locale-date-format', settings.dateFormat);
    setInputValue(modal, 'locale-time-format', settings.timeFormat);
    setInputValue(modal, 'locale-currency', settings.currency);
}

// Setup event handlers for save buttons
function setupModalEventHandlers() {
    // Site Settings
    setupSaveHandler('save-site-settings', 'site-settings-modal', saveSiteSettings);
    
    // Email Settings
    setupSaveHandler('save-email-settings', 'email-settings-modal', saveEmailSettings);
    setupHandler('test-email-btn', testEmailConnection);
    
    // Moderation Settings
    setupSaveHandler('save-moderation-settings', 'moderation-settings-modal', saveModerationSettings);
    setupHandler('add-keyword-btn', addKeyword);
    
    // Security Settings
    setupSaveHandler('save-security-settings', 'security-settings-modal', saveSecuritySettings);
    setupHandler('add-ip-btn', addIpRange);
    
    // Notifications
    setupSaveHandler('save-notifications-settings', 'notifications-settings-modal', saveNotificationSettings);
    
    // API Settings
    setupSaveHandler('save-api-settings', 'api-settings-modal', saveApiSettings);
    setupHandler('regenerate-api-key', regenerateApiKey);
    
    // Backup Settings
    setupSaveHandler('save-backup-settings', 'backup-settings-modal', saveBackupSettings);
    setupHandler('create-backup-btn', createBackupNow);
    
    // Advanced Settings
    setupSaveHandler('save-advanced-settings', 'advanced-settings-modal', saveAdvancedSettings);
    setupHandler('clear-cache-btn', clearCache);

    // Appearance
    setupSaveHandler('save-appearance-settings', 'appearance-settings-modal', saveAppearanceSettings);

    // SEO
    setupSaveHandler('save-seo-settings', 'seo-settings-modal', saveSeoSettings);

    // Storage
    setupSaveHandler('save-storage-settings', 'storage-settings-modal', saveStorageSettings);

    // Localization
    setupSaveHandler('save-localization-settings', 'localization-settings-modal', saveLocalizationSettings);
}

// Helper functions
function setupSaveHandler(buttonId, modalId, saveFunction) {
    const button = document.getElementById(buttonId);
    if (button) {
        button.addEventListener('click', async () => {
            await saveFunction();
            closeModal(modalId);
        });
    }
}

function setupHandler(buttonId, handlerFunction) {
    const button = document.getElementById(buttonId);
    if (button) {
        button.addEventListener('click', handlerFunction);
    }
}

function setInputValue(modal, inputId, value) {
    const input = modal.querySelector(`#${inputId}`);
    if (input && value !== undefined) {
        input.value = value;
    }
}

function setCheckboxValue(modal, inputId, value) {
    const input = modal.querySelector(`#${inputId}`);
    if (input && value !== undefined) {
        input.checked = value;
    }
}

function setTextContent(modal, elementId, value) {
    const element = modal.querySelector(`#${elementId}`);
    if (element && value !== undefined) {
        element.textContent = value;
    }
}

// Save functions (implement API calls)
async function saveSiteSettings() {
    const modal = document.getElementById('site-settings-modal');
    const data = {
        name: modal.querySelector('#site-name').value,
        tagline: modal.querySelector('#site-tagline').value,
        description: modal.querySelector('#site-description').value,
        logo: modal.querySelector('#site-logo').value,
        favicon: modal.querySelector('#site-favicon').value,
        theme: modal.querySelector('#site-theme').value,
        primaryColor: modal.querySelector('#primary-color').value,
        apiUrl: modal.querySelector('#api-url').value,
        siteUrl: modal.querySelector('#site-url').value,
        contactEmail: modal.querySelector('#contact-email').value
    };
    
    await saveSettings('site', data);
}

async function saveEmailSettings() {
    const modal = document.getElementById('email-settings-modal');
    const data = {
        provider: modal.querySelector('#email-provider').value,
        smtpServer: modal.querySelector('#smtp-server').value,
        smtpPort: parseInt(modal.querySelector('#smtp-port').value),
        fromEmail: modal.querySelector('#from-email').value,
        fromName: modal.querySelector('#from-name').value,
        username: modal.querySelector('#smtp-username').value,
        password: modal.querySelector('#smtp-password').value,
        useTls: modal.querySelector('#smtp-tls').checked,
        enableNotifications: modal.querySelector('#enable-notifications').checked
    };
    
    await saveSettings('email', data);
}

async function saveModerationSettings() {
    const modal = document.getElementById('moderation-settings-modal');
    
    // Collect keywords
    const keywords = Array.from(modal.querySelectorAll('#keywords-list .tag'))
        .map(tag => tag.textContent.replace('×', '').trim());
    
    const data = {
        autoModeration: modal.querySelector('#auto-moderation').checked,
        spamFilterLevel: modal.querySelector('#spam-filter').value,
        profanityFilter: modal.querySelector('#profanity-filter').checked,
        keywords: keywords,
        reportThreshold: parseInt(modal.querySelector('#report-threshold').value),
        commentApproval: modal.querySelector('#comment-approval').checked,
        linkScanning: modal.querySelector('#link-scanning').checked
    };
    
    await saveSettings('moderation', data);
}

async function saveSecuritySettings() {
    const modal = document.getElementById('security-settings-modal');
    
    // Collect IP whitelist
    const ipWhitelist = Array.from(modal.querySelectorAll('#ip-whitelist .tag'))
        .map(tag => tag.textContent.replace('×', '').trim());
    
    const data = {
        passwordMinLength: parseInt(modal.querySelector('#password-min-length').value),
        requireUppercase: modal.querySelector('#password-uppercase').checked,
        requireNumbers: modal.querySelector('#password-numbers').checked,
        requireSpecial: modal.querySelector('#password-special').checked,
        sessionTimeout: parseInt(modal.querySelector('#session-timeout').value),
        twofaEnforcement: modal.querySelector('#twofa-enforcement').value,
        ipWhitelist: ipWhitelist,
        rateLogin: parseInt(modal.querySelector('#rate-login').value),
        rateApi: parseInt(modal.querySelector('#rate-api').value),
        captchaLogin: modal.querySelector('#captcha-login').checked
    };
    
    await saveSettings('security', data);
}

async function saveNotificationSettings() {
    const modal = document.getElementById('notifications-settings-modal');
    const data = {
        newComment: modal.querySelector('#notify-comment').checked,
        newFollower: modal.querySelector('#notify-follower').checked,
        postMention: modal.querySelector('#notify-mention').checked,
        newRegistration: modal.querySelector('#notify-registration').checked,
        newReport: modal.querySelector('#notify-report').checked,
        systemErrors: modal.querySelector('#notify-errors').checked,
        notificationEmail: modal.querySelector('#notification-email').value,
        digestFrequency: modal.querySelector('#digest-frequency').value
    };
    
    await saveSettings('notifications', data);
}

async function saveApiSettings() {
    const modal = document.getElementById('api-settings-modal');
    
    // Collect webhook events
    const webhookEvents = Array.from(modal.querySelectorAll('input[name="webhook-event"]:checked'))
        .map(cb => cb.value);
    
    const corsOrigins = modal.querySelector('#cors-origins').value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);
    
    const data = {
        enabled: modal.querySelector('#api-enabled').checked,
        webhookUrl: modal.querySelector('#webhook-url').value,
        webhookEvents: webhookEvents,
        corsOrigins: corsOrigins,
        githubToken: modal.querySelector('#github-token').value,
        discordWebhook: modal.querySelector('#discord-webhook').value
    };
    
    await saveSettings('api', data);
}

async function saveBackupSettings() {
    const modal = document.getElementById('backup-settings-modal');
    const data = {
        autoBackup: modal.querySelector('#auto-backup').checked,
        frequency: modal.querySelector('#backup-frequency').value,
        time: modal.querySelector('#backup-time').value,
        retentionDays: parseInt(modal.querySelector('#retention-days').value),
        location: modal.querySelector('#backup-location').value
    };
    
    await saveSettings('backup', data);
}

async function saveAdvancedSettings() {
    const modal = document.getElementById('advanced-settings-modal');
    const data = {
        debugMode: modal.querySelector('#debug-mode').checked,
        logLevel: modal.querySelector('#log-level').value,
        cacheEnabled: modal.querySelector('#cache-enabled').checked,
        cacheDuration: parseInt(modal.querySelector('#cache-duration').value),
        dbPoolSize: parseInt(modal.querySelector('#db-pool-size').value),
        maxRequestSize: parseInt(modal.querySelector('#max-request-size').value),
        maintenanceMode: modal.querySelector('#maintenance-mode').checked,
        compression: modal.querySelector('#compression').checked
    };
    
    await saveSettings('advanced', data);
}

async function saveAppearanceSettings() {
    const modal = document.getElementById('appearance-settings-modal');
    const data = {
        theme: modal.querySelector('#appearance-theme').value,
        accentColor: modal.querySelector('#appearance-accent').value,
        density: modal.querySelector('#appearance-density').value,
        font: modal.querySelector('#appearance-font').value,
        radius: parseInt(modal.querySelector('#appearance-radius').value)
    };

    await saveSettings('appearance', data);
}

async function saveSeoSettings() {
    const modal = document.getElementById('seo-settings-modal');
    const data = {
        metaTitle: modal.querySelector('#seo-title').value,
        metaDescription: modal.querySelector('#seo-description').value,
        keywords: modal.querySelector('#seo-keywords').value,
        robotsIndex: modal.querySelector('#seo-robots').checked,
        analyticsId: modal.querySelector('#analytics-id').value
    };

    await saveSettings('seo', data);
}

async function saveStorageSettings() {
    const modal = document.getElementById('storage-settings-modal');
    const data = {
        provider: modal.querySelector('#storage-provider').value,
        cdnUrl: modal.querySelector('#storage-cdn-url').value,
        maxUploadSize: parseInt(modal.querySelector('#upload-max-size').value),
        allowedTypes: modal.querySelector('#upload-allowed').value,
        imageOptimization: modal.querySelector('#image-optimization').checked
    };

    await saveSettings('storage', data);
}

async function saveLocalizationSettings() {
    const modal = document.getElementById('localization-settings-modal');
    const data = {
        language: modal.querySelector('#locale-language').value,
        timezone: modal.querySelector('#locale-timezone').value,
        dateFormat: modal.querySelector('#locale-date-format').value,
        timeFormat: modal.querySelector('#locale-time-format').value,
        currency: modal.querySelector('#locale-currency').value
    };

    await saveSettings('localization', data);
}

// Generic save function
async function saveSettings(section, data) {
    try {
        const response = await fetch(`${window.api}/admin/settings/${section}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showNotification('Settings saved successfully', 'success');
            // Reload settings
            await loadCurrentSettings();
        } else {
            showNotification('Failed to save settings', 'error');
        }
    } catch (error) {
        console.error('Error saving settings:', error);
        showNotification('Error saving settings', 'error');
    }
}

// Additional handlers
function addKeyword() {
    const input = document.getElementById('new-keyword');
    const container = document.getElementById('keywords-list');
    
    if (input && container && input.value.trim()) {
        const keyword = input.value.trim();
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.innerHTML = `${keyword} <button class="tag-remove" onclick="removeTag(this)">&times;</button>`;
        container.appendChild(tag);
        input.value = '';
    }
}

function addIpRange() {
    const input = document.getElementById('new-ip');
    const container = document.getElementById('ip-whitelist');
    
    if (input && container && input.value.trim()) {
        const ip = input.value.trim();
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.innerHTML = `${ip} <button class="tag-remove" onclick="removeTag(this)">&times;</button>`;
        container.appendChild(tag);
        input.value = '';
    }
}

function removeTag(button) {
    button.parentElement.remove();
}

async function testEmailConnection() {
    const modal = document.getElementById('email-settings-modal');
    const button = document.getElementById('test-email-btn');
    
    button.disabled = true;
    button.textContent = 'Testing...';
    
    try {
        const response = await fetch(`${window.api}/admin/settings/email/test`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            showNotification('Test email sent successfully', 'success');
        } else {
            showNotification('Failed to send test email', 'error');
        }
    } catch (error) {
        showNotification('Error testing email connection', 'error');
    } finally {
        button.disabled = false;
        button.textContent = 'Test Connection';
    }
}

async function regenerateApiKey() {
    if (!confirm('Are you sure you want to regenerate the API key? This will invalidate the current key.')) {
        return;
    }
    
    try {
        const response = await fetch(`${window.api}/admin/settings/api/regenerate-key`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            const data = await response.json();
            document.getElementById('api-key').value = data.apiKey;
            showNotification('API key regenerated successfully', 'success');
        } else {
            showNotification('Failed to regenerate API key', 'error');
        }
    } catch (error) {
        showNotification('Error regenerating API key', 'error');
    }
}

async function createBackupNow() {
    const button = document.getElementById('create-backup-btn');
    button.disabled = true;
    button.textContent = 'Creating...';
    
    try {
        const response = await fetch(`${window.api}/admin/backup/create`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            showNotification('Backup created successfully', 'success');
            loadBackupSettings(document.getElementById('backup-settings-modal'));
        } else {
            showNotification('Failed to create backup', 'error');
        }
    } catch (error) {
        showNotification('Error creating backup', 'error');
    } finally {
        button.disabled = false;
        button.textContent = 'Create Backup Now';
    }
}

async function clearCache() {
    if (!confirm('Are you sure you want to clear the cache?')) {
        return;
    }
    
    const button = document.getElementById('clear-cache-btn');
    button.disabled = true;
    button.textContent = 'Clearing...';
    
    try {
        const response = await fetch(`${window.api}/admin/cache/clear`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            showNotification('Cache cleared successfully', 'success');
        } else {
            showNotification('Failed to clear cache', 'error');
        }
    } catch (error) {
        showNotification('Error clearing cache', 'error');
    } finally {
        button.disabled = false;
        button.textContent = 'Clear Cache';
    }
}

// Notification helper
function showNotification(message, type = 'info') {
    // Assumes notification system from utils.js is available
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, type);
    } else {
        alert(message);
    }
}
