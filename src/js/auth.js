
import { supabase, sessionHeaders } from './supabase.js';

// Redirect users back to MULens after email verification.
const getRedirectUrl = () =>
  `${window.location.origin}${window.location.pathname}`;

// Register a real user in Supabase Authentication.
export async function registerWithEmail({
  name,
  email,
  password,
  studentId = '',
  dept = '',
  batch = '',
  avatar = ''
}) {
  if (!name?.trim() || !email?.trim() || !password) {
    throw new Error('Name, email and password are required.');
  }

  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo: getRedirectUrl(),
      data: {
        full_name: name.trim(),
        student_id: studentId.trim(),
        department: dept.trim(),
        batch: batch.trim(),
        avatar_url: avatar.trim()
      }
    }
  });

  if (error) throw error;

  return {
    user: data.user,
    needsEmailConfirmation: !data.session
  };
}

// Log in using Supabase email/password authentication.
export async function loginWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password
  });

  if (error) throw error;

  return data.user;
}

// Log out from the Supabase session.
export async function logoutFromSupabase() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

// Get the currently authenticated user.
export async function getAuthenticatedUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  return data.user;
}

// Resend the signup confirmation email.
export async function resendConfirmationEmail(email) {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: getRedirectUrl()
    }
  });

  if (error) throw error;
}

// Watch login, logout and session changes.
export function watchAuthChanges(callback) {
  const { data } = supabase.auth.onAuthStateChange(
    (event, session) => {
      callback(event, session);
    }
  );

  return () => data.subscription.unsubscribe();
}

// Read-only diagnostic: no token or personal data is returned to the caller.
export async function checkServerAuthorization() {
  const response = await fetch('/api/auth-status', {
    headers: await sessionHeaders(false, true), cache: 'no-store'
  });
  return { status: response.status, ...(await response.json()) };
}

// Read-only diagnostic requests: unknown actions cannot modify records.
export async function testAdminAuthorization() {
  const headers = { 'Content-Type': 'application/json', ...(await sessionHeaders(false, true)) };
  const results = {};
  for (const endpoint of ['admin-action', 'set-potw', 'manage-events', 'manage-voices']) {
    const response = await fetch(`/api/${endpoint}`, {
      method: 'POST', headers, body: JSON.stringify({ action: '__authorization_probe__' })
    });
    results[endpoint] = response.status;
  }
  return results;
}

// ==========================================
// MULens Admin MFA - TOTP Authentication
// ==========================================

// Get the user's registered TOTP factors.
export async function getTotpFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();

  if (error) throw error;

  return {
    verified: (data?.totp || []).filter(
      factor => factor.status === 'verified'
    ),
    unverified: (data?.totp || []).filter(
      factor => factor.status === 'unverified'
    )
  };
}

// Start a new Admin Authenticator enrollment.
export async function enrollAdminTotp() {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `MULens Admin ${Date.now()}`
  });

  if (error) throw error;

  if (!data?.id || !data?.totp?.qr_code) {
    throw new Error('MFA QR Code could not be generated.');
  }

  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri
  };
}

// Verify the six-digit Authenticator code.
export async function verifyAdminTotp(factorId, code) {
  const cleanCode = String(code || '').replace(/\s/g, '');

  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('Enter a valid 6-digit authenticator code.');
  }

  if (!factorId) {
    throw new Error('MFA factor ID is missing.');
  }

  const { data: challengeData, error: challengeError } =
    await supabase.auth.mfa.challenge({ factorId });

  if (challengeError) throw challengeError;

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code: cleanCode
  });

  if (verifyError) throw verifyError;

  const { data: aalData, error: aalError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (aalError) throw aalError;

  return {
    currentLevel: aalData.currentLevel,
    nextLevel: aalData.nextLevel
  };
}
