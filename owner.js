/* ============================================================================
   SAI SRINIVASA AUTOMOBILES — OWNER MANAGEMENT SPA (MOBILE-FIRST)
   Security Design:
     • Single authorized owner account: RamBabu.
     • Supabase Auth (Email/Password) with server-side username mapping.
     • NO Phone OTP, NO SMS, NO public signup, NO extra owner accounts.
     • Session tokens live strictly in JS memory (never localStorage/sessionStorage).
     • Only the non-sensitive UI theme preference is stored in localStorage ('sai_owner_theme').
     • Every /api/owner/* call sends Authorization: Bearer <token>.
     • All rendered text is escaped via escapeHtml() to prevent XSS.
============================================================================ */

(function () {
    'use strict';

    const THEME_STORAGE_KEY = 'sai_owner_theme';
    const root = document.getElementById('owner-app-root');

    function readInitialTheme() {
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            return saved === 'light' ? 'light' : 'dark';
        } catch {
            return 'dark';
        }
    }

    // Strictly in-memory session state — auth tokens NEVER written to localStorage or sessionStorage
    const state = {
        theme: readInitialTheme(),
        status: null,
        accessToken: null,
        refreshToken: null,
        owner: null,
        activeTab: 'overview',
        authView: 'login', // 'login' | 'recover' | 'reset_password'
        pendingUsername: '',
        showPassword: false,
        authLoading: false,
        authMessage: null, // { type: 'error'|'success'|'info', text }
        recoveryToken: null,
        overview: null,
        parts: [],
        catalogSource: 'catalog',
        categories: [],
        customers: [],
        payments: [],
        requests: [],
        filters: {
            partSearch: '',
            partVehicle: 'All',
            partCategory: 'All',
            customerSearch: '',
            paymentSearch: '',
            requestSearch: '',
            requestStatus: 'All'
        }
    };

    /* ========================================================================
       OWNER-ONLY THEME (DARK DEFAULT / LIGHT MODE)
       Isolated to owner.html & owner-login.html via data-owner-theme.
    ======================================================================== */
    function applyTheme(theme) {
        const next = theme === 'light' ? 'light' : 'dark';
        state.theme = next;
        document.documentElement.setAttribute('data-owner-theme', next);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            meta.setAttribute('content', next === 'light' ? '#f3f5f9' : '#080a0d');
        }
        try {
            localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch { /* ignore storage restrictions */ }

        document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
            const isLight = next === 'light';
            btn.setAttribute('aria-label', isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode');
            btn.setAttribute('title', isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode');
            btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
            const icon = btn.querySelector('i');
            if (icon) {
                icon.className = isLight ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
            }
            const label = btn.querySelector('.theme-label');
            if (label) {
                label.textContent = isLight ? 'Dark' : 'Light';
            }
        });

        document.querySelectorAll('[data-set-theme]').forEach((btn) => {
            const active = btn.dataset.setTheme === next;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    function toggleTheme() {
        applyTheme(state.theme === 'light' ? 'dark' : 'light');
    }

    function renderThemeToggleBtn() {
        const isLight = state.theme === 'light';
        return `
            <button
                type="button"
                class="theme-toggle-btn"
                id="btn-theme-toggle"
                data-theme-toggle
                aria-label="${isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}"
                aria-pressed="${isLight ? 'true' : 'false'}"
                title="${isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}"
            >
                <i class="fa-solid ${isLight ? 'fa-moon' : 'fa-sun'}"></i>
                <span class="theme-label">${isLight ? 'Dark' : 'Light'}</span>
            </button>
        `;
    }

    function bindThemeControls(scope = document) {
        scope.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
            btn.addEventListener('click', toggleTheme);
        });
        scope.querySelectorAll('[data-set-theme]').forEach((btn) => {
            btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
        });
    }

    function bindAuthInputFocusScroll(scope = document) {
        scope.querySelectorAll('.auth-card input').forEach((input) => {
            input.addEventListener('focus', () => {
                setTimeout(() => {
                    try {
                        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    } catch { /* ignore older WebViews */ }
                }, 260);
            });
        });
    }

    /* ========================================================================
       PHONE FORCED-DESKTOP VIEWPORT RECOVERY (OWNER DASHBOARD ONLY)
       Ensures Android phones always render the dedicated mobile layout even
       if Chrome "Desktop site" or WebView wide-viewport mode is enabled.
    ======================================================================== */
    function applyOwnerPhoneRecovery() {
        try {
            const vw = window.innerWidth || 0;
            const sw = window.screen ? Math.min(window.screen.width || 0, window.screen.height || 0) : 0;
            const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
            const isPortraitPhone = window.screen && window.screen.height > window.screen.width * 1.15 && sw > 0 && sw <= 600;
            const forcedDesktopOnPhone = isTouch && vw >= 900 && ((sw > 0 && sw < 600) || isPortraitPhone);
            const html = document.documentElement;

            if (forcedDesktopOnPhone) {
                const targetWidth = Math.max(360, Math.min(sw || 390, 460));
                const zoomVal = Math.max(1.0, Math.min(2.8, vw / targetWidth));
                html.style.setProperty('--owner-recovery-zoom', zoomVal.toFixed(3));
                html.classList.add('owner-phone-recovery');
            } else {
                html.style.removeProperty('--owner-recovery-zoom');
                html.classList.remove('owner-phone-recovery');
            }
        } catch { /* ignore */ }
    }

    /* ========================================================================
       HELPERS
    ======================================================================== */
    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sanitizeUrl(url) {
        if (!url) return '';
        const str = String(url).trim();
        if (str.startsWith('/') && !str.startsWith('//')) return str;
        try {
            const parsed = new URL(str);
            return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? str : '';
        } catch {
            return '';
        }
    }

    function formatCurrency(val) {
        const num = Number(val || 0);
        return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    }

    function formatDate(val) {
        if (!val) return '—';
        try {
            const d = new Date(val);
            if (Number.isNaN(d.getTime())) return escapeHtml(val);
            return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch {
            return escapeHtml(val);
        }
    }

    function getAvailabilityBadgeClass(av) {
        if (av === 'Available') return 'green';
        if (av === 'Out of Stock') return 'red';
        return 'amber';
    }

    function getRequestBadgeClass(status) {
        if (status === 'Pending') return 'amber';
        if (status === 'Completed' || status === 'Available') return 'green';
        if (status === 'Not Available' || status === 'Cancelled') return 'red';
        return 'blue';
    }

    function renderThumbHtml(imageUrl, altText, extraClass = '') {
        const safeImg = sanitizeUrl(imageUrl);
        if (safeImg) {
            return `<img class="thumb ${extraClass}" src="${escapeHtml(safeImg)}" alt="${escapeHtml(altText)}" loading="lazy" />`;
        }
        return `<div class="thumb ${extraClass} thumb-placeholder" aria-hidden="true"><i class="fa-solid fa-gears"></i></div>`;
    }

    function getUniqueCategoryNames() {
        const seen = new Set();
        const names = [];
        const add = (n) => {
            const cleaned = String(n || '').trim();
            if (!cleaned) return;
            const key = cleaned.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                names.push(cleaned);
            }
        };
        (state.categories || []).forEach((c) => add(c.name));
        (state.parts || []).forEach((p) => add(p.category));
        return names.sort((a, b) => a.localeCompare(b));
    }

    let toastTimer = null;
    function showToast(text, type = 'success') {
        const existing = document.querySelector('.toast');
        if (existing) existing.remove();
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.setAttribute('role', 'status');
        el.textContent = text;
        document.body.appendChild(el);
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.remove(), 3800);
    }

    function clearSession(message) {
        state.accessToken = null;
        state.refreshToken = null;
        state.recoveryToken = null;
        state.owner = null;
        state.authView = 'login';
        state.showPassword = false;
        state.authLoading = false;
        state.authMessage = message ? { type: 'error', text: message } : null;
        render();
    }

    async function apiFetch(path, options = {}) {
        const headers = Object.assign({}, options.headers || {});
        if (state.accessToken) {
            headers.Authorization = `Bearer ${state.accessToken}`;
        }
        if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        const res = await fetch(path, {
            method: options.method || 'GET',
            headers,
            body: options.body,
            cache: 'no-store'
        });

        let payload = {};
        try {
            payload = await res.json();
        } catch {
            payload = {};
        }

        if (res.status === 401 && state.accessToken && !options._retried && state.refreshToken) {
            const refreshRes = await fetch('/api/owner/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: state.refreshToken }),
                cache: 'no-store'
            });
            if (refreshRes.ok) {
                const refreshed = await refreshRes.json();
                state.accessToken = refreshed.accessToken;
                state.refreshToken = refreshed.refreshToken;
                return apiFetch(path, Object.assign({}, options, { _retried: true }));
            }
            clearSession('Your session expired. Please sign in again.');
            throw new Error('Session expired');
        }

        if (res.status === 401 && state.accessToken) {
            clearSession(payload.error || 'Your session expired. Please sign in again.');
            throw new Error(payload.error || 'Unauthorized');
        }

        if (!res.ok) {
            throw new Error(payload.error || `Request failed (${res.status})`);
        }
        return payload;
    }

    /* ========================================================================
       MODALS
    ======================================================================== */
    function closeModal() {
        const m = document.querySelector('.modal-backdrop');
        if (m) m.remove();
    }

    function openModal(title, bodyHtml, onMount) {
        closeModal();
        const wrap = document.createElement('div');
        wrap.className = 'modal-backdrop';
        wrap.innerHTML = `
            <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
                <div class="modal-head">
                    <h3>${escapeHtml(title)}</h3>
                    <button type="button" class="icon-close" id="ow-modal-close" aria-label="Close">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="modal-body">${bodyHtml}</div>
            </div>
        `;
        document.body.appendChild(wrap);
        wrap.querySelector('#ow-modal-close').addEventListener('click', closeModal);
        wrap.addEventListener('click', (e) => {
            if (e.target === wrap) closeModal();
        });
        if (typeof onMount === 'function') onMount(wrap);
    }

    /* ========================================================================
       RENDER: SETUP REQUIRED SCREEN (WHEN SUPABASE ENV VARS ARE MISSING)
    ======================================================================== */
    function renderSetupRequired() {
        const missing = (state.status && state.status.missing) || [];
        const checklist = (state.status && state.status.setupChecklist) || [];

        root.innerHTML = `
            <div class="auth-screen">
                <div class="auth-card">
                    <div class="auth-row-between" style="margin-bottom:1rem;">
                        <div class="auth-brand" style="margin-bottom:0;">
                            <div class="auth-logo"><i class="fa-solid fa-screwdriver-wrench"></i></div>
                            <div>
                                <h1>Sai Srinivasa Automobiles</h1>
                                <p>Owner Management • Setup Required</p>
                            </div>
                        </div>
                        ${renderThemeToggleBtn()}
                    </div>

                    <div class="auth-badge warning">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        Supabase Not Yet Connected
                    </div>

                    <h2 class="auth-title">Connect Supabase to Activate Owner Sign In</h2>
                    <p class="auth-subtitle">
                        This console protects RamBabu's single owner account using Supabase Auth email/password authentication with the publishable key and server-side username mapping. No service-role key or extra database tables are required for sign-in.
                    </p>

                    ${missing.length ? `
                        <div class="muted" style="font-weight:700;margin-bottom:0.35rem;">Missing server environment variables:</div>
                        <div class="env-list">
                            ${missing.map((v) => `<span class="env-chip">${escapeHtml(v)}</span>`).join('')}
                        </div>
                    ` : ''}

                    <div class="setup-checklist">
                        <h3>Activation Steps</h3>
                        <ol>
                            ${checklist.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
                        </ol>
                    </div>

                    <button type="button" class="btn btn-secondary btn-block" id="btn-recheck-status">
                        <i class="fa-solid fa-rotate"></i> Recheck Connection Status
                    </button>

                    <div class="auth-footer">
                        <span>Single Owner • Supabase Auth</span>
                        <a href="/"><i class="fa-solid fa-arrow-left"></i> Public Site</a>
                    </div>
                </div>
            </div>
        `;

        bindThemeControls(root);
        document.getElementById('btn-recheck-status').addEventListener('click', init);
    }

    /* ========================================================================
       HELPER: WIRE SHOW/HIDE PASSWORD TOGGLE BUTTONS
    ======================================================================== */
    function bindPasswordToggles(scope = document) {
        scope.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const input = document.getElementById(btn.dataset.togglePw);
                if (!input) return;
                const willShow = input.type === 'password';
                input.type = willShow ? 'text' : 'password';
                btn.setAttribute('aria-label', willShow ? 'Hide password' : 'Show password');
                btn.setAttribute('aria-pressed', willShow ? 'true' : 'false');
                const icon = btn.querySelector('i');
                if (icon) {
                    icon.classList.toggle('fa-eye', !willShow);
                    icon.classList.toggle('fa-eye-slash', willShow);
                }
            });
        });
    }

    /* ========================================================================
       RENDER: SINGLE-OWNER USERNAME & PASSWORD LOGIN + RECOVERY
    ======================================================================== */
    function renderAuthScreen() {
        const msg = state.authMessage
            ? `<div class="alert alert-${escapeHtml(state.authMessage.type)}" role="alert">${escapeHtml(state.authMessage.text)}</div>`
            : '';

        if (state.authView === 'recover') {
            root.innerHTML = `
                <div class="auth-screen">
                    <div class="auth-card">
                        <div class="auth-row-between" style="margin-bottom:1rem;">
                            <div class="auth-brand" style="margin-bottom:0;">
                                <div class="auth-logo"><i class="fa-solid fa-key"></i></div>
                                <div>
                                    <h1>Sai Srinivasa Automobiles</h1>
                                    <p>Private Owner Account Recovery</p>
                                </div>
                            </div>
                            ${renderThemeToggleBtn()}
                        </div>

                        <div class="auth-badge">
                            <i class="fa-solid fa-shield-halved"></i>
                            Authorized Owner Recovery
                        </div>

                        <h2 class="auth-title">Reset Owner Password</h2>
                        <p class="auth-subtitle">
                            Enter RamBabu’s username or registered recovery email. A password reset link will be sent through Supabase Auth.
                        </p>

                        ${msg}

                        <form id="form-recover-account" novalidate>
                            <div class="field">
                                <label for="recover-identifier">Username or Recovery Email</label>
                                <input
                                    id="recover-identifier"
                                    type="text"
                                    autocomplete="username"
                                    placeholder="e.g. rambabu"
                                    value="${escapeHtml(state.pendingUsername)}"
                                    required
                                />
                            </div>
                            <button type="submit" class="btn btn-primary btn-block" id="btn-recover-submit" ${state.authLoading ? 'disabled' : ''}>
                                <i class="fa-solid ${state.authLoading ? 'fa-spinner fa-spin' : 'fa-envelope'}"></i>
                                ${state.authLoading ? 'Sending Recovery Link...' : 'Send Recovery Email'}
                            </button>
                            <button type="button" class="btn btn-secondary btn-block" id="btn-back-to-login" style="margin-top:0.65rem;">
                                <i class="fa-solid fa-arrow-left"></i> Back to Login
                            </button>
                        </form>

                        <div class="auth-footer">
                            <span>Single Authorized Owner: ${escapeHtml((state.status && state.status.ownerDisplayName) || 'RamBabu')}</span>
                            <a href="/"><i class="fa-solid fa-arrow-left"></i> Public Site</a>
                        </div>
                    </div>
                </div>
            `;

            bindThemeControls(root);
            document.getElementById('btn-back-to-login').addEventListener('click', () => {
                state.authView = 'login';
                state.authMessage = null;
                render();
            });

            document.getElementById('form-recover-account').addEventListener('submit', async (e) => {
                e.preventDefault();
                const identifier = document.getElementById('recover-identifier').value.trim();
                if (!identifier) {
                    state.authMessage = { type: 'error', text: 'Please enter the authorized username or recovery email.' };
                    render();
                    return;
                }
                state.authLoading = true;
                state.authMessage = null;
                render();
                try {
                    const data = await apiFetch('/api/owner/recover', {
                        method: 'POST',
                        body: JSON.stringify({ identifier })
                    });
                    state.authLoading = false;
                    state.authMessage = { type: 'success', text: data.message };
                    render();
                } catch (err) {
                    state.authLoading = false;
                    state.authMessage = { type: 'error', text: err.message };
                    render();
                }
            });
            return;
        }

        if (state.authView === 'reset_password') {
            root.innerHTML = `
                <div class="auth-screen">
                    <div class="auth-card">
                        <div class="auth-row-between" style="margin-bottom:1rem;">
                            <div class="auth-brand" style="margin-bottom:0;">
                                <div class="auth-logo"><i class="fa-solid fa-lock-open"></i></div>
                                <div>
                                    <h1>Sai Srinivasa Automobiles</h1>
                                    <p>Complete Password Reset</p>
                                </div>
                            </div>
                            ${renderThemeToggleBtn()}
                        </div>

                        <h2 class="auth-title">Set a New Password</h2>
                        <p class="auth-subtitle">
                            Choose a strong new password (at least 10 characters) for RamBabu’s owner account.
                        </p>

                        ${msg}

                        <form id="form-reset-pw" novalidate>
                            <div class="field">
                                <label for="reset-new-pw">New Password</label>
                                <div class="password-wrap">
                                    <input id="reset-new-pw" type="password" autocomplete="new-password" minlength="10" required placeholder="Minimum 10 characters" />
                                    <button type="button" class="pw-toggle" data-toggle-pw="reset-new-pw" aria-label="Show password" aria-pressed="false">
                                        <i class="fa-solid fa-eye"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="field">
                                <label for="reset-confirm-pw">Confirm New Password</label>
                                <div class="password-wrap">
                                    <input id="reset-confirm-pw" type="password" autocomplete="new-password" minlength="10" required placeholder="Re-enter new password" />
                                    <button type="button" class="pw-toggle" data-toggle-pw="reset-confirm-pw" aria-label="Show password" aria-pressed="false">
                                        <i class="fa-solid fa-eye"></i>
                                    </button>
                                </div>
                            </div>
                            <button type="submit" class="btn btn-primary btn-block" id="btn-reset-save" ${state.authLoading ? 'disabled' : ''}>
                                <i class="fa-solid ${state.authLoading ? 'fa-spinner fa-spin' : 'fa-check'}"></i>
                                ${state.authLoading ? 'Updating Password...' : 'Save New Password'}
                            </button>
                            <button type="button" class="btn btn-secondary btn-block" id="btn-cancel-recovery" style="margin-top:0.65rem;">
                                Cancel &amp; Return to Login
                            </button>
                        </form>
                    </div>
                </div>
            `;

            bindThemeControls(root);
            bindPasswordToggles(root);

            document.getElementById('btn-cancel-recovery').addEventListener('click', () => {
                state.recoveryToken = null;
                state.authView = 'login';
                state.authMessage = null;
                render();
            });

            document.getElementById('form-reset-pw').addEventListener('submit', async (e) => {
                e.preventDefault();
                const newPassword = document.getElementById('reset-new-pw').value;
                const confirmPassword = document.getElementById('reset-confirm-pw').value;
                if (newPassword.length < 10) {
                    state.authMessage = { type: 'error', text: 'New password must be at least 10 characters.' };
                    render();
                    return;
                }
                if (newPassword !== confirmPassword) {
                    state.authMessage = { type: 'error', text: 'Passwords do not match.' };
                    render();
                    return;
                }

                const btn = document.getElementById('btn-reset-save');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Updating Password...';
                try {
                    const res = await fetch('/api/owner/recovery/reset', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${state.recoveryToken}`
                        },
                        body: JSON.stringify({ newPassword, confirmPassword }),
                        cache: 'no-store'
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Could not reset password.');
                    state.recoveryToken = null;
                    state.authView = 'login';
                    state.authMessage = { type: 'success', text: data.message };
                    render();
                } catch (err) {
                    state.authMessage = { type: 'error', text: err.message };
                    render();
                }
            });
            return;
        }

        // Default: Username + Password Login View
        root.innerHTML = `
            <div class="auth-screen">
                <div class="auth-card">
                    <div class="auth-row-between" style="margin-bottom:1rem;">
                        <div class="auth-brand" style="margin-bottom:0;">
                            <div class="auth-logo"><i class="fa-solid fa-shield-halved"></i></div>
                            <div>
                                <h1>Sai Srinivasa Automobiles</h1>
                                <p>Private Owner Console</p>
                            </div>
                        </div>
                        ${renderThemeToggleBtn()}
                    </div>

                    <div class="auth-badge">
                        <i class="fa-solid fa-lock"></i>
                        Authorized Owner Only
                    </div>

                    <h2 class="auth-title">Owner Login</h2>
                    <p class="auth-subtitle">
                        Sign in with RamBabu’s owner username and password. Access is strictly limited to the single authorized owner account.
                    </p>

                    ${msg}

                    <form id="form-owner-login" novalidate>
                        <div class="field">
                            <label for="owner-username-input">Username</label>
                            <input
                                id="owner-username-input"
                                type="text"
                                autocomplete="username"
                                autocapitalize="none"
                                spellcheck="false"
                                placeholder="Enter username"
                                value="${escapeHtml(state.pendingUsername)}"
                                required
                            />
                        </div>
                        <div class="field">
                            <label for="owner-password-input">Password</label>
                            <div class="password-wrap">
                                <input
                                    id="owner-password-input"
                                    type="${state.showPassword ? 'text' : 'password'}"
                                    autocomplete="current-password"
                                    placeholder="Enter password"
                                    required
                                />
                                <button
                                    type="button"
                                    class="pw-toggle"
                                    data-toggle-pw="owner-password-input"
                                    aria-label="${state.showPassword ? 'Hide password' : 'Show password'}"
                                    aria-pressed="${state.showPassword ? 'true' : 'false'}"
                                >
                                    <i class="fa-solid ${state.showPassword ? 'fa-eye-slash' : 'fa-eye'}"></i>
                                </button>
                            </div>
                        </div>

                        <div class="auth-row-between">
                            <span>Protected by Supabase Auth</span>
                            <button type="button" class="text-link-btn" id="btn-forgot-password">Forgot password?</button>
                        </div>

                        <button type="submit" class="btn btn-primary btn-block" id="btn-secure-login" ${state.authLoading ? 'disabled' : ''}>
                            <i class="fa-solid ${state.authLoading ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'}"></i>
                            ${state.authLoading ? 'Signing in...' : 'Secure Login'}
                        </button>
                    </form>

                    <div class="auth-footer">
                        <span>Single Authorized Owner: ${escapeHtml((state.status && state.status.ownerDisplayName) || 'RamBabu')}</span>
                        <a href="/"><i class="fa-solid fa-arrow-left"></i> Public Site</a>
                    </div>
                </div>
            </div>
        `;

        bindThemeControls(root);
        bindPasswordToggles(root);
        bindAuthInputFocusScroll(root);

        document.getElementById('btn-forgot-password').addEventListener('click', () => {
            const currentUser = document.getElementById('owner-username-input').value.trim();
            if (currentUser) state.pendingUsername = currentUser;
            state.authView = 'recover';
            state.authMessage = null;
            render();
        });

        document.getElementById('form-owner-login').addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('owner-username-input').value.trim();
            const password = document.getElementById('owner-password-input').value;
            state.pendingUsername = username;

            if (!username || !password) {
                state.authMessage = { type: 'error', text: 'Please enter both username and password.' };
                render();
                return;
            }

            const btn = document.getElementById('btn-secure-login');
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...';

            try {
                const data = await apiFetch('/api/owner/login', {
                    method: 'POST',
                    body: JSON.stringify({ username, password })
                });
                state.accessToken = data.accessToken;
                state.refreshToken = data.refreshToken;
                state.owner = data.owner;
                state.authMessage = null;
                state.pendingUsername = '';
                state.activeTab = 'overview';
                await loadActiveTabData();
                render();
                showToast(`Welcome back, ${data.owner.displayName}!`, 'success');
            } catch (err) {
                state.authMessage = { type: 'error', text: err.message || 'Invalid username or password.' };
                render();
            }
        });
    }

    /* ========================================================================
       DATA LOADING
    ======================================================================== */
    async function loadActiveTabData() {
        if (!state.accessToken) return;
        try {
            if (state.activeTab === 'overview') {
                const res = await apiFetch('/api/owner/overview');
                state.overview = res;
            } else if (state.activeTab === 'parts') {
                const params = new URLSearchParams({
                    vehicle: state.filters.partVehicle || 'All',
                    category: state.filters.partCategory || 'All',
                    search: state.filters.partSearch || ''
                });
                const [partsRes, catRes] = await Promise.all([
                    apiFetch(`/api/owner/parts?${params.toString()}`),
                    apiFetch('/api/owner/categories')
                ]);
                state.parts = partsRes.data || [];
                state.catalogSource = partsRes.catalogSource || 'catalog';
                state.categories = catRes.data || [];
            } else if (state.activeTab === 'payments') {
                // Payments section is currently Coming Soon — no fake records or unnecessary calls.
                return;
            } else if (state.activeTab === 'customers') {
                const res = await apiFetch(`/api/owner/customers?search=${encodeURIComponent(state.filters.customerSearch)}`);
                state.customers = res.data || [];
            } else if (state.activeTab === 'requests') {
                const res = await apiFetch(`/api/owner/requests?status=${encodeURIComponent(state.filters.requestStatus)}&search=${encodeURIComponent(state.filters.requestSearch)}`);
                state.requests = res.data || [];
            } else if (state.activeTab === 'settings') {
                const res = await apiFetch('/api/owner/profile');
                state.owner = res.profile;
            }
        } catch (err) {
            if (err.message !== 'Session expired' && err.message !== 'Unauthorized') {
                showToast(err.message, 'error');
            }
        }
    }

    async function switchTab(tab) {
        state.activeTab = tab;
        await loadActiveTabData();
        render();
        window.scrollTo({ top: 0, behavior: 'auto' });
    }

    /* ========================================================================
       TAB RENDERERS
    ======================================================================== */
    function renderOverviewTab() {
        const m = (state.overview && state.overview.metrics) || {};
        const recentPayments = (state.overview && state.overview.recentPayments) || [];
        const recentRequests = (state.overview && state.overview.recentRequests) || [];
        const dbNotice = state.overview && state.overview.dbNotInitialized
            ? `<div class="auth-alert info">
                   <i class="fa-solid fa-circle-info"></i>
                   <span>Spare parts and customer inquiries are connected to your live website catalog. Optional Customers and Payments tables are not enabled yet.</span>
               </div>`
            : '';

        return `
            ${dbNotice}
            <div class="metrics-grid">
                <div class="metric-card">
                    <div class="metric-top">
                        <div class="metric-label">Active Spare Parts</div>
                        <div class="metric-icon"><i class="fa-solid fa-gears"></i></div>
                    </div>
                    <div class="metric-value">${Number(m.totalActiveParts || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-top">
                        <div class="metric-label">Pending Requests</div>
                        <div class="metric-icon"><i class="fa-solid fa-inbox"></i></div>
                    </div>
                    <div class="metric-value" style="color:${Number(m.pendingRequests || 0) > 0 ? 'var(--ow-amber-text)' : 'var(--ow-text)'};">${Number(m.pendingRequests || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-top">
                        <div class="metric-label">Recorded Payments</div>
                        <div class="metric-icon"><i class="fa-solid fa-receipt"></i></div>
                    </div>
                    <div class="metric-value" style="color:var(--ow-green-text);">${formatCurrency(m.totalRecordedPayments || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-top">
                        <div class="metric-label">Saved Customers</div>
                        <div class="metric-icon"><i class="fa-solid fa-users"></i></div>
                    </div>
                    <div class="metric-value">${Number(m.totalCustomers || 0)}</div>
                </div>
            </div>

            <div class="two-col">
                <div class="panel">
                    <div class="panel-head">
                        <h2>Recent Offline Payments</h2>
                        <button type="button" class="btn btn-secondary btn-sm" data-goto-tab="payments">Payments</button>
                    </div>
                    ${recentPayments.length === 0 ? `<div class="empty-state">No offline payments recorded yet.</div>` : `
                        <div class="mobile-card-list">
                            ${recentPayments.map((p) => `
                                <div class="item-card">
                                    <div class="item-card-footer" style="border-top:none;padding-top:0;">
                                        <div>
                                            <div class="item-card-title">${escapeHtml(p.customer_name)}</div>
                                            <div class="item-card-sub">${escapeHtml(p.payment_method)} • ${formatDate(p.payment_date)}</div>
                                        </div>
                                        <div style="text-align:right;">
                                            <strong>${formatCurrency(p.amount)}</strong>
                                            ${p.status === 'Voided' ? `<div><span class="badge red">Voided</span></div>` : ''}
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        <div class="desktop-table-wrap">
                            <table>
                                <thead><tr><th>Customer</th><th>Amount</th><th>Date</th></tr></thead>
                                <tbody>
                                    ${recentPayments.map((p) => `
                                        <tr>
                                            <td><strong>${escapeHtml(p.customer_name)}</strong><div class="muted">${escapeHtml(p.payment_method)}</div></td>
                                            <td><strong>${formatCurrency(p.amount)}</strong>${p.status === 'Voided' ? ' <span class="badge red">Voided</span>' : ''}</td>
                                            <td class="muted">${formatDate(p.payment_date)}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
                </div>

                <div class="panel">
                    <div class="panel-head">
                        <h2>Recent Customer Requests</h2>
                        <button type="button" class="btn btn-secondary btn-sm" data-goto-tab="requests">Manage</button>
                    </div>
                    ${recentRequests.length === 0 ? `<div class="empty-state">No customer inquiries yet.</div>` : `
                        <div class="mobile-card-list">
                            ${recentRequests.map((r) => `
                                <div class="item-card">
                                    <div class="item-card-footer" style="border-top:none;padding-top:0;">
                                        <div style="min-width:0;">
                                            <div class="item-card-title">${escapeHtml(r.customer_name)}</div>
                                            <div class="item-card-sub">${escapeHtml(r.mobile_number)}</div>
                                        </div>
                                        <span class="badge ${getRequestBadgeClass(r.status)}">${escapeHtml(r.status)}</span>
                                    </div>
                                    <div class="item-card-desc">
                                        <strong>${escapeHtml(r.part_name)}</strong>
                                        <span class="muted"> • ${escapeHtml(r.vehicle_type)}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        <div class="desktop-table-wrap">
                            <table>
                                <thead><tr><th>Customer</th><th>Part</th><th>Status</th></tr></thead>
                                <tbody>
                                    ${recentRequests.map((r) => `
                                        <tr>
                                            <td><strong>${escapeHtml(r.customer_name)}</strong><div class="muted">${escapeHtml(r.mobile_number)}</div></td>
                                            <td>${escapeHtml(r.part_name)}<div class="muted">${escapeHtml(r.vehicle_type)}</div></td>
                                            <td><span class="badge ${getRequestBadgeClass(r.status)}">${escapeHtml(r.status)}</span></td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
                </div>
            </div>
        `;
    }

    function renderPartsTab() {
        const categoryNames = getUniqueCategoryNames();
        const activeCategory = state.filters.partCategory || 'All';
        const hasFilters = Boolean(state.filters.partSearch) || state.filters.partVehicle !== 'All' || activeCategory !== 'All';

        return `
            <div class="panel">
                <div class="panel-head">
                    <h2>Categories (${categoryNames.length})</h2>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-add-category">
                        <i class="fa-solid fa-plus"></i> Add Category
                    </button>
                </div>
                ${state.categories.length === 0
                    ? `<div class="muted">Categories appear automatically from your spare parts catalog.</div>`
                    : `<div class="cat-chips">
                        ${state.categories.map((c) => `
                            <span class="cat-chip">
                                <span><strong>${escapeHtml(c.name)}</strong> <span class="muted">(${escapeHtml(c.vehicle_type)})</span></span>
                                ${c.derived ? '' : `<button type="button" data-del-category="${escapeHtml(c.id)}" aria-label="Delete category"><i class="fa-solid fa-xmark"></i></button>`}
                            </span>
                        `).join('')}
                    </div>`}
            </div>

            <div class="panel">
                <div class="panel-head">
                    <h2>Spare Parts (${state.parts.length})</h2>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-part">
                        <i class="fa-solid fa-plus"></i> Add Part
                    </button>
                </div>

                <div class="toolbar">
                    <input type="search" id="parts-search" placeholder="Search part name, Telugu name, model..." value="${escapeHtml(state.filters.partSearch)}" />
                    <div class="toolbar-row">
                        <select id="parts-vehicle" aria-label="Filter by vehicle type">
                            <option value="All" ${state.filters.partVehicle === 'All' ? 'selected' : ''}>All Vehicles</option>
                            <option value="Two Wheeler" ${state.filters.partVehicle === 'Two Wheeler' ? 'selected' : ''}>Two Wheeler</option>
                            <option value="Four Wheeler" ${state.filters.partVehicle === 'Four Wheeler' ? 'selected' : ''}>Four Wheeler</option>
                            <option value="Tractor" ${state.filters.partVehicle === 'Tractor' ? 'selected' : ''}>Tractor</option>
                        </select>
                        <select id="parts-category" aria-label="Filter by category">
                            <option value="All" ${activeCategory === 'All' ? 'selected' : ''}>All Categories</option>
                            ${categoryNames.map((cat) => `<option value="${escapeHtml(cat)}" ${activeCategory.toLowerCase() === cat.toLowerCase() ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="row-actions">
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-parts">
                            <i class="fa-solid fa-filter"></i> Filter
                        </button>
                        ${hasFilters ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-reset-parts">Reset</button>` : ''}
                    </div>
                </div>

                ${state.parts.length === 0
                    ? `<div class="empty-state">No spare parts match your current search or filter.</div>`
                    : `
                        <div class="mobile-card-list">
                            ${state.parts.map((p) => {
                                const avText = p.availability || 'Confirm with Shop';
                                const avClass = getAvailabilityBadgeClass(avText);
                                const priceText = p.price || 'Contact Shop';
                                const descText = String(p.description || '').trim();
                                return `
                                    <article class="item-card">
                                        <div class="part-card-top">
                                            ${renderThumbHtml(p.image_url, p.name, 'thumb-lg')}
                                            <div class="item-card-body">
                                                <h3 class="item-card-title">${escapeHtml(p.name)}</h3>
                                                <div class="item-card-sub">
                                                    ${escapeHtml(p.category || 'General')}${p.telugu_name ? ` • ${escapeHtml(p.telugu_name)}` : ''}
                                                </div>
                                                <div class="item-meta-row" style="margin-top:0.45rem;">
                                                    <span class="badge blue">${escapeHtml(p.vehicle_type)}</span>
                                                    <span class="badge ${avClass}">${escapeHtml(avText)}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="item-meta-row">
                                            <span class="muted">Price:</span>
                                            <strong style="font-size:0.86rem;">${escapeHtml(priceText)}</strong>
                                        </div>
                                        ${descText ? `<p class="item-card-desc">${escapeHtml(descText.length > 160 ? `${descText.slice(0, 157)}...` : descText)}</p>` : ''}
                                        <div class="item-card-actions">
                                            <button type="button" class="btn btn-secondary btn-sm" data-edit-part="${escapeHtml(p.id)}">
                                                <i class="fa-solid fa-pen"></i> Edit
                                            </button>
                                            <button type="button" class="btn btn-danger btn-sm" data-delete-part="${escapeHtml(p.id)}">
                                                <i class="fa-solid fa-trash"></i> Delete
                                            </button>
                                        </div>
                                    </article>
                                `;
                            }).join('')}
                        </div>

                        <div class="desktop-table-wrap">
                            <table>
                                <thead>
                                    <tr><th>Part</th><th>Vehicle</th><th>Price</th><th>Availability</th><th>Actions</th></tr>
                                </thead>
                                <tbody>
                                    ${state.parts.map((p) => {
                                        const avText = p.availability || 'Confirm with Shop';
                                        const avClass = getAvailabilityBadgeClass(avText);
                                        const priceText = p.price || 'Contact Shop';
                                        const descText = String(p.description || '').trim();
                                        return `
                                            <tr>
                                                <td>
                                                    <div style="display:flex;gap:0.7rem;align-items:flex-start;">
                                                        ${renderThumbHtml(p.image_url, p.name)}
                                                        <div style="min-width:0;">
                                                            <strong>${escapeHtml(p.name)}</strong>
                                                            <div class="muted">${escapeHtml(p.category || 'General')}${p.telugu_name ? ` • ${escapeHtml(p.telugu_name)}` : ''}</div>
                                                            ${descText ? `<div class="muted" style="margin-top:0.2rem;max-width:340px;">${escapeHtml(descText.length > 110 ? `${descText.slice(0, 107)}...` : descText)}</div>` : ''}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>${escapeHtml(p.vehicle_type)}</td>
                                                <td>${escapeHtml(priceText)}</td>
                                                <td><span class="badge ${avClass}">${escapeHtml(avText)}</span></td>
                                                <td>
                                                    <div class="row-actions">
                                                        <button type="button" class="btn btn-secondary btn-sm" data-edit-part="${escapeHtml(p.id)}">Edit</button>
                                                        <button type="button" class="btn btn-danger btn-sm" data-delete-part="${escapeHtml(p.id)}">Delete</button>
                                                    </div>
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
            </div>
        `;
    }

    function renderPaymentsTab() {
        return `
            <div class="coming-soon-panel">
                <div class="coming-soon-icon" aria-hidden="true">
                    <i class="fa-solid fa-clock"></i>
                </div>
                <div class="auth-badge warning" style="margin-bottom:0.8rem;">
                    <i class="fa-solid fa-hourglass-half"></i>
                    Coming Soon
                </div>
                <h2>Payment Management – Coming Soon</h2>
                <p>
                    Payment tracking and offline billing features are planned for a future update. No payment records or bank details are currently stored here.
                </p>
                <div class="coming-soon-list">
                    <span><i class="fa-solid fa-circle-check"></i> Offline cash &amp; in-shop UPI ledger</span>
                    <span><i class="fa-solid fa-circle-check"></i> Customer bill reference &amp; history</span>
                    <span><i class="fa-solid fa-circle-check"></i> Exportable monthly summaries</span>
                </div>
            </div>
        `;
    }

    function renderCustomersTab() {
        return `
            <div class="panel">
                <div class="panel-head">
                    <h2>Customers (${state.customers.length})</h2>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-customer">
                        <i class="fa-solid fa-user-plus"></i> Add Customer
                    </button>
                </div>

                <div class="toolbar">
                    <input type="search" id="customers-search" placeholder="Search customer name, phone, vehicle..." value="${escapeHtml(state.filters.customerSearch)}" />
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-customers">Search</button>
                </div>

                ${state.customers.length === 0
                    ? `<div class="empty-state">No customers saved yet.</div>`
                    : `
                        <div class="mobile-card-list">
                            ${state.customers.map((c) => `
                                <article class="item-card">
                                    <div>
                                        <h3 class="item-card-title">${escapeHtml(c.full_name)}</h3>
                                        <div class="item-card-sub">
                                            ${escapeHtml(c.phone_number)}${c.alternate_phone ? ` • ${escapeHtml(c.alternate_phone)}` : ''}
                                        </div>
                                    </div>
                                    ${c.vehicle_details ? `<div class="item-card-desc"><strong>Vehicle:</strong> ${escapeHtml(c.vehicle_details)}</div>` : ''}
                                    ${c.notes ? `<div class="item-card-desc muted">${escapeHtml(c.notes)}</div>` : ''}
                                    <div class="item-card-actions">
                                        <button type="button" class="btn btn-secondary btn-sm" data-cust-history="${escapeHtml(c.id)}">
                                            <i class="fa-solid fa-clock-rotate-left"></i> History
                                        </button>
                                        <button type="button" class="btn btn-secondary btn-sm" data-edit-customer="${escapeHtml(c.id)}">
                                            <i class="fa-solid fa-pen"></i> Edit
                                        </button>
                                    </div>
                                </article>
                            `).join('')}
                        </div>

                        <div class="desktop-table-wrap">
                            <table>
                                <thead><tr><th>Name</th><th>Phone</th><th>Vehicle Details</th><th>Notes</th><th>Actions</th></tr></thead>
                                <tbody>
                                    ${state.customers.map((c) => `
                                        <tr>
                                            <td><strong>${escapeHtml(c.full_name)}</strong></td>
                                            <td>${escapeHtml(c.phone_number)}${c.alternate_phone ? `<div class="muted">${escapeHtml(c.alternate_phone)}</div>` : ''}</td>
                                            <td>${escapeHtml(c.vehicle_details || '—')}</td>
                                            <td class="muted">${escapeHtml(c.notes || '—')}</td>
                                            <td>
                                                <div class="row-actions">
                                                    <button type="button" class="btn btn-secondary btn-sm" data-cust-history="${escapeHtml(c.id)}">History</button>
                                                    <button type="button" class="btn btn-secondary btn-sm" data-edit-customer="${escapeHtml(c.id)}">Edit</button>
                                                </div>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
            </div>
        `;
    }

    function renderRequestsTab() {
        const statuses = ['Pending', 'Contacted', 'Available', 'Not Available', 'Completed', 'Cancelled'];
        return `
            <div class="panel">
                <div class="panel-head">
                    <h2>Customer Inquiries (${state.requests.length})</h2>
                </div>
                <div class="toolbar">
                    <input type="search" id="requests-search" placeholder="Search customer, part, phone..." value="${escapeHtml(state.filters.requestSearch)}" />
                    <select id="requests-status" aria-label="Filter by request status">
                        <option value="All" ${state.filters.requestStatus === 'All' ? 'selected' : ''}>All Statuses</option>
                        ${statuses.map((s) => `<option value="${s}" ${state.filters.requestStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-requests">Filter</button>
                </div>

                ${state.requests.length === 0
                    ? `<div class="empty-state">No customer requests match your filter.</div>`
                    : `
                        <div class="mobile-card-list">
                            ${state.requests.map((r) => `
                                <article class="item-card">
                                    <div class="item-card-footer" style="border-top:none;padding-top:0;">
                                        <div style="min-width:0;">
                                            <h3 class="item-card-title">${escapeHtml(r.customer_name)}</h3>
                                            <div class="item-card-sub">${escapeHtml(r.mobile_number)} • ${formatDate(r.created_at)}</div>
                                        </div>
                                        <span class="badge ${getRequestBadgeClass(r.status)}">${escapeHtml(r.status)}</span>
                                    </div>
                                    <div class="item-card-desc">
                                        <strong>${escapeHtml(r.part_name)}</strong>
                                        <div class="muted">${escapeHtml(r.vehicle_type)}${r.vehicle_model ? ` • ${escapeHtml(r.vehicle_model)}` : ''} • Qty: ${Number(r.quantity || 1)}</div>
                                        ${r.description ? `<div class="muted" style="margin-top:0.25rem;">${escapeHtml(r.description)}</div>` : ''}
                                    </div>
                                    <div class="field" style="margin-bottom:0;">
                                        <label style="font-size:0.74rem;">Update Status</label>
                                        <select data-req-status="${escapeHtml(r.id)}" style="min-height:40px;padding:0.45rem 0.7rem;">
                                            ${statuses.map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                                        </select>
                                    </div>
                                </article>
                            `).join('')}
                        </div>

                        <div class="desktop-table-wrap">
                            <table>
                                <thead><tr><th>Date</th><th>Customer</th><th>Requested Part</th><th>Qty</th><th>Status</th><th>Update</th></tr></thead>
                                <tbody>
                                    ${state.requests.map((r) => `
                                        <tr>
                                            <td class="muted">${formatDate(r.created_at)}</td>
                                            <td><strong>${escapeHtml(r.customer_name)}</strong><div class="muted">${escapeHtml(r.mobile_number)}</div></td>
                                            <td>
                                                <strong>${escapeHtml(r.part_name)}</strong>
                                                <div class="muted">${escapeHtml(r.vehicle_type)}${r.vehicle_model ? ` • ${escapeHtml(r.vehicle_model)}` : ''}</div>
                                                ${r.description ? `<div class="muted">${escapeHtml(r.description)}</div>` : ''}
                                            </td>
                                            <td>${Number(r.quantity || 1)}</td>
                                            <td><span class="badge ${getRequestBadgeClass(r.status)}">${escapeHtml(r.status)}</span></td>
                                            <td>
                                                <select data-req-status="${escapeHtml(r.id)}" style="padding:0.4rem 0.55rem;border-radius:8px;background:var(--ow-surface-2);color:var(--ow-text);border:1px solid var(--ow-border-strong);">
                                                    ${statuses.map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                                                </select>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
            </div>
        `;
    }

    function renderSettingsTab() {
        const o = state.owner || {};
        const isDark = state.theme !== 'light';
        return `
            <div class="panel">
                <div class="panel-head"><h2>Appearance</h2></div>
                <div class="theme-setting-row">
                    <div>
                        <strong style="display:block;font-size:0.92rem;">Owner Dashboard Theme</strong>
                        <span class="muted">Applies only to the Owner Dashboard. Public website stays unchanged.</span>
                    </div>
                    <div class="theme-pill-group" role="group" aria-label="Choose Owner Dashboard theme">
                        <button type="button" class="theme-pill-btn ${isDark ? 'active' : ''}" data-set-theme="dark" aria-pressed="${isDark ? 'true' : 'false'}">
                            <i class="fa-solid fa-moon"></i> Dark
                        </button>
                        <button type="button" class="theme-pill-btn ${!isDark ? 'active' : ''}" data-set-theme="light" aria-pressed="${!isDark ? 'true' : 'false'}">
                            <i class="fa-solid fa-sun"></i> Light
                        </button>
                    </div>
                </div>
            </div>

            <div class="two-col">
                <div class="panel">
                    <div class="panel-head"><h2>Owner Profile &amp; Shop Details</h2></div>
                    <form id="form-owner-profile">
                        <div class="field">
                            <label for="prof-name">Owner Display Name</label>
                            <input id="prof-name" type="text" required value="${escapeHtml(o.displayName || 'RamBabu')}" />
                        </div>
                        <div class="field">
                            <label for="prof-hours">Business Hours</label>
                            <input id="prof-hours" type="text" value="${escapeHtml(o.businessHours || '7:30 AM – 8:30 PM (Open Daily)')}" />
                        </div>
                        <div class="field">
                            <label for="prof-address">Shop Address</label>
                            <textarea id="prof-address">${escapeHtml(o.businessAddress || '')}</textarea>
                        </div>
                        <button type="submit" class="btn btn-primary">Save Profile Details</button>
                    </form>
                </div>

                <div class="panel">
                    <div class="panel-head"><h2>Login Username</h2></div>
                    <p class="muted" style="margin-top:0;line-height:1.5;">
                        Current username: <strong style="color:var(--ow-text);">${escapeHtml(o.username || '')}</strong><br/>
                        Recovery email: <strong style="color:var(--ow-text);">${escapeHtml(o.emailMasked || '••••@••••')}</strong>
                    </p>
                    <form id="form-change-username">
                        <div class="field">
                            <label for="new-owner-username">New Username</label>
                            <input id="new-owner-username" type="text" autocomplete="username" autocapitalize="none" required placeholder="lowercase letters, numbers, . _ -" minlength="3" maxlength="40" />
                        </div>
                        <div class="field">
                            <label for="username-current-pw">Confirm Current Password</label>
                            <div class="password-wrap">
                                <input id="username-current-pw" type="password" autocomplete="current-password" required placeholder="Enter current password" />
                                <button type="button" class="pw-toggle" data-toggle-pw="username-current-pw" aria-label="Show password" aria-pressed="false">
                                    <i class="fa-solid fa-eye"></i>
                                </button>
                            </div>
                        </div>
                        <button type="submit" class="btn btn-secondary">Update Username</button>
                    </form>
                </div>
            </div>

            <div class="panel">
                <div class="panel-head"><h2>Change Password &amp; Session</h2></div>
                <form id="form-change-password" style="max-width:520px;">
                    <div class="field">
                        <label for="pw-current">Current Password</label>
                        <div class="password-wrap">
                            <input id="pw-current" type="password" autocomplete="current-password" required placeholder="Enter current password" />
                            <button type="button" class="pw-toggle" data-toggle-pw="pw-current" aria-label="Show password" aria-pressed="false">
                                <i class="fa-solid fa-eye"></i>
                            </button>
                        </div>
                    </div>
                    <div class="form-grid cols-2">
                        <div class="field">
                            <label for="pw-new">New Password (10+ chars)</label>
                            <div class="password-wrap">
                                <input id="pw-new" type="password" autocomplete="new-password" minlength="10" required placeholder="New password" />
                                <button type="button" class="pw-toggle" data-toggle-pw="pw-new" aria-label="Show password" aria-pressed="false">
                                    <i class="fa-solid fa-eye"></i>
                                </button>
                            </div>
                        </div>
                        <div class="field">
                            <label for="pw-confirm">Confirm New Password</label>
                            <div class="password-wrap">
                                <input id="pw-confirm" type="password" autocomplete="new-password" minlength="10" required placeholder="Confirm password" />
                                <button type="button" class="pw-toggle" data-toggle-pw="pw-confirm" aria-label="Show password" aria-pressed="false">
                                    <i class="fa-solid fa-eye"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="row-actions" style="margin-top:0.5rem;">
                        <button type="submit" class="btn btn-primary">Update Password</button>
                        <button type="button" class="btn btn-danger" id="btn-logout-settings">
                            <i class="fa-solid fa-right-from-bracket"></i> Sign Out Securely
                        </button>
                    </div>
                </form>
            </div>
        `;
    }

    /* ========================================================================
       RENDER: DASHBOARD SHELL
    ======================================================================== */
    function renderDashboard() {
        const navItems = [
            { id: 'overview', icon: 'fa-chart-line', label: 'Overview', short: 'Home' },
            { id: 'parts', icon: 'fa-gears', label: 'Spare Parts', short: 'Parts' },
            { id: 'payments', icon: 'fa-receipt', label: 'Payments', short: 'Pay' },
            { id: 'customers', icon: 'fa-users', label: 'Customers', short: 'People' },
            { id: 'requests', icon: 'fa-inbox', label: 'Requests', short: 'Req' },
            { id: 'settings', icon: 'fa-user-gear', label: 'Account Details', short: 'Account' }
        ];

        const activeObj = navItems.find((n) => n.id === state.activeTab) || navItems[0];
        let body = '';
        if (state.activeTab === 'overview') body = renderOverviewTab();
        else if (state.activeTab === 'parts') body = renderPartsTab();
        else if (state.activeTab === 'payments') body = renderPaymentsTab();
        else if (state.activeTab === 'customers') body = renderCustomersTab();
        else if (state.activeTab === 'requests') body = renderRequestsTab();
        else if (state.activeTab === 'settings') body = renderSettingsTab();

        root.innerHTML = `
            <div class="app-shell">
                <aside class="sidebar">
                    <div class="auth-brand" style="margin-bottom:0.25rem;">
                        <div class="auth-logo" style="width:42px;height:42px;font-size:1.05rem;"><i class="fa-solid fa-screwdriver-wrench"></i></div>
                        <div>
                            <h1 style="font-size:1rem;">Sai Srinivasa</h1>
                            <p>Owner: ${escapeHtml((state.owner && state.owner.displayName) || 'RamBabu')}</p>
                        </div>
                    </div>
                    <nav class="sidebar-nav" aria-label="Owner dashboard navigation">
                        ${navItems.map((n) => `
                            <button type="button" class="nav-btn ${state.activeTab === n.id ? 'active' : ''}" data-nav="${n.id}">
                                <i class="fa-solid ${n.icon}"></i>
                                <span>${n.label}</span>
                            </button>
                        `).join('')}
                    </nav>
                    <div style="display:flex;flex-direction:column;gap:0.45rem;margin-top:1rem;">
                        <a href="/" class="btn btn-secondary btn-sm"><i class="fa-solid fa-globe"></i> Public Site</a>
                        <button type="button" class="btn btn-danger btn-sm" id="btn-logout-sidebar"><i class="fa-solid fa-right-from-bracket"></i> Sign Out</button>
                    </div>
                </aside>

                <div class="main-area">
                    <header class="topbar">
                        <div class="topbar-left">
                            <div class="mobile-brand-mark" aria-hidden="true">
                                <i class="fa-solid fa-screwdriver-wrench"></i>
                            </div>
                            <div class="topbar-text">
                                <h1 class="topbar-title">${escapeHtml(activeObj.label)}</h1>
                                <p class="topbar-sub">Sai Srinivasa Automobiles</p>
                            </div>
                        </div>
                        <div class="topbar-actions">
                            ${renderThemeToggleBtn()}
                            <button type="button" class="btn btn-secondary btn-icon" id="btn-refresh-tab" aria-label="Refresh" title="Refresh">
                                <i class="fa-solid fa-rotate"></i>
                            </button>
                            <button type="button" class="btn btn-danger btn-icon" id="btn-logout-top" aria-label="Sign Out" title="Sign Out">
                                <i class="fa-solid fa-right-from-bracket"></i>
                            </button>
                        </div>
                    </header>

                    <main class="content">${body}</main>
                </div>

                <nav class="mobile-tabs" aria-label="Mobile dashboard navigation">
                    ${navItems.map((n) => `
                        <button type="button" class="tab-btn ${state.activeTab === n.id ? 'active' : ''}" data-nav="${n.id}" aria-label="${escapeHtml(n.label)}">
                            <i class="fa-solid ${n.icon}"></i>
                            <span>${n.short}</span>
                        </button>
                    `).join('')}
                </nav>
            </div>
        `;

        bindDashboardEvents();
    }

    async function doLogout() {
        try {
            await apiFetch('/api/owner/logout', { method: 'POST' });
        } catch { /* ignore */ }
        clearSession(null);
        showToast('Signed out safely.', 'success');
    }

    /* ========================================================================
       MODALS: SPARE PART (ADD/EDIT + IMAGE UPLOAD/PREVIEW), CUSTOMER
    ======================================================================== */
    function openPartModal(existingPart) {
        const isEdit = Boolean(existingPart);
        const p = existingPart || {};
        const initialAv = p.availability || 'Confirm with Shop';
        const initialPrice = p.price || 'Contact Shop';
        const initialImg = sanitizeUrl(p.image_url);
        const catNames = getUniqueCategoryNames();

        openModal(isEdit ? 'Edit Spare Part' : 'Add Spare Part', `
            <form id="form-part-modal">
                <div class="form-grid cols-2">
                    <div class="field">
                        <label>Part Name *</label>
                        <input name="name" required value="${escapeHtml(p.name || '')}" placeholder="e.g. Clutch Plate Set" />
                    </div>
                    <div class="field">
                        <label>Telugu Name</label>
                        <input name="telugu_name" value="${escapeHtml(p.telugu_name || '')}" placeholder="Optional" />
                    </div>
                    <div class="field">
                        <label>Vehicle Type *</label>
                        <select name="vehicle_type" required>
                            ${['Two Wheeler', 'Four Wheeler', 'Tractor'].map((v) => `<option value="${v}" ${p.vehicle_type === v ? 'selected' : ''}>${v}</option>`).join('')}
                        </select>
                    </div>
                    <div class="field">
                        <label>Category *</label>
                        <input name="category" required list="cat-suggestions" value="${escapeHtml(p.category || 'General')}" />
                        <datalist id="cat-suggestions">
                            ${catNames.map((name) => `<option value="${escapeHtml(name)}"></option>`).join('')}
                        </datalist>
                    </div>
                    <div class="field">
                        <label>Price Display</label>
                        <input name="price" placeholder="Contact Shop or ₹450" value="${escapeHtml(initialPrice)}" />
                    </div>
                    <div class="field">
                        <label>Availability</label>
                        <select name="availability">
                            ${['Confirm with Shop', 'Available', 'Low Stock', 'Out of Stock'].map((a) => `<option value="${a}" ${initialAv === a ? 'selected' : ''}>${a}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="field">
                    <label>Compatible Models</label>
                    <input name="compatible_models" value="${escapeHtml(p.compatible_models || '')}" placeholder="e.g. Hero Splendor, Mahindra 575" />
                </div>
                <div class="field">
                    <label>Description</label>
                    <textarea name="description" placeholder="Part details and fitment notes">${escapeHtml(p.description || '')}</textarea>
                </div>

                <div class="img-preview-box" id="modal-img-preview-box">
                    ${renderThumbHtml(initialImg, p.name || 'Preview', 'thumb-lg')}
                    <div style="min-width:0;flex:1;">
                        <strong style="font-size:0.86rem;display:block;">Part Image Preview</strong>
                        <span class="muted" id="modal-img-preview-label">${initialImg ? 'Image ready' : 'No image selected'}</span>
                    </div>
                </div>

                <div class="field">
                    <label>Part Image URL (or upload below)</label>
                    <input name="image_url" id="modal-part-img-url" value="${escapeHtml(p.image_url || '')}" placeholder="https://... or /uploads/parts/..." />
                </div>
                <div class="field">
                    <label>Upload Photo from Phone / Gallery (JPG, PNG, WebP, max 5MB)</label>
                    <input type="file" id="modal-part-img-file" accept="image/jpeg,image/png,image/webp" />
                </div>
                <div class="row-actions" style="justify-content:flex-end;margin-top:0.5rem;">
                    <button type="button" class="btn btn-secondary" id="btn-part-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="btn-part-save">${isEdit ? 'Save Changes' : 'Add Part'}</button>
                </div>
            </form>
        `, (wrap) => {
            const urlInput = wrap.querySelector('#modal-part-img-url');
            const previewBox = wrap.querySelector('#modal-img-preview-box');

            function updatePreview(rawUrl, statusText) {
                const safe = sanitizeUrl(rawUrl);
                const thumbEl = previewBox.querySelector('.thumb');
                const nextThumb = document.createElement(safe ? 'img' : 'div');
                nextThumb.className = safe ? 'thumb thumb-lg' : 'thumb thumb-lg thumb-placeholder';
                if (safe) {
                    nextThumb.src = safe;
                    nextThumb.alt = 'Preview';
                } else {
                    nextThumb.innerHTML = '<i class="fa-solid fa-gears"></i>';
                }
                if (thumbEl) thumbEl.replaceWith(nextThumb);
                const lbl = previewBox.querySelector('#modal-img-preview-label');
                if (lbl) lbl.textContent = statusText || (safe ? 'Image ready' : 'No image selected');
            }

            urlInput.addEventListener('input', () => updatePreview(urlInput.value));
            wrap.querySelector('#btn-part-cancel').addEventListener('click', closeModal);
            wrap.querySelector('#modal-part-img-file').addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                const fd = new FormData();
                fd.append('image', file);
                try {
                    updatePreview(urlInput.value, 'Uploading image...');
                    showToast('Uploading image...', 'success');
                    const up = await apiFetch('/api/owner/parts/upload', { method: 'POST', body: fd });
                    urlInput.value = up.imageUrl;
                    updatePreview(up.imageUrl, 'Image uploaded');
                    showToast('Image uploaded.', 'success');
                } catch (err) {
                    updatePreview(urlInput.value, 'Upload failed');
                    showToast(err.message, 'error');
                }
            });
            wrap.querySelector('#form-part-modal').addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const payload = Object.fromEntries(fd.entries());
                const btn = wrap.querySelector('#btn-part-save');
                btn.disabled = true;
                try {
                    if (isEdit) {
                        await apiFetch(`/api/owner/parts/${encodeURIComponent(p.id)}`, { method: 'PUT', body: JSON.stringify(payload) });
                        showToast('Spare part updated.', 'success');
                    } else {
                        await apiFetch('/api/owner/parts', { method: 'POST', body: JSON.stringify(payload) });
                        showToast('Spare part added.', 'success');
                    }
                    closeModal();
                    await loadActiveTabData();
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                    btn.disabled = false;
                }
            });
        });
    }

    function openCustomerModal(existing) {
        const isEdit = Boolean(existing);
        const c = existing || {};
        openModal(isEdit ? 'Edit Customer' : 'Add Customer', `
            <form id="form-cust-modal">
                <div class="field"><label>Full Name *</label><input name="full_name" required value="${escapeHtml(c.full_name || '')}" /></div>
                <div class="form-grid cols-2">
                    <div class="field"><label>Phone Number *</label><input name="phone_number" required type="tel" value="${escapeHtml(c.phone_number || '')}" /></div>
                    <div class="field"><label>Alternate Phone</label><input name="alternate_phone" type="tel" value="${escapeHtml(c.alternate_phone || '')}" /></div>
                </div>
                <div class="field"><label>Vehicle Details</label><input name="vehicle_details" placeholder="e.g. Hero Splendor, Mahindra 575" value="${escapeHtml(c.vehicle_details || '')}" /></div>
                <div class="field"><label>Notes</label><textarea name="notes">${escapeHtml(c.notes || '')}</textarea></div>
                <div class="row-actions" style="justify-content:flex-end;">
                    <button type="button" class="btn btn-secondary" id="btn-cust-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Customer'}</button>
                </div>
            </form>
        `, (wrap) => {
            wrap.querySelector('#btn-cust-cancel').addEventListener('click', closeModal);
            wrap.querySelector('#form-cust-modal').addEventListener('submit', async (e) => {
                e.preventDefault();
                const payload = Object.fromEntries(new FormData(e.target).entries());
                try {
                    if (isEdit) {
                        await apiFetch(`/api/owner/customers/${encodeURIComponent(c.id)}`, { method: 'PUT', body: JSON.stringify(payload) });
                        showToast('Customer updated.', 'success');
                    } else {
                        await apiFetch('/api/owner/customers', { method: 'POST', body: JSON.stringify(payload) });
                        showToast('Customer saved.', 'success');
                    }
                    closeModal();
                    await loadActiveTabData();
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    }

    function bindDashboardEvents() {
        bindThemeControls(root);

        document.querySelectorAll('[data-nav]').forEach((btn) => {
            btn.addEventListener('click', () => switchTab(btn.dataset.nav));
        });
        document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
            btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
        });

        const refreshBtn = document.getElementById('btn-refresh-tab');
        if (refreshBtn) refreshBtn.addEventListener('click', async () => { await loadActiveTabData(); render(); });
        ['btn-logout-sidebar', 'btn-logout-top', 'btn-logout-settings'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', doLogout);
        });

        // Parts tab events
        const addCatBtn = document.getElementById('btn-add-category');
        if (addCatBtn) {
            addCatBtn.addEventListener('click', () => {
                openModal('Add Category', `
                    <form id="form-cat-modal">
                        <div class="field"><label>Category Name *</label><input name="name" required placeholder="e.g. Tyres & Tubes" /></div>
                        <div class="field"><label>Vehicle Type *</label>
                            <select name="vehicle_type" required>
                                <option value="Two Wheeler">Two Wheeler</option>
                                <option value="Four Wheeler">Four Wheeler</option>
                                <option value="Tractor">Tractor</option>
                            </select>
                        </div>
                        <div class="row-actions" style="justify-content:flex-end;">
                            <button type="submit" class="btn btn-primary">Save Category</button>
                        </div>
                    </form>
                `, (wrap) => {
                    wrap.querySelector('#form-cat-modal').addEventListener('submit', async (e) => {
                        e.preventDefault();
                        const payload = Object.fromEntries(new FormData(e.target).entries());
                        try {
                            await apiFetch('/api/owner/categories', { method: 'POST', body: JSON.stringify(payload) });
                            showToast('Category added.', 'success');
                            closeModal();
                            await loadActiveTabData();
                            render();
                        } catch (err) {
                            showToast(err.message, 'error');
                        }
                    });
                });
            });
        }
        document.querySelectorAll('[data-del-category]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    await apiFetch(`/api/owner/categories/${encodeURIComponent(btn.dataset.delCategory)}`, { method: 'DELETE' });
                    showToast('Category removed.', 'success');
                    await loadActiveTabData();
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        const addPartBtn = document.getElementById('btn-add-part');
        if (addPartBtn) addPartBtn.addEventListener('click', () => openPartModal(null));

        async function applyPartsFilters() {
            const searchEl = document.getElementById('parts-search');
            const vehicleEl = document.getElementById('parts-vehicle');
            const catEl = document.getElementById('parts-category');
            state.filters.partSearch = searchEl ? searchEl.value.trim() : '';
            state.filters.partVehicle = vehicleEl ? vehicleEl.value : 'All';
            state.filters.partCategory = catEl ? catEl.value : 'All';
            await loadActiveTabData();
            render();
        }

        const filterPartsBtn = document.getElementById('btn-filter-parts');
        if (filterPartsBtn) filterPartsBtn.addEventListener('click', applyPartsFilters);

        const partsSearchInput = document.getElementById('parts-search');
        if (partsSearchInput) {
            partsSearchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    applyPartsFilters();
                }
            });
        }

        const partsVehicleSel = document.getElementById('parts-vehicle');
        if (partsVehicleSel) partsVehicleSel.addEventListener('change', applyPartsFilters);

        const partsCatSel = document.getElementById('parts-category');
        if (partsCatSel) partsCatSel.addEventListener('change', applyPartsFilters);

        const resetPartsBtn = document.getElementById('btn-reset-parts');
        if (resetPartsBtn) {
            resetPartsBtn.addEventListener('click', async () => {
                state.filters.partSearch = '';
                state.filters.partVehicle = 'All';
                state.filters.partCategory = 'All';
                await loadActiveTabData();
                render();
            });
        }

        document.querySelectorAll('[data-edit-part]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.parts.find((p) => String(p.id) === String(btn.dataset.editPart));
                if (found) openPartModal(found);
            });
        });

        document.querySelectorAll('[data-delete-part]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.parts.find((p) => String(p.id) === String(btn.dataset.deletePart));
                if (!found) return;
                openModal('Delete Spare Part?', `
                    <p style="margin-top:0;">Permanently delete <strong>${escapeHtml(found.name)}</strong> from your catalog? This cannot be undone.</p>
                    <div class="row-actions" style="justify-content:flex-end;">
                        <button type="button" class="btn btn-secondary" id="btn-del-cancel">Cancel</button>
                        <button type="button" class="btn btn-danger" id="btn-del-confirm">Delete Permanently</button>
                    </div>
                `, (wrap) => {
                    wrap.querySelector('#btn-del-cancel').addEventListener('click', closeModal);
                    wrap.querySelector('#btn-del-confirm').addEventListener('click', async () => {
                        try {
                            await apiFetch(`/api/owner/parts/${encodeURIComponent(found.id)}`, { method: 'DELETE' });
                            showToast('Spare part deleted.', 'success');
                            closeModal();
                            await loadActiveTabData();
                            render();
                        } catch (err) {
                            showToast(err.message, 'error');
                        }
                    });
                });
            });
        });

        // Customers tab
        const addCustBtn = document.getElementById('btn-add-customer');
        if (addCustBtn) addCustBtn.addEventListener('click', () => openCustomerModal(null));
        const filterCustBtn = document.getElementById('btn-filter-customers');
        if (filterCustBtn) {
            filterCustBtn.addEventListener('click', async () => {
                state.filters.customerSearch = document.getElementById('customers-search').value.trim();
                await loadActiveTabData();
                render();
            });
        }
        document.querySelectorAll('[data-edit-customer]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.customers.find((c) => String(c.id) === String(btn.dataset.editCustomer));
                if (found) openCustomerModal(found);
            });
        });
        document.querySelectorAll('[data-cust-history]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    const res = await apiFetch(`/api/owner/customers/${encodeURIComponent(btn.dataset.custHistory)}/history`);
                    const payments = res.payments || [];
                    openModal(`History — ${res.customer.full_name}`, `
                        <p class="muted" style="margin-top:0;">${escapeHtml(res.customer.phone_number)} • ${escapeHtml(res.customer.vehicle_details || 'No vehicle recorded')}</p>
                        ${payments.length === 0 ? `<div class="empty-state">No recorded payments linked to this customer yet.</div>` : `
                            <div class="desktop-table-wrap" style="display:block;">
                                <table>
                                    <thead><tr><th>Date</th><th>Description</th><th>Amount</th></tr></thead>
                                    <tbody>
                                        ${payments.map((p) => `<tr><td>${formatDate(p.payment_date)}</td><td>${escapeHtml(p.description)}</td><td><strong>${formatCurrency(p.amount)}</strong></td></tr>`).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    `);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        // Requests tab
        const filterReqBtn = document.getElementById('btn-filter-requests');
        if (filterReqBtn) {
            filterReqBtn.addEventListener('click', async () => {
                state.filters.requestSearch = document.getElementById('requests-search').value.trim();
                state.filters.requestStatus = document.getElementById('requests-status').value;
                await loadActiveTabData();
                render();
            });
        }
        document.querySelectorAll('[data-req-status]').forEach((sel) => {
            sel.addEventListener('change', async () => {
                try {
                    await apiFetch(`/api/owner/requests/${encodeURIComponent(sel.dataset.reqStatus)}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: sel.value })
                    });
                    showToast(`Status updated to ${sel.value}.`, 'success');
                    await loadActiveTabData();
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        // Account Details (Settings) tab
        const profForm = document.getElementById('form-owner-profile');
        if (profForm) {
            profForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                    const res = await apiFetch('/api/owner/profile', {
                        method: 'PATCH',
                        body: JSON.stringify({
                            display_name: document.getElementById('prof-name').value.trim(),
                            business_hours: document.getElementById('prof-hours').value.trim(),
                            business_address: document.getElementById('prof-address').value.trim()
                        })
                    });
                    state.owner = res.profile;
                    showToast('Profile details saved.', 'success');
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        }

        bindPasswordToggles(root);

        const usernameForm = document.getElementById('form-change-username');
        if (usernameForm) {
            usernameForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const newUsername = document.getElementById('new-owner-username').value.trim().toLowerCase();
                const currentPassword = document.getElementById('username-current-pw').value;
                try {
                    const res = await apiFetch('/api/owner/profile/username', {
                        method: 'PATCH',
                        body: JSON.stringify({ newUsername, currentPassword })
                    });
                    state.owner = res.profile;
                    showToast(res.message || 'Username updated.', 'success');
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        }

        const passwordForm = document.getElementById('form-change-password');
        if (passwordForm) {
            passwordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const currentPassword = document.getElementById('pw-current').value;
                const newPassword = document.getElementById('pw-new').value;
                const confirmPassword = document.getElementById('pw-confirm').value;
                if (newPassword !== confirmPassword) {
                    showToast('New password and confirmation do not match.', 'error');
                    return;
                }
                try {
                    const res = await apiFetch('/api/owner/profile/password', {
                        method: 'PATCH',
                        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
                    });
                    if (res.accessToken) state.accessToken = res.accessToken;
                    if (res.refreshToken) state.refreshToken = res.refreshToken;
                    showToast(res.message || 'Password updated.', 'success');
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        }
    }

    function render() {
        applyOwnerPhoneRecovery();
        if (!state.status || !state.status.configured) {
            renderSetupRequired();
            return;
        }
        if (!state.accessToken) {
            renderAuthScreen();
            return;
        }
        renderDashboard();
    }

    function checkRecoveryHash() {
        const hash = window.location.hash || '';
        if (!hash || !hash.includes('access_token=')) return;
        const params = new URLSearchParams(hash.replace(/^#/, ''));
        const type = params.get('type');
        const token = params.get('access_token');
        // Always strip auth tokens from URL bar immediately
        window.history.replaceState(null, '', window.location.pathname);
        if (type === 'recovery' && token) {
            state.recoveryToken = token;
            state.authView = 'reset_password';
            state.authMessage = { type: 'info', text: 'Recovery link verified. Choose a new password below.' };
        }
    }

    window.addEventListener('orientationchange', applyOwnerPhoneRecovery);
    window.addEventListener('resize', applyOwnerPhoneRecovery);

    async function init() {
        applyTheme(state.theme);
        applyOwnerPhoneRecovery();
        checkRecoveryHash();
        try {
            const res = await fetch('/api/owner/status', { cache: 'no-store' });
            state.status = await res.json();
        } catch {
            state.status = {
                configured: false,
                missing: [],
                setupChecklist: ['Ensure the server is running and Supabase authentication environment variables are configured on the server.']
            };
        }
        render();
    }

    init();
})();
