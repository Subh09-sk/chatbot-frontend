const BASE_URL = "http://localhost:8080";
let currentProjectId = null;
let currentProject = null;
let projects = [];

// Check authentication on page load
window.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const currentPage = window.location.pathname.split('/').pop();
  
  if (token && currentPage === 'index.html') {
    window.location.href = 'app.html';
  } else if (!token && currentPage === 'app.html') {
    window.location.href = 'index.html';
  } else if (token && currentPage === 'app.html') {
    loadUserInfo();
    loadProjects();
  }
});

// Auth Functions
function showRegister() {
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'block';
}

function showLogin() {
  document.getElementById('registerForm').style.display = 'none';
  document.getElementById('loginForm').style.display = 'block';
}

function register() {
  const email = document.getElementById('regEmail').value;
  const password = document.getElementById('regPassword').value;

  if (!email || !password) {
    alert('Please fill in all fields');
    return;
  }

  fetch(BASE_URL + "/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  })
  .then(res => res.text().then(text => ({ status: res.status, text })))
  .then(({ status, text }) => {
    if (status === 200 || status === 201) {
      alert('Registration successful! Please login.');
      showLogin();
    } else {
      alert('Registration failed: ' + text);
    }
  })
  .catch(error => {
    console.error(error);
    alert('Registration failed. Please try again.');
  });
}

function login() {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;

  if (!email || !password) {
    alert('Please fill in all fields');
    return;
  }

  fetch(BASE_URL + "/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(text => Promise.reject(text));
    }
    return res.json();
  })
  .then(data => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('userEmail', data.email);
    window.location.href = 'app.html';
  })
  .catch(error => {
    console.error(error);
    alert('Login failed: ' + error);
  });
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('userEmail');
  window.location.href = 'index.html';
}

function loadUserInfo() {
  const email = localStorage.getItem('userEmail');
  if (email) {
    document.getElementById('userEmail').textContent = email;
  }
}

// Project Functions
function loadProjects() {
  const token = localStorage.getItem('token');
  if (!token) {
    window.location.href = 'index.html';
    return;
  }

  fetch(BASE_URL + "/projects", {
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => {
    if (res.status === 401) {
      logout();
      return [];
    }
    return res.json();
  })
  .then(data => {
    projects = data;
    renderProjects();
    if (projects.length > 0 && !currentProjectId) {
      selectProject(projects[0].id);
    }
  })
  .catch(error => {
    console.error('Error loading projects:', error);
  });
}

function renderProjects() {
  const projectsList = document.getElementById('projectsList');
  projectsList.innerHTML = '';

  projects.forEach(project => {
    const projectItem = document.createElement('div');
    projectItem.className = 'project-item' + (currentProjectId === project.id ? ' active' : '');
    projectItem.onclick = () => selectProject(project.id);
    
    projectItem.innerHTML = `
      <div class="project-item-name">${escapeHtml(project.name)}</div>
      <div class="project-item-date">Project #${project.id}</div>
    `;
    
    projectsList.appendChild(projectItem);
  });
}

function selectProject(projectId) {
  currentProjectId = projectId;
  currentProject = projects.find(p => p.id === projectId);
  
  renderProjects();
  loadProjectData();
  showTab('chat');
}

function loadProjectData() {
  if (!currentProjectId) return;

  document.getElementById('projectName').textContent = currentProject?.name || 'Project';
  document.getElementById('welcomeScreen').style.display = 'none';
  const projectView = document.getElementById('projectView');
  projectView.style.display = 'flex';
  projectView.style.flexDirection = 'column';
  projectView.style.flex = '1';
  projectView.style.minHeight = '0';

  loadPrompt();
  loadFiles();
  loadChatHistory();
}

function showCreateProject() {
  document.getElementById('newProjectName').value = '';
  document.getElementById('createProjectModal').classList.add('active');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function createProject() {
  const name = document.getElementById('newProjectName').value;
  if (!name) {
    alert('Please enter a project name');
    return;
  }

  const token = localStorage.getItem('token');
  fetch(BASE_URL + "/projects", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({ name })
  })
  .then(res => res.json())
  .then(project => {
    projects.push(project);
    renderProjects();
    closeModal('createProjectModal');
    selectProject(project.id);
  })
  .catch(error => {
    console.error('Error creating project:', error);
    alert('Failed to create project');
  });
}

function deleteCurrentProject() {
  if (!currentProjectId) return;
  
  if (!confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
    return;
  }

  const token = localStorage.getItem('token');
  fetch(BASE_URL + `/projects/${currentProjectId}`, {
    method: "DELETE",
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => {
    if (res.ok) {
      projects = projects.filter(p => p.id !== currentProjectId);
      currentProjectId = null;
      currentProject = null;
      renderProjects();
      document.getElementById('welcomeScreen').style.display = 'flex';
      document.getElementById('projectView').style.display = 'none';
    } else {
      return res.text().then(text => Promise.reject(text));
    }
  })
  .catch(error => {
    console.error('Error deleting project:', error);
    alert('Failed to delete project: ' + error);
  });
}

function showProjectSettings() {
  showTab('prompt');
}

// Tab Functions
function showTab(tabName, buttonElement) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
  
  if (buttonElement) {
    buttonElement.classList.add('active');
  }
  
  document.getElementById(tabName + 'Tab').classList.add('active');
}

// Prompt Functions
function loadPrompt() {
  if (!currentProjectId) return;

  const token = localStorage.getItem('token');
  fetch(BASE_URL + `/projects/${currentProjectId}/prompt`, {
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => res.json())
  .then(prompt => {
    document.getElementById('promptInput').value = prompt.content || '';
  })
  .catch(error => {
    console.error('Error loading prompt:', error);
  });
}

function savePrompt() {
  if (!currentProjectId) {
    alert('Please select a project first');
    return;
  }

  const content = document.getElementById('promptInput').value;
  const token = localStorage.getItem('token');

  fetch(BASE_URL + `/projects/${currentProjectId}/prompt`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({ content })
  })
  .then(res => {
    if (res.ok) {
      alert('Prompt saved successfully!');
    } else {
      return res.text().then(text => Promise.reject(text));
    }
  })
  .catch(error => {
    console.error('Error saving prompt:', error);
    alert('Failed to save prompt: ' + error);
  });
}

// File Functions
function handleFileSelect() {
  const files = document.getElementById('fileInput').files;
  if (files.length === 0) return;

  Array.from(files).forEach(file => uploadFile(file));
}

function uploadFile(file) {
  if (!currentProjectId) {
    alert('Please select a project first');
    return;
  }

  const token = localStorage.getItem('token');
  const formData = new FormData();
  formData.append('file', file);

  fetch(BASE_URL + `/projects/${currentProjectId}/files`, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token
    },
    body: formData
  })
  .then(res => {
    if (res.ok) {
      loadFiles();
    } else {
      return res.text().then(text => Promise.reject(text));
    }
  })
  .catch(error => {
    console.error('Error uploading file:', error);
    alert('Failed to upload file: ' + error);
  });
}

