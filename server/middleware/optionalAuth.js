const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const userStore = require('../utils/userStore');

const optionalAuth = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'nexo_jwt_secret_key');

      if (mongoose.connection.readyState === 1) {
        try {
          const user = await User.findById(decoded.id).select('-password');
          if (user) {
            req.user = user;
          }
        } catch (dbErr) {
          // Fallback to local memory store
        }
      }

      if (!req.user) {
        const memUser = userStore.findById(decoded.id);
        if (memUser) {
          const { password, ...safeUser } = memUser;
          req.user = safeUser;
        }
      }
    } catch (e) {
      // Token invalid or expired - proceed as anonymous guest
    }
  }
  next();
};

module.exports = { optionalAuth };
