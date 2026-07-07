const express = require('express');
const axios = require('axios');
const { pool } = require('../db/pool');
const { publishEvent } = require('../events');

const router = express.Router();

const COURSE_SERVICE_URL = process.env.COURSE_SERVICE_URL || 'http://course-service:3003';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://user-service:3002';

router.post('/', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { courseId } = req.body;

  if (!userId) {
    return res.status(401).json({ error: 'x-user-id header is required' });
  }
  if (!courseId) {
    return res.status(400).json({ error: 'courseId is required' });
  }

  try {
    await axios.get(`${COURSE_SERVICE_URL}/${courseId}`);
  } catch (err) {
    if (err.response && err.response.status === 404) {
      return res.status(400).json({ error: 'course not found' });
    }
    console.error('course-service validation error:', err.message);
    return res.status(502).json({ error: 'failed to validate course' });
  }

  try {
    await axios.get(`${USER_SERVICE_URL}/${userId}`);
  } catch (err) {
    if (err.response && err.response.status === 404) {
      return res.status(400).json({ error: 'user not found' });
    }
    console.error('user-service validation error:', err.message);
    return res.status(502).json({ error: 'failed to validate user' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO enrollments (user_id, course_id)
       VALUES ($1, $2)
       RETURNING id, user_id, course_id, status, enrolled_at`,
      [userId, courseId]
    );

    const enrollment = result.rows[0];

    publishEvent('user.enrolled', {
      userId: enrollment.user_id,
      courseId: enrollment.course_id,
    });

    return res.status(201).json(enrollment);
  } catch (err) {
    console.error('create enrollment error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { courseId } = req.query;

  if (!userId) {
    return res.status(401).json({ error: 'x-user-id header is required' });
  }

  try {
    const result = await pool.query(
      `SELECT id, user_id, course_id, status, enrolled_at
       FROM enrollments
       WHERE user_id = $1 AND ($2::varchar IS NULL OR course_id = $2)
       ORDER BY enrolled_at DESC`,
      [userId, courseId || null]
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('list enrollments error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = req.headers['x-user-id'];

  try {
    const result = await pool.query(
      'SELECT id, user_id, course_id, status, enrolled_at FROM enrollments WHERE id = $1',
      [id]
    );
    const enrollment = result.rows[0];
    if (!enrollment) {
      return res.status(404).json({ error: 'enrollment not found' });
    }
    if (userId && String(enrollment.user_id) !== String(userId)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    return res.json(enrollment);
  } catch (err) {
    console.error('get enrollment error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
