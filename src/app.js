const express = require("express");
const path = require("path");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(
  express.static(path.join(__dirname, "../public"), {
    index: false,
  })
);

// API routes
const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

try {
  const materialRoutes = require("./routes/materialRoutes");
  const quizRoutes = require("./routes/quizRoutes");
  const quizResultRoutes = require("./routes/quizResultRoutes");
  const recommendationRoutes = require("./routes/recommendationRoutes");
  const vocabRoutes = require("./routes/vocabRoutes");

  app.use("/api/materials", materialRoutes);
  app.use("/api/quizzes", quizRoutes);
  app.use("/api/quiz-results", quizResultRoutes);
  app.use("/api/recommendations", recommendationRoutes);
  app.use("/api", vocabRoutes);
} catch (error) {
  console.log("API routes belum aktif:", error.message);
}

// Page routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/landing.html"));
});

app.get("/landing", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/landing.html"));
});

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/login.html"));
});

app.get("/register", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/register.html"));
});

app.get("/verify", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/verify.html"));
});

app.get("/reset-password", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/reset-password.html"));
});

app.get("/dashboard-student", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/dashboard-student.html"));
});

app.get("/dashboard-teacher", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/dashboard-teacher.html"));
});

app.get("/material", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/material.html"));
});

app.get("/quiz", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/quiz.html"));
});

app.get("/dashboard-flashcard", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/dashboard-flashcard.html"));
});

app.get("/lencana", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/lencana.html"));
});

app.get("/profil", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/profil.html"));
});

module.exports = app;