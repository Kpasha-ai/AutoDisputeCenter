const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../db/supabase');
const { sendVerificationEmail } = require('../utils/email');

// =============================================
// POST /api/auth/signup
// =============================================
router.post('/signup', async (req, res) => {
  const { firstName, lastName, email, phone, password, role, dealerName, dealerCity } = req.body;

  if (!firstName || !lastName || !email || !password || !role) {
    return res.status(400).json({ error: 'All required fields must be filled in.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  if (!['consumer', 'dealer'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }

  // Check if email already exists
  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('email', email.toLowerCase())
    .single();

  if (existing) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // Generate 6-digit verification code
  const verifyCode = String(Math.floor(100000 + Math.random() * 900000));
  const verifyExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

  // Create user
  const { data: user, error } = await supabase
    .from('users')
    .insert({
      first_name: firstName,
      last_name: lastName,
      email: email.toLowerCase(),
      phone,
      password_hash: passwordHash,
      role,
      verified: false,
      verify_code: verifyCode,
      verify_code_expires: verifyExpires.toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ error: 'Failed to create account. Please try again.' });
  }

  // If dealer, create dealer record and link it
  if (role === 'dealer' && dealerName) {
    const { data: dealer } = await supabase
      .from('dealers')
      .insert({ name: dealerName, city: dealerCity })
      .select()
      .single();

    if (dealer) {
      await supabase.from('users').update({ dealer_id: dealer.id }).eq('id', user.id);
    }
  }

  // Send verification email
  await sendVerificationEmail(email, firstName, verifyCode);

  res.status(201).json({ message: 'Account created. Please check your email for a verification code.' });
});

// =============================================
// POST /api/auth/verify
// =============================================
router.post('/verify', async (req, res) => {
  const { email, code } = req.body;

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .single();

  if (!user || error) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  if (user.verified) {
    return res.status(400).json({ error: 'Email already verified.' });
  }
  if (user.verify_code !== code) {
    return res.status(400).json({ error: 'Incorrect code. Please try again.' });
  }
  if (new Date() > new Date(user.verify_code_expires)) {
    return res.status(400).json({ error: 'Code expired. Please request a new one.' });
  }

  // Mark as verified
  await supabase
    .from('users')
    .update({ verified: true, verify_code: null, verify_code_expires: null })
    .eq('id', user.id);

  // Issue JWT and set cookie
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, firstName: user.first_name, dealerId: user.dealer_id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  res.json({ message: 'Email verified!', user: { firstName: user.first_name, role: user.role } });
});

// =============================================
// POST /api/auth/resend
// =============================================
router.post('/resend', async (req, res) => {
  const { email } = req.body;

  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .single();

  if (!user) return res.status(404).json({ error: 'Account not found.' });
  if (user.verified) return res.status(400).json({ error: 'Already verified.' });

  const newCode = String(Math.floor(100000 + Math.random() * 900000));
  const newExpires = new Date(Date.now() + 15 * 60 * 1000);

  await supabase.from('users').update({
    verify_code: newCode,
    verify_code_expires: newExpires.toISOString(),
  }).eq('id', user.id);

  await sendVerificationEmail(email, user.first_name, newCode);

  res.json({ message: 'New code sent.' });
});

// =============================================
// POST /api/auth/login
// =============================================
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .single();

  if (!user || error) {
    return res.status(401).json({ error: 'No account found with that email.' });
  }

  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  if (!user.verified) {
    return res.status(403).json({ error: 'Please verify your email before logging in.' });
  }

  // Issue JWT
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, firstName: user.first_name, dealerId: user.dealer_id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({ message: 'Logged in!', user: { firstName: user.first_name, role: user.role, dealerId: user.dealer_id } });
});

// =============================================
// POST /api/auth/logout
// =============================================
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out.' });
});

// =============================================
// GET /api/auth/me  — check current session
// =============================================
router.get('/me', async (req, res) => {
  const token = req.cookies?.token;
  if (!token) return res.json({ user: null });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ user: { firstName: decoded.firstName, role: decoded.role, dealerId: decoded.dealerId } });
  } catch {
    res.json({ user: null });
  }
});

module.exports = router;
