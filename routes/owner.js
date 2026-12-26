'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { sql, poolPromise } = require('../config/db');
const {
    isSupabaseConfigured,
    getMissingSupabaseEnv,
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
    verifyOwnerAccessToken,
    requireSupabaseOwner
} = require('../config/supabase');

const router = express.Router();

const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads', 'parts');

const VALID_VEHICLE_TYPES = ['Two Wheeler', 'Four Wheeler', 'Tractor'];
const VALID_AVAILABILITY = ['Available', 'Confirm with Shop', 'Low Stock', 'Out of Stock'];
const VALID_PAYMENT_METHODS = ['Cash', 'UPI (In-Shop)', 'Bank Transfer', 'Other Offline'];
const VALID_REQUEST_STATUSES = ['Pending', 'Contacted', 'Available', 'Not Available', 'Completed', 'Cancelled'];
const ALLOWED_IMAGE_MIME = new Map([
    ['image/jpeg', { ext: 'jpg', magic: (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff }],
    ['image/png', { ext: 'png', magic: (buf) => buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 }],
    ['image/webp', { ext: 'webp', magic: (buf) => buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' }]
]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
            return cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
        }
        return cb(null, true);
    }
});

// Rate limiters strictly guarding login, recovery, and refresh endpoints
const loginLimiter = rateLimit({
    windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Math.min(Number(process.env.LOGIN_RATE_LIMIT_MAX) || 8, 12),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many login attempts. Please wait a few minutes and try again.' }
});

const recoveryLimiter = rateLimit({
    windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many recovery requests. Please wait before trying again.' }
});

const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many session refresh requests.' }
});

function cleanText(val, maxLen = 250) {
    if (val === undefined || val === null) return '';
    return String(val).trim().slice(0, maxLen);
}

function isValidUuid(id) {
    return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function isPositiveIntId(id) {
    return /^\d+$/.test(String(id || '').trim()) && Number(id) > 0;
}

function isSafeHttpOrRelativeUrl(url) {
    if (!url) return true;
    const str = String(url).trim();
    if (!str) return true;
    if (str.startsWith('/')) return !str.startsWith('//');
    try {
        const parsed = new URL(str);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

function formatOwnerProfile(profile) {
    return {
        id: profile.id,
        username: profile.username,
        displayName: profile.display_name,
        emailMasked: maskEmail(profile.email),
        businessName: profile.business_name,
        businessPhoneSecondary: profile.business_phone_secondary,
        businessAddress: profile.business_address,
        businessHours: profile.business_hours,
        profileSource: profile.profile_source || 'env'
    };
}

function getSafeRecoveryRedirectUrl(req) {
    const configured = String(process.env.ALLOWED_ORIGIN || '').trim().replace(/\/+$/, '');
    if (configured) {
        return `${configured}/owner-login.html`;
    }
    const host = String(req.get('host') || '').trim();
    const proto = req.protocol === 'https' ? 'https' : 'http';
    if (host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)) {
        return `${proto}://${host}/owner-login.html`;
    }
    return undefined;
}

function getOwnerDbClient(req) {
    return createSupabaseUserClient(req.ownerAccessToken);
}

async function updateAuthenticatedUserPassword(accessToken, newPassword) {
    const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim();
    const res = await fetch(`${url}/auth/v1/user`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ password: newPassword })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        return { error: new Error(data.msg || data.error_description || data.error || 'Password update failed.') };
    }
    return { data, error: null };
}

async function resolveOwnerLoginIdentity() {
    const configuredEmail = getConfiguredOwnerEmail();
    const configuredUsername = getConfiguredOwnerUsername();

    const admin = getSupabaseAdmin();
    if (admin) {
        try {
            const { data: profile, error } = await admin
                .from('owner_profiles')
                .select('username, email, role, is_active')
                .eq('role', 'owner')
                .eq('is_active', true)
                .maybeSingle();

            if (!error && profile && profile.email && safeTextEqual(profile.email, configuredEmail)) {
                return {
                    username: normalizeUsername(profile.username || configuredUsername),
                    email: normalizeEmail(profile.email)
                };
            }
        } catch (_err) {
            // Fall back safely to env-based mapping
        }
    }

    return {
        username: configuredUsername,
        email: configuredEmail
    };
}

function handleDbNotReady(res, emptyPayload) {
    return res.json(Object.assign({
        success: true,
        dbNotInitialized: true,
        message: 'Owner login is active. Optional database tables are not created yet.'
    }, emptyPayload));
}

function mapLocalPart(row) {
    return {
        id: row.id,
        name: row.name,
        telugu_name: row.telugu_name || null,
        vehicle_type: row.vehicle_type,
        category: row.category || 'General',
        compatible_models: row.compatible_models || null,
        description: row.description || null,
        price: row.price || 'Contact Shop',
        availability: row.availability || 'Confirm with Shop',
        image_url: row.image_url || null,
        is_active: true,
        created_at: row.created_at,
        updated_at: row.updated_at,
        storage_source: 'catalog'
    };
}

function deriveCategoriesFromParts(parts) {
    const seen = new Map();
    for (const p of parts) {
        const cat = String(p.category || '').trim();
        const vt = String(p.vehicle_type || '').trim();
        if (!cat) continue;
        const key = `${vt}::${cat.toLowerCase()}`;
        if (!seen.has(key)) {
            seen.set(key, {
                id: key,
                name: cat,
                vehicle_type: vt,
                derived: true
            });
        }
    }
    return Array.from(seen.values()).sort((a, b) =>
        a.vehicle_type.localeCompare(b.vehicle_type) || a.name.localeCompare(b.name)
    );
}

