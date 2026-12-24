
import { useState } from "react";
import { db, auth } from "../firebase";
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { emailProfile } from "../utils/portalSession";
import PhoneCode from './PhoneCode';
import { useTrainerPhone } from './useTrainerPhone';

function loginError(code) {
  const messages = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account is disabled. Contact your administrator.',
    'auth/network-request-failed': 'Check your internet connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
    'auth/operation-not-allowed': 'Email and password sign-in is disabled for this Firebase project.',
    'auth/unauthorized-domain': 'This website domain is not authorized for Firebase sign-in.',
    'auth/invalid-api-key': 'The Firebase API key is invalid. Check the website configuration.',
    'auth/app-not-authorized': 'This site is not authorized to use the configured Firebase API key.',
  };
  if (['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found'].includes(code)) {
    return 'Firebase could not verify this email and password. Check the email or select Forgot password? to reset your password.';
  }
  return messages[code] || 'Sign-in is unavailable. Try again or contact your administrator.';
}

export default function SignIn({ onSwitch, onLoginSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const phone = useTrainerPhone(phoneNumber, onLoginSuccess);
  const { showOtp, resetPhone } = phone;
  const [adminBusy, setIsLoading] = useState(false);
  const isLoading = Boolean(adminBusy || phone.busy);

  // Secret Admin Login States
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetNotice, setResetNotice] = useState('');
  const [visible, setVisible] = useState(false);
  const clearFeedback = () => { phone.setError(''); setResetNotice(''); };
  const changeMode = admin => {
    clearFeedback();
    setVisible(false);
    setIsAdminMode(admin);
    resetPhone();
  };


  const requestReset = async event => {
    if (isLoading || !isAdminMode) return;
    const field = event.currentTarget.form.elements.namedItem('email');
    if (!field.reportValidity()) return;
    const address = field.value.trim().toLowerCase();
    if (!window.confirm('Send a password reset link to ' + address + '?')) return;
    clearFeedback();
    setIsLoading('Sending reset link…');
    try {
      await sendPasswordResetEmail(auth, address);
      setPassword('');
      setResetNotice('If this account uses a password, check your inbox and spam folder for the reset link.');
    } catch (error) {
      phone.setError(loginError(error.code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLoading) return;
    if (!isAdminMode) return phone.submitPhone();
    clearFeedback();
    if (navigator.onLine === false) return phone.setError('You are offline. Reconnect and try again.');
    setIsLoading('Signing in…');

    if (!auth || !db) {
      phone.setError('Sign-in is unavailable. Contact your administrator.');
      setIsLoading(false);
      return;
    }

    let signedInUid = null;
    try {
      // Read the displayed values, including browser password-manager autofill.
      const fields = new FormData(e.currentTarget);
      const result = await signInWithEmailAndPassword(auth, fields.get('email').trim().toLowerCase(), fields.get('password'));
      signedInUid = result.user.uid;
      setIsLoading('Checking portal access…');
      const profile = await emailProfile(auth, db);
      if (auth.currentUser?.uid !== result.user.uid || profile.uid !== result.user.uid) {
        signedInUid = null;
        return phone.setError('The signed-in account changed. Please sign in again.');
      }
      onLoginSuccess?.(profile);
    } catch (error) {
      if (signedInUid && auth.currentUser?.uid === signedInUid) await signOut(auth).catch(() => console.warn('Sign-out failed'));
      const message = {
        'portal/missing': 'Login verified. No portal profile is linked to this account. Ask your administrator to restore the profile.',
        'portal/blocked': 'This account is blocked. Contact your administrator.',
        'auth/network-request-failed': 'Check your internet connection and try again.',
        'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
        unavailable: 'The account service is unavailable. Please try again shortly.',
        'permission-denied': 'Your login was verified, but access to the portal was denied. Contact your administrator.'
      }[error.code];
      phone.setError(message || (signedInUid
        ? 'Your login was verified. Ask your administrator to check your role and active account link.'
        : loginError(error.code)));
    } finally {
      setIsLoading(false);
    }

  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-5">
      <div className="w-full max-w-md">

        {/* TOP */}
        <div className="flex flex-col items-center mb-6">
          <button
            type="button"
            onDoubleClick={() => {
              if (isLoading) return;
              changeMode(!isAdminMode);
            }}
            className="w-24 h-24 rounded-full bg-gradient-to-r from-orange-500 to-orange-300 flex items-center justify-center shadow-xl cursor-pointer transition-transform hover:scale-105 select-none"
            title="Double-click to toggle Admin Login"
            aria-label="Toggle Admin Mode"
          >
            <span className="text-4xl select-none">🎓</span>
          </button>

          <h1 className="text-3xl font-bold text-gray-800 mt-5">
            {isAdminMode ? "Admin & Company Login" : showOtp ? "Verify OTP" : "Welcome Back"}
          </h1>

          <p className="text-gray-500 mt-2 text-center text-sm">
            {isAdminMode
              ? "Sign in with your Super Admin or Partner Company credentials"
              : showOtp
                ? `Enter OTP sent to +91 ${phoneNumber}`
                : "Trainers sign in here. Students use the mobile app."}
          </p>
        </div>

        {/* Login Type Switcher Tabs */}
        <div className="flex bg-gray-200/90 p-1 rounded-2xl mb-5 shadow-inner">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => changeMode(false)}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${!isAdminMode
                ? 'bg-white text-orange-600 shadow-md'
                : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            📱 Trainer Login
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => changeMode(true)}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${isAdminMode
                ? 'bg-white text-orange-600 shadow-md'
                : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            🏢 Admin & Company Login
          </button>
        </div>

        {/* CARD */}
        <form
          onSubmit={handleSubmit}
          onChange={clearFeedback}
          aria-busy={!!isLoading}
          className="bg-white rounded-3xl shadow-xl p-6"
        >
          {isAdminMode ? (
            <>
              {/* EMAIL */}
              <label htmlFor="portal-email" className="font-semibold text-gray-700 block mb-2 text-sm">
                Email Address
              </label>
              <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3.5 mb-4 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <input
                  type="email"
                  id="portal-email"
                  readOnly={!!isLoading}
                  name="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="bg-transparent outline-none w-full text-gray-700 text-sm"
                />
              </div>

              {/* PASSWORD */}
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="portal-password" className="font-semibold text-gray-700 text-sm">Password</label>
                <button type="button" disabled={isLoading} onClick={requestReset}
                  className="text-sm font-semibold text-orange-700 hover:underline">Forgot password?</button>
              </div>
              <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3.5 mb-6 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <input
                  type={visible ? 'text' : 'password'}
                  readOnly={!!isLoading}
                  id="portal-password"
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-transparent outline-none w-full text-gray-700 text-sm"
                />
                <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(value => !value)} className="ml-2 text-sm font-semibold text-orange-700">
                  {visible ? 'Hide' : 'Show'}
                </button>
              </div>
            </>
          ) : !showOtp ? (
            <>
              {/* PHONE */}
              <label className="font-semibold text-gray-700 block mb-2">
                Phone Number
              </label>

              <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-4 mb-6">
                <span className="text-xl mr-2">🇮🇳</span>

                <span className="font-semibold mr-4 text-gray-700">
                  +91
                </span>

                <input
                  type="tel"
                  readOnly={isLoading}
                  required
                  maxLength="10"
                  value={phoneNumber}
                  onChange={(e) =>
                    setPhoneNumber(
                      e.target.value.replace(/\D/g, "")
                    )
                  }
                  placeholder="Enter phone number"
                  className="bg-transparent outline-none w-full text-gray-700"
                />
              </div>
            </>
          ) : (
            <>
              <PhoneCode phone={phone} />
            </>
          )}

          <div id={phone.captchaId} />
          {phone.error && <p role="alert" className="mb-4 text-sm font-semibold text-red-600">{phone.error}</p>}
          {resetNotice && <p role="status" className="mb-4 text-sm font-semibold text-gray-700">{resetNotice}</p>}
          {/* BUTTON */}
          <button
            type="submit"
            disabled={isLoading || (!isAdminMode && !!phone.retryLabel)}
            className="w-full bg-gradient-to-r from-orange-500 to-orange-300 text-white py-4 rounded-2xl font-bold text-lg shadow-lg hover:opacity-90 transition"
          >
            {isLoading
              ? <span role="status">{adminBusy || phone.progress}</span>
              : isAdminMode
                ? "Login to Portal"
                : showOtp
                  ? "Verify & Login"
                  : phone.retryLabel || "Send OTP"}
          </button>
        </form>

        {/* SIGNUP & TOGGLE */}
        {isAdminMode ? (
          <div className="text-center mt-6">
            <span className="text-gray-500">
              Not an administrator?
            </span>
            <button
              disabled={isLoading}
              onClick={() => changeMode(false)}
              className="ml-2 text-orange-500 font-bold"
            >
              Sign In with Phone
            </button>
          </div>
        ) : !showOtp && (
          <div className="text-center mt-6">
            <span className="text-gray-500">
              New trainer?
            </span>

            <button
              disabled={isLoading}
              onClick={() => onSwitch && onSwitch("signup")}
              className="ml-2 text-orange-500 font-bold"
            >
              Sign Up as Trainer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

