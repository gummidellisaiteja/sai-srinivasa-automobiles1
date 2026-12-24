'use strict';

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const REQUIRED_ENV_VARS = [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'OWNER_EMAIL'
];

let cachedAdminClient = null;
let cachedAnonClient = null;
let cachedUrl = '';

function getMissingSupabaseEnv() {
    return REQUIRED_ENV_VARS.filter((key) => !String(process.env[key] || '').trim());
}

function isSupabaseConfigured() {
    return getMissingSupabaseEnv().length === 0;
}

function isPublicReadSupabaseConfigured() {
    return Boolean(
        String(process.env.SUPABASE_URL || '').trim() &&
        String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
    );
}

function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
}

function isValidUsername(username) {
    return /^[a-z0-9._-]{3,40}$/.test(normalizeUsername(username));
}

function normalizeEmail(raw) {
    return String(raw || '').trim().toLowerCase();
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

function safeTextEqual(a, b) {
    const strA = String(a || '').trim().toLowerCase();
    const strB = String(b || '').trim().toLowerCase();
    if (!strA || !strB) return false;
    const bufA = Buffer.from(strA, 'utf8');
    const bufB = Buffer.from(strB, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function maskEmail(email) {
    const norm = normalizeEmail(email);
    const at = norm.indexOf('@');
    if (at <= 0) return '••••@••••';
    const local = norm.slice(0, at);
    const domain = norm.slice(at + 1);
    const shown = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${shown}•••@${domain}`;
}

function getConfiguredOwnerEmail() {
    return normalizeEmail(process.env.OWNER_EMAIL || '');
}

function getOwnerDisplayName() {
    return String(process.env.OWNER_DISPLAY_NAME || 'RamBabu').trim() || 'RamBabu';
}

function getSupabaseAdmin() {
    const url = String(process.env.SUPABASE_URL || '').trim();
    const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !serviceRoleKey) return null;

    if (!cachedAdminClient || cachedUrl !== url) {
        cachedUrl = url;
        cachedAdminClient = createClient(url, serviceRoleKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        });
    }
    return cachedAdminClient;
}

function getSupabaseAnon() {
    const url = String(process.env.SUPABASE_URL || '').trim();
    const anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim();
    if (!url || !anonKey) return null;

    if (!cachedAnonClient || cachedUrl !== url) {
        cachedUrl = url;
        cachedAnonClient = createClient(url, anonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        });
    }
    return cachedAnonClient;
}

/**
 * Returns strictly non-secret public configuration metadata.
 * NEVER exposes SUPABASE_SERVICE_ROLE_KEY, passwords, or OWNER_EMAIL.
 */
function getPublicSupabaseConfig() {
    const configured = isSupabaseConfigured();
    return {
        configured,
        authMode: 'username_password',
        ownerDisplayName: getOwnerDisplayName(),
        missing: configured ? [] : getMissingSupabaseEnv()
    };
}

/**
 * Verify a Supabase access token against Supabase Auth + single-owner allowlist
 * + active row in public.owner_profiles.
 */
async function verifyOwnerAccessToken(accessToken) {
    if (!accessToken || typeof accessToken !== 'string') {
        return { ok: false, status: 401, error: 'Authentication required. Please sign in.' };
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
        return { ok: false, status: 503, error: 'Owner authentication is not configured yet.' };
    }

    const { data: userData, error: userErr } = await admin.auth.getUser(accessToken);
    if (userErr || !userData || !userData.user) {
        return { ok: false, status: 401, error: 'Your session is invalid or expired. Please sign in again.' };
    }

    const user = userData.user;
    const configuredOwnerEmail = getConfiguredOwnerEmail();

    const { data: profile, error: profileErr } = await admin
        .from('owner_profiles')
        .select('id, auth_user_id, username, email, display_name, business_name, business_phone_secondary, business_address, business_hours, role, is_active')
        .eq('auth_user_id', user.id)
        .eq('role', 'owner')
        .eq('is_active', true)
        .maybeSingle();

    if (profileErr || !profile) {
        return {
            ok: false,
            status: 403,
            error: 'Access denied. This account is not the authorized shop owner.'
        };
    }

    const tokenEmail = normalizeEmail(user.email || '');
    const profileEmail = normalizeEmail(profile.email || '');

    const matchesProfileEmail = Boolean(tokenEmail && profileEmail && safeTextEqual(tokenEmail, profileEmail));
    const matchesEnvEmail = Boolean(tokenEmail && configuredOwnerEmail && safeTextEqual(tokenEmail, configuredOwnerEmail));

    if (!matchesProfileEmail || !matchesEnvEmail) {
        return {
            ok: false,
            status: 403,
            error: 'Access denied. Account identity does not match the authorized owner record.'
        };
    }

    return { ok: true, user, profile };
}

/**
 * Express middleware protecting all private /api/owner/* endpoints.
 * Expects Authorization: Bearer <supabase_access_token>.
 */
async function requireSupabaseOwner(req, res, next) {
    try {
        if (!isSupabaseConfigured()) {
            return res.status(503).json({
                success: false,
                code: 'SUPABASE_NOT_CONFIGURED',
                error: 'Owner authentication is not configured. Add the required Supabase environment variables to activate.',
                missing: getMissingSupabaseEnv()
            });
        }

        const authHeader = req.headers.authorization || '';
        const match = /^Bearer\s+(.+)$/i.exec(authHeader);
        const token = match ? match[1].trim() : '';

        if (!token) {
            return res.status(401).json({
                success: false,
                error: 'Missing authorization token. Please sign in.'
            });
        }

        const check = await verifyOwnerAccessToken(token);
        if (!check.ok) {
            return res.status(check.status).json({
                success: false,
                error: check.error
            });
        }

        req.ownerUser = check.user;
        req.ownerProfile = check.profile;
        req.ownerAccessToken = token;
        return next();
    } catch (err) {
        console.error('Owner auth middleware error:', err.message);
        return res.status(500).json({
            success: false,
            error: 'Authentication verification failed.'
        });
    }
}

module.exports = {
    REQUIRED_ENV_VARS,
    getMissingSupabaseEnv,
    isSupabaseConfigured,
    isPublicReadSupabaseConfigured,
    normalizeUsername,
    isValidUsername,
    normalizeEmail,
    isValidEmail,
    safeTextEqual,
    maskEmail,
    getConfiguredOwnerEmail,
    getOwnerDisplayName,
    getSupabaseAdmin,
    getSupabaseAnon,
    getPublicSupabaseConfig,
    verifyOwnerAccessToken,
    requireSupabaseOwner
};
