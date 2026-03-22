// routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const router = express.Router();

// Register route
router.get('/register', (req, res) => {
  res.render('register', { title: 'Register' });
});

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  try {
    // Check if user already exists
    db.get('SELECT * FROM users WHERE email = ? OR username = ?', [email, username], async (err, row) => {
      if (err) {
        return res.render('register', { error: 'Database error' });
      }
      
      if (row) {
        return res.render('register', { error: 'User already exists with this email or username' });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Insert new user
      db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)', 
        [username, email, hashedPassword], function(err) {
        if (err) {
          return res.render('register', { error: 'Error creating user' });
        }
        
        res.redirect('/login');
      });
    });
  } catch (error) {
    res.render('register', { error: 'Server error' });
  }
});

// Login route
router.get('/login', (req, res) => {
  res.render('login', { title: 'Login' });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  try {
    // Find user by email
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err || !user) {
        return res.render('login', { error: 'Invalid email or password' });
      }
      
      // Check password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.render('login', { error: 'Invalid email or password' });
      }
      
      // Set session
      req.session.user = {
        id: user.id,
        username: user.username,
        email: user.email
      };
      
      res.redirect('/dashboard');
    });
  } catch (error) {
    res.render('login', { error: 'Server error' });
  }
});

// Logout route
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

module.exports = router;