/* ============================================================================
   PUBLIC STATUS (Non-secret configuration check)
============================================================================ */
router.get('/status', (_req, res) => {
    const configured = isSupabaseConfigured();
    return res.json({
        success: true,
        configured,
        authMode: 'username_password',
        requiresServiceRoleKey: false,
        ownerDisplayName: getOwnerDisplayName(),
        missing: configured ? [] : getMissingSupabaseEnv(),
        setupChecklist: [
            'In Supabase Authentication, keep Email enabled, disable Phone auth, and disable public user signups.',
            'Create RamBabu’s single owner account under Authentication -> Users with a strong password.',
            'Set SUPABASE_URL, SUPABASE_ANON_KEY (publishable key), and OWNER_EMAIL in server environment variables. No service-role key or extra database tables are required for login.',
            'Optional: set OWNER_USERNAME (defaults to "rambabu") and OWNER_DISPLAY_NAME (defaults to "RamBabu").'
        ]
    });
});

/* ============================================================================
   SINGLE-OWNER USERNAME + PASSWORD AUTH (PUBLISHABLE KEY ONLY)
============================================================================ */
router.post('/login', loginLimiter, async (req, res) => {
    try {
        if (!isSupabaseConfigured()) {
            return res.status(503).json({
                success: false,
                code: 'SUPABASE_NOT_CONFIGURED',
                error: 'Owner authentication is not configured yet.',
                missing: getMissingSupabaseEnv()
            });
        }

        const username = normalizeUsername(req.body.username);
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                error: 'Please enter both username and password.'
            });
        }

        const identity = await resolveOwnerLoginIdentity();
        const usernameMatches = Boolean(isValidUsername(username) && identity.username && safeTextEqual(identity.username, username));
        const hasValidEmail = Boolean(identity.email && isValidEmail(identity.email));

        if (!usernameMatches || !hasValidEmail) {
            return res.status(401).json({
                success: false,
                error: 'Invalid username or password.'
            });
        }

        const anon = getSupabaseAnon();
        const { data, error } = await anon.auth.signInWithPassword({
            email: identity.email,
            password
        });

        if (error || !data || !data.session || !data.session.access_token) {
            return res.status(401).json({
                success: false,
                error: 'Invalid username or password.'
            });
        }

        const check = await verifyOwnerAccessToken(data.session.access_token);
        if (!check.ok) {
            return res.status(check.status).json({
                success: false,
                error: check.error
            });
        }

        return res.json({
            success: true,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at,
            owner: formatOwnerProfile(check.profile)
        });
    } catch (err) {
        console.error('Owner login unexpected error:', err.message);
        return res.status(500).json({ success: false, error: 'Unable to sign in right now. Please try again.' });
    }
});

/* ============================================================================
   ACCOUNT RECOVERY (SUPABASE AUTH PASSWORD RESET EMAIL — PUBLISHABLE KEY ONLY)
============================================================================ */
router.post('/recover', recoveryLimiter, async (req, res) => {
    const genericMessage = 'If that matches the authorized owner account, a password recovery email has been sent to the registered recovery address.';
    try {
        if (!isSupabaseConfigured()) {
            return res.status(503).json({
                success: false,
                code: 'SUPABASE_NOT_CONFIGURED',
                error: 'Owner authentication is not configured yet.',
                missing: getMissingSupabaseEnv()
            });
        }

        const identifier = String(req.body.identifier || req.body.username || req.body.email || '').trim().toLowerCase();
        if (!identifier || identifier.length < 3) {
            return res.status(400).json({
                success: false,
                error: 'Enter the authorized username or registered recovery email.'
            });
        }

        const identity = await resolveOwnerLoginIdentity();
        const matchesUsername = Boolean(isValidUsername(identifier) && safeTextEqual(identity.username, identifier));
        const matchesEmail = Boolean(isValidEmail(identifier) && safeTextEqual(identity.email, identifier));

        if (identity.email && (matchesUsername || matchesEmail)) {
            const anon = getSupabaseAnon();
            const redirectTo = getSafeRecoveryRedirectUrl(req);
            const { error } = await anon.auth.resetPasswordForEmail(
                identity.email,
                redirectTo ? { redirectTo } : undefined
            );
            if (error) {
                console.error('Supabase password recovery error:', error.message);
            }
        }

        return res.json({
            success: true,
            message: genericMessage
        });
    } catch (err) {
        console.error('Password recovery unexpected error:', err.message);
        return res.json({
            success: true,
            message: genericMessage
        });
    }
});

router.post('/refresh', refreshLimiter, async (req, res) => {
    try {
        if (!isSupabaseConfigured()) {
            return res.status(503).json({ success: false, error: 'Supabase not configured.' });
        }
        const refreshToken = String(req.body.refreshToken || '').trim();
        if (!refreshToken) {
            return res.status(400).json({ success: false, error: 'Missing refresh token.' });
        }

        const anon = getSupabaseAnon();
        const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
        if (error || !data || !data.session) {
            return res.status(401).json({ success: false, error: 'Session expired. Please sign in again.' });
        }

        const check = await verifyOwnerAccessToken(data.session.access_token);
        if (!check.ok) {
            return res.status(check.status).json({ success: false, error: check.error });
        }

        return res.json({
            success: true,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at
        });
    } catch (err) {
        console.error('Session refresh error:', err.message);
        return res.status(401).json({ success: false, error: 'Session refresh failed.' });
    }
});

router.post('/logout', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || '';
        const match = /^Bearer\s+(.+)$/i.exec(authHeader);
        if (match && isSupabaseConfigured()) {
            const userClient = createSupabaseUserClient(match[1].trim());
            if (userClient) {
                await userClient.auth.signOut({ scope: 'local' }).catch(() => {});
            }
        }
    } catch (_err) {
        // Ignore sign-out errors and let client clear in-memory token
    }
    return res.json({ success: true, message: 'Signed out cleanly.' });
});

/* ============================================================================
   ALL ROUTES BELOW STRICTLY REQUIRE VERIFIED SINGLE OWNER BEARER TOKEN
============================================================================ */
router.use(requireSupabaseOwner);

