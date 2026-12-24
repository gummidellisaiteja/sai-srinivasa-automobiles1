'use strict';

const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const {
    isSupabaseConfigured,
    getMissingSupabaseEnv,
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
    verifyOwnerAccessToken,
    requireSupabaseOwner
} = require('../config/supabase');

const router = express.Router();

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
        businessHours: profile.business_hours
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

/* ============================================================================
   PUBLIC STATUS (Non-secret configuration check)
============================================================================ */
router.get('/status', (_req, res) => {
    const configured = isSupabaseConfigured();
    return res.json({
        success: true,
        configured,
        authMode: 'username_password',
        ownerDisplayName: getOwnerDisplayName(),
        missing: configured ? [] : getMissingSupabaseEnv(),
        setupChecklist: [
            'Create a Supabase project (Free plan supported) and run /supabase/schema.sql in SQL Editor.',
            'In Authentication, keep Email enabled, disable Phone auth, and disable public user signups.',
            'Create RamBabu’s single owner user under Authentication -> Users with a strong password, and insert one row in public.owner_profiles with his username and email.',
            'Set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and OWNER_EMAIL in server environment variables, then restart the server.'
        ]
    });
});

/* ============================================================================
   SINGLE-OWNER USERNAME + PASSWORD AUTH (BACKED BY SUPABASE AUTH EMAIL/PASS)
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

        const admin = getSupabaseAdmin();
        const anon = getSupabaseAnon();
        const configuredOwnerEmail = getConfiguredOwnerEmail();

        // Trusted server-side username -> Supabase Auth email lookup
        const { data: profile } = await admin
            .from('owner_profiles')
            .select('id, auth_user_id, username, email, display_name, role, is_active')
            .eq('role', 'owner')
            .eq('is_active', true)
            .maybeSingle();

        const usernameMatches = Boolean(profile && isValidUsername(username) && safeTextEqual(profile.username, username));
        const emailMatchesEnv = Boolean(profile && configuredOwnerEmail && safeTextEqual(profile.email, configuredOwnerEmail));

        if (!usernameMatches || !emailMatchesEnv) {
            // Same generic error prevents username enumeration
            return res.status(401).json({
                success: false,
                error: 'Invalid username or password.'
            });
        }

        // Authenticate exclusively through Supabase Auth (no custom password storage/comparison)
        const { data, error } = await anon.auth.signInWithPassword({
            email: normalizeEmail(profile.email),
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
   ACCOUNT RECOVERY (SUPABASE AUTH PASSWORD RESET EMAIL — FREE PLAN COMPATIBLE)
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

        const admin = getSupabaseAdmin();
        const anon = getSupabaseAnon();
        const { data: profile } = await admin
            .from('owner_profiles')
            .select('username, email, role, is_active')
            .eq('role', 'owner')
            .eq('is_active', true)
            .maybeSingle();

        const matchesUsername = Boolean(profile && isValidUsername(identifier) && safeTextEqual(profile.username, identifier));
        const matchesEmail = Boolean(profile && isValidEmail(identifier) && safeTextEqual(profile.email, identifier));

        if (profile && (matchesUsername || matchesEmail)) {
            const redirectTo = getSafeRecoveryRedirectUrl(req);
            const { error } = await anon.auth.resetPasswordForEmail(
                normalizeEmail(profile.email),
                redirectTo ? { redirectTo } : undefined
            );
            if (error) {
                console.error('Supabase password recovery error:', error.message);
            }
        }

        // Always return generic confirmation to prevent account enumeration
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
            const admin = getSupabaseAdmin();
            await admin.auth.admin.signOut(match[1].trim(), 'local').catch(() => {});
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

/* --- COMPLETE PASSWORD RECOVERY (USES VERIFIED RECOVERY SESSION TOKEN) --- */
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

        const admin = getSupabaseAdmin();
        const { error } = await admin.auth.admin.updateUserById(req.ownerUser.id, {
            password: newPassword
        });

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

