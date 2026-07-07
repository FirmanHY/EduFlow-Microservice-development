const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

const PUBLIC_COLUMNS = 'id, email, name, role, created_at';

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY id`);
    return res.json(result.rows);
  } catch (err) {
    console.error('list users error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'user not found' });
    }
    return res.json(user);
  } catch (err) {
    console.error('get user error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const requesterId = req.headers['x-user-id'];

  if (!requesterId || String(requesterId) !== String(id)) {
    return res.status(403).json({ error: 'you can only update your own profile' });
  }

  const { name, email } = req.body;
  if (!name && !email) {
    return res.status(400).json({ error: 'name or email is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name), email = COALESCE($2, email)
       WHERE id = $3
       RETURNING ${PUBLIC_COLUMNS}`,
      [name, email, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'user not found' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'email already in use' });
    }
    console.error('update user error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