/* --- COMPLETE PASSWORD RECOVERY --- */
router.post('/recovery/reset', loginLimiter, async (req, res) => {
    try {
        const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
        const confirmPassword = typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : '';

        if (newPassword.length < 10 || newPassword.length > 128) {
            return res.status(400).json({
                success: false,
                error: 'New password must be between 10 and 128 characters.'
            });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'New password and confirmation do not match.'
            });
        }

        const { error } = await updateAuthenticatedUserPassword(req.ownerAccessToken, newPassword);
        if (error) {
            console.error('Recovery password reset error:', error.message);
            return res.status(400).json({
                success: false,
                error: 'Could not update password. Request a new recovery link and try again.'
            });
        }

        return res.json({
            success: true,
            message: 'Password updated successfully. Please sign in with your username and new password.'
        });
    } catch (err) {
        console.error('Recovery reset unexpected error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to reset password.' });
    }
});

/* --- E. BUSINESS OVERVIEW (REAL DATA FROM SUPABASE OR LIVE PUBLIC CATALOG) --- */
router.get('/overview', async (req, res) => {
    try {
        const db = getOwnerDbClient(req);
        const [partsRes, pendingReqRes, allReqRes, paymentsRes, recentPaymentsRes, recentReqRes, customersRes] = await Promise.all([
            db.from('spare_parts').select('id', { count: 'exact', head: true }).eq('is_active', true),
            db.from('customer_requests').select('id', { count: 'exact', head: true }).eq('status', 'Pending'),
            db.from('customer_requests').select('id', { count: 'exact', head: true }),
            db.from('payment_history').select('amount, status'),
            db.from('payment_history').select('*').order('payment_date', { ascending: false }).order('created_at', { ascending: false }).limit(6),
            db.from('customer_requests').select('*').order('created_at', { ascending: false }).limit(6),
            db.from('customers').select('id', { count: 'exact', head: true })
        ]);

        const anyMissing = [partsRes, pendingReqRes, allReqRes, paymentsRes, recentPaymentsRes, recentReqRes, customersRes]
            .some((r) => r.error && isMissingTableError(r.error));

        if (anyMissing) {
            // Pull live active spare parts & customer inquiries from the exact same store powering the public website
            const pool = await poolPromise;
            const [localParts, localReqs] = await Promise.all([
                pool.request().query(`SELECT id FROM dbo.spare_parts ORDER BY created_at DESC`),
                pool.request().query(`SELECT id, customer_name, mobile_number, part_name, vehicle_type, vehicle_model, quantity, description, status, created_at FROM dbo.spare_part_requests ORDER BY created_at DESC`)
            ]);
            const reqRows = localReqs.recordset || [];
            const pendingCount = reqRows.filter((r) => r.status === 'Pending').length;

            return res.json({
                success: true,
                dbNotInitialized: true,
                catalogSource: 'catalog',
                metrics: {
                    totalActiveParts: (localParts.recordset || []).length,
                    pendingRequests: pendingCount,
                    totalRequests: reqRows.length,
                    totalCustomers: 0,
                    totalRecordedPayments: 0,
                    totalPaymentRecords: 0
                },
                recentPayments: [],
                recentRequests: reqRows.slice(0, 6)
            });
        }

        const totalRecordedPayments = (paymentsRes.data || [])
            .filter((p) => p.status !== 'Voided')
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

        return res.json({
            success: true,
            dbNotInitialized: false,
            catalogSource: 'supabase',
            metrics: {
                totalActiveParts: Number(partsRes.count || 0),
                pendingRequests: Number(pendingReqRes.count || 0),
                totalRequests: Number(allReqRes.count || 0),
                totalCustomers: Number(customersRes.count || 0),
                totalRecordedPayments: Number(totalRecordedPayments.toFixed(2)),
                totalPaymentRecords: (paymentsRes.data || []).length
            },
            recentPayments: recentPaymentsRes.data || [],
            recentRequests: recentReqRes.data || []
        });
    } catch (err) {
        console.error('Owner overview error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load business overview.' });
    }
});

/* --- A1. CATEGORIES --- */
router.get('/categories', async (req, res) => {
    try {
        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('categories')
            .select('*')
            .order('vehicle_type', { ascending: true })
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true });

        if (error) {
            if (isMissingTableError(error)) {
                const pool = await poolPromise;
                const localParts = await pool.request().query(`SELECT category, vehicle_type FROM dbo.spare_parts`);
                return res.json({
                    success: true,
                    catalogSource: 'catalog',
                    data: deriveCategoriesFromParts(localParts.recordset || [])
                });
            }
            throw error;
        }
        return res.json({ success: true, catalogSource: 'supabase', data: data || [] });
    } catch (err) {
        console.error('Get categories error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load categories.' });
    }
});

router.post('/categories', async (req, res) => {
    try {
        const name = cleanText(req.body.name, 80);
        const vehicle_type = cleanText(req.body.vehicle_type, 30);
        const description = cleanText(req.body.description, 300) || null;
        const sort_order = Math.max(0, Math.min(999, parseInt(req.body.sort_order, 10) || 0));

        if (!name || name.length < 2) {
            return res.status(400).json({ success: false, error: 'Category name is required.' });
        }
        if (!VALID_VEHICLE_TYPES.includes(vehicle_type)) {
            return res.status(400).json({ success: false, error: 'Select a valid vehicle type.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('categories')
            .insert({ name, vehicle_type, description, sort_order, is_active: true })
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(201).json({
                    success: true,
                    data: { id: `${vehicle_type}::${name.toLowerCase()}`, name, vehicle_type, derived: true }
                });
            }
            if (error.code === '23505') {
                return res.status(409).json({ success: false, error: 'That category already exists for this vehicle type.' });
            }
            throw error;
        }
        return res.status(201).json({ success: true, data });
    } catch (err) {
        console.error('Create category error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to create category.' });
    }
});

router.delete('/categories/:id', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
            return res.status(400).json({ success: false, error: 'Built-in categories come directly from your spare parts.' });
        }
        const db = getOwnerDbClient(req);
        const { error } = await db.from('categories').delete().eq('id', req.params.id);
        if (error) throw error;
        return res.json({ success: true, message: 'Category deleted.' });
    } catch (err) {
        console.error('Delete category error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to delete category.' });
    }
});

