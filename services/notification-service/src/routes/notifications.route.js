const express = require('express');
const { client: redisClient } = require('../db/redis');

const router = express.Router();

router.get('/', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'x-user-id header is required' });
  }

  try {
    const raw = await redisClient.lRange(`notifications:${userId}`, 0, -1);
    const notifications = raw.map((item) => JSON.parse(item));
    return res.json(notifications);
  } catch (err) {
    console.error('list notifications error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