function loadFiles() {
  if (!currentProjectId) return;

  const token = localStorage.getItem('token');
  fetch(BASE_URL + `/projects/${currentProjectId}/files`, {
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => res.json())
  .then(files => {
    const filesList = document.getElementById('filesList');
    filesList.innerHTML = '';

    if (files.length === 0) {
      filesList.innerHTML = '<p class="help-text">No files uploaded yet.</p>';
      return;
    }

    files.forEach(file => {
      const fileItem = document.createElement('div');
      fileItem.className = 'file-item';
      fileItem.innerHTML = `
        <div class="file-info">
          <span class="file-name">${escapeHtml(file.fileName)}</span>
          <span class="file-size">${formatFileSize(file.fileSize)}</span>
        </div>
        <button onclick="deleteFile(${file.id})" class="btn btn-danger btn-small">Delete</button>
      `;
      filesList.appendChild(fileItem);
    });
  })
  .catch(error => {
    console.error('Error loading files:', error);
  });
}

function deleteFile(fileId) {
  if (!confirm('Are you sure you want to delete this file?')) {
    return;
  }

  const token = localStorage.getItem('token');
  fetch(BASE_URL + `/projects/${currentProjectId}/files/${fileId}`, {
    method: "DELETE",
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => {
    if (res.ok) {
      loadFiles();
    } else {
      return res.text().then(text => Promise.reject(text));
    }
  })
  .catch(error => {
    console.error('Error deleting file:', error);
    alert('Failed to delete file: ' + error);
  });
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Chat Functions
function loadChatHistory() {
  if (!currentProjectId) return;

  const token = localStorage.getItem('token');
  fetch(BASE_URL + `/projects/${currentProjectId}/messages`, {
    headers: {
      "Authorization": "Bearer " + token
    }
  })
  .then(res => res.json())
  .then(messages => {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = '';

    messages.forEach(msg => {
      addMessageToChat('user', msg.userMessage, new Date(msg.createdAt));
      addMessageToChat('assistant', msg.assistantResponse, new Date(msg.createdAt));
    });

    scrollChatToBottom();
  })
  .catch(error => {
    console.error('Error loading chat history:', error);
  });
}

function sendMessage() {
  const messageInput = document.getElementById('messageInput');
  const message = messageInput.value.trim();

  if (!message || !currentProjectId) {
    return;
  }

  // Add user message to chat
  addMessageToChat('user', message, new Date());
  messageInput.value = '';

  // Disable send button
  const sendBtn = document.getElementById('sendBtn');
  const originalText = sendBtn.textContent;
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<span class="loading"></span> Sending...';

  const token = localStorage.getItem('token');
  fetch(BASE_URL + "/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({
      projectId: currentProjectId,
      message: message
    })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(text => Promise.reject(text));
    }
    return res.json();
  })
  .then(data => {
    addMessageToChat('assistant', data.response, new Date());
    scrollChatToBottom();
  })
  .catch(error => {
    console.error('Error sending message:', error);
    addMessageToChat('assistant', 'Error: ' + error, new Date());
  })
  .finally(() => {
    sendBtn.disabled = false;
    sendBtn.textContent = originalText;
  });
}

function addMessageToChat(role, content, timestamp) {
  const chatMessages = document.getElementById('chatMessages');
  if (!chatMessages) return;
  
  const messageDiv = document.createElement('div');
  messageDiv.className = 'message ' + role;
  
  const timeStr = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  messageDiv.innerHTML = `
    <div class="message-bubble">${escapeHtml(content).replace(/\n/g, '<br>')}</div>
    <div class="message-time">${timeStr}</div>
  `;
  
  chatMessages.appendChild(messageDiv);
  
  // Scroll after message is added
  scrollChatToBottom();
  
  // Also scroll after a short delay to ensure rendering is complete
  setTimeout(() => {
    scrollChatToBottom();
  }, 50);
}

function scrollChatToBottom() {
  const chatMessages = document.getElementById('chatMessages');
  if (chatMessages) {
    // Scroll to bottom with smooth behavior
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Also use scrollIntoView as backup
    const lastMessage = chatMessages.lastElementChild;
    if (lastMessage) {
      lastMessage.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }
}

// Allow Enter key to send (Shift+Enter for new line)
document.addEventListener('DOMContentLoaded', () => {
  const messageInput = document.getElementById('messageInput');
  if (messageInput) {
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }
});

// Utility Functions
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