/* --- A2. SPARE PARTS MANAGEMENT + VALIDATED IMAGE UPLOAD --- */
router.post('/parts/upload', (req, res) => {
    upload.single('image')(req, res, async (uploadErr) => {
        if (uploadErr) {
            return res.status(400).json({ success: false, error: uploadErr.message || 'Invalid image upload.' });
        }
        try {
            if (!req.file || !req.file.buffer) {
                return res.status(400).json({ success: false, error: 'No image file provided.' });
            }
            const spec = ALLOWED_IMAGE_MIME.get(req.file.mimetype);
            if (!spec || !spec.magic(req.file.buffer)) {
                return res.status(400).json({ success: false, error: 'Uploaded file does not match a valid JPG, PNG, or WebP image.' });
            }

            const filename = `${Date.now()}-${crypto.randomUUID()}.${spec.ext}`;
            const objectPath = `parts/${filename}`;

            // Try Supabase Storage bucket first when configured
            const db = getOwnerDbClient(req);
            if (db) {
                const { error: storageErr } = await db.storage
                    .from('part-images')
                    .upload(objectPath, req.file.buffer, {
                        contentType: req.file.mimetype,
                        cacheControl: '31536000',
                        upsert: false
                    });

                if (!storageErr) {
                    const { data: pubData } = db.storage.from('part-images').getPublicUrl(objectPath);
                    return res.status(201).json({
                        success: true,
                        path: objectPath,
                        imageUrl: pubData.publicUrl,
                        storage: 'supabase'
                    });
                }
            }

            // Fallback: save validated image securely inside /uploads/parts/ with strict path confinement
            fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
            const resolvedPath = path.resolve(LOCAL_UPLOAD_DIR, filename);
            if (!resolvedPath.startsWith(LOCAL_UPLOAD_DIR + path.sep)) {
                return res.status(400).json({ success: false, error: 'Invalid upload destination.' });
            }
            fs.writeFileSync(resolvedPath, req.file.buffer);

            return res.status(201).json({
                success: true,
                path: `/uploads/parts/${filename}`,
                imageUrl: `/uploads/parts/${filename}`,
                storage: 'local'
            });
        } catch (err) {
            console.error('Upload handler error:', err.message);
            return res.status(500).json({ success: false, error: 'Image upload failed.' });
        }
    });
});

router.get('/parts', async (req, res) => {
    try {
        const vehicle = cleanText(req.query.vehicle, 30);
        const category = cleanText(req.query.category, 80);
        const search = cleanText(req.query.search, 120).toLowerCase();
        const db = getOwnerDbClient(req);

        let rows = [];
        let catalogSource = 'supabase';

        let query = db
            .from('spare_parts')
            .select('*')
            .order('updated_at', { ascending: false });

        if (vehicle && vehicle !== 'All' && VALID_VEHICLE_TYPES.includes(vehicle)) {
            query = query.eq('vehicle_type', vehicle);
        }

        const { data, error } = await query;
        if (error) {
            if (isMissingTableError(error)) {
                catalogSource = 'catalog';
                const pool = await poolPromise;
                const reqQ = pool.request();
                let sqlQ = `
                    SELECT id, name, telugu_name, vehicle_type, category, compatible_models,
                           description, price, availability, image_url, created_at, updated_at
                    FROM dbo.spare_parts
                    WHERE 1=1
                `;
                if (vehicle && vehicle !== 'All' && VALID_VEHICLE_TYPES.includes(vehicle)) {
                    reqQ.input('vehicle_type', sql.NVarChar(50), vehicle);
                    sqlQ += ` AND vehicle_type = @vehicle_type`;
                }
                sqlQ += ` ORDER BY created_at DESC`;
                const localRes = await reqQ.query(sqlQ);
                rows = (localRes.recordset || []).map(mapLocalPart);
            } else {
                throw error;
            }
        } else {
            rows = (data || []).map((r) => Object.assign({}, r, { storage_source: 'supabase' }));
        }

        if (category && category !== 'All') {
            rows = rows.filter((p) => String(p.category || '').toLowerCase() === category.toLowerCase());
        }

        if (search) {
            rows = rows.filter((p) =>
                [p.name, p.telugu_name, p.category, p.compatible_models, p.description, p.vehicle_type]
                    .some((f) => String(f || '').toLowerCase().includes(search))
            );
        }

        return res.json({ success: true, catalogSource, count: rows.length, data: rows });
    } catch (err) {
        console.error('Owner get parts error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load spare parts.' });
    }
});

