// Custom production server for cPanel / Phusion Passenger Node.js
const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');

const fs = require('fs');
const path = require('path');

// Automatically fix directory permissions on .next and public in case cPanel unzipped with restrictive modes
try {
  const fixPermissions = (dir) => {
    try {
      fs.chmodSync(dir, 0o755);
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          fixPermissions(fullPath);
        } else {
          try { fs.chmodSync(fullPath, 0o644); } catch (_) {}
        }
      }
    } catch (_) {}
  };

  const nextDir = path.join(__dirname, '.next');
  if (fs.existsSync(nextDir)) fixPermissions(nextDir);

  const publicDir = path.join(__dirname, 'public');
  if (fs.existsSync(publicDir)) fixPermissions(publicDir);
} catch (_) {}

// Ensure production mode is always enforced on cPanel / Passenger
process.env.NODE_ENV = 'production';
const dev = false;
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT, 10) || 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

app.prepare().then(() => {
  createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      const { pathname } = parsedUrl;

      // Instantly serve dynamic uploaded media and public images without waiting for server restart
      if (pathname && (pathname.startsWith('/uploads/') || pathname.startsWith('/images/'))) {
        const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
        const filePath = path.join(process.cwd(), 'public', safePath);

        if (fs.existsSync(filePath)) {
          const ext = path.extname(filePath).toLowerCase();
          const contentType = MIME_TYPES[ext] || 'application/octet-stream';
          res.writeHead(200, {
            'Content-Type': contentType,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
          });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }

      // Ensure HTML pages are never cached by proxy or browser so updates apply instantly
      if (pathname && !pathname.startsWith('/_next/static/') && !pathname.startsWith('/images/')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }

      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error handling request:', req.url, err);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  })
  .once('error', (err) => {
    console.error('Server error:', err);
    process.exit(1);
  })
  .listen(port, () => {
    console.log(`> Server ready on http://${hostname}:${port}`);
  });
})
.catch((err) => {
  console.error('Fatal error preparing Next.js app:', err);
  process.exit(1);
});
