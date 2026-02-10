const router = require('express').Router();
const jwt = require('jsonwebtoken');

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (username === 'admin' && password === 'admin123') {
    const token = jwt.sign({ username, role: 'admin' }, 'SAI_SECRET');
    return res.json({ token, role: 'admin' });
  }

  if (username === 'viewer' && password === 'viewer123') {
    const token = jwt.sign({ username, role: 'viewer' }, 'SAI_SECRET');
    return res.json({ token, role: 'viewer' });
  }

  res.status(401).json({ error: 'Invalid credentials' });
});

module.exports = router;
