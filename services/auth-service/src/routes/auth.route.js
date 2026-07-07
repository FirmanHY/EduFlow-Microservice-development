const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { pool } = require('../db/pool');
const { client: redisClient } = require('../db/redis');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_EXPIRY_SECONDS = 60 * 60;

router.post('/register', async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) {
    return res.status(400).json({ error: 'email, password, and name are required' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name)
       VALUES ($1, $2, $3)
       RETURNING id, email, name, role, created_at`,
      [email, passwordHash, name]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'email already registered' });
    }
    console.error('register error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'invalid credentials' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY_SECONDS }
    );

    return res.json({ token });
  } catch (err) {
    console.error('login error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/verify', async (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'missing bearer token' });
  }

  try {
    const isBlacklisted = await redisClient.get(`blacklist:${token}`);
    if (isBlacklisted) {
      return res.status(401).json({ error: 'token revoked' });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    res.set('X-User-Id', String(payload.id));
    res.set('X-User-Email', payload.email);
    return res.status(200).json({ id: payload.id, email: payload.email, role: payload.role });
  } catch (err) {
    return res.status(401).json({ error: 'invalid or expired token' });
  }
});

router.post('/logout', async (req, res) => {
  const authHeader = req.headers['authorization'] || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'missing bearer token' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const remainingSeconds = payload.exp - Math.floor(Date.now() / 1000);

    if (remainingSeconds > 0) {
      await redisClient.set(`blacklist:${token}`, '1', { EX: remainingSeconds });
    }

    return res.status(200).json({ message: 'logged out' });
  } catch (err) {
    return res.status(401).json({ error: 'invalid or expired token' });
  }
});

module.exports = router;
