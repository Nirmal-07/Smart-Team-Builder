// ELEMENTS

const scene = document.getElementById('scene');
const cord = document.getElementById('cord');
const panel = document.getElementById('panel');

const moodBtn = document.getElementById('moodBtn');
const moodLabel = document.getElementById('moodLabel');

const form = document.getElementById('form');
const title = document.getElementById('title');
const subtitle = document.getElementById('subtitle');
const submitBtn = document.getElementById('submitBtn');

const switchText = document.getElementById('switchText');
const switchBtn = document.getElementById('switchBtn');

const status = document.getElementById('status');

const email = document.getElementById('email');
const password = document.getElementById('password');
const fullName = document.getElementById('fullName');
const nameField = document.getElementById('nameField');
const roleField = document.getElementById('roleField');

// STATE

const moods = [
  { id: 'pink', label: 'Pink glow' },
  { id: '4800k', label: 'Daylight 4800K' }
];

let lampOn = false;
let isSignup = false;
let moodIndex = 0;

let dragging = false;
let startY = 0;
let pullDist = 0;

// Redirect if already logged in
(function checkSession() {
  try {
    const raw = localStorage.getItem('ss_session');
    if (!raw) return;
    const session = JSON.parse(raw);
    if (session && session.role === 'leader') {
      window.location.href = '../leader/dashboard.html';
    } else if (session && session.role === 'member') {
      window.location.href = '../member/dashboard.html';
    }
  } catch (e) {}
})();

// LAMP ON / OFF

function toggleLamp() {
  lampOn = !lampOn;

  scene.dataset.lamp = lampOn ? 'on' : 'off';
  cord.setAttribute('aria-pressed', String(lampOn));

  if (lampOn) {
    panel.removeAttribute('inert');
  } else {
    panel.setAttribute('inert', '');
  }
}

// PULL CORD INTERACTION

cord.addEventListener('pointerdown', (e) => {
  dragging = true;
  startY = e.clientY;
  pullDist = 0;

  cord.style.transition = 'none';
  cord.setPointerCapture(e.pointerId);
});

cord.addEventListener('pointermove', (e) => {
  if (!dragging) return;

  pullDist = Math.max(0, Math.min(46, e.clientY - startY));
  scene.style.setProperty('--pull-y', `${pullDist}px`);
});

function releaseCord() {
  if (!dragging) return;

  dragging = false;
  cord.style.transition = '';
  scene.style.setProperty('--pull-y', '0px');

  if (pullDist > 16) {
    toggleLamp();
  }
}

cord.addEventListener('pointerup', releaseCord);
cord.addEventListener('pointercancel', releaseCord);

// KEYBOARD ACCESSIBILITY

cord.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggleLamp();
  }
});

// LIGHTING MOOD BUTTON

moodBtn.addEventListener('click', () => {
  moodIndex = (moodIndex + 1) % moods.length;

  const mood = moods[moodIndex];

  scene.dataset.temp = mood.id;
  moodLabel.textContent = mood.label;
});

// SIGN IN / CREATE ACCOUNT SWITCH

function updateFormMode() {
  title.textContent = isSignup ? 'Create account' : 'Sign in';
  submitBtn.textContent = isSignup ? 'Create account' : 'Sign in';

  switchText.textContent = isSignup
    ? 'Already have an account?'
    : 'No account yet?';

  switchBtn.textContent = isSignup ? 'Sign in' : 'Create account';

  subtitle.textContent = isSignup
    ? 'Choose your role and create your account.'
    : 'Pull the cord to turn the lamp on or off.';

  nameField.hidden = !isSignup;
  if (!isSignup) {
    fullName.value = '';
  }

  roleField.style.opacity = isSignup ? '1' : '0.85';

  password.autocomplete = isSignup ? 'new-password' : 'current-password';
  password.placeholder = isSignup
    ? 'Create a password'
    : 'At least 6 characters';

  status.textContent = '';
  form.reset();

  document.getElementById('roleMember').checked = true;
}

switchBtn.addEventListener('click', () => {
  isSignup = !isSignup;
  updateFormMode();
});

// FORM SUBMISSION – connected to SkillSync data layer

async function serverLogin(user, password) {
  try {
    const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ id: user.id, role: user.role, email: user.email, password }) });
    const d = await r.json();
    if (r.ok) {
      localStorage.setItem('ss_token', d.token);
      await syncUserProfile(user);
    } else localStorage.removeItem('ss_token');
  } catch (e) { localStorage.removeItem('ss_token'); }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const emailValue = email.value.trim();
  const passwordValue = password.value;
  const nameValue = fullName.value.trim();
  const selectedRole = document.querySelector('input[name="role"]:checked');
  const roleValue = selectedRole ? selectedRole.value : 'member';
  const roleLabel = roleValue === 'leader' ? 'Team Leader' : 'Student';

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  status.textContent = '';

  if (isSignup && !nameValue) {
    status.textContent = 'Please enter your full name.';
    return;
  }

  if (!emailValue || !passwordValue) {
    status.textContent = 'Please fill in all fields.';
    return;
  }

  if (!emailPattern.test(emailValue)) {
    status.textContent = 'Enter a valid email address.';
    return;
  }

  if (passwordValue.length < 6) {
    status.textContent = 'Password must be at least 6 characters.';
    return;
  }

  if (!selectedRole) {
    status.textContent = 'Please select your role.';
    return;
  }

  // Ensure data layer is loaded
  if (typeof ensureSeeded !== 'function') {
    status.textContent = 'System loading… please try again.';
    return;
  }

  ensureSeeded();

  if (isSignup) {
    const result = createUser({
      name: nameValue,
      email: emailValue,
      password: passwordValue,
      role: roleValue,
      college: '',
      department: ''
    });
    if (result.error) {
      status.textContent = result.error;
      return;
    }
    await serverLogin(result.user, passwordValue);
    setSession(result.user);
    status.textContent = `Account created as ${roleLabel}. Redirecting…`;
    setTimeout(() => {
      window.location.href = roleValue === 'leader'
        ? '../leader/dashboard.html'
        : '../member/dashboard.html';
    }, 600);
  } else {
    const user = getUserByEmail(emailValue);
    if (!user || user.password !== passwordValue) {
      status.textContent = 'Invalid email or password.';
      return;
    }
    // Allow role override only if matches stored role, else use stored
    await serverLogin(user, passwordValue);
    setSession(user);
    status.textContent = `Signed in as ${user.role === 'leader' ? 'Team Leader' : 'Student'}. Redirecting…`;
    setTimeout(() => {
      window.location.href = user.role === 'leader'
        ? '../leader/dashboard.html'
        : '../member/dashboard.html';
    }, 600);
  }
});
