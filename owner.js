/* ============================================================================
   SAI SRINIVASA AUTOMOBILES — OWNER MANAGEMENT SPA (USERNAME & PASSWORD)
   Security Design:
     • Single authorized owner account: RamBabu.
     • Supabase Auth (Email/Password) with server-side username mapping.
     • NO Phone OTP, NO SMS, NO public signup, NO extra owner accounts.
     • Session tokens live strictly in JS memory (never localStorage/sessionStorage).
     • Every /api/owner/* call sends Authorization: Bearer <token>.
     • All rendered text is escaped via escapeHtml() to prevent XSS.
============================================================================ */

(function () {
    'use strict';

    const root = document.getElementById('owner-app-root');

    // Strictly in-memory session state — NEVER written to localStorage or sessionStorage
    const state = {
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
        categories: [],
        customers: [],
        payments: [],
        requests: [],
        filters: {
            partSearch: '',
            partVehicle: 'All',
            customerSearch: '',
            paymentSearch: '',
            requestSearch: '',
            requestStatus: 'All'
        }
    };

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
       MODALS (Add/Edit Part, Add/Edit Customer, Customer History, Payment, Correction, Delete Confirm)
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
                    <div class="auth-brand">
                        <div class="auth-logo"><i class="fa-solid fa-screwdriver-wrench"></i></div>
                        <div>
                            <h1>Sai Srinivasa Automobiles</h1>
                            <p>Owner Management • Setup Required</p>
                        </div>
                    </div>

                    <div class="auth-badge warning">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        Supabase Not Yet Connected
                    </div>

                    <h2 class="auth-title">Connect Supabase to Activate Owner Sign In</h2>
                    <p class="auth-subtitle">
                        This console protects RamBabu's single owner account using Supabase Auth email/password authentication with server-side username mapping. Sign-in stays safely locked until the required server credentials are configured.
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
                        <span>Single Owner • Supabase Free Plan</span>
                        <a href="/"><i class="fa-solid fa-arrow-left"></i> Public Site</a>
                    </div>
                </div>
            </div>
        `;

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
                        <div class="auth-brand">
                            <div class="auth-logo"><i class="fa-solid fa-key"></i></div>
                            <div>
                                <h1>Sai Srinivasa Automobiles</h1>
                                <p>Private Owner Account Recovery</p>
                            </div>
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
                        <div class="auth-brand">
                            <div class="auth-logo"><i class="fa-solid fa-lock-open"></i></div>
                            <div>
                                <h1>Sai Srinivasa Automobiles</h1>
                                <p>Complete Password Reset</p>
                            </div>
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
                    <div class="auth-brand">
                        <div class="auth-logo"><i class="fa-solid fa-shield-halved"></i></div>
                        <div>
                            <h1>Sai Srinivasa Automobiles</h1>
                            <p>Private Owner Console</p>
                        </div>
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

        bindPasswordToggles(root);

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
                const [partsRes, catRes] = await Promise.all([
                    apiFetch(`/api/owner/parts?vehicle=${encodeURIComponent(state.filters.partVehicle)}&search=${encodeURIComponent(state.filters.partSearch)}`),
                    apiFetch('/api/owner/categories')
                ]);
                state.parts = partsRes.data || [];
                state.categories = catRes.data || [];
            } else if (state.activeTab === 'payments') {
                const [payRes, custRes] = await Promise.all([
                    apiFetch(`/api/owner/payments?search=${encodeURIComponent(state.filters.paymentSearch)}`),
                    apiFetch('/api/owner/customers')
                ]);
                state.payments = payRes.data || [];
                state.customers = custRes.data || [];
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
    }

    /* ========================================================================
       TAB RENDERERS
    ======================================================================== */
    function renderOverviewTab() {
        const m = (state.overview && state.overview.metrics) || {};
        const recentPayments = (state.overview && state.overview.recentPayments) || [];
        const recentRequests = (state.overview && state.overview.recentRequests) || [];

        return `
            <div class="metrics-grid">
                <div class="metric-card">
                    <div class="metric-label">Active Spare Parts</div>
                    <div class="metric-value">${Number(m.totalActiveParts || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-label">Pending Requests</div>
                    <div class="metric-value" style="color:${Number(m.pendingRequests || 0) > 0 ? '#fcd34d' : 'inherit'};">${Number(m.pendingRequests || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-label">Recorded Payments</div>
                    <div class="metric-value" style="color:#86efac;">${formatCurrency(m.totalRecordedPayments || 0)}</div>
                </div>
                <div class="metric-card">
                    <div class="metric-label">Saved Customers</div>
                    <div class="metric-value">${Number(m.totalCustomers || 0)}</div>
                </div>
            </div>

            <div class="two-col">
                <div class="panel">
                    <div class="panel-head">
                        <h2>Recent Offline Payments</h2>
                        <button type="button" class="btn btn-secondary btn-sm" data-goto-tab="payments">View All</button>
                    </div>
                    ${recentPayments.length === 0 ? `<div class="empty-state">No offline payments recorded yet.</div>` : `
                        <div class="table-wrap">
                            <table style="min-width:340px;">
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
                        <div class="table-wrap">
                            <table style="min-width:340px;">
                                <thead><tr><th>Customer</th><th>Part</th><th>Status</th></tr></thead>
                                <tbody>
                                    ${recentRequests.map((r) => `
                                        <tr>
                                            <td><strong>${escapeHtml(r.customer_name)}</strong><div class="muted">${escapeHtml(r.mobile_number)}</div></td>
                                            <td>${escapeHtml(r.part_name)}<div class="muted">${escapeHtml(r.vehicle_type)}</div></td>
                                            <td><span class="badge ${r.status === 'Pending' ? 'amber' : r.status === 'Completed' ? 'green' : 'blue'}">${escapeHtml(r.status)}</span></td>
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
        return `
            <div class="panel">
                <div class="panel-head">
                    <h2>Categories</h2>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-add-category">
                        <i class="fa-solid fa-plus"></i> Add Category
                    </button>
                </div>
                ${state.categories.length === 0
                    ? `<div class="muted">No custom categories added yet. Categories help organize spare parts by vehicle type.</div>`
                    : `<div class="cat-chips">
                        ${state.categories.map((c) => `
                            <span class="cat-chip">
                                <span><strong>${escapeHtml(c.name)}</strong> <span class="muted">(${escapeHtml(c.vehicle_type)})</span></span>
                                <button type="button" data-del-category="${escapeHtml(c.id)}" aria-label="Delete category"><i class="fa-solid fa-xmark"></i></button>
                            </span>
                        `).join('')}
                    </div>`}
            </div>

            <div class="panel">
                <div class="panel-head">
                    <h2>Spare Parts Inventory (${state.parts.length})</h2>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-part">
                        <i class="fa-solid fa-plus"></i> Add Spare Part
                    </button>
                </div>

                <div class="toolbar">
                    <input type="search" id="parts-search" placeholder="Search part name, model, category..." value="${escapeHtml(state.filters.partSearch)}" />
                    <select id="parts-vehicle">
                        <option value="All" ${state.filters.partVehicle === 'All' ? 'selected' : ''}>All Vehicles</option>
                        <option value="Two Wheeler" ${state.filters.partVehicle === 'Two Wheeler' ? 'selected' : ''}>Two Wheeler</option>
                        <option value="Four Wheeler" ${state.filters.partVehicle === 'Four Wheeler' ? 'selected' : ''}>Four Wheeler</option>
                        <option value="Tractor" ${state.filters.partVehicle === 'Tractor' ? 'selected' : ''}>Tractor</option>
                    </select>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-parts">Filter</button>
                </div>

                ${state.parts.length === 0
                    ? `<div class="empty-state">No spare parts found. Add your first part to start managing Supabase inventory.</div>`
                    : `<div class="table-wrap">
                        <table>
                            <thead>
                                <tr><th>Part</th><th>Vehicle</th><th>Price</th><th>Availability</th><th>Actions</th></tr>
                            </thead>
                            <tbody>
                                ${state.parts.map((p) => {
                                    const safeImg = sanitizeUrl(p.image_url);
                                    const avClass = p.availability === 'Available' ? 'green' : p.availability === 'Out of Stock' ? 'red' : 'amber';
                                    return `
                                        <tr>
                                            <td>
                                                <div style="display:flex;gap:0.65rem;align-items:center;">
                                                    ${safeImg ? `<img class="thumb" src="${escapeHtml(safeImg)}" alt="${escapeHtml(p.name)}" />` : `<div class="thumb" style="display:grid;place-items:center;color:#64748b;"><i class="fa-solid fa-gears"></i></div>`}
                                                    <div>
                                                        <strong>${escapeHtml(p.name)}</strong>
                                                        <div class="muted">${escapeHtml(p.category)}${p.telugu_name ? ` • ${escapeHtml(p.telugu_name)}` : ''}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>${escapeHtml(p.vehicle_type)}</td>
                                            <td>${escapeHtml(p.price)}</td>
                                            <td><span class="badge ${avClass}">${escapeHtml(p.availability)}</span></td>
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
                    </div>`}
            </div>
        `;
    }

    function renderPaymentsTab() {
        return `
            <div class="alert alert-info">
                <i class="fa-solid fa-circle-info"></i>
                <strong>Offline Payment Records Only:</strong> Use this ledger to record cash, in-shop UPI, or bank transfer payments manually. This site does not process online card/gateway payments.
            </div>
            <div class="panel">
                <div class="panel-head">
                    <h2>Payment History (${state.payments.length})</h2>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-add-payment">
                        <i class="fa-solid fa-plus"></i> Record Offline Payment
                    </button>
                </div>

                <div class="toolbar">
                    <input type="search" id="payments-search" placeholder="Search customer, reference, description..." value="${escapeHtml(state.filters.paymentSearch)}" />
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-payments">Search</button>
                </div>

                ${state.payments.length === 0
                    ? `<div class="empty-state">No payment records logged yet.</div>`
                    : `<div class="table-wrap">
                        <table>
                            <thead>
                                <tr><th>Date</th><th>Customer</th><th>Description / Ref</th><th>Method</th><th>Amount</th><th>Status</th><th></th></tr>
                            </thead>
                            <tbody>
                                ${state.payments.map((p) => `
                                    <tr>
                                        <td>${formatDate(p.payment_date)}</td>
                                        <td><strong>${escapeHtml(p.customer_name)}</strong><div class="muted">${escapeHtml(p.customer_phone || '')}</div></td>
                                        <td>${escapeHtml(p.description)}${p.reference_note ? `<div class="muted">Ref: ${escapeHtml(p.reference_note)}</div>` : ''}${p.correction_reason ? `<div class="muted" style="color:#fcd34d;">Audit: ${escapeHtml(p.correction_reason)}</div>` : ''}</td>
                                        <td>${escapeHtml(p.payment_method)}</td>
                                        <td><strong>${formatCurrency(p.amount)}</strong></td>
                                        <td><span class="badge ${p.status === 'Recorded' ? 'green' : p.status === 'Voided' ? 'red' : 'amber'}">${escapeHtml(p.status)}</span></td>
                                        <td><button type="button" class="btn btn-secondary btn-sm" data-correct-payment="${escapeHtml(p.id)}">Correct</button></td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>`}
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
                    : `<div class="table-wrap">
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
                    </div>`}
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
                    <select id="requests-status">
                        <option value="All" ${state.filters.requestStatus === 'All' ? 'selected' : ''}>All Statuses</option>
                        ${statuses.map((s) => `<option value="${s}" ${state.filters.requestStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-filter-requests">Filter</button>
                </div>

                ${state.requests.length === 0
                    ? `<div class="empty-state">No customer requests match your filter.</div>`
                    : `<div class="table-wrap">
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
                                        <td><span class="badge ${r.status === 'Pending' ? 'amber' : r.status === 'Completed' ? 'green' : 'blue'}">${escapeHtml(r.status)}</span></td>
                                        <td>
                                            <select data-req-status="${escapeHtml(r.id)}" style="padding:0.4rem 0.55rem;border-radius:8px;background:var(--ow-surface-2);color:var(--ow-text);border:1px solid var(--ow-border-strong);">
                                                ${statuses.map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                                            </select>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>`}
            </div>
        `;
    }

    function renderSettingsTab() {
        const o = state.owner || {};
        return `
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
                        Current username: <strong style="color:#fff;">${escapeHtml(o.username || '')}</strong><br/>
                        Recovery email: <strong style="color:#fff;">${escapeHtml(o.emailMasked || '••••@••••')}</strong>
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
            { id: 'requests', icon: 'fa-inbox', label: 'Requests', short: 'Inq' },
            { id: 'settings', icon: 'fa-user-gear', label: 'Account', short: 'Acct' }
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
                        <div>
                            <h1 class="topbar-title">${escapeHtml(activeObj.label)}</h1>
                            <p class="topbar-sub">Sai Srinivasa Automobiles • Owner Console</p>
                        </div>
                        <div class="topbar-actions">
                            <button type="button" class="btn btn-secondary btn-sm" id="btn-refresh-tab" aria-label="Refresh">
                                <i class="fa-solid fa-rotate"></i>
                            </button>
                            <button type="button" class="btn btn-danger btn-sm" id="btn-logout-top">
                                <i class="fa-solid fa-right-from-bracket"></i>
                            </button>
                        </div>
                    </header>

                    <main class="content">${body}</main>
                </div>

                <nav class="mobile-tabs" aria-label="Mobile dashboard navigation">
                    ${navItems.map((n) => `
                        <button type="button" class="tab-btn ${state.activeTab === n.id ? 'active' : ''}" data-nav="${n.id}">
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

    function openPartModal(existingPart) {
        const isEdit = Boolean(existingPart);
        const p = existingPart || {};
        openModal(isEdit ? 'Edit Spare Part' : 'Add Spare Part', `
            <form id="form-part-modal">
                <div class="form-grid cols-2">
                    <div class="field">
                        <label>Part Name *</label>
                        <input name="name" required value="${escapeHtml(p.name || '')}" />
                    </div>
                    <div class="field">
                        <label>Telugu Name</label>
                        <input name="telugu_name" value="${escapeHtml(p.telugu_name || '')}" />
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
                            ${state.categories.map((c) => `<option value="${escapeHtml(c.name)}"></option>`).join('')}
                        </datalist>
                    </div>
                    <div class="field">
                        <label>Price Display</label>
                        <input name="price" placeholder="Contact Shop or ₹450" value="${escapeHtml(p.price || 'Contact Shop')}" />
                    </div>
                    <div class="field">
                        <label>Availability</label>
                        <select name="availability">
                            ${['Available', 'Confirm with Shop', 'Low Stock', 'Out of Stock'].map((a) => `<option value="${a}" ${p.availability === a ? 'selected' : ''}>${a}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="field">
                    <label>Compatible Models</label>
                    <input name="compatible_models" value="${escapeHtml(p.compatible_models || '')}" />
                </div>
                <div class="field">
                    <label>Description</label>
                    <textarea name="description">${escapeHtml(p.description || '')}</textarea>
                </div>
                <div class="field">
                    <label>Part Image URL (or upload below)</label>
                    <input name="image_url" id="modal-part-img-url" value="${escapeHtml(p.image_url || '')}" placeholder="https://... or upload image" />
                </div>
                <div class="field">
                    <label>Upload Part Image (JPG/PNG/WebP, max 5MB)</label>
                    <input type="file" id="modal-part-img-file" accept="image/jpeg,image/png,image/webp" />
                </div>
                <div class="row-actions" style="justify-content:flex-end;margin-top:0.5rem;">
                    <button type="button" class="btn btn-secondary" id="btn-part-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="btn-part-save">${isEdit ? 'Save Changes' : 'Add Part'}</button>
                </div>
            </form>
        `, (wrap) => {
            wrap.querySelector('#btn-part-cancel').addEventListener('click', closeModal);
            wrap.querySelector('#modal-part-img-file').addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                const fd = new FormData();
                fd.append('image', file);
                try {
                    showToast('Uploading image...', 'success');
                    const up = await apiFetch('/api/owner/parts/upload', { method: 'POST', body: fd });
                    wrap.querySelector('#modal-part-img-url').value = up.imageUrl;
                    showToast('Image uploaded to storage.', 'success');
                } catch (err) {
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
                        await apiFetch(`/api/owner/parts/${p.id}`, { method: 'PUT', body: JSON.stringify(payload) });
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
                        await apiFetch(`/api/owner/customers/${c.id}`, { method: 'PUT', body: JSON.stringify(payload) });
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

    function openPaymentModal() {
        const today = new Date().toISOString().slice(0, 10);
        openModal('Record Offline Payment', `
            <form id="form-pay-modal">
                <div class="field">
                    <label>Link Existing Customer (optional)</label>
                    <select name="customer_id" id="pay-cust-select">
                        <option value="">— Walk-in / Manual entry —</option>
                        ${state.customers.map((c) => `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.full_name)}" data-phone="${escapeHtml(c.phone_number)}">${escapeHtml(c.full_name)} (${escapeHtml(c.phone_number)})</option>`).join('')}
                    </select>
                </div>
                <div class="form-grid cols-2">
                    <div class="field"><label>Customer Name *</label><input name="customer_name" id="pay-cust-name" required /></div>
                    <div class="field"><label>Customer Phone</label><input name="customer_phone" id="pay-cust-phone" type="tel" /></div>
                    <div class="field"><label>Amount (₹) *</label><input name="amount" type="number" step="0.01" min="0.01" required /></div>
                    <div class="field"><label>Payment Date *</label><input name="payment_date" type="date" value="${today}" required /></div>
                    <div class="field">
                        <label>Offline Method</label>
                        <select name="payment_method">
                            <option value="Cash">Cash</option>
                            <option value="UPI (In-Shop)">UPI (In-Shop)</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Other Offline">Other Offline</option>
                        </select>
                    </div>
                    <div class="field"><label>Reference / Bill No.</label><input name="reference_note" /></div>
                </div>
                <div class="field"><label>Description *</label><textarea name="description" required placeholder="Parts supplied or tractor repair summary"></textarea></div>
                <div class="row-actions" style="justify-content:flex-end;">
                    <button type="button" class="btn btn-secondary" id="btn-pay-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">Save Record</button>
                </div>
            </form>
        `, (wrap) => {
            wrap.querySelector('#btn-pay-cancel').addEventListener('click', closeModal);
            wrap.querySelector('#pay-cust-select').addEventListener('change', (e) => {
                const opt = e.target.selectedOptions[0];
                if (opt && opt.dataset.name) {
                    wrap.querySelector('#pay-cust-name').value = opt.dataset.name;
                    wrap.querySelector('#pay-cust-phone').value = opt.dataset.phone || '';
                }
            });
            wrap.querySelector('#form-pay-modal').addEventListener('submit', async (e) => {
                e.preventDefault();
                const payload = Object.fromEntries(new FormData(e.target).entries());
                try {
                    await apiFetch('/api/owner/payments', { method: 'POST', body: JSON.stringify(payload) });
                    showToast('Offline payment recorded.', 'success');
                    closeModal();
                    await loadActiveTabData();
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    }

    function openCorrectionModal(payment) {
        openModal('Correct Payment Record', `
            <form id="form-correct-modal">
                <div class="alert alert-info">Original record: <strong>${escapeHtml(payment.customer_name)}</strong> — ${formatCurrency(payment.amount)} (${formatDate(payment.payment_date)}). An audit reason is required for every correction.</div>
                <div class="form-grid cols-2">
                    <div class="field"><label>Amount (₹)</label><input name="amount" type="number" step="0.01" min="0.01" value="${escapeHtml(payment.amount)}" required /></div>
                    <div class="field">
                        <label>Record Status</label>
                        <select name="status">
                            <option value="Corrected">Corrected</option>
                            <option value="Voided">Voided</option>
                        </select>
                    </div>
                </div>
                <div class="field"><label>Description</label><input name="description" value="${escapeHtml(payment.description)}" required /></div>
                <div class="field"><label>Reference Note</label><input name="reference_note" value="${escapeHtml(payment.reference_note || '')}" /></div>
                <div class="field"><label>Audit Correction Reason *</label><textarea name="correction_reason" required minlength="4" placeholder="Explain why this record is being corrected or voided"></textarea></div>
                <div class="row-actions" style="justify-content:flex-end;">
                    <button type="button" class="btn btn-secondary" id="btn-corr-cancel">Cancel</button>
                    <button type="submit" class="btn btn-primary">Save Correction</button>
                </div>
            </form>
        `, (wrap) => {
            wrap.querySelector('#btn-corr-cancel').addEventListener('click', closeModal);
            wrap.querySelector('#form-correct-modal').addEventListener('submit', async (e) => {
                e.preventDefault();
                const payload = Object.fromEntries(new FormData(e.target).entries());
                try {
                    await apiFetch(`/api/owner/payments/${payment.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
                    showToast('Payment record updated with audit note.', 'success');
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
                    await apiFetch(`/api/owner/categories/${btn.dataset.delCategory}`, { method: 'DELETE' });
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
        const filterPartsBtn = document.getElementById('btn-filter-parts');
        if (filterPartsBtn) {
            filterPartsBtn.addEventListener('click', async () => {
                state.filters.partSearch = document.getElementById('parts-search').value.trim();
                state.filters.partVehicle = document.getElementById('parts-vehicle').value;
                await loadActiveTabData();
                render();
            });
        }
        document.querySelectorAll('[data-edit-part]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.parts.find((p) => p.id === btn.dataset.editPart);
                if (found) openPartModal(found);
            });
        });
        document.querySelectorAll('[data-delete-part]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.parts.find((p) => p.id === btn.dataset.deletePart);
                if (!found) return;
                openModal('Delete Spare Part?', `
                    <p style="margin-top:0;">Permanently delete <strong>${escapeHtml(found.name)}</strong> from your inventory? This cannot be undone.</p>
                    <div class="row-actions" style="justify-content:flex-end;">
                        <button type="button" class="btn btn-secondary" id="btn-del-cancel">Cancel</button>
                        <button type="button" class="btn btn-danger" id="btn-del-confirm">Delete Permanently</button>
                    </div>
                `, (wrap) => {
                    wrap.querySelector('#btn-del-cancel').addEventListener('click', closeModal);
                    wrap.querySelector('#btn-del-confirm').addEventListener('click', async () => {
                        try {
                            await apiFetch(`/api/owner/parts/${found.id}`, { method: 'DELETE' });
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

        // Payments tab
        const addPayBtn = document.getElementById('btn-add-payment');
        if (addPayBtn) addPayBtn.addEventListener('click', openPaymentModal);
        const filterPayBtn = document.getElementById('btn-filter-payments');
        if (filterPayBtn) {
            filterPayBtn.addEventListener('click', async () => {
                state.filters.paymentSearch = document.getElementById('payments-search').value.trim();
                await loadActiveTabData();
                render();
            });
        }
        document.querySelectorAll('[data-correct-payment]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const found = state.payments.find((p) => p.id === btn.dataset.correctPayment);
                if (found) openCorrectionModal(found);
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
                const found = state.customers.find((c) => c.id === btn.dataset.editCustomer);
                if (found) openCustomerModal(found);
            });
        });
        document.querySelectorAll('[data-cust-history]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                try {
                    const res = await apiFetch(`/api/owner/customers/${btn.dataset.custHistory}/history`);
                    const payments = res.payments || [];
                    openModal(`History — ${res.customer.full_name}`, `
                        <p class="muted" style="margin-top:0;">${escapeHtml(res.customer.phone_number)} • ${escapeHtml(res.customer.vehicle_details || 'No vehicle recorded')}</p>
                        ${payments.length === 0 ? `<div class="empty-state">No recorded payments linked to this customer yet.</div>` : `
                            <div class="table-wrap">
                                <table style="min-width:340px;">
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
                    await apiFetch(`/api/owner/requests/${sel.dataset.reqStatus}`, {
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

        // Settings tab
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

    async function init() {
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
