'use strict';

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

// SUPABASE_SERVICE_ROLE_KEY is NO LONGER required for owner authentication!
// Only the Supabase URL, publishable (anon) key, and authorized owner email are required.
const REQUIRED_ENV_VARS = [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'OWNER_EMAIL'
];

let cachedAdminClient = null;
let cachedAdminKey = '';
let cachedAdminUrl = '';
let cachedAnonClient = null;
let cachedAnonKey = '';
let cachedAnonUrl = '';

function getMissingSupabaseEnv() {
    return REQUIRED_ENV_VARS.filter((key) => !String(process.env[key] || '').trim());
}

function isSupabaseConfigured() {
    return getMissingSupabaseEnv().length === 0;
}

function isPublicReadSupabaseConfigured() {
    return Boolean(
        String(process.env.SUPABASE_URL || '').trim() &&
        String(process.env.SUPABASE_ANON_KEY || '').trim()
    );
}

function isSupabaseAdminConfigured() {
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

function getConfiguredOwnerUsername() {
    const raw = normalizeUsername(process.env.OWNER_USERNAME || 'rambabu');
    return isValidUsername(raw) ? raw : 'rambabu';
}

function getOwnerDisplayName() {
    return String(process.env.OWNER_DISPLAY_NAME || 'RamBabu').trim() || 'RamBabu';
}

function isMissingTableError(err) {
    if (!err) return false;
    const code = String(err.code || '').toUpperCase();
    const msg = String(err.message || '').toLowerCase();
    return (
        code === 'PGRST205' ||
        code === '42P01' ||
        msg.includes('could not find the table') ||
        msg.includes('does not exist')
    );
}

function getSupabaseAdmin() {
    const url = String(process.env.SUPABASE_URL || '').trim();
    const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !serviceRoleKey) return null;

    if (!cachedAdminClient || cachedAdminUrl !== url || cachedAdminKey !== serviceRoleKey) {
        cachedAdminUrl = url;
        cachedAdminKey = serviceRoleKey;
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

    if (!cachedAnonClient || cachedAnonUrl !== url || cachedAnonKey !== anonKey) {
        cachedAnonUrl = url;
        cachedAnonKey = anonKey;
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
 * Creates a per-request Supabase client using ONLY the publishable (anon) key
 * scoped with the verified owner's Bearer JWT so Postgres RLS enforces access.
 */
function createSupabaseUserClient(accessToken) {
    const url = String(process.env.SUPABASE_URL || '').trim();
    const anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim();
    if (!url || !anonKey || !accessToken) return null;

    return createClient(url, anonKey, {
        global: {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        },
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    });
}

function buildEnvOwnerProfile(user) {
    return {
        id: user.id,
        auth_user_id: user.id,
        username: getConfiguredOwnerUsername(),
        email: normalizeEmail(user.email || getConfiguredOwnerEmail()),
        display_name: getOwnerDisplayName(),
        business_name: 'Sai Srinivasa Automobiles',
        business_phone_secondary: '9949515518',
        business_address: 'Nemali X Road, Madhira',
        business_hours: '7:30 AM – 8:30 PM',
        role: 'owner',
        is_active: true,
        profile_source: 'env'
    };
}

/**
 * Returns strictly non-secret public configuration metadata.
 * NEVER exposes keys, passwords, OWNER_EMAIL, or OWNER_USERNAME.
 */
function getPublicSupabaseConfig() {
    const configured = isSupabaseConfigured();
    return {
        configured,
        authMode: 'username_password',
        requiresServiceRoleKey: false,
        ownerDisplayName: getOwnerDisplayName(),
        missing: configured ? [] : getMissingSupabaseEnv()
    };
}

/**
 * Verify a Supabase access token strictly using the publishable (anon) key
 * and single-owner OWNER_EMAIL allowlist. Does NOT require SUPABASE_SERVICE_ROLE_KEY
 * and does NOT require any additional database tables.
 *
 * If the optional public.owner_profiles table already exists in Supabase, it is
 * checked via the user-scoped RLS client to enrich profile fields and honor is_active.
 */
async function verifyOwnerAccessToken(accessToken) {
    if (!accessToken || typeof accessToken !== 'string') {
        return { ok: false, status: 401, error: 'Authentication required. Please sign in.' };
    }

    const anon = getSupabaseAnon();
    if (!anon) {
        return { ok: false, status: 503, error: 'Owner authentication is not configured yet.' };
    }

    const { data: userData, error: userErr } = await anon.auth.getUser(accessToken);
    if (userErr || !userData || !userData.user) {
        return { ok: false, status: 401, error: 'Your session is invalid or expired. Please sign in again.' };
    }

    const user = userData.user;
    const configuredOwnerEmail = getConfiguredOwnerEmail();
    const tokenEmail = normalizeEmail(user.email || '');

    if (!tokenEmail || !configuredOwnerEmail || !safeTextEqual(tokenEmail, configuredOwnerEmail)) {
        return {
            ok: false,
            status: 403,
            error: 'Access denied. This account is not the authorized shop owner.'
        };
    }

    // Default single-owner profile derived safely from verified Supabase Auth user + server env vars
    let profile = buildEnvOwnerProfile(user);

    // Optional enrichment from public.owner_profiles (ONLY if the table already exists)
    try {
        const userClient = createSupabaseUserClient(accessToken);
        if (userClient) {
            const { data: dbProfile, error: profileErr } = await userClient
                .from('owner_profiles')
                .select('id, auth_user_id, username, email, display_name, business_name, business_phone_secondary, business_address, business_hours, role, is_active')
                .eq('auth_user_id', user.id)
                .maybeSingle();

            if (!profileErr && dbProfile) {
                if (dbProfile.role !== 'owner' || dbProfile.is_active !== true) {
                    return {
                        ok: false,
                        status: 403,
                        error: 'Access denied. This owner account is inactive or unauthorized.'
                    };
                }
                if (dbProfile.email && !safeTextEqual(dbProfile.email, tokenEmail)) {
                    return {
                        ok: false,
                        status: 403,
                        error: 'Access denied. Account identity does not match the authorized owner record.'
                    };
                }
                profile = Object.assign({}, dbProfile, { profile_source: 'database' });
            } else if (profileErr && !isMissingTableError(profileErr)) {
                // Non-table-missing errors shouldn't lock out the verified OWNER_EMAIL when using auth-only mode
                console.warn('Optional owner_profiles lookup skipped:', profileErr.message);
            }
        }
    } catch (_err) {
        // Gracefully stay in auth-only mode if no database tables are created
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
                error: 'Owner authentication is not configured. Set SUPABASE_URL, SUPABASE_ANON_KEY, and OWNER_EMAIL in server environment variables.',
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
    isSupabaseAdminConfigured,
    isMissingTableError,
    normalizeUsername,
    isValidUsername,
    normalizeEmail,
    isValidEmail,
    safeTextEqual,
    maskEmail,
    getConfiguredOwnerEmail,
    getConfiguredOwnerUsername,
    getOwnerDisplayName,
    getSupabaseAdmin,
    getSupabaseAnon,
    createSupabaseUserClient,
    getPublicSupabaseConfig,
    verifyOwnerAccessToken,
    requireSupabaseOwner
};
