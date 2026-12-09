
let loginForm = document.getElementById('login-form');
let loggedInSection = document.getElementById('logged-in');
let who = document.getElementById('who');
let logoutBtn = document.getElementById('logout-btn');

loginForm.addEventListener('submit', processLogin);
logoutBtn.addEventListener('click', processLogout);

checkLoginStatus();

async function checkLoginStatus() {
  try {
    let response = await apiFetch('/api/auth/me');

    if (!response) return;

    if (response.status === 200) {
      let user = await response.json();
      showLoggedIn(user.username);
    } else {
      showLoginForm();
    }
  } catch (error) {
    console.log('Session check error:', error);
  }
}

async function processLogin(e) {
  e.preventDefault();

  let username = document.getElementById('username').value.trim();
  let password = document.getElementById('password').value;

  if (!username || !password) {
    showMessage('Please fill in both fields.');
    return;
  }

  try {
    let response = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    });

    if (!response) return;

    let result = await response.json();

    if (response.status === 200) {
      showMessage('Login successful! Redirecting...', true);
      setTimeout(() => window.location.href = '/', 1000);
    } else if (result.error === 'INVALID_CREDENTIALS') {
      showMessage('Wrong username or password.');
    } else {
      showMessage('Something went wrong. Please try again.');
    }
  } catch (error) {
    console.log('Login error:', error);
    showMessage('Network error. Try again.');
  }
}

async function processLogout() {
  try {
    let response = await apiFetch('/api/auth/logout', {
      method: 'POST'
    });

    if (!response) return;

    if (response.status === 200) {
      showLoginForm();
      showMessage('You have logged out successfully.', true);
    } else {
      showMessage('Could not log out. Please try again.');
    }
  } catch (error) {
    console.log('Logout error:', error);
    showMessage('Network error. Try again.');
  }
}

function showLoggedIn(username) {
  loginForm.style.display = 'none';
  loggedInSection.style.display = 'block';
  who.textContent = username;
}

function showLoginForm() {
  loginForm.style.display = 'block';
  loggedInSection.style.display = 'none';
}

function showMessage(text, isSuccess = false) {
  let msgDiv = document.getElementById('login-message');
  msgDiv.textContent = text;
  msgDiv.style.color = isSuccess ? 'green' : 'red';
}
