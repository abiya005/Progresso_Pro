const express = require('express');
const router = express.Router();

// Middleware to check if user is faculty
router.use((req, res, next) => {
  // Check if user is authenticated and is faculty
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated. Please login.' });
  }
  
  if (req.session.user.role === 'faculty') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Faculty role required.' });
  }
});

// Get all students and their projects
router.get('/students', (req, res) => {
  const db = req.db; // Use the database connection from app.js
  
  db.all(
    `SELECT u.id, u.name, u.username, p.title, p.course, p.progress, p.overall_grade 
     FROM users u 
     LEFT JOIN projects p ON u.id = p.student_id 
     WHERE u.role = 'student'`,
    (err, rows) => {
      if (err) {
        console.error('Database error in /students endpoint:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({
        success: true,
        students: rows
      });
    }
  );
});

// Get specific student's project details
router.get('/students/:id/project', (req, res) => {
  const studentId = req.params.id;
  const db = req.db;
  
  // Input validation
  if (!studentId || isNaN(studentId)) {
    return res.status(400).json({ error: 'Invalid student ID' });
  }
  
  db.get(
    `SELECT * FROM projects WHERE student_id = ?`,
    [studentId],
    (err, project) => {
      if (err) {
        console.error('Database error in student project query:', err);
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
            tasks: tasks || []
          });
        }
      );
    }
  );
});

// Update task marks
router.put('/tasks/:id/marks', (req, res) => {
  const taskId = req.params.id;
  const { marks, feedback } = req.body;
  const db = req.db;
  
  // Input validation
  if (!taskId || isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }
  
  if (marks === undefined || marks === null) {
    return res.status(400).json({ error: 'Marks are required' });
  }
  
  if (marks < 0) {
    return res.status(400).json({ error: 'Marks cannot be negative' });
  }
  
  db.run(
    `UPDATE tasks SET marks = ?, feedback = ?, status = 'graded' WHERE id = ?`,
    [marks, feedback || '', taskId],
    function(err) {
      if (err) {
        console.error('Database error updating task marks:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Task not found' });
      }
      
      // Update project progress
      db.get(
        `SELECT project_id FROM tasks WHERE id = ?`,
        [taskId],
        (err, task) => {
          if (err) {
            console.error('Database error getting project ID:', err);
            return res.status(500).json({ error: 'Database error' });
          }
          
          updateProjectProgress(db, task.project_id);
          res.json({ 
            success: true,
            message: 'Marks updated successfully' 
          });
        }
      );
    }
  );
});

// Helper function to update project progress
function updateProjectProgress(db, projectId) {
  db.get(
    `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'graded' THEN 1 ELSE 0 END) as completed 
     FROM tasks WHERE project_id = ?`,
    [projectId],
    (err, result) => {
      if (err) {
        console.error('Error calculating project progress:', err);
        return;
      }
      
      const progress = result.total > 0 ? Math.round((result.completed / result.total) * 100) : 0;
      
      db.run(
        `UPDATE projects SET progress = ? WHERE id = ?`,
        [progress, projectId],
        (err) => {
          if (err) {
            console.error('Error updating project progress:', err);
          }
        }
      );
    }
  );
}

// Add project form (optional - for web interface)
router.get('/add-project', (req, res) => {
  const db = req.db;
  
  db.all('SELECT id, name FROM users WHERE role = "student"', (err, students) => {
    if (err) {
      console.error('Database error fetching students:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.send(`
      <h2>Add Project</h2>
      <form action="/api/faculty/projects" method="POST">
        <label>Student:
          <select name="student_id" required>
            ${students.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
        </label><br>
        <label>Title: <input type="text" name="title" required></label><br>
        <label>Course: <input type="text" name="course" required></label><br>
        <label>Supervisor: <input type="text" name="supervisor" required></label><br>
        <button type="submit">Add Project</button>
      </form>
    `);
  });
});

// Add project endpoint (optional)
router.post('/projects', (req, res) => {
  const { student_id, title, course, supervisor } = req.body;
  const db = req.db;
  
  db.run(
    'INSERT INTO projects (student_id, title, course, supervisor) VALUES (?, ?, ?, ?)',
    [student_id, title, course, supervisor],
    function(err) {
      if (err) {
        console.error('Database error adding project:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.redirect('/api/faculty/add-task?project_id=' + this.lastID);
    }
  );
});

module.exports = router;