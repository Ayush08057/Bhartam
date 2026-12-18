import { useState, useEffect } from 'react';
import SignIn from './components/signIn.jsx';
import SignUp from './components/signup.jsx';
import StaffPortal from './components/StaffPortal.jsx';
import SuperAdminDashboard from './components/SuperAdminDashboard.jsx';
import CompanyPortal from './components/CompanyPortal.jsx';
import StudentChatbot from './components/StudentChatbot.jsx';
import { motion, AnimatePresence } from 'framer-motion';

import { auth, db } from './firebase';
import { watchSupport } from './utils/supportTickets';
import { portalSession, saveSession, restoreSession, endSession, adminProfile } from './utils/portalSession';

function App() {
  const [page, setPage] = useState('loading');
  const [user, setUser] = useState(null);
  const [previewOwner, setPreviewOwner] = useState(null);
  const [support, setSupport] = useState(null);
  const uid = user?.uid;
  const hasSupport = !!uid && (page === 'staff_portal' || page === 'admin_dashboard');
  const tickets = support?.uid === uid && support?.page === page ? support.tickets : null;

  useEffect(() => {
    if (!hasSupport) return;
    return watchSupport(db, uid, page === 'admin_dashboard',
      rows => setSupport({ uid, page, tickets: rows }),
      () => setSupport({ uid, page, tickets: undefined }));
  }, [uid, page, hasSupport]);

  useEffect(() => {
    let active = true;
    restoreSession(auth, db).then(session => {
      if (!active) return;
      if (session) {
        setUser(session.user);
        saveSession(session.user);
      } else {
        sessionStorage.removeItem('eLearningUser');
      }
      setPage(session?.page ?? 'signin');
    });
    return () => { active = false; };
  }, []);

  const handleLoginSuccess = profile => {
    const session = portalSession(profile);
    if (!session) {
      alert('This account cannot open a portal. Contact your administrator.');
      return;
    }
    saveSession(session.user);
    setUser(session.user);
    setPage(session.page);
  };

  const handleLogout = async () => {
    setPreviewOwner(null);
    setUser(null);
    setPage('loading');
    try {
      await endSession(auth);
    } catch {
      alert('Unable to complete sign-out. Close this tab before using another account.');
    } finally {
      setPage('signin');
    }
  };

  const previewCompany = company => {
    const preview = portalSession(company);
    if (page !== 'admin_dashboard' || preview?.page !== 'company_portal') return;
    setPreviewOwner(user.uid);
    setUser(preview.user);
    setPage(preview.page);
  };

  const returnToAdmin = async () => {
    try {
      const admin = await adminProfile(auth, db);
      if (admin.uid !== previewOwner) throw new Error('Session changed');
      setPreviewOwner(null);
      handleLoginSuccess(admin);
    } catch {
      await handleLogout();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans selection:bg-orange-100 selection:text-orange-600">
      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
        >
          {page === 'signin' ? (
            <SignIn onSwitch={setPage} onLoginSuccess={handleLoginSuccess} />
          ) : page === 'signup' ? (
            <SignUp onSwitch={setPage} onLoginSuccess={handleLoginSuccess} />
          ) : page === 'staff_portal' ? (
            <StaffPortal user={user} onLogout={handleLogout} tickets={tickets} />
          ) : page === 'admin_dashboard' ? (
            <SuperAdminDashboard onPreviewCompany={previewCompany} user={user} onLogout={handleLogout} tickets={tickets} />
          ) : page === 'company_portal' ? (
            <CompanyPortal user={user} onLogout={handleLogout} onBack={previewOwner ? returnToAdmin : undefined} />
          ) : null}
        </motion.div>
      </AnimatePresence>
      {hasSupport && (
        <StudentChatbot key={uid} user={user} tickets={Array.isArray(tickets) ? tickets.filter(t => t.studentId === uid) : tickets} />
      )}
    </div>
  );
}

export default App;
