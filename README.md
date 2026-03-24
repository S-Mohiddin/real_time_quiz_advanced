# 🎓 Premium Real-Time Quiz Application

A next-generation, real-time quiz platform designed with a stunning dark glassmorphic UI, real-time socket connections, and advanced AI face monitoring.

## ✨ Features

- **Real-Time Synchronization:** Powered by Socket.IO for instant live updates between the Teacher Dashboard and the Student interfaces.
- **Premium User Interface:** A cutting-edge Dark Glassmorphic Theme with neon accents, custom Google Fonts (Outfit), levitating buttons, and ambient background animations.
- **AI Face Monitoring:** Integrates `face-api.js` to ensure the student remains in front of the camera during the entire quiz session. If no face is detected for an extended period, the exam is automatically submitted.
- **Live Leaderboard:** Teachers can view live student scores, progress, and submitted answers as they happen in a beautifully designed dashboard.
- **Video Recording:** Records the student's screen and webcam simultaneously during the quiz and automatically uploads it to the backend server.

---

## 🛠️ Technology Stack

- **Backend:** Node.js, Express.js
- **Database:** MongoDB (via Mongoose)
- **Real-Time Engine:** Socket.IO
- **Frontend:** Vanilla HTML, CSS, JavaScript (No frameworks needed!)
- **AI / Utilities:** `face-api.js` for face detection, `multer` for video uploads.

---

## 🚀 How to Run the Server

Follow these simple steps to get the quiz platform up and running on your local machine.

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your computer.

### 1. Install Dependencies
Open your terminal and navigate to the `backend` folder, then install the required node modules:

```bash
cd backend
npm install
```

*(Note: The `backend` folder contains the `package.json` for the entire application, and the `.env` file should already be configured with the MongoDB URI).*

### 2. Start the Server
Start the Express and Socket.IO server by running:

```bash
npm start
```

You should see a message in the terminal saying:
`Server running at http://localhost:3000`

---

## 🎮 Accessing the Application

Once the server is running, open your web browser. There are two separate views:

### 🧑‍🎓 Student View
This is where students join the quiz, see the instructions, and answer the questions.
👉 **URL:** [http://localhost:3000/student](http://localhost:3000/student) (or simply `http://localhost:3000`)

### 👨‍🏫 Teacher Dashboard
This is a secure area where the teacher can monitor the connected students, view responses in real-time, and watch the live scoreboard update as questions are answered.
👉 **URL:** [http://localhost:3000/teacher](http://localhost:3000/teacher)

---

## 📝 Important Notes
- The "Submit" and "Summary" buttons will intelligently appear only when the student reaches the **last question**.
- Make sure to give the browser **Camera & Screen Recording Permissions** when prompted on the student page, or the quiz will not process correctly. 
- **Video Storage:** Recorded videos are securely saved locally inside the `backend/uploads/` directory automatically upon test submission.
- **☁️ Cloud Persistent Storage (Optional):** If deploying to Render, local files are deleted on container restart. The backend has been upgraded to automatically upload a copy of the videos to Cloudinary to solve this. To enable this, simply add your Cloudinary keys (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) to the `backend/.env` file.
 