router.post('/parts', async (req, res) => {
    try {
        const name = cleanText(req.body.name, 160);
        const telugu_name = cleanText(req.body.telugu_name, 160) || null;
        const vehicle_type = cleanText(req.body.vehicle_type, 30);
        const category = cleanText(req.body.category, 80) || 'General';
        const compatible_models = cleanText(req.body.compatible_models, 400) || null;
        const description = cleanText(req.body.description, 1500) || null;
        const price = cleanText(req.body.price, 80) || 'Contact Shop';
        const availability = VALID_AVAILABILITY.includes(req.body.availability) ? req.body.availability : 'Confirm with Shop';
        const image_url = cleanText(req.body.image_url, 600) || null;
        const rawAmount = req.body.price_amount;
        const price_amount = rawAmount !== undefined && rawAmount !== null && String(rawAmount).trim() !== ''
            ? Number(rawAmount)
            : null;

        if (!name || name.length < 2) {
            return res.status(400).json({ success: false, error: 'Part name is required.' });
        }
        if (!VALID_VEHICLE_TYPES.includes(vehicle_type)) {
            return res.status(400).json({ success: false, error: 'Select a valid vehicle type.' });
        }
        if (price_amount !== null && (!Number.isFinite(price_amount) || price_amount < 0)) {
            return res.status(400).json({ success: false, error: 'Price amount must be a non-negative number.' });
        }
        if (!isSafeHttpOrRelativeUrl(image_url)) {
            return res.status(400).json({ success: false, error: 'Image URL must use http/https or a local path.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('spare_parts')
            .insert({
                name, telugu_name, vehicle_type, category, compatible_models,
                description, price, price_amount, availability, image_url, is_active: true
            })
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                const pool = await poolPromise;
                const ins = await pool.request()
                    .input('name', sql.NVarChar(200), name)
                    .input('telugu_name', sql.NVarChar(200), telugu_name)
                    .input('vehicle_type', sql.NVarChar(50), vehicle_type)
                    .input('category', sql.NVarChar(100), category)
                    .input('compatible_models', sql.NVarChar(500), compatible_models)
                    .input('description', sql.NVarChar(sql.MAX), description)
                    .input('price', sql.NVarChar(100), price)
                    .input('availability', sql.NVarChar(50), availability)
                    .input('image_url', sql.NVarChar(sql.MAX), image_url)
                    .query(`
                        INSERT INTO dbo.spare_parts (
                            name, telugu_name, vehicle_type, category, compatible_models,
                            description, price, availability, image_url, created_at, updated_at
                        )
                        OUTPUT INSERTED.id
                        VALUES (
                            @name, @telugu_name, @vehicle_type, @category, @compatible_models,
                            @description, @price, @availability, @image_url, SYSUTCDATETIME(), SYSUTCDATETIME()
                        );
                    `);
                const newId = ins.recordset[0] && ins.recordset[0].id;
                const fetched = await pool.request()
                    .input('id', sql.Int, newId)
                    .query(`SELECT TOP 1 * FROM dbo.spare_parts WHERE id = @id`);
                return res.status(201).json({
                    success: true,
                    catalogSource: 'catalog',
                    data: mapLocalPart(fetched.recordset[0])
                });
            }
            throw error;
        }
        return res.status(201).json({ success: true, catalogSource: 'supabase', data });
    } catch (err) {
        console.error('Owner create part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to add spare part.' });
    }
});

router.put('/parts/:id', async (req, res) => {
    try {
        const rawId = String(req.params.id || '').trim();
        const isUuid = isValidUuid(rawId);
        const isInt = isPositiveIntId(rawId);
        if (!isUuid && !isInt) {
            return res.status(400).json({ success: false, error: 'Invalid spare part id.' });
        }

        const updates = {};
        if (req.body.name !== undefined) {
            const name = cleanText(req.body.name, 160);
            if (!name || name.length < 2) return res.status(400).json({ success: false, error: 'Part name is required.' });
            updates.name = name;
        }
        if (req.body.telugu_name !== undefined) updates.telugu_name = cleanText(req.body.telugu_name, 160) || null;
        if (req.body.vehicle_type !== undefined) {
            if (!VALID_VEHICLE_TYPES.includes(req.body.vehicle_type)) {
                return res.status(400).json({ success: false, error: 'Invalid vehicle type.' });
            }
            updates.vehicle_type = req.body.vehicle_type;
        }
        if (req.body.category !== undefined) updates.category = cleanText(req.body.category, 80) || 'General';
        if (req.body.compatible_models !== undefined) updates.compatible_models = cleanText(req.body.compatible_models, 400) || null;
        if (req.body.description !== undefined) updates.description = cleanText(req.body.description, 1500) || null;
        if (req.body.price !== undefined) updates.price = cleanText(req.body.price, 80) || 'Contact Shop';
        if (req.body.price_amount !== undefined) {
            if (req.body.price_amount === null || String(req.body.price_amount).trim() === '') {
                updates.price_amount = null;
            } else {
                const n = Number(req.body.price_amount);
                if (!Number.isFinite(n) || n < 0) return res.status(400).json({ success: false, error: 'Price amount must be >= 0.' });
                updates.price_amount = n;
            }
        }
        if (req.body.availability !== undefined) {
            if (!VALID_AVAILABILITY.includes(req.body.availability)) {
                return res.status(400).json({ success: false, error: 'Invalid availability status.' });
            }
            updates.availability = req.body.availability;
        }
        if (req.body.image_url !== undefined) {
            const img = cleanText(req.body.image_url, 600) || null;
            if (!isSafeHttpOrRelativeUrl(img)) {
                return res.status(400).json({ success: false, error: 'Invalid image URL.' });
            }
            updates.image_url = img;
        }
        if (req.body.is_active !== undefined) updates.is_active = Boolean(req.body.is_active);

        if (isInt) {
            const numericId = parseInt(rawId, 10);
            const pool = await poolPromise;
            const existingRes = await pool.request()
                .input('id', sql.Int, numericId)
                .query(`SELECT TOP 1 * FROM dbo.spare_parts WHERE id = @id`);
            const existing = existingRes.recordset[0];
            if (!existing) {
                return res.status(404).json({ success: false, error: 'Spare part not found.' });
            }

            const merged = {
                name: updates.name !== undefined ? updates.name : existing.name,
                telugu_name: updates.telugu_name !== undefined ? updates.telugu_name : existing.telugu_name,
                vehicle_type: updates.vehicle_type !== undefined ? updates.vehicle_type : existing.vehicle_type,
                category: updates.category !== undefined ? updates.category : existing.category,
                compatible_models: updates.compatible_models !== undefined ? updates.compatible_models : existing.compatible_models,
                description: updates.description !== undefined ? updates.description : existing.description,
                price: updates.price !== undefined ? updates.price : (existing.price || 'Contact Shop'),
                availability: updates.availability !== undefined ? updates.availability : (existing.availability || 'Confirm with Shop'),
                image_url: updates.image_url !== undefined ? updates.image_url : existing.image_url
            };

            await pool.request()
                .input('id', sql.Int, numericId)
                .input('name', sql.NVarChar(200), merged.name)
                .input('telugu_name', sql.NVarChar(200), merged.telugu_name)
                .input('vehicle_type', sql.NVarChar(50), merged.vehicle_type)
                .input('category', sql.NVarChar(100), merged.category)
                .input('compatible_models', sql.NVarChar(500), merged.compatible_models)
                .input('description', sql.NVarChar(sql.MAX), merged.description)
                .input('price', sql.NVarChar(100), merged.price)
                .input('availability', sql.NVarChar(50), merged.availability)
                .input('image_url', sql.NVarChar(sql.MAX), merged.image_url)
                .query(`
                    UPDATE dbo.spare_parts
                    SET name = @name,
                        telugu_name = @telugu_name,
                        vehicle_type = @vehicle_type,
                        category = @category,
                        compatible_models = @compatible_models,
                        description = @description,
                        price = @price,
                        availability = @availability,
                        image_url = @image_url,
                        updated_at = SYSUTCDATETIME()
                    WHERE id = @id;
                `);

            const refreshed = await pool.request()
                .input('id', sql.Int, numericId)
                .query(`SELECT TOP 1 * FROM dbo.spare_parts WHERE id = @id`);
            return res.json({ success: true, catalogSource: 'catalog', data: mapLocalPart(refreshed.recordset[0]) });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('spare_parts')
            .update(updates)
            .eq('id', rawId)
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Database tables are not enabled yet.' });
            }
            throw error;
        }
        return res.json({ success: true, catalogSource: 'supabase', data });
    } catch (err) {
        console.error('Owner update part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update spare part.' });
    }
});

