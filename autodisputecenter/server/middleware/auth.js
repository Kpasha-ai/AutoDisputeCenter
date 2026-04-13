const jwt = require('jsonwebtoken');

// Verify JWT token from cookie or Authorization header
function requireAuth(req, res, next) {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Not authenticated. Please log in.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

// Only allow dealer role
function requireDealer(req, res, next) {
  if (req.user?.role !== 'dealer') {
    return res.status(403).json({ error: 'Access restricted to dealership accounts.' });
  }
  next();
}

// Only allow consumer role
function requireConsumer(req, res, next) {
  if (req.user?.role !== 'consumer') {
    return res.status(403).json({ error: 'Access restricted to consumer accounts.' });
  }
  next();
}

module.exports = { requireAuth, requireDealer, requireConsumer };
