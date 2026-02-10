const jwt = require('jsonwebtoken');

module.exports = (roles = []) => {
  return (req, res, next) => {

    // ✅ ALLOW CORS PREFLIGHT
    if (req.method === 'OPTIONS') {
      return next();
    }

    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ message: 'Authorization header missing' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Token missing' });
    }

    jwt.verify(token, 'SAI_SECRET', (err, user) => {
      if (err) {
        return res.status(403).json({ message: 'Invalid token' });
      }

      // role check (optional)
      if (roles.length && !roles.includes(user.role)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      req.user = user;
      next();
    });
  };
};
