import './styles.css';
import { supabase } from './supabaseClient.js';

let mode = 'signup';      // 'signup' | 'login'
let role = 'contractor';  // 'contractor' | 'driver'

const el = (id) => document.getElementById(id);
const msg = el('msg');

function showError(text) {
  msg.textContent = text;
  msg.className = 'form-msg err';
  msg.hidden = false;
}
function clearMsg() { msg.hidden = true; }

// ---- tab switching ----
function setMode(next) {
  mode = next;
  el('tab-signup').classList.toggle('active', mode === 'signup');
  el('tab-login').classList.toggle('active', mode === 'login');
  const signup = mode === 'signup';
  document.querySelectorAll('.signup-only').forEach((n) => (n.hidden = !signup));
  if (signup) applyRoleFields();     // re-apply driver/contractor visibility
  el('role-block').hidden = !signup;
  el('submit').textContent = signup ? 'Create account' : 'Log in';
  el('intro-title').textContent = signup ? 'Join the corridor' : 'Welcome back';
  el('intro-sub').textContent = signup
    ? 'Set up your account as a contractor or a driver.'
    : 'Log in to your BackHaul account.';
  clearMsg();
}
el('tab-signup').addEventListener('click', () => setMode('signup'));
el('tab-login').addEventListener('click', () => setMode('login'));

// ---- role picker ----
function applyRoleFields() {
  const driver = role === 'driver';
  document.querySelectorAll('.driver-only').forEach((n) => (n.hidden = !driver));
  el('company-field').hidden = driver;   // drivers don't need a company
}
function setRole(next) {
  role = next;
  el('seg-contractor').classList.toggle('active', role === 'contractor');
  el('seg-driver').classList.toggle('active', role === 'driver');
  applyRoleFields();
}
el('seg-contractor').addEventListener('click', () => setRole('contractor'));
el('seg-driver').addEventListener('click', () => setRole('driver'));

// ---- submit ----
el('submit').addEventListener('click', mode === 'signup' ? createAccount : logIn);
// (re-bind on every mode switch)
function rebind() { el('submit').onclick = mode === 'signup' ? createAccount : logIn; }
const origSetMode = setMode;

async function createAccount() {
  clearMsg();
  const email = el('email').value.trim();
  const password = el('password').value;
  const name = el('name').value.trim();

  if (!name) return showError('Add your name.');
  if (!email) return showError('Add an email.');
  if (password.length < 6) return showError('Password must be at least 6 characters.');

  const metadata = {
    role,
    name,
    phone: el('phone').value.trim(),
    company: role === 'contractor' ? el('company').value.trim() : null,
    vehicle_type: role === 'driver' ? el('vehicle').value : null,
    plate: role === 'driver' ? el('plate').value.trim() : null,
  };

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: metadata },
  });

  if (error) return showError(error.message);

  if (data.session) {
    // email confirmation is off -> signed in immediately
    showDone(metadata);
  } else {
    // confirmation on -> account made, needs email verify
    showError('Account created. Check your email to confirm, then log in. (For the demo, turn off email confirmation in Supabase.)');
  }
}

async function logIn() {
  clearMsg();
  const email = el('email').value.trim();
  const password = el('password').value;
  if (!email || !password) return showError('Enter your email and password.');

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return showError(error.message);
  showDone(data.user.user_metadata || {});
}

// ---- success ----
function showDone(meta) {
  const isDriver = meta.role === 'driver';
  el('done-tag').textContent = 'Account // ' + (meta.role || 'member');
  el('done-title').textContent = 'Welcome, ' + (meta.name || 'to BackHaul');
  el('done-body').textContent = isDriver
    ? 'You\u2019re set up as a driver' + (meta.plate ? ' (' + meta.plate + ')' : '') +
      '. You\u2019ll get a match when a load sits on your route home.'
    : 'You\u2019re set up as a contractor' + (meta.company ? ' for ' + meta.company : '') +
      '. Log your return legs and earn on the empty run.';
  el('auth-card').hidden = true;
  el('done-card').hidden = false;
}

el('signout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  el('done-card').hidden = true;
  el('auth-card').hidden = false;
  setMode('login');
});

// ---- init: if already logged in, jump to success ----
(async () => {
  const { data } = await supabase.auth.getUser();
  if (data?.user) showDone(data.user.user_metadata || {});
})();

// patch setMode to also rebind the submit handler
setMode('signup');
rebind();
el('tab-signup').addEventListener('click', rebind);
el('tab-login').addEventListener('click', rebind);