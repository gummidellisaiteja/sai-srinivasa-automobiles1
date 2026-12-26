const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
require('dotenv').config();

const { poolPromise } = require('./config/db');
const { ensureTables } = require('./config/ensureTables');

const partsRoutes = require('./routes/parts');
const requestsRoutes = require('./routes/requests');
const ownerRoutes = require('./routes/owner');
const { getPublicSupabaseConfig } = require('./config/supabase');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// Security headers via Helmet
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

// Same-origin / controlled CORS (do not reflect arbitrary origins on private owner endpoints)
app.use('/api/owner', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    next();
}, cors({
    origin(origin, callback) {
        if (!origin) return callback(null, true);
        const host = process.env.ALLOWED_ORIGIN || '';
        if (host && origin === host) return callback(null, true);
        try {
            const parsed = new URL(origin);
            if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
                return callback(null, true);
            }
        } catch {
            // fall through
        }
        return callback(null, false);
    },
    credentials: false
}));

// Public CORS for customer-facing catalog/inquiry routes
app.use(['/api/parts', '/api/requests', '/api/config'], cors({
    origin: true,
    credentials: false
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Never cache or index private owner pages or scripts
function applyPrivateOwnerHeaders(_req, res, next) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    next();
}

// Block direct HTTP access to server-side code, env files, backups, and SQL schemas
app.use((req, res, next) => {
    const reqPath = (req.path || '').toLowerCase();
    const blockedPrefixes = [
        '/config/', '/routes/', '/middleware/', '/backups/',
        '/database/', '/supabase/', '/android-owner-app/', '/node_modules/', '/.env', '/.git'
    ];
    const blockedExact = new Set([
        '/server.js', '/package.json', '/package-lock.json', '/.env', '/.env.example',
        '/login.html', '/setup.html'
    ]);
    if (blockedExact.has(reqPath) || blockedPrefixes.some((p) => reqPath.startsWith(p))) {
        return res.status(404).end();
    }
    return next();
});

// Serve Supabase browser bundle cleanly from node_modules
app.get('/vendor/supabase.js', (_req, res) => {
    res.sendFile(path.join(__dirname, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js'));
});

// Apply no-store / noindex headers before static serving for owner assets
app.use(['/owner', '/owner.html', '/owner-login', '/owner-login.html', '/owner.js', '/owner.css'], applyPrivateOwnerHeaders);

// Serve validated owner-uploaded spare part images safely
app.use('/uploads/parts', express.static(path.join(__dirname, 'uploads', 'parts'), {
    dotfiles: 'deny',
    index: false,
    setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
    }
}));

// Serve static frontend files from project root
app.use(express.static(path.join(__dirname), {
    dotfiles: 'deny',
    setHeaders(res, filePath) {
        const lower = filePath.toLowerCase();
        if (lower.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
        } else if (
            lower.endsWith('owner.html') ||
            lower.endsWith('owner-login.html') ||
            lower.endsWith('owner.js') ||
            lower.endsWith('owner.css')
        ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
            res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        } else if (lower.endsWith('manifest.json')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=UTF-8');
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        } else if (
            lower.endsWith('.html') ||
            lower.endsWith('.css') ||
            lower.endsWith('.js')
        ) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
    }
}));

// Non-secret public configuration metadata
app.get('/api/config/public', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, ...getPublicSupabaseConfig() });
});

// Public customer-facing API Routes
app.use('/api/parts', partsRoutes);
app.use('/api/requests', requestsRoutes);

// Private single-owner Username/Password + Management API Routes
app.use('/api/owner', ownerRoutes);

// Redirect legacy password-based login/setup routes cleanly to home
app.get(['/login', '/login.html', '/setup', '/setup.html'], (_req, res) => {
    res.redirect(302, '/');
});

// Owner Console & Username/Password Sign-In Page Routes (noindex, no-store)
app.get(['/owner-login', '/owner-login.html'], applyPrivateOwnerHeaders, (_req, res) => {
    res.sendFile(path.join(__dirname, 'owner-login.html'));
});

app.get(['/owner', '/owner.html'], applyPrivateOwnerHeaders, (_req, res) => {
    res.sendFile(path.join(__dirname, 'owner.html'));
});

// Explicit Public Page Routes
app.get('/spare-parts.html', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.sendFile(path.join(__dirname, 'spare-parts.html'));
});

app.get('/spare-parts', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.sendFile(path.join(__dirname, 'spare-parts.html'));
});

app.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.sendFile(path.join(__dirname, 'index.html'));
});

async function startServer() {
    try {
        await poolPromise;
        await ensureTables();
    } catch (err) {
        console.error('Database initialization error:', err.message);
        process.exit(1);
    }

    app.listen(PORT, HOST, () => {
        console.log(`SAI SRINIVASA AUTOMOBILES server running on http://${HOST}:${PORT}`);
    });
}

startServer();
