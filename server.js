const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Define BEFORE using
const reactBuildPath = path.join(__dirname, 'public');

/* ========================
   MIDDLEWARE
======================== */
app.use(cors());
app.use(express.json());

/* ========================
   REACT STATIC FILES FIRST
======================== */
app.use(express.static(reactBuildPath));

/* ========================
   API ROUTES (before SPA)
======================== */
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/offer', require('./routes/offer.routes'));

/* ========================
   FILE DOWNLOAD
======================== */
app.use('/download', express.static(path.join(__dirname, 'output')));

/* ========================
   SPA FALLBACK (LAST)
======================== */
app.get('*', (req, res) => {
  res.sendFile(path.join(reactBuildPath, 'index.html'));
});

/* ========================
   SERVER START
======================== */
const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`🚀 App running at http://${HOST}:${PORT}`);
});
