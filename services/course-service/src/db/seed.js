const Course = require('../models/course.model');

const SAMPLE_COURSES = [
  {
    title: 'Introduction to JavaScript',
    description: 'Belajar dasar-dasar JavaScript dari nol hingga menguasai konsep inti bahasa.',
    instructor: 'Andi Wijaya',
    lessons: [
      { title: 'Variables and Data Types', content: 'Mengenal var, let, const, dan tipe data.', order: 1 },
      { title: 'Functions', content: 'Cara membuat dan menggunakan function.', order: 2 },
      { title: 'Arrays and Objects', content: 'Struktur data array dan object.', order: 3 },
    ],
  },
  {
    title: 'Node.js Fundamentals',
    description: 'Membangun backend service dengan Node.js dan Express.',
    instructor: 'Sinta Maharani',
    lessons: [
      { title: 'Setting Up Express', content: 'Instalasi dan konfigurasi Express.', order: 1 },
      { title: 'Routing', content: 'Membuat routing REST API.', order: 2 },
      { title: 'Middleware', content: 'Menggunakan middleware untuk request handling.', order: 3 },
    ],
  },
  {
    title: 'Database Design with PostgreSQL',
    description: 'Merancang skema database relasional yang efisien dengan PostgreSQL.',
    instructor: 'Rudi Hartono',
    lessons: [
      { title: 'Tables and Relationships', content: 'Membuat tabel dan relasi antar tabel.', order: 1 },
      { title: 'Indexes', content: 'Optimasi query dengan index.', order: 2 },
      { title: 'Transactions', content: 'Menjaga konsistensi data dengan transaction.', order: 3 },
    ],
  },
];

async function seedIfEmpty() {
  const count = await Course.countDocuments();
  if (count > 0) {
    console.log(`course-service: ${count} course(s) already exist, skipping seed`);
    return;
  }

  await Course.insertMany(SAMPLE_COURSES);
  console.log('course-service: seeded 3 sample courses');
}

module.exports = { seedIfEmpty };
