
import { useState } from "react";
import { db, auth } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { adminProfile } from "../utils/portalSession";
import PhoneCode from './PhoneCode';
import { useTrainerPhone } from './useTrainerPhone';

export default function SignIn({ onSwitch, onLoginSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const phone = useTrainerPhone(phoneNumber, onLoginSuccess);
  const { showOtp, resetPhone } = phone;
  const [adminBusy, setIsLoading] = useState(false);
  const isLoading = adminBusy || phone.busy;

  // Secret Admin Login States
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");


  // SUBMIT
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLoading) return;
    if (!isAdminMode) return phone.submitPhone();
    setIsLoading(true);

    if (!auth || !db) {
      alert("Firebase is not initialized. Please ensure that all Firebase keys (VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, etc.) are correctly set in your Vercel Environment Variables.");
      setIsLoading(false);
      return;
    }

    if (isAdminMode) {
      try {
        const inputEmail = (email || "").trim().toLowerCase();
        const inputPassword = (password || "").trim();

        // ── 0. Check Company / Recruiter Credentials first! ──
        let storedCompanies = [];
        try {
          const raw = localStorage.getItem('bharatam_recruiter_companies');
          if (raw) storedCompanies = JSON.parse(raw);
        } catch (e) {
          console.warn("Could not read stored companies", e);
        }

        const defaultCompanies = [
          {
            id: 'comp-1',
            name: 'HDFC Bank',
            industry: 'Banking',
            email: 'recruiter@hdfcbank.com',
            password: 'Hdfc@2026',
            location: 'Mumbai, Maharashtra',
            contactPerson: 'Suresh Patil (Head of Talent Acquisition)',
            phone: '9876543210',
            targetCourse: 'banking course'
          },
          {
            id: 'comp-2',
            name: 'Bajaj Finance Ltd',
            industry: 'Finance',
            email: 'hiring@bajajfinance.in',
            password: 'Bajaj@2026',
            location: 'Pune, Maharashtra',
            contactPerson: 'Neha Sharma (Senior Recruiter)',
            phone: '9822012345',
            targetCourse: 'banking course'
          },
          {
            id: 'comp-3',
            name: 'Tata Consultancy Services (TCS)',
            industry: 'IT',
            email: 'campus@tcs.com',
            password: 'Tcs@2026',
            location: 'Pune / Mumbai',
            contactPerson: 'Rajesh Mehta (Campus Hiring Lead)',
            phone: '9811122233',
            targetCourse: 'IT & Software Development'
          }
        ];

        const allCompanies = [...storedCompanies];
        defaultCompanies.forEach(def => {
          if (!allCompanies.some(c => (c.email || '').toLowerCase() === def.email.toLowerCase())) {
            allCompanies.push(def);
          }
        });

        let matchedCompany = allCompanies.find(c =>
          (c.email || '').trim().toLowerCase() === inputEmail &&
          (c.password || '').trim() === inputPassword
        );

        // If not found in localStorage, also check Firestore bharatam_partner_companies collection!
        if (!matchedCompany) {
          try {
            const firestoreCompaniesSnap = await getDocs(collection(db, "bharatam_partner_companies"));
            if (!firestoreCompaniesSnap.empty) {
              const cloudCompanies = firestoreCompaniesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
              matchedCompany = cloudCompanies.find(c =>
                (c.email || '').trim().toLowerCase() === inputEmail &&
                (c.password || '').trim() === inputPassword
              );
            }
          } catch (cloudErr) {
            console.warn("Could not check Firestore partner companies:", cloudErr);
          }
        }

        if (matchedCompany) {
          const companyUser = {
            uid: matchedCompany.id || `comp-${Date.now()}`,
            fullName: matchedCompany.contactPerson || matchedCompany.name,
            name: matchedCompany.name,
            role: 'company',
            email: matchedCompany.email,
            industry: matchedCompany.industry,
            companyData: matchedCompany
          };
          await signOut(auth);
          onLoginSuccess?.(companyUser);
          return;
        }

        await signInWithEmailAndPassword(auth, inputEmail, password);
        const admin = await adminProfile(auth, db);
        onLoginSuccess?.(admin);
      } catch {
        await signOut(auth).catch(() => console.warn('Sign-out failed'));
        alert("Unable to sign in. Check your credentials and assigned portal access.");
      } finally {
        setIsLoading(false);
      }
      return;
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
              setIsAdminMode(prev => !prev);
              resetPhone();
            }}
            className="w-24 h-24 rounded-full bg-gradient-to-r from-orange-500 to-orange-300 flex items-center justify-center shadow-xl cursor-pointer transition-transform hover:scale-105 select-none"
            title="Double-click to toggle Admin Login"
            aria-label="Toggle Admin Mode"
          >
            <span className="text-4xl select-none">🎓</span>
          </button>

          <h1 className="text-3xl font-bold text-gray-800 mt-5">
            {isAdminMode ? "Admin & Recruiter Login" : showOtp ? "Verify OTP" : "Welcome Back"}
          </h1>

          <p className="text-gray-500 mt-2 text-center text-sm">
            {isAdminMode
              ? "Sign in with your Super Admin or Partner Company credentials"
              : showOtp
                ? `Enter OTP sent to +91 ${phoneNumber}`
                : "Sign in with your phone number"}
          </p>
        </div>

        {/* Login Type Switcher Tabs */}
        <div className="flex bg-gray-200/90 p-1 rounded-2xl mb-5 shadow-inner">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => { setIsAdminMode(false); resetPhone(); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${!isAdminMode
                ? 'bg-white text-orange-600 shadow-md'
                : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            📱 Trainer / Learner
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => { setIsAdminMode(true); resetPhone(); }}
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
          className="bg-white rounded-3xl shadow-xl p-6"
        >
          {isAdminMode ? (
            <>
              {/* EMAIL */}
              <label className="font-semibold text-gray-700 block mb-2 text-sm">
                Email Address
              </label>
              <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3.5 mb-4 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. recruiter@hdfcbank.com or bhartam123@gmail.com"
                  className="bg-transparent outline-none w-full text-gray-700 text-sm"
                />
              </div>

              {/* PASSWORD */}
              <label className="font-semibold text-gray-700 block mb-2 text-sm">
                Password
              </label>
              <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3.5 mb-6 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-transparent outline-none w-full text-gray-700 text-sm"
                />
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
          {/* BUTTON */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-orange-500 to-orange-300 text-white py-4 rounded-2xl font-bold text-lg shadow-lg hover:opacity-90 transition"
          >
            {isLoading
              ? "Please Wait..."
              : isAdminMode
                ? "Login to Portal"
                : showOtp
                  ? "Verify & Login"
                  : "Send OTP"}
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
              onClick={() => setIsAdminMode(false)}
              className="ml-2 text-orange-500 font-bold"
            >
              Sign In with Phone
            </button>
          </div>
        ) : !showOtp && (
          <div className="text-center mt-6">
            <span className="text-gray-500">
              Don't have an account?
            </span>

            <button
              disabled={isLoading}
              onClick={() => onSwitch && onSwitch("signup")}
              className="ml-2 text-orange-500 font-bold"
            >
              Sign Up
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

