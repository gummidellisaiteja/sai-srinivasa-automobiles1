/* ==========================================================================
   SAI SRINIVASA AUTOMOBILES — PUBLIC WEBSITE & INSTALLED PWA NAVIGATION
   Behavior:
     • Installed Android/iOS PWA (standalone): shows all 6 bottom nav items
       including "Owner" (lock icon, aria-label="Owner Login") -> /owner-login.html.
     • Normal Chrome/Safari browser website: shows ONLY 5 items (Home, About,
       Services, Gallery, Contact) — Owner Login stays hidden.
     • NO Install App banner, button, or automatic install prompt.
   Security note: standalone detection is strictly a UI convenience. Real owner
   access is ALWAYS enforced server-side via Supabase username/password auth.
   ========================================================================== */

(function () {
    let swRegistration = null;
    let recoveryApplied = false;
    let lastOrientationPortrait = null;
    const ANDROID_APP_SESSION_KEY = 'sai_pwa_android_app';

    function detectDisplayModeStandalone() {
        if (!window.matchMedia) return false;
        return (
            window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: minimal-ui)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches ||
            window.matchMedia('(display-mode: window-controls-overlay)').matches
        );
    }

    function detectLaunchSourceParam() {
        try {
            const params = new URLSearchParams(window.location.search || '');
            if (params.get('source') === 'pwa') {
                try {
                    window.sessionStorage.setItem(ANDROID_APP_SESSION_KEY, '1');
                } catch (_) {
                    /* ignore storage restrictions */
                }
                return true;
            }
        } catch (_) {
            /* ignore */
        }
        return false;
    }

    function detectAndroidAppReferrer() {
        const ref = document.referrer || '';
        if (ref.startsWith('android-app://')) {
            try {
                window.sessionStorage.setItem(ANDROID_APP_SESSION_KEY, '1');
            } catch (_) {
                /* ignore storage restrictions */
            }
            return true;
        }
        // Preserve standalone UI state when navigating between pages inside the same app launch
        if (window.matchMedia && window.matchMedia('(display-mode: browser)').matches) {
            try {
                if (ref && new URL(ref).origin === window.location.origin) {
                    return window.sessionStorage.getItem(ANDROID_APP_SESSION_KEY) === '1';
                }
                window.sessionStorage.removeItem(ANDROID_APP_SESSION_KEY);
            } catch (_) {
                /* ignore */
            }
            return false;
        }
        try {
            return window.sessionStorage.getItem(ANDROID_APP_SESSION_KEY) === '1';
        } catch (_) {
            return false;
        }
    }

    function isStandaloneMode() {
        return (
            detectDisplayModeStandalone() ||
            window.navigator.standalone === true ||
            detectLaunchSourceParam() ||
            detectAndroidAppReferrer()
        );
    }

    function shouldRecoverPhoneViewport(rawWidth, rawHeight) {
        if (!isStandaloneMode()) return false;
        if (rawWidth < 900) return false;
        const hasTouch = (window.navigator.maxTouchPoints || 0) > 0 ||
            (window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches);
        if (!hasTouch) return false;
        const screenW = (window.screen && window.screen.width) || 9999;
        const screenH = (window.screen && window.screen.height) || 9999;
        const minScreen = Math.min(screenW, screenH);
        const isPhoneScreen = minScreen < 600;
        const isTallPortrait = rawHeight > rawWidth * 1.15;
        return isPhoneScreen || isTallPortrait;
    }

    function applyPhoneDesktopRecovery(forceRecalc) {
        const root = document.documentElement;
        const isPortraitNow = window.innerHeight >= window.innerWidth;
        if (!isStandaloneMode()) {
            if (recoveryApplied) {
                recoveryApplied = false;
                root.classList.remove('pwa-phone-desktop-recovery');
                root.style.removeProperty('--pwa-recovery-zoom');
            }
            return;
        }

        if (recoveryApplied && !forceRecalc && lastOrientationPortrait === isPortraitNow) {
            return;
        }

        if (recoveryApplied) {
            root.classList.remove('pwa-phone-desktop-recovery');
            root.style.removeProperty('--pwa-recovery-zoom');
            recoveryApplied = false;
        }

        const rawWidth = window.innerWidth || root.clientWidth || 0;
        const rawHeight = window.innerHeight || root.clientHeight || 0;
        lastOrientationPortrait = rawHeight >= rawWidth;

        if (shouldRecoverPhoneViewport(rawWidth, rawHeight)) {
            const screenW = (window.screen && window.screen.width) || 0;
            const screenH = (window.screen && window.screen.height) || 0;
            const minScreen = Math.min(screenW || 9999, screenH || 9999);
            const targetWidth = (minScreen >= 320 && minScreen < 600) ? minScreen : 390;
            const zoomFactor = Math.max(1, Math.min(3, rawWidth / targetWidth));

            root.style.setProperty('--pwa-recovery-zoom', zoomFactor.toFixed(3));
            root.classList.add('pwa-phone-desktop-recovery');
            recoveryApplied = true;
        }
    }

    // Show the 6th "Owner" item (lock icon, aria-label="Owner Login") ONLY in installed PWA mode.
    // Reuses the single #mobileBottomNav bar — never creates a duplicate navigation bar.
    function applyStandaloneNavUI() {
        const standalone = isStandaloneMode();
        document.documentElement.classList.toggle('is-pwa-standalone', standalone);
        if (document.body) {
            document.body.classList.toggle('is-pwa-standalone', standalone);
        }

        applyPhoneDesktopRecovery(false);

        const bottomNav = document.getElementById('mobileBottomNav');
        if (bottomNav) {
            const existingOwnerItem = document.getElementById('pwaOwnerNavItem');
            if (standalone) {
                if (!existingOwnerItem) {
                    const link = document.createElement('a');
                    link.id = 'pwaOwnerNavItem';
                    link.href = '/owner-login.html';
                    link.className = 'bottom-nav-item bottom-nav-owner';
                    link.setAttribute('aria-label', 'Owner Login');
                    link.setAttribute('title', 'Owner Login');
                    link.innerHTML = '<i class="fa-solid fa-lock" aria-hidden="true"></i><span>Owner</span>';
                    bottomNav.appendChild(link);
                } else {
                    const icon = existingOwnerItem.querySelector('i');
                    if (icon) icon.className = 'fa-solid fa-lock';
                    existingOwnerItem.href = '/owner-login.html';
                    existingOwnerItem.setAttribute('aria-label', 'Owner Login');
                    existingOwnerItem.setAttribute('title', 'Owner Login');
                }
                bottomNav.classList.add('has-owner-item');
            } else {
                if (existingOwnerItem) existingOwnerItem.remove();
                bottomNav.classList.remove('has-owner-item');
            }
        }

        document.querySelectorAll('[data-pwa-install-btn]').forEach((btn) => btn.remove());
    }

    function updateOfflineBanner() {
        if (!document.body) return;
        let banner = document.getElementById('pwaOfflineBanner');
        if (!navigator.onLine) {
            if (!banner) {
                banner = document.createElement('div');
                banner.id = 'pwaOfflineBanner';
                banner.className = 'pwa-offline-banner';
                banner.setAttribute('role', 'status');
                banner.innerHTML = '<i class="fa-solid fa-wifi" aria-hidden="true"></i> <span>Offline mode — showing saved catalog info.</span>';
                document.body.appendChild(banner);
            }
            banner.classList.remove('hidden');
        } else if (banner) {
            banner.classList.add('hidden');
        }
    }

    function checkServiceWorkerUpdate() {
        if (swRegistration && typeof swRegistration.update === 'function') {
            swRegistration.update().catch(() => {});
        }
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
                .then((reg) => {
                    swRegistration = reg;
                    reg.update().catch(() => {});
                })
                .catch(() => {
                    /* ignore SW registration issues in restricted environments */
                });

            let refreshing = false;
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (refreshing) return;
                refreshing = true;
                window.location.reload();
            });
        });
    }

    function bindDisplayModeListeners() {
        if (!window.matchMedia) return;
        [
            '(display-mode: standalone)',
            '(display-mode: minimal-ui)',
            '(display-mode: fullscreen)',
            '(display-mode: window-controls-overlay)'
        ].forEach((query) => {
            const mq = window.matchMedia(query);
            if (mq.addEventListener) mq.addEventListener('change', applyStandaloneNavUI);
            else if (mq.addListener) mq.addListener(applyStandaloneNavUI);
        });
    }

    bindDisplayModeListeners();

    window.addEventListener('online', updateOfflineBanner);
    window.addEventListener('offline', updateOfflineBanner);
    window.addEventListener('orientationchange', () => {
        setTimeout(() => applyPhoneDesktopRecovery(true), 120);
    });
    window.addEventListener('pageshow', () => {
        applyStandaloneNavUI();
        checkServiceWorkerUpdate();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            applyStandaloneNavUI();
            checkServiceWorkerUpdate();
        }
    });

    // Run immediately at end of <body> so there is no flicker in installed PWA mode
    applyStandaloneNavUI();

    document.addEventListener('DOMContentLoaded', () => {
        applyStandaloneNavUI();
        updateOfflineBanner();
        registerServiceWorker();
    });

    window.SaiPWA = {
        isStandalone: isStandaloneMode,
        isPhoneRecoveryActive: () => recoveryApplied,
        getRegistration: () => swRegistration
    };
})();
