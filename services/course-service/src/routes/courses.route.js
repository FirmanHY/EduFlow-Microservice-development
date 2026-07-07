const express = require('express');
const mongoose = require('mongoose');
const Course = require('../models/course.model');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    return res.json(courses);
  } catch (err) {
    console.error('list courses error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: 'course not found' });
  }

  try {
    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ error: 'course not found' });
    }
    return res.json(course);
  } catch (err) {
    console.error('get course error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.post('/', async (req, res) => {
  const { title, description, instructor, lessons } = req.body;
  if (!title || !description || !instructor) {
    return res.status(400).json({ error: 'title, description, and instructor are required' });
  }

  try {
    const course = await Course.create({ title, description, instructor, lessons: lessons || [] });
    return res.status(201).json(course);
  } catch (err) {
    console.error('create course error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: 'course not found' });
  }

  const { title, description, instructor, lessons } = req.body;

  try {
    const course = await Course.findByIdAndUpdate(
      id,
      { $set: { title, description, instructor, lessons } },
      { new: true, omitUndefined: true }
    );
    if (!course) {
      return res.status(404).json({ error: 'course not found' });
    }
    return res.json(course);
  } catch (err) {
    console.error('update course error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: 'course not found' });
  }

  try {
    const course = await Course.findByIdAndDelete(id);
    if (!course) {
      return res.status(404).json({ error: 'course not found' });
    }
    return res.status(204).send();
  } catch (err) {
    console.error('delete course error:', err.message);
    return res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
