// Smoke test for the OrbitMind AI API. Start the server first (npm start), then run: npm run test:api
// Optional: BASE_URL=http://localhost:5000/api node tests/api.test.js
require('dotenv').config();
const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}/api`;
let passed = 0;
let failed = 0;

async function call(method, path, { body, token, raw } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch { /* not json */ }
  return { status: res.status, json };
}
function check(name, condition, extra = '') {
  if (condition) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name} ${extra}`); }
}

(async () => {
  const stamp = Date.now();
  const email = `student${stamp}@example.com`;
  const password = 'Student123';
  console.log(`Testing ${BASE}\n`);

  console.log('Health');
  let r = await call('GET', '/health');
  check('GET /health returns 200', r.status === 200);

  console.log('\nRegistration');
  r = await call('POST', '/auth/register', { body: { name: 'Test Student', email, password, university_name: 'NUBT', department: 'CSE' } });
  check('register returns 201', r.status === 201, JSON.stringify(r.json));
  check('response never contains the password hash', !JSON.stringify(r.json).includes('password'));
  r = await call('POST', '/auth/register', { body: { name: 'Test Student', email, password } });
  check('duplicate email returns 409', r.status === 409);
  r = await call('POST', '/auth/register', { body: { name: 'A', email: 'bad-email', password: '123' } });
  check('invalid input returns 400 with field errors', r.status === 400 && Array.isArray(r.json.errors) && r.json.errors.length >= 3);
  r = await call('POST', '/auth/register', { body: { name: 'Hacker', email: `h${stamp}@example.com`, password, role: 'admin' } });
  check('client cannot choose the admin role', r.status === 201 && r.json.data.user.role === 'student');
  r = await call('POST', '/auth/register', { raw: '{"name": "broken json"' , body: undefined });
  check('malformed JSON returns 400 (server does not crash)', r.status === 400 || r.status === 415 || r.status === 400);

  console.log('\nLogin');
  r = await call('POST', '/auth/login', { body: { email, password: 'WrongPass1' } });
  check('wrong password returns 401', r.status === 401);
  r = await call('POST', '/auth/login', { body: { email: `nobody${stamp}@example.com`, password } });
  check('unknown email returns 401 (same message)', r.status === 401);
  r = await call('POST', '/auth/login', { body: { email, password } });
  check('login returns 200 and a token', r.status === 200 && typeof r.json.data.token === 'string');
  const token = r.json.data.token;

  console.log('\nAuthorization');
  r = await call('GET', '/profile');
  check('profile without token returns 401', r.status === 401);
  r = await call('GET', '/profile', { token: 'abc.def.ghi' });
  check('profile with invalid token returns 401', r.status === 401);
  r = await call('GET', '/admin/health', { token });
  check('student calling admin API returns 403', r.status === 403);

  console.log('\nProfile');
  r = await call('GET', '/profile', { token });
  check('GET /profile returns own data', r.status === 200 && r.json.data.user.email === email);
  r = await call('PUT', '/profile', { token, body: { name: 'Updated Name', department: 'Computer Science' } });
  check('PUT /profile updates data', r.status === 200 && r.json.data.user.name === 'Updated Name');
  r = await call('PUT', '/profile', { token, body: {} });
  check('PUT /profile with empty body returns 400', r.status === 400);
  r = await call('PUT', '/profile/password', { token, body: { current_password: 'Wrong123', new_password: 'NewPass123' } });
  check('password change with wrong current password returns 401', r.status === 401);
  r = await call('PUT', '/profile/password', { token, body: { current_password: password, new_password: 'NewPass123' } });
  check('password change succeeds', r.status === 200);
  r = await call('POST', '/auth/login', { body: { email, password: 'NewPass123' } });
  check('login works with the new password', r.status === 200);

  console.log('\nTasks');
  r = await call('POST', '/tasks', { token, body: { title: '' } });
  check('task without title returns 400', r.status === 400);
  r = await call('POST', '/tasks', { token, body: { title: 'Submit SRS', priority: 'urgent' } });
  check('invalid priority returns 400', r.status === 400);
  r = await call('POST', '/tasks', { token, body: { title: 'Submit SRS', description: 'Week 03 report', category: 'assignment', priority: 'high', due_date: '2026-12-20T18:00:00Z', estimated_hours: 2.5 } });
  check('create task returns 201', r.status === 201 && r.json.data.task.priority === 'high', JSON.stringify(r.json));
  const taskId = r.json.data.task.id;
  r = await call('POST', '/tasks', { token, body: { title: 'Revise DBMS notes' } });
  check('create task with defaults', r.status === 201 && r.json.data.task.status === 'pending' && r.json.data.task.estimated_hours === 1);
  r = await call('GET', '/tasks', { token });
  check('list tasks returns both tasks with pagination', r.status === 200 && r.json.data.tasks.length === 2 && r.json.data.pagination.total === 2);
  r = await call('GET', '/tasks?priority=high', { token });
  check('filter by priority works', r.status === 200 && r.json.data.tasks.length === 1);
  r = await call('GET', '/tasks?status=wrong', { token });
  check('invalid filter returns 400', r.status === 400);
  r = await call('GET', `/tasks/${taskId}`, { token });
  check('get one task', r.status === 200 && r.json.data.task.id === taskId);
  r = await call('GET', '/tasks/abc', { token });
  check('non numeric id returns 400', r.status === 400);
  r = await call('PUT', `/tasks/${taskId}`, { token, body: { title: 'Submit SRS (final)', status: 'in_progress' } });
  check('update task', r.status === 200 && r.json.data.task.title === 'Submit SRS (final)' && r.json.data.task.status === 'in_progress');
  r = await call('PATCH', `/tasks/${taskId}/status`, { token, body: { status: 'completed' } });
  check('mark completed sets completed_at', r.status === 200 && r.json.data.task.completed_at !== null);
  r = await call('PATCH', `/tasks/${taskId}/status`, { token, body: { status: 'done' } });
  check('invalid status returns 400', r.status === 400);

  console.log('\nData isolation');
  const other = `other${stamp}@example.com`;
  await call('POST', '/auth/register', { body: { name: 'Other Student', email: other, password } });
  const otherLogin = await call('POST', '/auth/login', { body: { email: other, password } });
  const otherToken = otherLogin.json.data.token;
  r = await call('GET', `/tasks/${taskId}`, { token: otherToken });
  check("another student cannot read my task (404)", r.status === 404);
  r = await call('DELETE', `/tasks/${taskId}`, { token: otherToken });
  check("another student cannot delete my task (404)", r.status === 404);

  console.log('\nDelete');
  r = await call('DELETE', `/tasks/${taskId}`, { token });
  check('delete own task', r.status === 200);
  r = await call('GET', `/tasks/${taskId}`, { token });
  check('deleted task returns 404', r.status === 404);

  console.log('\nStudy sessions (Pomodoro)');
  r = await call('POST', '/study-sessions', { token, body: { subject: '', duration_minutes: 25 } });
  check('session without subject returns 400', r.status === 400);
  r = await call('POST', '/study-sessions', { token, body: { subject: 'CSE 4104', duration_minutes: 0 } });
  check('session with 0 minutes returns 400', r.status === 400);
  r = await call('POST', '/study-sessions', { token, body: { subject: 'CSE 4104', duration_minutes: 25, status: 'completed' } });
  check('save completed session returns 201', r.status === 201 && r.json.data.session.duration_minutes === 25);
  r = await call('POST', '/study-sessions', { token, body: { subject: 'DBMS', duration_minutes: 10, status: 'interrupted' } });
  check('save interrupted session returns 201', r.status === 201);
  r = await call('GET', '/study-sessions', { token });
  check('list sessions returns both', r.status === 200 && r.json.data.sessions.length === 2);

  console.log('\nDocuments and AI summarizer');
  r = await call('POST', '/ai/summarize', { token, body: { raw_content: 'too short' } });
  check('summarize short text returns 400', r.status === 400);
  const notes = 'Software architecture defines the high level structure of a system. A layered architecture separates the user interface, the business logic and the data storage. Separating these layers makes the system easier to test and maintain. Good architecture also allows the team to work in parallel on different modules. Database design decides how data is stored and related. Foreign keys protect the integrity of related records.';
  r = await call('POST', '/ai/summarize', { token, body: { file_name: 'Lecture03.pdf', raw_content: notes } });
  check('summarize returns 201 with summary and key points', r.status === 201 && r.json.data.document.ai_summary.length > 0 && r.json.data.document.key_points.length > 0, JSON.stringify(r.json));
  const docId = r.json.data.document.id;
  r = await call('GET', '/documents', { token });
  check('list documents', r.status === 200 && r.json.data.documents.length === 1);
  r = await call('GET', `/documents/${docId}`, { token: otherToken });
  check("another student cannot read my document (404)", r.status === 404);

  console.log('\nAI chat');
  r = await call('POST', '/ai/chat', { token, body: { message: '' } });
  check('empty chat message returns 400', r.status === 400);
  r = await call('POST', '/ai/chat', { token, body: { message: 'Can you explain 2NF vs 3NF?' } });
  check('chat returns a reply and creates a session', r.status === 200 && r.json.data.reply.length > 0 && r.json.data.session.id > 0);
  const sessionId = r.json.data.session.id;
  r = await call('POST', '/ai/chat', { token, body: { session_id: sessionId, message: 'Remind me to study math tomorrow' } });
  check('chat command creates an AI task', r.status === 200 && r.json.data.created_task && r.json.data.created_task.is_ai_generated === true && r.json.data.created_task.title === 'Study math', JSON.stringify(r.json));
  r = await call('GET', `/ai/chat/sessions/${sessionId}/messages`, { token });
  check('chat history has 4 messages', r.status === 200 && r.json.data.messages.length === 4);
  r = await call('GET', `/ai/chat/sessions/${sessionId}/messages`, { token: otherToken });
  check("another student cannot read my chat (404)", r.status === 404);
  r = await call('POST', '/ai/chat/sessions', { token, body: { session_name: 'Viva Prep' } });
  check('create a new chat thread', r.status === 201 && r.json.data.session.session_name === 'Viva Prep');
  r = await call('GET', '/ai/chat/sessions', { token });
  check('list chat sessions', r.status === 200 && r.json.data.sessions.length === 2);
  r = await call('POST', '/ai/suggest-task', { token });
  check('AI suggested task is created', r.status === 201 && r.json.data.task.is_ai_generated === true);
  r = await call('POST', '/tasks', { token, body: { title: 'Manual AI flag test', is_ai_generated: true } });
  check('task can be created with is_ai_generated = true', r.status === 201 && r.json.data.task.is_ai_generated === true);
  r = await call('PUT', `/tasks/${r.json.data.task.id}`, { token, body: { is_ai_generated: false } });
  check('updating only is_ai_generated is rejected (400)', r.status === 400);

  console.log('\nQuizzes');
  r = await call('POST', '/ai/generate-quiz', { token, body: { topic: 'Database Design & Normalization', count: 3 } });
  check('generate quiz returns 201', r.status === 201 && r.json.data.total_questions === 3, JSON.stringify(r.json));
  const quizId = r.json.data.quiz_id;
  r = await call('POST', '/ai/generate-quiz', { token, body: { count: 99 } });
  check('quiz with 99 questions returns 400', r.status === 400);
  r = await call('GET', `/quizzes/${quizId}`, { token });
  check('quiz questions are sent without correct answers', r.status === 200 && r.json.data.quiz.questions.length === 3 && !JSON.stringify(r.json).includes('correct_option') && Array.isArray(r.json.data.quiz.questions[0].options));
  const qids = r.json.data.quiz.questions.map((q) => q.id);
  r = await call('POST', `/quizzes/${quizId}/submit`, { token, body: { answers: { [qids[0]]: 'B' } } });
  check('submitting with missing answers returns 400', r.status === 400);
  r = await call('POST', `/quizzes/${quizId}/submit`, { token, body: { answers: { [qids[0]]: 'B', [qids[1]]: 'A', [qids[2]]: 'B' } } });
  check('all correct answers give 3/3 (100%)', r.status === 201 && r.json.data.score === 3 && r.json.data.percentage === 100, JSON.stringify(r.json));
  r = await call('POST', `/quizzes/${quizId}/submit`, { token, body: { answers: { [qids[0]]: 'A', [qids[1]]: 'A', [qids[2]]: 'B' } } });
  check('one wrong answer gives 2/3 with explanation', r.status === 201 && r.json.data.score === 2 && r.json.data.details[0].is_correct === false && r.json.data.details[0].explanation.length > 0);
  r = await call('GET', `/quizzes/${quizId}`, { token: otherToken });
  check("another student cannot open my quiz (404)", r.status === 404);
  r = await call('GET', '/quiz-results', { token });
  check('quiz results history has two attempts', r.status === 200 && r.json.data.results.length === 2 && r.json.data.results[0].percentage === 67);
  r = await call('GET', '/quizzes', { token });
  check('list quizzes shows attempts', r.status === 200 && r.json.data.quizzes[0].attempts === 2);

  console.log('\nDashboard');
  r = await call('GET', '/dashboard/summary', { token });
  check('dashboard summary returns all numbers', r.status === 200 && r.json.data.study_sessions.count === 2 && r.json.data.study_sessions.total_minutes === 35 && r.json.data.documents.count === 1 && r.json.data.quizzes.attempts === 2 && r.json.data.weekly_focus.length === 7, JSON.stringify(r.json));
  check('weekly chart has today with 35 focus minutes', r.json.data.weekly_focus[6].minutes === 35);
  check('recommendation text is returned', typeof r.json.data.recommendation === 'string' && r.json.data.recommendation.length > 10);

  console.log('\nCleanup of documents, quizzes, sessions');
  r = await call('DELETE', `/documents/${docId}`, { token });
  check('delete document', r.status === 200);
  r = await call('DELETE', `/quizzes/${quizId}`, { token });
  check('delete quiz', r.status === 200);
  r = await call('DELETE', `/ai/chat/sessions/${sessionId}`, { token });
  check('delete chat session', r.status === 200);

  console.log('\nAdministrator (needs: npm run seed:admin)');
  const adminLogin = await call('POST', '/auth/login', { body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
  if (adminLogin.status === 200) {
    const adminToken = adminLogin.json.data.token;
    r = await call('GET', '/admin/health', { token: adminToken });
    check('admin health returns database connected', r.status === 200 && r.json.data.database === 'connected');
    r = await call('GET', '/admin/users?limit=5', { token: adminToken });
    check('admin can list users', r.status === 200 && r.json.data.users.length > 0 && !JSON.stringify(r.json).includes('password_hash'));
    r = await call('GET', '/admin/ai-usage', { token: adminToken });
    check('admin can see AI usage report', r.status === 200 && r.json.data.total_requests > 0);
  } else console.log('  SKIP  admin account not found (run npm run seed:admin first)');

  console.log('\nLogout');
  r = await call('POST', '/auth/logout', { token });
  check('logout returns 200', r.status === 200);
  r = await call('GET', '/profile', { token });
  check('token cannot be used after logout (401)', r.status === 401);

  r = await call('GET', '/does-not-exist');
  check('unknown route returns 404 JSON', r.status === 404 && r.json && r.json.success === false);

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('Test run stopped:', e.message); process.exit(1); });
