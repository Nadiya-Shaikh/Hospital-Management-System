const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Blocks the request unless a valid JWT is sent in the Authorization header
exports.protect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in first' });

  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id).select('-password');
    if (!user) throw new Error('User not found');
    if (!user.active) return res.status(403).json({ message: 'Your account has been deactivated' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
};

// Allows only the listed roles, e.g. requireRole('admin')
exports.requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : res.status(403).json({ message: `Only ${roles.join(' / ')} can do this` });
