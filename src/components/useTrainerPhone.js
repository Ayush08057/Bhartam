import { useEffect, useId, useRef, useState } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { auth, db } from '../firebase';
import { finishTrainerLogin, indianPhone, phoneError } from '../utils/trainerAuth';

export function useTrainerPhone(phone, onSuccess, registrationName) {
  const captchaId = useId();
  const verifier = useRef(null);
  const pending = useRef(false);
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => verifier.current?.clear(), []);
  useEffect(() => {
    if (timer <= 0) return;
    const timeout = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(timeout);
  }, [timer]);

  function resetPhone() {
    if (pending.current) return;
    setOtp('');
    setChallenge(null);
    setTimer(0);
  }

  async function submitPhone(resend = false) {
    if (pending.current || (resend && (!challenge || timer > 0))) return;
    if (registrationName !== undefined && !registrationName.trim()) {
      alert('Please enter your full name.');
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      if (!challenge || resend) {
        const number = indianPhone(phone);
        const widget = new RecaptchaVerifier(auth, captchaId, { size: 'invisible' });
        verifier.current = widget;
        try {
          const confirmation = await signInWithPhoneNumber(auth, number, widget);
          setChallenge(confirmation);
          setOtp('');
          setTimer(60);
        } finally {
          widget.clear();
          verifier.current = null;
        }
      } else {
        const user = await finishTrainerLogin(auth, db, challenge, otp, registrationName);
        onSuccess(user);
      }
    } catch (error) {
      if (challenge && !resend && error.code !== 'auth/invalid-verification-code') {
        setChallenge(null);
        setTimer(0);
      }
      setOtp('');
      alert(phoneError(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { captchaId, busy, otp, setOtp, timer, showOtp: !!challenge, resetPhone, submitPhone };
}
