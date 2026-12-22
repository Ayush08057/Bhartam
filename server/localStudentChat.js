import './environment.js';
import express from 'express';
import { configureStudentChat } from './studentChat.js';

// Android debug builds use loopback via USB. Do not expose the main web server.
const app = express();
app.disable('x-powered-by');
app.get('/api/student-chat/health', (_, res) => res.send('chat-online'));
configureStudentChat(app, process.env);
app.listen(4011, '127.0.0.1', () => {
  console.log('Chat only, listening on 127.0.0.1:4011');
  if (!process.env.CAREER_CHAT_ROSTER) console.log('No verified roster. Student linking disabled.');
});
