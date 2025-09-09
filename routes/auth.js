const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

// Login endpoint
router.post('/login', (req, res) => {
  const { username, password, role } = req.body;
  const db = req.db; // Use the database connection from app.js
  
  // Input validation
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  
  if (!role || (role !== 'student' && role !== 'faculty')) {
    return res.status(400).json({ error: 'Valid role (student or faculty) is required' });
  }
  
  db.get(
    'SELECT * FROM users WHERE username = ? AND role = ?',
    [username, role],
    (err, user) => {
      if (err) {
        console.error('Database error in login:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // Compare passwords
      if (bcrypt.compareSync(password, user.password)) {
        // Store user in session
        req.session.user = {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role
        };
        
        console.log(`User ${username} logged in successfully as ${user.role}`);
        
        res.json({ 
          success: true,
          message: 'Login successful', 
          user: req.session.user 
        });
      } else {
        console.log(`Failed login attempt for user: ${username}`);
        res.status(401).json({ error: 'Invalid credentials' });
      }
    }
  );
});

// Logout endpoint
router.post('/logout', (req, res) => {
  if (req.session.user) {
    console.log(`User ${req.session.user.username} logging out`);
  }
  
  req.session.destroy((err) => {
    if (err) {
      console.error('Error destroying session:', err);
      return res.status(500).json({ error: 'Could not log out' });
    }
    
    // Clear session cookie
    res.clearCookie('connect.sid');
    
    res.json({ 
      success: true,
      message: 'Logout successful' 
    });
  });
});

// Check authentication status
router.get('/status', (req, res) => {
  if (req.session.user) {
    res.json({ 
      authenticated: true, 
      user: req.session.user 
    });
  } else {
    res.json({ 
      authenticated: false 
    });
  }
});

module.exports = router;