-- OrbitMind AI Database Schema
CREATE DATABASE IF NOT EXISTS orbitmind_db;
USE orbitmind_db;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'admin') DEFAULT 'student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Productivity / Study Tasks Table
CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
    status ENUM('pending', 'in_progress', 'completed') DEFAULT 'pending',
    due_date DATE,
    is_ai_generated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Pomodoro / Study Tracking Sessions
CREATE TABLE IF NOT EXISTS study_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    subject VARCHAR(150) NOT NULL,
    duration_minutes INT NOT NULL,
    status ENUM('completed', 'interrupted') DEFAULT 'completed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Uploaded Study Notes & Summaries
CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(255),
    raw_content LONGTEXT,
    ai_summary LONGTEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. AI Generated Quizzes
CREATE TABLE IF NOT EXISTS quizzes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    document_id INT NULL,
    topic VARCHAR(200) NOT NULL,
    total_questions INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
);

-- 6. Quiz Questions
CREATE TABLE IF NOT EXISTS quiz_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    question_text TEXT NOT NULL,
    options TEXT NOT NULL, -- ["A", "B", "C", "D"]
    correct_option VARCHAR(10) NOT NULL,
    explanation TEXT,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

-- 7. Quiz Results / Performance Analytics
CREATE TABLE IF NOT EXISTS quiz_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quiz_id INT NOT NULL,
    user_id INT NOT NULL,
    score INT NOT NULL,
    total_marks INT NOT NULL,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. AI Chatbot Sessions & History
CREATE TABLE IF NOT EXISTS chat_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_name VARCHAR(150) DEFAULT 'Study Chat',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    sender ENUM('user', 'ai') NOT NULL,
    message TEXT NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);

USE orbitmind_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO users (name, email, password_hash, role) VALUES
('Saima', 'thahirasaima49@gmail.com', 'saima@123', 'student'),
('Katha', 'katha7798@gmail.com', 'katha@123', 'student'),
('Upoma', 'Suriaafrinupoma@gmail.com', 'upoma@123', 'student'),
('Sharmi', 'Sharmiaktar90@gmail.com', 'sharmi@123', 'student');

-- 2.add some study task
INSERT INTO tasks (user_id, title, description, priority, status, due_date, is_ai_generated) VALUES
(1, 'Complete CSE 4104 SRS', 'Prepare functional and non-functional requirements', 'high', 'in_progress', '2026-12-15', FALSE),
(1, 'Read AI Integration Chapter', 'Study Google Gemini API documentation', 'medium', 'pending', '2026-12-18', TRUE),
(2, 'Design Figma Wireframes', 'Create login and dashboard UI screens', 'high', 'completed', '2026-11-12', FALSE);

-- 3.add study session
INSERT INTO study_sessions (user_id, subject, duration_minutes, status) VALUES
(1, 'Software Engineering', 45, 'completed'),
(1, 'Machine Learning Basics', 25, 'completed');

-- 4.uploded note & AI summary
INSERT INTO documents (user_id, file_name, raw_content, ai_summary) VALUES
(1, 'AI_Lecture_01.pdf', 'Artificial Intelligence is the simulation of human intelligence by software-coded heuristics.', 'AI enables computers to think, learn and solve problems like humans.');

-- 5.add dummy quize & question
INSERT INTO quizzes (user_id, topic, total_questions) VALUES
(1, 'Introduction to AI', 2);

INSERT INTO quiz_questions (quiz_id, question_text, options, correct_option, explanation) VALUES
(1, 'What is the full form of AI?', '["Automated Internet", "Artificial Intelligence", "Advanced Integration", "App Interface"]', 'B', 'AI stands for Artificial Intelligence.'),
(1, 'Which is a popular LLM provider?', '["Google", "Apache", "VLC", "WinRAR"]', 'A', 'Google provides Gemini AI models.');

-- 6.add quize result
INSERT INTO quiz_results (quiz_id, user_id, score, total_marks) VALUES
(1, 1, 2, 2);

-- 7. add sample conversation of AI chatbox
INSERT INTO chat_sessions (user_id, session_name) VALUES
(1, 'Study Help - Software Design');

INSERT INTO chat_messages (session_id, sender, message) VALUES
(1, 'user', 'Can you explain what an ER diagram is?'),
(1, 'ai', 'An Entity-Relationship (ER) diagram shows the relationship between different database tables.');