router.delete('/parts/:id', async (req, res) => {
    try {
        const rawId = String(req.params.id || '').trim();
        const isUuid = isValidUuid(rawId);
        const isInt = isPositiveIntId(rawId);
        if (!isUuid && !isInt) {
            return res.status(400).json({ success: false, error: 'Invalid spare part id.' });
        }

        if (isInt) {
            const numericId = parseInt(rawId, 10);
            const pool = await poolPromise;
            const del = await pool.request()
                .input('id', sql.Int, numericId)
                .query(`DELETE FROM dbo.spare_parts WHERE id = @id;`);
            if (del.rowsAffected[0] === 0) {
                return res.status(404).json({ success: false, error: 'Spare part not found.' });
            }
            return res.json({ success: true, catalogSource: 'catalog', message: 'Spare part deleted from catalog.' });
        }

        const db = getOwnerDbClient(req);
        const { error } = await db.from('spare_parts').delete().eq('id', rawId);
        if (error) throw error;
        return res.json({ success: true, catalogSource: 'supabase', message: 'Spare part deleted.' });
    } catch (err) {
        console.error('Owner delete part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to delete spare part.' });
    }
});

/* --- C. CUSTOMERS MANAGEMENT --- */
router.get('/customers', async (req, res) => {
    try {
        const search = cleanText(req.query.search, 120).toLowerCase();
        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('customers')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            if (isMissingTableError(error)) return handleDbNotReady(res, { count: 0, data: [] });
            throw error;
        }
        let rows = data || [];
        if (search) {
            rows = rows.filter((c) =>
                [c.full_name, c.phone_number, c.alternate_phone, c.vehicle_details, c.notes]
                    .some((f) => String(f || '').toLowerCase().includes(search))
            );
        }
        return res.json({ success: true, count: rows.length, data: rows });
    } catch (err) {
        console.error('Get customers error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load customers.' });
    }
});

router.post('/customers', async (req, res) => {
    try {
        const full_name = cleanText(req.body.full_name, 120);
        const phone_number = cleanText(req.body.phone_number, 20).replace(/[^\d+\- ]/g, '');
        const alternate_phone = cleanText(req.body.alternate_phone, 20).replace(/[^\d+\- ]/g, '') || null;
        const vehicle_details = cleanText(req.body.vehicle_details, 300) || null;
        const notes = cleanText(req.body.notes, 800) || null;

        if (!full_name || full_name.length < 2) {
            return res.status(400).json({ success: false, error: 'Customer name is required.' });
        }
        if (phone_number.replace(/\D/g, '').length < 10) {
            return res.status(400).json({ success: false, error: 'Enter a valid 10-digit customer phone number.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('customers')
            .insert({ full_name, phone_number, alternate_phone, vehicle_details, notes })
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Customer records require the Supabase customers table.' });
            }
            throw error;
        }
        return res.status(201).json({ success: true, data });
    } catch (err) {
        console.error('Create customer error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to add customer.' });
    }
});

router.put('/customers/:id', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
            return res.status(400).json({ success: false, error: 'Invalid customer id.' });
        }
        const full_name = cleanText(req.body.full_name, 120);
        const phone_number = cleanText(req.body.phone_number, 20).replace(/[^\d+\- ]/g, '');
        if (!full_name || phone_number.replace(/\D/g, '').length < 10) {
            return res.status(400).json({ success: false, error: 'Valid name and phone number are required.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('customers')
            .update({
                full_name,
                phone_number,
                alternate_phone: cleanText(req.body.alternate_phone, 20).replace(/[^\d+\- ]/g, '') || null,
                vehicle_details: cleanText(req.body.vehicle_details, 300) || null,
                notes: cleanText(req.body.notes, 800) || null
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Customer records require the Supabase customers table.' });
            }
            throw error;
        }
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Update customer error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update customer.' });
    }
});

router.get('/customers/:id/history', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
            return res.status(400).json({ success: false, error: 'Invalid customer id.' });
        }
        const db = getOwnerDbClient(req);
        const [customerRes, paymentsRes] = await Promise.all([
            db.from('customers').select('*').eq('id', req.params.id).single(),
            db.from('payment_history').select('*').eq('customer_id', req.params.id).order('payment_date', { ascending: false })
        ]);
        if (customerRes.error) {
            if (isMissingTableError(customerRes.error)) {
                return handleDbNotReady(res, { customer: null, payments: [] });
            }
            throw customerRes.error;
        }
        return res.json({
            success: true,
            customer: customerRes.data,
            payments: paymentsRes.data || []
        });
    } catch (err) {
        console.error('Get customer history error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load customer history.' });
    }
});

