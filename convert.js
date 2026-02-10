const fs = require('fs');
const path = require('path');

// ✅ CORRECT PATH (no double backend)
const imgPath = path.join(__dirname, 'static', 'SAI.jpeg');

const base64 = fs.readFileSync(imgPath).toString('base64');

console.log(`data:image/jpeg;base64,${base64}`);
