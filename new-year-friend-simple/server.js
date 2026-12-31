'use strict';
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
const PASSWORD = process.env.ADMIN_PASSWORD;
const SECRET = process.env.SESSION_SECRET;
const ASSIGNMENTS_FILE = path.join(__dirname, 'assignments.json');
const COOKIE = 'nyf_admin';
const ATTEMPT_COOKIE = 'nyf_attempt';
const SESSION_SECONDS = 2 * 60 * 60;
const ATTEMPT_SECONDS = 365 * 24 * 60 * 60;

if (!PASSWORD || !SECRET) {
  console.error('Set ADMIN_PASSWORD and SESSION_SECRET in the hosting environment.');
  process.exit(1);
}
if (PASSWORD.length < 12 || SECRET.length < 32) {
  console.error('ADMIN_PASSWORD must be at least 12 characters and SESSION_SECRET at least 32 characters.');
  process.exit(1);
}

const mandatory = { 35:55, 33:39, 31:50, 11:3 };
function validateAssignments(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== 56) throw new Error('Expected exactly 56 assignments.');
  const friends = [];
  for (let student = 1; student <= 56; student++) {
    const friend = data[String(student)];
    if (!Number.isInteger(friend) || friend < 1 || friend > 56 || friend === student) throw new Error(`Invalid assignment for roll ${student}.`);
    friends.push(friend);
  }
  if (new Set(friends).size !== 56) throw new Error('Friend assignments must be unique.');
  for (const [student, friend] of Object.entries(mandatory)) if (data[student] !== friend) throw new Error(`Mandatory assignment ${student} -> ${friend} is incorrect.`);
}
let assignments;
try {
  assignments = JSON.parse(fs.readFileSync(ASSIGNMENTS_FILE, 'utf8'));
  validateAssignments(assignments);
} catch (error) {
  console.error('Could not load valid assignments.json:', error.message);
  process.exit(1);
}

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}
function createSession() {
  const payload = Buffer.from(JSON.stringify({ admin: true, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}
function validSession(req) {
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(part => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
  const token = cookies[COOKIE];
  if (!token || token.length > 2000) return false;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return false;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.admin === true && Number.isInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
function setAdminCookie(res) {
  res.cookie(COOKIE, createSession(), { httpOnly: true, secure: production, sameSite: 'strict', maxAge: SESSION_SECONDS * 1000, path: '/' });
}
function requireAdmin(req, res, next) {
  if (validSession(req)) return next();
  res.status(401).json({ error: 'Administrator login required.' });
}

app.disable('x-powered-by');
app.set('trust proxy', production ? 1 : false);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"],
  baseUri: ["'self'"], frameAncestors: ["'none'"]
} } }));
app.use(express.json({ limit: '10kb' }));
const revealLimit = rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Please wait a minute.' } });
const loginLimit = rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many login attempts. Try later.' } });
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: production ? '1h' : 0 }));

function readCookie(req, name) {
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(part => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
  return cookies[name] || '';
}
function readAttempt(req) {
  const token = readCookie(req, ATTEMPT_COOKIE);
  if (!token || token.length > 2000) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.used !== true || !Number.isInteger(data.roll) || data.roll < 1 || data.roll > 56 || !Number.isInteger(data.exp) || data.exp <= Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch { return null; }
}
function setAttemptCookie(res, roll) {
  const payload = Buffer.from(JSON.stringify({ used: true, roll, exp: Math.floor(Date.now() / 1000) + ATTEMPT_SECONDS })).toString('base64url');
  res.cookie(ATTEMPT_COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, secure: production, sameSite: 'strict', maxAge: ATTEMPT_SECONDS * 1000, path: '/' });
}
app.post('/api/reveal', revealLimit, (req, res) => {
  res.set('Cache-Control', 'no-store');
  const previous = readAttempt(req);
  const roll = req.body?.roll;
  if (!Number.isInteger(roll) || roll < 1 || roll > 56) return res.status(400).json({ error: 'Enter a whole roll number from 1 to 56.' });
  if (previous) {
    if (previous.roll !== roll) return res.status(409).json({ error: `This browser already revealed roll number ${previous.roll}. Your saved friend is shown automatically when you revisit.` });
    return res.json({ friend: assignments[String(previous.roll)], existing: true });
  }
  setAttemptCookie(res, roll);
  res.json({ friend: assignments[String(roll)], existing: false });
});
app.get('/api/my-friend', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const previous = readAttempt(req);
  if (!previous) return res.json({ used: false });
  res.json({ used: true, roll: previous.roll, friend: assignments[String(previous.roll)] });
});
app.post('/api/admin/login', loginLimit, (req, res) => {
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length > 200) return res.status(400).json({ error: 'Enter a valid password.' });
  const actual = Buffer.from(password);
  const expected = Buffer.from(PASSWORD);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return res.status(401).json({ error: 'Incorrect password.' });
  setAdminCookie(res);
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true });
});
app.get('/api/admin/assignments', requireAdmin, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ assignments: Object.keys(assignments).map(student => ({ student: Number(student), friend: assignments[student] })).sort((a, b) => a.student - b.student) });
});
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  res.clearCookie(COOKIE, { httpOnly: true, secure: production, sameSite: 'strict', path: '/' });
  res.json({ ok: true });
});
app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
app.listen(PORT, () => console.log(`New Year Friend listening on port ${PORT}`));
