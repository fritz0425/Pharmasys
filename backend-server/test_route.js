
require('dotenv').config();
const express = require('express');
const app = express();

const sessionLogRoutes = require('./routes/session_log_routes');
console.log('✅ sessionLogRoutes imported ok');
console.log('sessionLogRoutes:', sessionLogRoutes.stack);
console.log('✅ sessionLogRoutes loaded!');

const sessionModel = require('./model/sessionModel');
console.log('✅ sessionModel imported ok');
const controllers = require('./controllers/sessionLogs');
console.log('✅ controllers imported ok');
console.log('✅ All good!');

// tiny test server
app.use('/api/v1', sessionLogRoutes);
app.get('/', (req, res) => res.send('Hello'));
console.log('✅ Routes set up!');

console.log('OKAY NOW REAL PROBLEM? Wait index.js routes? Let's load index.js!');
