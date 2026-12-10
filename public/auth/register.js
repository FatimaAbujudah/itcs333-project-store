
let registerForm = document.getElementById('register-form');
registerForm.addEventListener('submit', processRegistration);

async function processRegistration(e) {
  e.preventDefault(); 

  let username = document.getElementById('username').value.trim();
  let password = document.getElementById('password').value;
  let confirmPassword = document.getElementById('confirm-password').value;

  if (!username || !password) {
    showMessage('Username and password are required.');
    return;
  }
  if (password !== confirmPassword) {
    showMessage('Passwords do not match.');
    return;
  }

  try {
    let response = await apiFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    });
    if (!response) return; 

    let result = await response.json();

    if (response.status === 201) {
      showMessage('Account created. Going to login...', true);
      setTimeout(() => window.location.href = '/auth/login.html', 1500);
    } else if (result.error === 'USERNAME_TAKEN') {
      showMessage('That username is already taken.');
    } else if (result.error === 'VALIDATION') {
      showMessage('Please fill in all the fields.');
    } else {
      showMessage('Something went wrong. Please try again.');
    }
  } catch (error) {
    console.log('Registration error:', error);
    showMessage('Network error. Check your connection.');
  }
}

function showMessage(text, isSuccess = false) {
  let msgDiv = document.getElementById('register-message');
  msgDiv.textContent = text;
  msgDiv.style.color = isSuccess ? 'green' : 'red';
}