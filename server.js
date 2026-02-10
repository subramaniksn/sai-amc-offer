const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

/* ========================
   MIDDLEWARE
======================== */
app.use(cors());
app.use(express.json());

/* ========================
   API ROUTES
======================== */
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/offer', require('./routes/offer.routes'));

/* ========================
   FILE DOWNLOAD
======================== */
app.use('/download', express.static(path.join(__dirname, 'output')));

/* ========================
   REACT PRODUCTION BUILD
======================== */
const reactBuildPath = path.join(__dirname, 'public');

// Serve React static files
app.use(express.static(reactBuildPath));

// SPA fallback (must be LAST)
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
