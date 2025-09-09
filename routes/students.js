const express = require('express');
const router = express.Router();

// Middleware to check if user is a student
router.use((req, res, next) => {
  // Check if user is authenticated and is a student
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated. Please login.' });
  }
  
  if (req.session.user.role === 'student') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Student role required.' });
  }
});

// Get student's project and tasks
router.get('/project', (req, res) => {
  const studentId = req.session.user.id;
  const db = req.db; // Use the database connection from app.js
  
  // Input validation
  if (!studentId || isNaN(studentId)) {
    return res.status(400).json({ error: 'Invalid student ID' });
  }
  
  db.get(
    `SELECT * FROM projects WHERE student_id = ?`,
    [studentId],
    (err, project) => {
      if (err) {
        console.error('Database error in projects query:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!project) {
        return res.status(404).json({ error: 'Project not found for this student' });
      }
      
      db.all(
        `SELECT * FROM tasks WHERE project_id = ? ORDER BY due_date`,
        [project.id],
        (err, tasks) => {
          if (err) {
            console.error('Database error in tasks query:', err);
            return res.status(500).json({ error: 'Database error' });
          }
          
          res.json({ 
            success: true,
            project: project,
            tasks: tasks || [] // Ensure tasks is always an array
          });
        }
      );
    }
  );
});

module.exports = router;