/* --- E. BUSINESS OVERVIEW --- */
router.get('/overview', async (_req, res) => {
    try {
        const admin = getSupabaseAdmin();
        const [partsRes, pendingReqRes, allReqRes, paymentsRes, recentPaymentsRes, recentReqRes, customersRes] = await Promise.all([
            admin.from('spare_parts').select('id', { count: 'exact', head: true }).eq('is_active', true),
            admin.from('customer_requests').select('id', { count: 'exact', head: true }).eq('status', 'Pending'),
            admin.from('customer_requests').select('id', { count: 'exact', head: true }),
            admin.from('payment_history').select('amount, status'),
            admin.from('payment_history').select('*').order('payment_date', { ascending: false }).order('created_at', { ascending: false }).limit(6),
            admin.from('customer_requests').select('*').order('created_at', { ascending: false }).limit(6),
            admin.from('customers').select('id', { count: 'exact', head: true })
        ]);

        const totalRecordedPayments = (paymentsRes.data || [])
            .filter((p) => p.status !== 'Voided')
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

        return res.json({
            success: true,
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
router.get('/categories', async (_req, res) => {
    try {
        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('categories')
            .select('*')
            .order('vehicle_type', { ascending: true })
            .order('sort_order', { ascending: true })
            .order('name', { ascending: true });

        if (error) throw error;
        return res.json({ success: true, data: data || [] });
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('categories')
            .insert({ name, vehicle_type, description, sort_order, is_active: true })
            .select()
            .single();

        if (error) {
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
            return res.status(400).json({ success: false, error: 'Invalid category id.' });
        }
        const admin = getSupabaseAdmin();
        const { error } = await admin.from('categories').delete().eq('id', req.params.id);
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

            const objectPath = `parts/${Date.now()}-${crypto.randomUUID()}.${spec.ext}`;
            const admin = getSupabaseAdmin();
            const { error: storageErr } = await admin.storage
                .from('part-images')
                .upload(objectPath, req.file.buffer, {
                    contentType: req.file.mimetype,
                    cacheControl: '31536000',
                    upsert: false
                });

            if (storageErr) {
                console.error('Supabase storage upload error:', storageErr.message);
                return res.status(500).json({ success: false, error: 'Failed to upload image to storage bucket.' });
            }

            const { data: pubData } = admin.storage.from('part-images').getPublicUrl(objectPath);
            return res.status(201).json({
                success: true,
                path: objectPath,
                imageUrl: pubData.publicUrl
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
        const search = cleanText(req.query.search, 120);
        const admin = getSupabaseAdmin();

        let query = admin
            .from('spare_parts')
            .select('*')
            .order('updated_at', { ascending: false });

        if (vehicle && vehicle !== 'All' && VALID_VEHICLE_TYPES.includes(vehicle)) {
            query = query.eq('vehicle_type', vehicle);
        }

        const { data, error } = await query;
        if (error) throw error;

        let rows = data || [];
        if (search) {
            const needle = search.toLowerCase();
            rows = rows.filter((p) =>
                [p.name, p.telugu_name, p.category, p.compatible_models, p.description]
                    .some((f) => String(f || '').toLowerCase().includes(needle))
            );
        }

        return res.json({ success: true, count: rows.length, data: rows });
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('spare_parts')
            .insert({
                name, telugu_name, vehicle_type, category, compatible_models,
                description, price, price_amount, availability, image_url, is_active: true
            })
            .select()
            .single();

        if (error) throw error;
        return res.status(201).json({ success: true, data });
    } catch (err) {
        console.error('Owner create part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to add spare part.' });
    }
});

router.put('/parts/:id', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('spare_parts')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Owner update part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update spare part.' });
    }
});

router.delete('/parts/:id', async (req, res) => {
    try {
        if (!isValidUuid(req.params.id)) {
            return res.status(400).json({ success: false, error: 'Invalid spare part id.' });
        }
        const admin = getSupabaseAdmin();
        const { error } = await admin.from('spare_parts').delete().eq('id', req.params.id);
        if (error) throw error;
        return res.json({ success: true, message: 'Spare part deleted.' });
    } catch (err) {
        console.error('Owner delete part error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to delete spare part.' });
    }
});

/* --- C. CUSTOMERS MANAGEMENT --- */
router.get('/customers', async (req, res) => {
    try {
        const search = cleanText(req.query.search, 120).toLowerCase();
        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('customers')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('customers')
            .insert({ full_name, phone_number, alternate_phone, vehicle_details, notes })
            .select()
            .single();

        if (error) throw error;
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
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

        if (error) throw error;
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
        const admin = getSupabaseAdmin();
        const [customerRes, paymentsRes] = await Promise.all([
            admin.from('customers').select('*').eq('id', req.params.id).single(),
            admin.from('payment_history').select('*').eq('customer_id', req.params.id).order('payment_date', { ascending: false })
        ]);
        if (customerRes.error) throw customerRes.error;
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

/* --- B. OFFLINE / MANUAL PAYMENT HISTORY (With Audited Corrections) --- */
router.get('/payments', async (req, res) => {
    try {
        const search = cleanText(req.query.search, 120).toLowerCase();
        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('payment_history')
            .select('*')
            .order('payment_date', { ascending: false })
            .order('created_at', { ascending: false });

        if (error) throw error;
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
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

        if (error) throw error;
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('payment_history')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Correct payment record error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update payment record.' });
    }
});

/* --- D. CUSTOMER REQUESTS --- */
router.get('/requests', async (req, res) => {
    try {
        const status = cleanText(req.query.status, 30);
        const search = cleanText(req.query.search, 120).toLowerCase();
        const admin = getSupabaseAdmin();

        let query = admin
            .from('customer_requests')
            .select('*')
            .order('created_at', { ascending: false });

        if (status && status !== 'All' && VALID_REQUEST_STATUSES.includes(status)) {
            query = query.eq('status', status);
        }

        const { data, error } = await query;
        if (error) throw error;

        let rows = data || [];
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
        if (!isValidUuid(req.params.id)) {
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
            .from('customer_requests')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        return res.json({ success: true, data });
    } catch (err) {
        console.error('Update request status error:', err.message);
        return res.status(500).json({ success: false, error: 'Failed to update customer request.' });
    }
});

/* --- F. ACCOUNT SETTINGS (DISPLAY NAME, USERNAME, PASSWORD — NO ROLE CHANGES) --- */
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

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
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
            profile: formatOwnerProfile(data)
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

        // Re-authenticate current password via Supabase Auth
        const anon = getSupabaseAnon();
        const { error: authErr } = await anon.auth.signInWithPassword({
            email: normalizeEmail(req.ownerProfile.email),
            password: currentPassword
        });
        if (authErr) {
            return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }

        const admin = getSupabaseAdmin();
        const { data, error } = await admin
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
            profile: formatOwnerProfile(data),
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

        // Re-verify current password via Supabase Auth
        const anon = getSupabaseAnon();
        const { error: authErr } = await anon.auth.signInWithPassword({
            email: normalizeEmail(req.ownerProfile.email),
            password: currentPassword
        });
        if (authErr) {
            return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }

        const admin = getSupabaseAdmin();
        const { error: updateErr } = await admin.auth.admin.updateUserById(req.ownerUser.id, {
            password: newPassword
        });
        if (updateErr) {
            console.error('Password update error:', updateErr.message);
            return res.status(400).json({ success: false, error: 'Unable to update password right now.' });
        }

        // Issue a fresh session token so the owner stays smoothly signed in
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
