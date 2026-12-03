// Replace with your Supabase Project URL and Anon Public Key
const SUPABASE_URL = 'https://xiyzydntrlfoziwdiuoj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_HlcSvaszxbhqtj4d522mRg_Dw_XavLP';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 1. KEC Official Email Domain Lock
function isValidKECEmail(email) {
  return email.toLowerCase().endsWith('@kongu.edu') || email.toLowerCase().endsWith('@kongu.ac.in');
}

// 2. Strong Password Policy (Min 8 chars, Upper, Lower, Number, Special)
function isStrongPassword(password) {
  const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;
  return strongRegex.test(password);
}

// 3. XSS Protection (HTML Escape)
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

// 4. Client Crypto Fallback ID (Database Trigger overrides with SHA-256 ID)
function generateClientCryptoFallback(role) {
  const prefixMap = { student: 'STU', senior: 'SEN', faculty: 'FAC' };
  const prefix = prefixMap[role] || 'USR';
  const year = new Date().getFullYear();
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  const hex = array[0].toString(16).toUpperCase().padStart(8, '0');
  return `KEC-${prefix}-${year}-${hex}-00`;
}