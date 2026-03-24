require("dotenv").config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const mongoose = require('mongoose');

// ---- ADD Multer for Uploads ----
const multer = require('multer');
const fs = require('fs');

// ---- ADD Cloudinary for Cloud Storage ----
const cloudinary = require('cloudinary').v2;

cloudinary.config({ 
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET 
});

// ---- ADD Nodemailer for Emails ----
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail', // You can change this or use host/port for other providers
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Make sure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Multer storage config
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const studentName = req.body.student ? req.body.student.replace(/\s+/g, '_') : 'unknown';
    const timestamp = Date.now();
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `${studentName}_${timestamp}${ext}`);
  }
});
const upload = multer({ storage: storage });

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ------------------ MongoDB Connection ------------------
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/quizDB';
console.log('Using Mongo URI from env?', !!process.env.MONGO_URI);

mongoose.connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB (mongoose.connect)'))
  .catch(err => {
    console.error('MongoDB connection error (mongoose.connect):', err);
    process.exit(1);
  });

const db = mongoose.connection;
db.on('error', console.error.bind(console, 'MongoDB connection error (db.on):'));
db.once('open', () => {
  console.log('MongoDB connection opened (db.once open)');
});

// ------------------ Schema & Model ------------------
const studentResponseSchema = new mongoose.Schema({
  studentName: String,
  answers: [String],
  correctAnswersCount: Number,
  totalQuestions: Number,
  percentage: Number,
  passed: Boolean,
  submittedAt: {
    type: Date,
    default: Date.now
  }
});

const StudentResponse = mongoose.model('StudentResponse', studentResponseSchema);

// ------------------ Quiz Questions ------------------
const questions = [
  {
    question: "What is the capital of France?",
    options: ["Berlin", "Madrid", "Paris", "Rome"],
    correctAnswer: "Paris",
    explanation: "Paris is the capital of France."
  },
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Earth", "Mars", "Jupiter", "Venus"],
    correctAnswer: "Mars",
    explanation: "Mars is known as the Red Planet."
  },
  {
    question: "Who wrote the play 'Hamlet'?",
    options: ["William Shakespeare", "Charles Dickens", "Jane Austen", "Leo Tolstoy"],
    correctAnswer: "William Shakespeare",
    explanation: "'Hamlet' was written by William Shakespeare."
  },
  {
    question: "What is the smallest prime number?",
    options: ["0", "1", "2", "3"],
    correctAnswer: "2",
    explanation: "2 is the smallest and only even prime number."
  }
];

let scores = {};

// ------------------ Static Files ------------------
app.use(express.static(path.join(__dirname, '../frontend')));

// Upload Endpoint
app.post('/upload', upload.single('video'), async (req, res) => {
  if (!req.file) {
    return res.status(400).send('No file uploaded.');
  }

  console.log(`Received video from: ${req.body.student || 'unknown'} (${req.file.filename})`);
  
  // Option A: File is already saved to local /uploads/ directory securely.
  // Now, mirror the upload to Cloudinary for permanent storage across server restarts.
  try {
    if (process.env.CLOUDINARY_CLOUD_NAME) {
        console.log("Uploading to Cloudinary...");
        const result = await cloudinary.uploader.upload(req.file.path, {
            resource_type: "video",
            folder: "quiz_uploads",
            public_id: req.file.filename.split('.')[0]
        });
        console.log(`Cloudinary Upload Success: ${result.secure_url}`);
    } else {
        console.log("CLOUDINARY_CLOUD_NAME not set. Only saved locally.");
    }
  } catch (error) {
    console.error("Cloudinary Upload Error:", error);
    // Ignore Cloudinary error since local file is securely saved.
  }

  res.status(200).send('Video uploaded successfully.');
});

// Routes
app.get('/teacher', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/teacher.html'));
});

app.get('/student', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/student.html'));
});

app.get('/', (req, res) => {
  res.redirect('/student');
});

// API: view results
app.get('/api/results', async (req, res) => {
  const results = await StudentResponse.find({});
  res.json(results);
});

function sendAllQuestions(socket) {
  socket.emit('questions', questions);
}

// ------------------ Socket.IO ------------------
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('joinQuiz', ({ name, role }) => {
    scores[socket.id] = { name, role, score: 0 };
    io.emit('updateScores', scores);
    if (role === 'Student') {
      sendAllQuestions(socket);
    }
  });

  socket.on('submitAllAnswers', ({ answers, name }) => {
    let correctCount = 0;
    answers.forEach((ans, i) => {
      if (ans === questions[i]?.correctAnswer) {
        correctCount++;
      }
    });

    const total = questions.length;
    const percentage = Math.round((correctCount / total) * 100);
    const passed = percentage >= 40;

    const response = new StudentResponse({
      studentName: name,
      answers,
      correctAnswersCount: correctCount,
      totalQuestions: total,
      percentage,
      passed,
      submittedAt: Date.now()
    });

    response.save()
      .then(() => {
        io.emit('quizResults', {
          score: percentage,
          total,
          answers: questions.map((q, idx) => ({
            question: q.question,
            correctAnswer: q.correctAnswer,
            userAnswer: answers[idx],
            explanation: q.explanation
          })),
          submittedAt: response.submittedAt
        });

        // Send email notification to teacher/admin
        if (process.env.EMAIL_USER && process.env.EMAIL_PASS && process.env.EMAIL_RECEIVER) {
          const mailOptions = {
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_RECEIVER,
            subject: `Quiz Submission: ${name}`,
            text: `Student ${name} has submitted the quiz.\n\nScore: ${correctCount}/${total} (${percentage}%)\nResult: ${passed ? 'Passed' : 'Failed'}\nTime: ${new Date(response.submittedAt).toLocaleString()}`
          };
          
          transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
              console.error("Error sending email notification:", error);
            } else {
              console.log("Email notification sent:", info.response);
            }
          });
        }
      })
      .catch(err => console.error("Failed to save submission:", err));

    if (scores[socket.id]) {
      scores[socket.id].score = percentage;
      scores[socket.id].name = name;
    }

    socket.emit('quizResults', {
      score: percentage,
      total,
      answers: questions.map((q, idx) => ({
        question: q.question,
        correctAnswer: q.correctAnswer,
        userAnswer: answers[idx],
        explanation: q.explanation
      })),
      submittedAt: response.submittedAt
    });

    io.emit('updateScores', scores);
  });

  socket.on('disconnect', () => {
    delete scores[socket.id];
    io.emit('updateScores', scores);
  });
});

// ------------------ Start Server ------------------
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Server running at http://localhost:${PORT}`);
});