/* --- B. OFFLINE / MANUAL PAYMENT HISTORY (Kept protected & future-ready) --- */
router.get('/payments', async (req, res) => {
    try {
        const search = cleanText(req.query.search, 120).toLowerCase();
        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('payment_history')
            .select('*')
            .order('payment_date', { ascending: false })
            .order('created_at', { ascending: false });

        if (error) {
            if (isMissingTableError(error)) return handleDbNotReady(res, { count: 0, data: [] });
            throw error;
        }
        let rows = data || [];
        if (search) {
            rows = rows.filter((p) =>
                [p.customer_name, p.customer_phone, p.description, p.reference_note, p.payment_method]
                    .some((f) => String(f || '').toLowerCase().includes(search))
            );
        }
        return res.json({ success: true, count: rows.length, data: rows });
    } catch (err) {
        console.error('Get payments error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load payment records.' });
    }
});

router.post('/payments', async (req, res) => {
    try {
        const customer_id = isValidUuid(req.body.customer_id) ? req.body.customer_id : null;
        const customer_name = cleanText(req.body.customer_name, 120);
        const customer_phone = cleanText(req.body.customer_phone, 20).replace(/[^\d+\- ]/g, '') || null;
        const amount = Number(req.body.amount);
        const payment_method = VALID_PAYMENT_METHODS.includes(req.body.payment_method) ? req.body.payment_method : 'Cash';
        const payment_date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.payment_date || ''))
            ? String(req.body.payment_date)
            : new Date().toISOString().slice(0, 10);
        const description = cleanText(req.body.description, 400);
        const reference_note = cleanText(req.body.reference_note, 150) || null;

        if (!customer_name || customer_name.length < 2) {
            return res.status(400).json({ success: false, error: 'Customer name is required.' });
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
            return res.status(400).json({ success: false, error: 'Enter a valid positive payment amount.' });
        }
        if (!description) {
            return res.status(400).json({ success: false, error: 'Payment description is required.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('payment_history')
            .insert({
                customer_id,
                customer_name,
                customer_phone,
                amount: Number(amount.toFixed(2)),
                payment_method,
                payment_date,
                description,
                reference_note,
                status: 'Recorded',
                recorded_by: req.ownerUser.id
            })
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Payment management is coming soon.' });
            }
            throw error;
        }
        return res.status(201).json({ success: true, data });
    } catch (err) {
        console.error('Create payment record error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to save payment record.' });
    }
});

router.patch('/payments/:id', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
            return res.status(400).json({ success: false, error: 'Invalid payment record id.' });
        }

        const correction_reason = cleanText(req.body.correction_reason, 300);
        if (!correction_reason || correction_reason.length < 4) {
            return res.status(400).json({
                success: false,
                error: 'An audit reason is required to correct or void a recorded payment.'
            });
        }

        const updates = {
            correction_reason,
            status: req.body.status === 'Voided' ? 'Voided' : 'Corrected'
        };

        if (req.body.amount !== undefined) {
            const amount = Number(req.body.amount);
            if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
                return res.status(400).json({ success: false, error: 'Enter a valid positive amount.' });
            }
            updates.amount = Number(amount.toFixed(2));
        }
        if (req.body.description !== undefined) {
            const desc = cleanText(req.body.description, 400);
            if (!desc) return res.status(400).json({ success: false, error: 'Description cannot be empty.' });
            updates.description = desc;
        }
        if (req.body.reference_note !== undefined) {
            updates.reference_note = cleanText(req.body.reference_note, 150) || null;
        }
        if (req.body.payment_method && VALID_PAYMENT_METHODS.includes(req.body.payment_method)) {
            updates.payment_method = req.body.payment_method;
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('payment_history')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Payment management is coming soon.' });
            }
            throw error;
        }
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Correct payment record error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update payment record.' });
    }
});

/* --- D. CUSTOMER REQUESTS (SUPABASE OR LIVE PUBLIC INQUIRY STORE) --- */
router.get('/requests', async (req, res) => {
    try {
        const status = cleanText(req.query.status, 30);
        const search = cleanText(req.query.search, 120).toLowerCase();
        const db = getOwnerDbClient(req);

        let rows = [];
        let query = db
            .from('customer_requests')
            .select('*')
            .order('created_at', { ascending: false });

        if (status && status !== 'All' && VALID_REQUEST_STATUSES.includes(status)) {
            query = query.eq('status', status);
        }

        const { data, error } = await query;
        if (error) {
            if (isMissingTableError(error)) {
                const pool = await poolPromise;
                const rq = pool.request();
                let sqlQ = `SELECT * FROM dbo.spare_part_requests WHERE 1=1`;
                if (status && status !== 'All' && VALID_REQUEST_STATUSES.includes(status)) {
                    rq.input('status', sql.NVarChar(50), status);
                    sqlQ += ` AND status = @status`;
                }
                sqlQ += ` ORDER BY created_at DESC`;
                const localRes = await rq.query(sqlQ);
                rows = localRes.recordset || [];
            } else {
                throw error;
            }
        } else {
            rows = data || [];
        }

        if (search) {
            rows = rows.filter((r) =>
                [r.customer_name, r.mobile_number, r.part_name, r.vehicle_model, r.description]
                    .some((f) => String(f || '').toLowerCase().includes(search))
            );
        }
        return res.json({ success: true, count: rows.length, data: rows });
    } catch (err) {
        console.error('Get owner requests error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to load customer requests.' });
    }
});

