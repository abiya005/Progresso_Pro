// DOM elements
const loginPage = document.getElementById('loginPage');
const studentDashboard = document.getElementById('studentDashboard');
const facultyDashboard = document.getElementById('facultyDashboard');
const loginForm = document.getElementById('loginForm');
const logoutBtn = document.getElementById('logoutBtn');
const loginAlert = document.getElementById('loginAlert');

// Event listeners
loginForm.addEventListener('submit', handleLogin);
logoutBtn.addEventListener('click', handleLogout);

// Check if user is already logged in
checkLoginStatus();

async function checkLoginStatus() {
    try {
        const response = await fetch('/auth/status');
        const data = await response.json();
        
        if (data.authenticated) {
            showDashboard(data.user);
        }
    } catch (error) {
        console.error('Error checking login status:', error);
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;
    
    try {
        const response = await fetch('/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password, role })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            hideAlert(loginAlert);
            showDashboard(data.user);
        } else {
            showAlert(loginAlert, data.error, 'error');
        }
    } catch (error) {
        showAlert(loginAlert, 'Login failed. Please try again.', 'error');
        console.error('Login error:', error);
    }
}

async function handleLogout() {
    try {
        const response = await fetch('/auth/logout', {
            method: 'POST'
        });
        
        if (response.ok) {
            hideDashboard();
            loginPage.style.display = 'block';
            logoutBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Logout error:', error);
    }
}

function showDashboard(user) {
    loginPage.style.display = 'none';
    logoutBtn.style.display = 'block';
    
    if (user.role === 'student') {
        renderStudentDashboard(user);
        studentDashboard.style.display = 'block';
        facultyDashboard.style.display = 'none';
    } else {
        renderFacultyDashboard(user);
        studentDashboard.style.display = 'none';
        facultyDashboard.style.display = 'block';
    }
}

function hideDashboard() {
    studentDashboard.style.display = 'none';
    facultyDashboard.style.display = 'none';
}

async function renderStudentDashboard(student) {
    document.getElementById('studentName').textContent = student.name;
    
    try {
        const response = await fetch('/api/students/project');
        const data = await response.json();
        
        if (response.ok) {
            const project = data.project;
            const tasks = data.tasks;
            
            document.getElementById('projectTitle').textContent = project.title;
            document.getElementById('projectCourse').textContent = project.course;
            document.getElementById('projectSupervisor').textContent = project.supervisor;
            document.getElementById('overallGrade').textContent = project.overall_grade || 'Not graded';
            
            document.getElementById('progressFill').style.width = `${project.progress}%`;
            
            const tasksTable = document.querySelector('#tasksTable tbody');
            tasksTable.innerHTML = '';
            
            tasks.forEach(task => {
                const row = document.createElement('tr');
                
                let statusClass = '';
                if (task.status === 'submitted') statusClass = 'status-submitted';
                else if (task.status === 'in-progress') statusClass = 'status-pending';
                else if (task.status === 'graded') statusClass = 'status-graded';
                else statusClass = 'status-pending';
                
                const marksDisplay = task.marks !== null ? `${task.marks}/${task.max_marks}` : 'Not graded';
                
                row.innerHTML = `
                    <td>${task.name}</td>
                    <td>${task.due_date}</td>
                    <td><span class="status-badge ${statusClass}">${task.status}</span></td>
                    <td>${marksDisplay}</td>
                    <td>${task.feedback || '-'}</td>
                `;
                
                tasksTable.appendChild(row);
            });
        } else {
            console.error('Error fetching student data:', data.error);
        }
    } catch (error) {
        console.error('Error fetching student data:', error);
    }
}

async function renderFacultyDashboard(faculty) {
    document.getElementById('facultyName').textContent = faculty.name;
    
    try {
        // Fetch students list
        const studentsResponse = await fetch('/api/faculty/students');
        const students = await studentsResponse.json();
        
        if (studentsResponse.ok) {
            // Render students overview
            const studentsOverview = document.getElementById('studentsOverview');
            studentsOverview.innerHTML = '';
            
            students.forEach(student => {
                const card = document.createElement('div');
                card.className = 'student-card';
                
                card.innerHTML = `
                    <div class="student-name">${student.name}</div>
                    <div class="student-id">Username: ${student.username}</div>
                    <div>Course: ${student.course || 'Not assigned'}</div>
                    <div>Project: ${student.title || 'Not assigned'}</div>
                    ${student.title ? `
                    <div>Progress: ${student.progress}%</div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${student.progress}%;"></div>
                    </div>
                    <div>Current Grade: ${student.overall_grade || 'Not graded'}</div>
                    <button class="btn-secondary view-student-details" data-id="${student.id}">View Details</button>
                    ` : ''}
                `;
                
                studentsOverview.appendChild(card);
            });
            
            // Add event listeners to view details buttons
            document.querySelectorAll('.view-student-details').forEach(button => {
                button.addEventListener('click', function() {
                    const studentId = this.dataset.id;
                    viewStudentDetails(studentId);
                });
            });
        } else {
            console.error('Error fetching students:', students.error);
        }
    } catch (error) {
        console.error('Error fetching faculty data:', error);
    }
}

async function viewStudentDetails(studentId) {
    try {
        const response = await fetch(`/api/faculty/students/${studentId}/project`);
        const data = await response.json();
        
        if (response.ok) {
            const project = data.project;
            const tasks = data.tasks;
            
            // Clear previous project details
            const projectsList = document.getElementById('projectsList');
            projectsList.innerHTML = '';
            
            const card = document.createElement('div');
            card.className = 'project-card';
            
            let tasksHtml = '';
            tasks.forEach(task => {
                const marksDisplay = task.marks !== null ? `${task.marks}/${task.max_marks}` : 'Not graded';
                
                tasksHtml += `
                    <div class="task-item">
                        <div><strong>${task.name}</strong> (Due: ${task.due_date})</div>
                        <div>Status: <span class="status-badge ${task.status === 'submitted' ? 'status-submitted' : 
                            task.status === 'graded' ? 'status-graded' : 'status-pending'}">${task.status}</span></div>
                        <div>Marks: ${marksDisplay}</div>
                        <div class="mark-form">
                            <input type="number" class="mark-input" data-task-id="${task.id}" 
                                placeholder="Marks" min="0" max="${task.max_marks}" value="${task.marks || ''}">
                            <input type="text" class="feedback-input" data-task-id="${task.id}" 
                                placeholder="Feedback" value="${task.feedback || ''}">
                            <button class="btn-success update-mark" data-task-id="${task.id}">Update</button>
                        </div>
                    </div>
                    <hr>
                `;
            });
            
            card.innerHTML = `
                <div class="student-name">${project.title}</div>
                <div>Course: ${project.course}</div>
                <div>Supervisor: ${project.supervisor}</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${project.progress}%;"></div>
                </div>
                <div>Overall Grade: ${project.overall_grade || 'Not graded'}</div>
                
                <div class="tasks-list" style="margin-top: 15px;">
                    <div><strong>Tasks Evaluation:</strong></div>
                    ${tasksHtml}
                </div>
            `;
            
            projectsList.appendChild(card);
            
            // Add event listeners to update buttons
            document.querySelectorAll('.update-mark').forEach(button => {
                button.addEventListener('click', function() {
                    const taskId = this.dataset.taskId;
                    const marksInput = document.querySelector(`.mark-input[data-task-id="${taskId}"]`);
                    const feedbackInput = document.querySelector(`.feedback-input[data-task-id="${taskId}"]`);
                    
                    const marks = parseInt(marksInput.value);
                    const feedback = feedbackInput.value;
                    
                    if (isNaN(marks) || marks < 0 || marks > parseInt(marksInput.max)) {
                        alert('Please enter a valid mark');
                        return;
                    }
                    
                    updateTaskMarks(taskId, marks, feedback);
                });
            });
        } else {
            console.error('Error fetching student details:', data.error);
        }
    } catch (error) {
        console.error('Error fetching student details:', error);
    }
}

async function updateTaskMarks(taskId, marks, feedback) {
    try {
        const response = await fetch(`/api/faculty/tasks/${taskId}/marks`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ marks, feedback })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            alert('Marks updated successfully!');
            // Refresh the faculty dashboard to show updated data
            const facultyUser = JSON.parse(sessionStorage.getItem('user'));
            renderFacultyDashboard(facultyUser);
        } else {
            alert('Error updating marks: ' + data.error);
        }
    } catch (error) {
        console.error('Error updating marks:', error);
        alert('Error updating marks. Please try again.');
    }
}

function showAlert(alertElement, message, type) {
    alertElement.textContent = message;
    alertElement.className = `alert alert-${type}`;
    alertElement.style.display = 'block';
}

function hideAlert(alertElement) {
    alertElement.style.display = 'none';
}