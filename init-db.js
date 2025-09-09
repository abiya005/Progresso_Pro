const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbDir = path.join(__dirname, 'database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
  console.log('Created database directory');
}

// Create database connection
const dbPath = path.join(dbDir, 'progresso.db');
const db = new sqlite3.Database(dbPath);

// Initialize tables
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student', 'faculty')),
    name TEXT NOT NULL
  )`, (err) => {
    if (err) console.error('Error creating users table:', err.message);
  });

  // Projects table
  db.run(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    course TEXT NOT NULL,
    supervisor TEXT NOT NULL,
    progress INTEGER DEFAULT 0,
    overall_grade TEXT,
    FOREIGN KEY (student_id) REFERENCES users (id)
  )`, (err) => {
    if (err) console.error('Error creating projects table:', err.message);
  });

  // Tasks table
  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'in-progress', 'submitted', 'graded')),
    marks INTEGER,
    max_marks INTEGER NOT NULL,
    feedback TEXT,
    FOREIGN KEY (project_id) REFERENCES projects (id)
  )`, (err) => {
    if (err) console.error('Error creating tasks table:', err.message);
  });

  // Insert sample data
  const saltRounds = 10;
  
  // Sample students
  const students = [
    { username: 'student1', password: bcrypt.hashSync('pass1', saltRounds), name: 'John Doe', role: 'student' },
    { username: 'student2', password: bcrypt.hashSync('pass2', saltRounds), name: 'Jane Smith', role: 'student' },
    { username: 'student3', password: bcrypt.hashSync('pass3', saltRounds), name: 'Robert Johnson', role: 'student' }
  ];

  // Sample faculty
  const faculty = [
    { username: 'prof1', password: bcrypt.hashSync('pass1', saltRounds), name: 'Dr. Williams', role: 'faculty' },
    { username: 'prof2', password: bcrypt.hashSync('pass2', saltRounds), name: 'Dr. Anderson', role: 'faculty' }
  ];

  // Insert all users first
  const insertUser = (user, callback) => {
    db.run(
      'INSERT OR IGNORE INTO users (username, password, name, role) VALUES (?, ?, ?, ?)',
      [user.username, user.password, user.name, user.role],
      function(err) {
        if (err) {
          console.error(`Error inserting user ${user.username}:`, err.message);
        } else if (this.changes > 0) {
          console.log(`Inserted user: ${user.username}`);
        }
        callback();
      }
    );
  };

  // Insert all users sequentially
  const insertAllUsers = (users, index = 0) => {
    if (index >= users.length) {
      // All users inserted, now add projects
      addProjectsAndTasks();
      return;
    }
    
    insertUser(users[index], () => {
      insertAllUsers(users, index + 1);
    });
  };

  // Function to add projects and tasks
  const addProjectsAndTasks = () => {
    console.log('Adding projects and tasks...');
    
    // Project data for each student
    const projectsData = [
      {
        studentUsername: 'student1',
        project: { title: 'E-Commerce Website', course: 'Web Development', supervisor: 'Dr. Williams', progress: 65, overall_grade: 'B+' },
        tasks: [
          { name: 'Requirement Analysis', due_date: '2023-10-15', status: 'submitted', marks: 18, max_marks: 20, feedback: 'Well done' },
          { name: 'Design Documentation', due_date: '2023-10-30', status: 'submitted', marks: 15, max_marks: 20, feedback: 'Good effort' },
          { name: 'Implementation', due_date: '2023-11-20', status: 'in-progress', marks: null, max_marks: 40, feedback: '' },
          { name: 'Testing', due_date: '2023-12-01', status: 'pending', marks: null, max_marks: 20, feedback: '' }
        ]
      },
      {
        studentUsername: 'student2',
        project: { title: 'Machine Learning Model', course: 'AI Fundamentals', supervisor: 'Dr. Anderson', progress: 40, overall_grade: 'C+' },
        tasks: [
          { name: 'Data Collection', due_date: '2023-10-10', status: 'submitted', marks: 17, max_marks: 20, feedback: 'Thorough work' },
          { name: 'Data Preprocessing', due_date: '2023-10-25', status: 'submitted', marks: 16, max_marks: 20, feedback: 'Good approach' },
          { name: 'Model Training', due_date: '2023-11-15', status: 'in-progress', marks: null, max_marks: 40, feedback: '' },
          { name: 'Model Evaluation', due_date: '2023-12-05', status: 'pending', marks: null, max_marks: 20, feedback: '' }
        ]
      },
      {
        studentUsername: 'student3', 
        project: { title: 'Mobile Application', course: 'App Development', supervisor: 'Dr. Williams', progress: 85, overall_grade: 'A-' },
        tasks: [
          { name: 'UI Design', due_date: '2023-10-05', status: 'submitted', marks: 19, max_marks: 20, feedback: 'Excellent design' },
          { name: 'Frontend Development', due_date: '2023-10-20', status: 'submitted', marks: 18, max_marks: 20, feedback: 'Clean code' },
          { name: 'Backend Integration', due_date: '2023-11-10', status: 'submitted', marks: 36, max_marks: 40, feedback: 'Good API design' },
          { name: 'Testing & Deployment', due_date: '2023-11-30', status: 'in-progress', marks: null, max_marks: 20, feedback: '' }
        ]
      }
    ];

    // Process each project
    const processProject = (index = 0) => {
      if (index >= projectsData.length) {
        console.log('Database initialized with sample data');
        db.close();
        return;
      }

      const projectData = projectsData[index];
      
      // Get student ID
      db.get("SELECT id FROM users WHERE username = ?", [projectData.studentUsername], (err, row) => {
        if (err) {
          console.error(`Error finding student ${projectData.studentUsername}:`, err.message);
          processProject(index + 1);
          return;
        }
        
        if (!row) {
          console.error(`Student ${projectData.studentUsername} not found`);
          processProject(index + 1);
          return;
        }

        const studentId = row.id;
        
        // Insert project
        db.run(
          `INSERT OR IGNORE INTO projects (student_id, title, course, supervisor, progress, overall_grade) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [studentId, projectData.project.title, projectData.project.course, 
           projectData.project.supervisor, projectData.project.progress, projectData.project.overall_grade],
          function(err) {
            if (err) {
              console.error(`Error inserting project for ${projectData.studentUsername}:`, err.message);
              processProject(index + 1);
              return;
            }
            
            const projectId = this.lastID;
            console.log(`Inserted project for ${projectData.studentUsername}: ${projectData.project.title}`);
            
            // Insert tasks for this project
            const insertTasks = (taskIndex = 0) => {
              if (taskIndex >= projectData.tasks.length) {
                processProject(index + 1);
                return;
              }
              
              const task = projectData.tasks[taskIndex];
              db.run(
                `INSERT OR IGNORE INTO tasks (project_id, name, due_date, status, marks, max_marks, feedback) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [projectId, task.name, task.due_date, task.status, task.marks, task.max_marks, task.feedback],
                function(err) {
                  if (err) {
                    console.error(`Error inserting task ${task.name}:`, err.message);
                  }
                  insertTasks(taskIndex + 1);
                }
              );
            };
            
            insertTasks();
          }
        );
      });
    };
    
    processProject();
  };

  // Start the process
  insertAllUsers([...students, ...faculty]);
});

// Handle database close
db.on('close', () => {
  console.log('Database connection closed.');
});

// Handle errors
db.on('error', (err) => {
  console.error('Database error:', err.message);
});