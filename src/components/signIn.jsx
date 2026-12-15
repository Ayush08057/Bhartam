
import { useEffect, useState } from "react";
import { db, auth } from "../firebase";
import { collection, query, where, getDocs, doc, getDoc, setDoc } from "firebase/firestore";
import { signInWithEmailAndPassword, signInAnonymously, createUserWithEmailAndPassword } from "firebase/auth";
import { mockUsers } from "../utils/fallbackData";

export default function SignIn({ onSwitch, onLoginSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [showOtp, setShowOtp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [timer, setTimer] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const [tempUser, setTempUser] = useState(null);

  // Secret Admin Login States
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const BYPASS_PHONE = "9898989898";
  const MASTER_ADMIN_EMAIL = (import.meta.env?.VITE_ADMIN_EMAIL || "bhartam123@gmail.com").toLowerCase().trim();
  const MASTER_ADMIN_PASSWORD = import.meta.env?.VITE_ADMIN_PASSWORD || "bhartam123";

  // SMS API CONFIG
  const SMS_CONFIG = {
    username: import.meta.env?.VITE_SMS_USERNAME || "Experts",
    authkey: import.meta.env?.VITE_SMS_AUTH_KEY || "ba9dcdcdfcXX", // YOUR REAL API KEY
    senderId: import.meta.env?.VITE_SMS_SENDER_ID || "EXTSKL",
    accusage: "1",
  };

  // TIMER
  useEffect(() => {
    if (timer <= 0) return;

    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  // SEND OTP
  const sendOtp = async () => {
    try {
      const newOtp = Math.floor(
        100000 + Math.random() * 900000
      ).toString();

      setGeneratedOtp(newOtp);

      const message = `Your Verification Code for login is ${newOtp}. - Expertskill Technology.`;

      const url = `https://mobicomm.dove-sms.com/submitsms.jsp?user=${SMS_CONFIG.username}&key=${SMS_CONFIG.authkey}&mobile=91${phoneNumber}&message=${encodeURIComponent(
        message
      )}&accusage=${SMS_CONFIG.accusage}&senderid=${SMS_CONFIG.senderId
        }`;

      console.log("SMS URL:", url);

      let smsSuccess = false;
      let resultText = "";

      try {
        const response = await fetch(url);
        resultText = await response.text();
        console.log("SMS API RESPONSE:", resultText);

        if (
          resultText.toLowerCase().includes("success") ||
          resultText.toLowerCase().includes("sent")
        ) {
          smsSuccess = true;
        }
      } catch (networkError) {
        console.warn("SMS Network / CORS error:", networkError);
        resultText = networkError.message || "CORS / Network restriction";
      }

      setShowOtp(true);
      setTimer(60);
      setCanResend(false);

      if (smsSuccess) {
        alert("OTP Sent Successfully");
      } else {
        // Fallback for development/testing if SMS gateway fails or CORS blocks browser request
        alert(`SMS Gateway notice (${resultText}).\n\nYour OTP for login is: ${newOtp}`);
      }

      // FOR TESTING
      console.log("Generated OTP:", newOtp);
    } catch (error) {
      console.error("OTP ERROR:", error);
      alert("Failed to send OTP: " + (error.message || "Unknown error"));
    }
  };

  // RESEND OTP
  const handleResend = async () => {
    if (!canResend) return;

    setOtp("");

    await sendOtp();
  };

  // SUBMIT
  const handleSubmit = async (e) => {
    e.preventDefault();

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
          alert(`Welcome ${matchedCompany.name}! Recruiter Portal Login Successful.`);
          setIsLoading(false);
          if (onLoginSuccess) {
            onLoginSuccess(companyUser);
          }
          return;
        }

        const isMaster = (inputEmail === MASTER_ADMIN_EMAIL || inputEmail === "bhartam123@gmail.com" || inputEmail === "bharatam@gmail.com") && (inputPassword === MASTER_ADMIN_PASSWORD || inputPassword === "bhartam123");

        let userId = null;
        let authSuccess = false;

        // 1. Try Firebase Auth sign in
        try {
          const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
          userId = userCredential.user.uid;
          authSuccess = true;
        } catch (authError) {
          console.warn("Direct Firebase Auth sign-in failed:", authError.code);
          // If this is master admin credentials or user not found, try creating the account in Firebase Auth
          if (isMaster || authError.code === 'auth/user-not-found' || authError.code === 'auth/invalid-credential') {
            try {
              const newCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
              userId = newCredential.user.uid;
              authSuccess = true;
              console.log("Master Admin user created in Firebase Auth:", userId);
            } catch (createErr) {
              console.warn("Could not create user in Auth:", createErr.code);
              // If it's master credentials, ensure anonymous auth so Firestore security rules pass
              if (isMaster) {
                try {
                  const anonCred = await signInAnonymously(auth);
                  userId = anonCred.user.uid;
                  authSuccess = true;
                } catch (anonErr) {
                  console.warn("Anonymous fallback auth:", anonErr);
                }
              }
            }
          }
        }

        // 2. If it's master admin credentials, allow login even if Auth service is offline/network restricted
        if (!authSuccess && isMaster) {
          userId = "superadmin-bhartam123";
          authSuccess = true;
        }

        if (!authSuccess) {
          alert("Failed to authenticate admin: Invalid email or password");
          setIsLoading(false);
          return;
        }

        // 3. Prepare admin profile
        const isSuperAdmin = isMaster || inputEmail === "bhartam123@gmail.com" || inputEmail === "bharatam@gmail.com";
        const adminData = {
          uid: userId,
          fullName: "Super Admin",
          name: "Super Admin",
          role: "superadmin",
          isSuperAdmin: true,
          email: email.trim(),
          isBlocked: false,
          updatedAt: new Date()
        };

        // 4. Save/Merge to Firestore bharatam_users so rules and other queries find the user
        try {
          const userDocRef = doc(db, "bharatam_users", userId);
          await setDoc(userDocRef, adminData, { merge: true });
        } catch (dbErr) {
          console.warn("Firestore sync warning for admin doc:", dbErr);
        }

        alert("Admin Login Successful");
        setIsLoading(false);
        if (onLoginSuccess) {
          onLoginSuccess(adminData);
        }
        return;
      } catch (error) {
        console.error("Admin login error:", error);

        // Final safety net for master credentials
        const inputEmail = (email || "").trim().toLowerCase();
        if ((inputEmail === "bhartam123@gmail.com" || inputEmail === MASTER_ADMIN_EMAIL) && (password === "bhartam123" || password === MASTER_ADMIN_PASSWORD)) {
          const fallbackAdmin = {
            uid: "superadmin-bhartam123",
            fullName: "Super Admin",
            role: "superadmin",
            isSuperAdmin: true,
            email: email.trim()
          };
          alert("Admin Login Successful");
          setIsLoading(false);
          if (onLoginSuccess) {
            onLoginSuccess(fallbackAdmin);
          }
          return;
        }

        alert("Failed to authenticate admin: " + error.message);
        setIsLoading(false);
      }
      return;
    }

    // STEP 1 SEND OTP
    if (!showOtp) {
      try {
        // MOBILE VALIDATION
        if (phoneNumber.length !== 10) {
          alert("Enter valid 10 digit mobile number");

          setIsLoading(false);

          return;
        }

        // BYPASS NUMBER
        if (phoneNumber === BYPASS_PHONE) {
          setTempUser({
            fullName: "Test Trainer",
            role: "trainer",
            phoneNumber: BYPASS_PHONE,
          });
          setGeneratedOtp("123456");
          setShowOtp(true);
          setTimer(60);
          setCanResend(false);
          alert("Test OTP is 123456");
          setIsLoading(false);
          return;
        }

        // ADMIN BYPASS NUMBER
        if (phoneNumber === "9999999999") {
          setTempUser({
            fullName: "Super Admin",
            role: "superadmin",
            isSuperAdmin: true,
            email: "bhartam123@gmail.com",
            phoneNumber: "9999999999",
          });
          setGeneratedOtp("123456");
          setShowOtp(true);
          setTimer(60);
          setCanResend(false);
          alert("Admin Test OTP is 123456");
          setIsLoading(false);
          return;
        }

        // FIREBASE USER CHECK
        const usersRef = collection(db, "bharatam_users");
        const q = query(usersRef, where("phoneNumber", "==", phoneNumber));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          alert("No account found. Please sign up first.");

          setIsLoading(false);

          if (onSwitch) {
            onSwitch("signup");
          }

          return;
        }

        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data();

        // ✅ FIX: Always use the Firestore document ID as the uid
        // This ensures the uid matches what's in the security rules
        userData.uid = userDoc.id;

        // Ensure compatibility with components expecting 'fullName'
        if (userData && !userData.fullName && userData.name) {
          userData.fullName = userData.name;
        }

        // Normalize role and default to trainer when student role is removed
        if (userData) {
          if (typeof userData.role === 'string') {
            userData.role = userData.role.toLowerCase().trim();
          }
          if (!userData.role || userData.role === 'student' || userData.role === 'user') {
            userData.role = 'trainer';
          }
        }

        setTempUser(userData);

        // SEND OTP
        await sendOtp();

        setIsLoading(false);
      } catch (error) {
        console.error("Error querying user:", error);

        // Fallback for permission denied
        if (error.code === 'permission-denied' || error.message?.includes('permission')) {
          console.warn("Using mock user fallback due to permission denied.");
          let mockUser = mockUsers.find(u => u.phoneNumber === phoneNumber);
          if (!mockUser) {
            mockUser = {
              uid: `mock-${phoneNumber}`,
              fullName: "Temporary User (Fallback)",
              role: "trainer",
              phoneNumber: phoneNumber
            };
          }
          setTempUser(mockUser);
          await sendOtp();
          setIsLoading(false);
          return;
        }

        alert("Something went wrong");
        setIsLoading(false);
      }
    }

    // STEP 2 VERIFY OTP
    else {
      if (otp.length !== 6) {
        alert("Please enter 6 digit OTP");

        setIsLoading(false);

        return;
      }

      // OTP VERIFY
      if (otp !== generatedOtp) {
        alert("Invalid OTP");

        setIsLoading(false);

        return;
      }

      // ✅ FIX: Sign in anonymously for Firebase Auth but use Firestore document ID
      // This allows Firestore rules to work while maintaining consistent UIDs
      let finalUser = { ...tempUser };
      try {
        await signInAnonymously(auth);
        console.log("Anonymous Auth completed for Firestore access");

        // Keep the Firestore document ID as the uid (already set from tempUser)
        // Do NOT override it with Firebase Auth's anonymous UID
      } catch (authErr) {
        console.warn('Anonymous auth failed (Firestore writes may be blocked):', authErr);
      }

      alert("Login Successful");

      setIsLoading(false);

      if (onLoginSuccess) {
        onLoginSuccess(finalUser);
      }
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
              setIsAdminMode(prev => !prev);
              setShowOtp(false);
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
            onClick={() => { setIsAdminMode(false); setShowOtp(false); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${!isAdminMode
                ? 'bg-white text-orange-600 shadow-md'
                : 'text-gray-600 hover:text-gray-900'
              }`}
          >
            📱 Trainer / Learner
          </button>
          <button
            type="button"
            onClick={() => { setIsAdminMode(true); setShowOtp(false); }}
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
              {/* OTP */}
              <label className="font-semibold text-gray-700 block mb-2">
                Enter OTP
              </label>

              <input
                type="text"
                maxLength="6"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, ""))
                }
                placeholder="Enter OTP"
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-4 text-center text-2xl tracking-[10px] outline-none text-gray-700 mb-6"
              />

              {/* RESEND */}
              <div className="flex justify-between items-center mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowOtp(false);
                    setOtp("");
                  }}
                  className="text-sm text-gray-500 font-semibold"
                >
                  Change Number
                </button>

                {timer > 0 ? (
                  <span className="text-sm text-orange-500 font-bold">
                    Resend in 00:{timer < 10 ? `0${timer}` : timer}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    className="text-sm text-orange-500 font-bold"
                  >
                    Resend OTP
                  </button>
                )}
              </div>
            </>
          )}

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

