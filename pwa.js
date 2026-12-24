/* ==========================================================================
   SAI SRINIVASA AUTOMOBILES — PWA INSTALL, UPDATE, OFFLINE & STANDALONE UI
   NOTE: Standalone detection is strictly a UI convenience. Real owner access
   is ALWAYS enforced on the backend via Supabase username/password auth & RLS.
   ========================================================================== */

(function () {
    let deferredInstallPrompt = null;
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
        // Preserve UI state only when navigating between pages inside the same Android app launch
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
            detectAndroidAppReferrer()
        );
    }

    function isIOSDevice() {
        return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
    }

    // Detects a real portrait touch phone whose installed Android PWA viewport
    // was forced to >= 900px (e.g. Chrome's "Desktop site" setting persisted on WebAPK).
    // Never triggers on normal Chrome mobile, AI Studio preview, tablets, or desktops.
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

        // Prevent double-scaling loops if Chrome changes innerWidth after CSS zoom is applied
        if (recoveryApplied && !forceRecalc && lastOrientationPortrait === isPortraitNow) {
            return;
        }

        const wasApplied = recoveryApplied;
        if (wasApplied) {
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

    // Reveal Owner nav item ONLY inside installed standalone PWA mobile bottom nav.
    // This does NOT grant any access — owner pages independently verify Supabase username/password auth.
    function applyStandaloneNavUI() {
        const standalone = isStandaloneMode();
        document.documentElement.classList.toggle('is-pwa-standalone', standalone);
        if (document.body) {
            document.body.classList.toggle('is-pwa-standalone', standalone);
        }

        applyPhoneDesktopRecovery(false);

        const bottomNav = document.getElementById('mobileBottomNav');
        if (bottomNav) {
            const ownerNavItem = document.getElementById('pwaOwnerNavItem');
            if (standalone && !ownerNavItem) {
                const link = document.createElement('a');
                link.id = 'pwaOwnerNavItem';
                link.href = '/owner-login.html';
                link.className = 'bottom-nav-item bottom-nav-owner';
                link.setAttribute('aria-label', 'Owner Login');
                link.setAttribute('title', 'Owner Login');
                link.innerHTML = '<i class="fa-solid fa-user-shield" aria-hidden="true"></i><span>Owner</span>';
                bottomNav.appendChild(link);
                bottomNav.classList.add('has-owner-item');
            } else if (!standalone && ownerNavItem) {
                ownerNavItem.remove();
                bottomNav.classList.remove('has-owner-item');
            }
        }

        updateInstallButtons();
    }

    function updateInstallButtons() {
        const standalone = isStandaloneMode();
        const canInstall = Boolean(deferredInstallPrompt) || isIOSDevice();
        document.querySelectorAll('[data-pwa-install-btn]').forEach((btn) => {
            if (standalone || !canInstall) {
                btn.classList.add('hidden');
            } else {
                btn.classList.remove('hidden');
            }
        });
    }

    function showIOSInstallModal() {
        let modal = document.getElementById('pwaIosModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'pwaIosModal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-card pwa-ios-card" onclick="event.stopPropagation()">
                    <button type="button" class="modal-close" id="pwaIosCloseBtn" aria-label="Close">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                    <div class="pwa-ios-body">
                        <img src="/icons/pwa-192x192.png" alt="Sai Srinivasa Automobiles" class="pwa-ios-icon">
                        <h3>Install App on iPhone / iPad</h3>
                        <ol class="pwa-ios-steps">
                            <li>Tap the <strong>Share</strong> button in Safari.</li>
                            <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                            <li>Tap <strong>Add</strong> to launch in app mode.</li>
                        </ol>
                        <button type="button" class="btn btn-primary btn-sm" id="pwaIosDoneBtn" style="width:100%;">Got It</button>
                    </div>
                </div>
            `;
            modal.addEventListener('click', () => modal.classList.add('hidden'));
            document.body.appendChild(modal);
            modal.querySelector('#pwaIosCloseBtn')?.addEventListener('click', () => modal.classList.add('hidden'));
            modal.querySelector('#pwaIosDoneBtn')?.addEventListener('click', () => modal.classList.add('hidden'));
        }
        modal.classList.remove('hidden');
    }

    async function handleInstallClick() {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            try {
                const { outcome } = await deferredInstallPrompt.userChoice;
                if (outcome === 'accepted') {
                    deferredInstallPrompt = null;
                    updateInstallButtons();
                }
            } catch (_) {
                /* ignore user cancel errors */
            }
            return;
        }
        if (isIOSDevice()) {
            showIOSInstallModal();
        }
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

    function showUpdateToast(waitingWorker) {
        if (!document.body || document.getElementById('pwaUpdateToast')) return;
        const toast = document.createElement('div');
        toast.id = 'pwaUpdateToast';
        toast.className = 'pwa-update-toast';
        toast.innerHTML = `
            <span>New version available</span>
            <button type="button" class="btn btn-primary btn-sm" id="pwaReloadBtn">Update</button>
        `;
        document.body.appendChild(toast);
        toast.querySelector('#pwaReloadBtn')?.addEventListener('click', () => {
            if (waitingWorker) {
                waitingWorker.postMessage({ type: 'SKIP_WAITING' });
            } else {
                window.location.reload();
            }
        });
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
                    if (reg.waiting) showUpdateToast(reg.waiting);
                    reg.addEventListener('updatefound', () => {
                        const newWorker = reg.installing;
                        if (!newWorker) return;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                showUpdateToast(newWorker);
                            }
                        });
                    });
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
        ['(display-mode: standalone)', '(display-mode: minimal-ui)', '(display-mode: fullscreen)', '(display-mode: window-controls-overlay)'].forEach((query) => {
            const mq = window.matchMedia(query);
            if (mq.addEventListener) mq.addEventListener('change', applyStandaloneNavUI);
            else if (mq.addListener) mq.addListener(applyStandaloneNavUI);
        });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        updateInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        applyStandaloneNavUI();
    });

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

    bindDisplayModeListeners();

    // Run immediately when script executes at the bottom of <body> so Owner tab appears
    // and standalone phone desktop-viewport recovery runs without flash or delay.
    applyStandaloneNavUI();

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-pwa-install-btn]').forEach((btn) => {
            btn.addEventListener('click', handleInstallClick);
        });
        applyStandaloneNavUI();
        updateOfflineBanner();
        registerServiceWorker();
    });

    window.SaiPWA = {
        isStandalone: isStandaloneMode,
        isPhoneRecoveryActive: () => recoveryApplied,
        triggerInstall: handleInstallClick,
        getRegistration: () => swRegistration
    };
})();
