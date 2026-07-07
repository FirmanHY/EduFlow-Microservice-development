const express = require('express');
const axios = require('axios');
const Progress = require('../models/progress.model');
const { publishEvent } = require('../events');

const router = express.Router();

const ENROLLMENT_SERVICE_URL = process.env.ENROLLMENT_SERVICE_URL || 'http://enrollment-service:3004';
const COURSE_SERVICE_URL = process.env.COURSE_SERVICE_URL || 'http://course-service:3003';

router.post('/complete', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { courseId, lessonOrder } = req.body;

  if (!userId) {
    return res.status(401).json({ error: 'x-user-id header is required' });
  }
  if (!courseId || lessonOrder === undefined) {
    return res.status(400).json({ error: 'courseId and lessonOrder are required' });
  }

  let enrollments;
  try {
    const response = await axios.get(ENROLLMENT_SERVICE_URL, {
      params: { courseId },
      headers: { 'x-user-id': userId },
    });
    enrollments = response.data;
  } catch (err) {
    console.error('enrollment-service validation error:', err.message);
    return res.status(502).json({ error: 'failed to validate enrollment' });
  }

  if (!Array.isArray(enrollments) || enrollments.length === 0) {
    return res.status(403).json({ error: 'user is not enrolled in this course' });
  }

  let totalLessons;
  try {
    const courseResponse = await axios.get(`${COURSE_SERVICE_URL}/${courseId}`);
    totalLessons = courseResponse.data.lessons ? courseResponse.data.lessons.length : 0;
  } catch (err) {
    if (err.response && err.response.status === 404) {
      return res.status(400).json({ error: 'course not found' });
    }
    console.error('course-service lookup error:', err.message);
    return res.status(502).json({ error: 'failed to fetch course' });
  }

  let progress = await Progress.findOne({ userId, courseId });
  if (!progress) {
    progress = new Progress({ userId, courseId, completedLessons: [] });
  }

  if (!progress.completedLessons.includes(lessonOrder)) {
    progress.completedLessons.push(lessonOrder);
  }

  progress.percentage = totalLessons > 0
    ? Math.round((progress.completedLessons.length / totalLessons) * 100)
    : 0;
  progress.updatedAt = new Date();

  await progress.save();

  if (progress.percentage >= 100) {
    publishEvent('course.completed', { userId, courseId });
  }

  return res.status(200).json(progress);
});

router.get('/:courseId', async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { courseId } = req.params;

  if (!userId) {
    return res.status(401).json({ error: 'x-user-id header is required' });
  }

  try {
    const progress = await Progress.findOne({ userId, courseId });
    if (!progress) {
      return res.status(404).json({ error: 'progress not found' });
    }
    return res.json(progress);
  } catch (err) {
    console.error('get progress error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
