const express = require('express');
const path = require('path');
const app = express();

// These labels identify the responding origin; they are not credentials.
function originName() {
  return process.env.CLOUD_NAME || (process.env.RENDER ? 'render' : process.env.VERCEL ? 'vercel' : 'local');
}
app.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok', app: 'aegis-sample', cloud: originName(), timestamp: new Date().toISOString() });
});
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
module.exports = app;
