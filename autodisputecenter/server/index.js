require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================
// MIDDLEWARE
// =============================================
app.use(express.json({ limit: '10mb' })); // 10mb for base64 audio
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS — allow your frontend domain
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true, // allow cookies
}));

// Rate limiting — prevent abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // max 100 requests per window
  message: { error: 'Too many requests. Please try again later.' },
});
app.use('/api/', limiter);

// Stricter limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' },
});
app.use('/api/auth/', authLimiter);

// =============================================
// API ROUTES
// =============================================
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/dealers', require('./routes/dealers'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/ai',      require('./routes/ai'));

// =============================================
// SERVE FRONTEND
// =============================================
// Serve your ADC.html and any static assets
app.use(express.static(path.join(__dirname, '../public')));

// Catch-all — serve the app for any unmatched route (SPA support)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'ADC.html'));
});

// =============================================
// ERROR HANDLER
// =============================================
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong on our end. Please try again.' });
});

// =============================================
// START SERVER
// =============================================
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════╗
  ║   AutoDisputeCenter Server       ║
  ║   Running on http://localhost:${PORT}  ║
  ╚══════════════════════════════════╝
  `);
});

module.exports = app;
