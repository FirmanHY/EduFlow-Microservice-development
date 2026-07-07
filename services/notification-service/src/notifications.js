const axios = require('axios');
const { client: redisClient } = require('./db/redis');

const COURSE_SERVICE_URL = process.env.COURSE_SERVICE_URL || 'http://course-service:3003';
const MAX_NOTIFICATIONS_PER_USER = 100;

async function getCourseTitle(courseId) {
  try {
    const { data } = await axios.get(`${COURSE_SERVICE_URL}/${courseId}`);
    return data.title || courseId;
  } catch (err) {
    return courseId;
  }
}

function buildMessage(event, courseTitle) {
  switch (event) {
    case 'user.enrolled':
      return `Kamu berhasil terdaftar di kursus ${courseTitle}`;
    case 'course.completed':
      return `Selamat! Kamu telah menyelesaikan kursus ${courseTitle} 🎉`;
    default:
      return `Event ${event} diterima untuk kursus ${courseTitle}`;
  }
}

async function handleEvent(topic, buffer) {
  let payload;
  try {
    payload = JSON.parse(buffer.toString());
  } catch (err) {
    console.error('failed to parse mqtt payload:', err.message);
    return;
  }

  console.log(`[mqtt received] ${topic} ->`, JSON.stringify(payload));

  const { event, userId, courseId } = payload;
  if (!userId) {
    console.error('event payload missing userId, skipping notification');
    return;
  }

  const courseTitle = courseId ? await getCourseTitle(courseId) : '';
  const message = buildMessage(event, courseTitle);

  const notification = {
    userId,
    message,
    read: false,
    createdAt: new Date().toISOString(),
  };

  const key = `notifications:${userId}`;
  await redisClient.lPush(key, JSON.stringify(notification));
  await redisClient.lTrim(key, 0, MAX_NOTIFICATIONS_PER_USER - 1);

  console.log(`[notification saved] user ${userId}: "${message}"`);
}

module.exports = { handleEvent };