router.patch('/requests/:id', async (req, res) => {
    try {
        const rawId = String(req.params.id || '').trim();
        const isUuid = isValidUuid(rawId);
        const isInt = isPositiveIntId(rawId);
        if (!isUuid && !isInt) {
            return res.status(400).json({ success: false, error: 'Invalid request id.' });
        }

        const updates = {};
        if (req.body.status !== undefined) {
            if (!VALID_REQUEST_STATUSES.includes(req.body.status)) {
                return res.status(400).json({ success: false, error: 'Invalid request status.' });
            }
            updates.status = req.body.status;
        }
        if (req.body.owner_notes !== undefined) {
            updates.owner_notes = cleanText(req.body.owner_notes, 800) || null;
        }

        if (isInt) {
            const pool = await poolPromise;
            const numericId = parseInt(rawId, 10);
            const upd = await pool.request()
                .input('id', sql.Int, numericId)
                .input('status', sql.NVarChar(50), updates.status || 'Pending')
                .query(`UPDATE dbo.spare_part_requests SET status = @status, updated_at = SYSUTCDATETIME() WHERE id = @id;`);
            if (upd.rowsAffected[0] === 0) {
                return res.status(404).json({ success: false, error: 'Customer request not found.' });
            }
            const ref = await pool.request()
                .input('id', sql.Int, numericId)
                .query(`SELECT TOP 1 * FROM dbo.spare_part_requests WHERE id = @id;`);
            return res.json({ success: true, data: ref.recordset[0] });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('customer_requests')
            .update(updates)
            .eq('id', rawId)
            .select()
            .single();

        if (error) {
            if (isMissingTableError(error)) {
                return res.status(400).json({ success: false, error: 'Database tables are not enabled yet.' });
            }
            throw error;
        }
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Update request status error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update customer request.' });
    }
});

/* --- F. ACCOUNT SETTINGS --- */
router.get('/profile', async (req, res) => {
    return res.json({
        success: true,
        profile: formatOwnerProfile(req.ownerProfile)
    });
});

router.patch('/profile', async (req, res) => {
    try {
        const display_name = cleanText(req.body.display_name, 80);
        const business_hours = cleanText(req.body.business_hours, 120);
        const business_address = cleanText(req.body.business_address, 300);

        if (!display_name || display_name.length < 2) {
            return res.status(400).json({ success: false, error: 'Display name is required.' });
        }

        if (req.ownerProfile.profile_source !== 'database') {
            return res.status(400).json({
                success: false,
                error: 'No database table is connected yet. Update OWNER_DISPLAY_NAME in server environment variables.'
            });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('owner_profiles')
            .update({
                display_name,
                ...(business_hours ? { business_hours } : {}),
                ...(business_address ? { business_address } : {})
            })
            .eq('id', req.ownerProfile.id)
            .eq('auth_user_id', req.ownerUser.id)
            .select('id, username, email, display_name, business_name, business_phone_secondary, business_address, business_hours')
            .single();

        if (error) throw error;
        return res.json({
            success: true,
            profile: formatOwnerProfile(Object.assign({}, data, { profile_source: 'database' }))
        });
    } catch (err) {
        console.error('Update owner profile error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update profile.' });
    }
});

router.patch('/profile/username', loginLimiter, async (req, res) => {
    try {
        const newUsername = normalizeUsername(req.body.newUsername);
        const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';

        if (!isValidUsername(newUsername)) {
            return res.status(400).json({
                success: false,
                error: 'Username must be 3–40 characters using lowercase letters, numbers, dots, underscores, or hyphens.'
            });
        }
        if (!currentPassword) {
            return res.status(400).json({ success: false, error: 'Enter your current password to confirm the username change.' });
        }
        if (safeTextEqual(newUsername, req.ownerProfile.username)) {
            return res.status(400).json({ success: false, error: 'That is already your current username.' });
        }

        if (req.ownerProfile.profile_source !== 'database') {
            return res.status(400).json({
                success: false,
                error: 'No database table is connected yet. Update OWNER_USERNAME in server environment variables to change the username.'
            });
        }

        const anon = getSupabaseAnon();
        const { error: authErr } = await anon.auth.signInWithPassword({
            email: normalizeEmail(req.ownerProfile.email),
            password: currentPassword
        });
        if (authErr) {
            return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }

        const db = getOwnerDbClient(req);
        const { data, error } = await db
            .from('owner_profiles')
            .update({ username: newUsername })
            .eq('id', req.ownerProfile.id)
            .eq('auth_user_id', req.ownerUser.id)
            .select('id, username, email, display_name, business_name, business_phone_secondary, business_address, business_hours')
            .single();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, error: 'That username is already in use.' });
            }
            throw error;
        }

        return res.json({
            success: true,
            profile: formatOwnerProfile(Object.assign({}, data, { profile_source: 'database' })),
            message: `Username updated to "${data.username}". Use it next time you sign in.`
        });
    } catch (err) {
        console.error('Update username error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update username.' });
    }
});

router.patch('/profile/password', loginLimiter, async (req, res) => {
    try {
        const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
        const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
        const confirmPassword = typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : '';

        if (!currentPassword) {
            return res.status(400).json({ success: false, error: 'Enter your current password.' });
        }
        if (newPassword.length < 10 || newPassword.length > 128) {
            return res.status(400).json({ success: false, error: 'New password must be between 10 and 128 characters.' });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ success: false, error: 'New password and confirmation do not match.' });
        }
        if (newPassword === currentPassword) {
            return res.status(400).json({ success: false, error: 'New password must be different from your current password.' });
        }

        const anon = getSupabaseAnon();
        const { error: authErr } = await anon.auth.signInWithPassword({
            email: normalizeEmail(req.ownerProfile.email),
            password: currentPassword
        });
        if (authErr) {
            return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }

        const { error: updateErr } = await updateAuthenticatedUserPassword(req.ownerAccessToken, newPassword);
        if (updateErr) {
            console.error('Password update error:', updateErr.message);
            return res.status(400).json({ success: false, error: 'Unable to update password right now.' });
        }

        const { data: fresh } = await anon.auth.signInWithPassword({
            email: normalizeEmail(req.ownerProfile.email),
            password: newPassword
        });

        return res.json({
            success: true,
            accessToken: fresh && fresh.session ? fresh.session.access_token : req.ownerAccessToken,
            refreshToken: fresh && fresh.session ? fresh.session.refresh_token : null,
            message: 'Password updated securely via Supabase Auth.'
        });
    } catch (err) {
        console.error('Change password unexpected error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to change password.' });
    }
});

module.exports = router;
