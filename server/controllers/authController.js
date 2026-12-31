const User = require('../models/User');
const Seller = require('../models/Seller');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const userStore = require('../utils/userStore');

// Helper function: JWT Token generator
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'nexo_jwt_secret_key', {
    expiresIn: '7d',
  });
};

const formatUserResponse = (user, activeMode) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  sellerId: user.sellerId || null,
  sellerBusinessName: user.sellerBusinessName || '',
  studentDetails: user.studentDetails || { verificationStatus: 'none' },
  activeMode: activeMode || (user.role === 'seller' || user.role === 'admin' ? 'seller' : 'buyer'),
});

// @desc    Register new Buyer or Seller user
// @route   POST /api/auth/signup
exports.signup = async (req, res) => {
  try {
    const { name, email, password, role, accountType, businessName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email and password' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const requestedType = (accountType || role || 'buyer').toLowerCase().trim();
    const targetRole = requestedType === 'seller' ? 'seller' : 'customer';
    const storeName =
      targetRole === 'seller' ? (businessName || `${name.trim()} Store`).trim() : '';

    // 2. Try MongoDB if connected
    if (mongoose.connection.readyState === 1) {
      try {
        const userExists = await User.findOne({ email: cleanEmail });
        if (userExists) {
          return res.status(400).json({ success: false, message: 'User with this email already exists' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        let createdSeller = null;
        if (targetRole === 'seller') {
          const baseCode = storeName
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 18) || 'NEXO_SELLER';
          const sellerCode = `${baseCode}_${Date.now().toString().slice(-5)}`;
          createdSeller = await Seller.create({
            name: storeName,
            code: sellerCode,
            businessName: storeName,
            supportEmail: cleanEmail,
            isVerified: true,
            isActive: true,
          });
        }

        const user = await User.create({
          name: name.trim(),
          email: cleanEmail,
          password: hashedPassword,
          role: targetRole,
          sellerId: createdSeller ? createdSeller._id : null,
          sellerBusinessName: createdSeller ? createdSeller.name : storeName,
        });

        const token = generateToken(user._id, user.role);

        userStore.saveUser({
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          password: hashedPassword,
          role: user.role,
          sellerId: user.sellerId ? user.sellerId.toString() : null,
          sellerBusinessName: user.sellerBusinessName,
          studentDetails: user.studentDetails,
        });

        return res.status(201).json({
          success: true,
          message:
            targetRole === 'seller'
              ? `Seller account & store "${user.sellerBusinessName}" created!`
              : 'Buyer account created successfully!',
          token,
          user: formatUserResponse(user, targetRole === 'seller' ? 'seller' : 'buyer'),
        });
      } catch (dbErr) {
        console.log('ℹ️ MongoDB signup fallback triggered:', dbErr.message);
      }
    }

    // 3. Resilient Fallback to userStore
    const existing = userStore.findByEmail(cleanEmail);
    if (existing) {
      return res.status(400).json({ success: false, message: 'User with this email already exists. Please Sign In!' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const savedUser = userStore.saveUser({
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      role: targetRole,
      sellerBusinessName: storeName,
    });

    const token = generateToken(savedUser._id, savedUser.role);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      token,
      user: formatUserResponse(savedUser, targetRole === 'seller' ? 'seller' : 'buyer'),
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ success: false, message: 'Signup failed', error: error.message });
  }
};

// @desc    Login user (Supports Buyer vs Seller mode selection)
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password, loginAs } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const requestedMode = loginAs ? String(loginAs).toLowerCase().trim() : null;

    const validateRoleAccess = (user) => {
      if (!requestedMode) return null;
      if (requestedMode === 'seller' && user.role !== 'seller' && user.role !== 'admin') {
        return 'This account is registered as a Buyer. Switch to "Buyer" login above or create a Seller account.';
      }
      if (requestedMode === 'buyer' && user.role === 'seller') {
        return 'This is a Seller account. Please select "Seller" above to open your Seller Dashboard.';
      }
      return null;
    };

    // 2. Try MongoDB if connected
    if (mongoose.connection.readyState === 1) {
      try {
        const user = await User.findOne({ email: cleanEmail });
        if (user) {
          const isMatch = await bcrypt.compare(password, user.password);
          if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
          }

          const roleError = validateRoleAccess(user);
          if (roleError) {
            return res.status(403).json({ success: false, message: roleError });
          }

          const token = generateToken(user._id, user.role);

          userStore.saveUser({
            _id: user._id.toString(),
            name: user.name,
            email: user.email,
            password: user.password,
            role: user.role,
            sellerId: user.sellerId ? user.sellerId.toString() : null,
            sellerBusinessName: user.sellerBusinessName || '',
            studentDetails: user.studentDetails,
          });

          return res.status(200).json({
            success: true,
            message: 'Logged in successfully!',
            token,
            user: formatUserResponse(user, requestedMode),
          });
        }
      } catch (dbErr) {
        console.log('ℹ️ MongoDB login failed, checking local user store:', dbErr.message);
      }
    }

    // 3. Fallback to userStore
    const user = userStore.findByEmail(cleanEmail);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const roleError = validateRoleAccess(user);
    if (roleError) {
      return res.status(403).json({ success: false, message: roleError });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully!',
      token,
      user: formatUserResponse(user, requestedMode),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Login failed', error: error.message });
  }
};

// @desc    Get logged in user profile
// @route   GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({
      success: true,
      user: formatUserResponse(req.user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};
