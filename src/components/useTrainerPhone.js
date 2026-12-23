import { useEffect, useId, useRef, useState } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { auth, db } from '../firebase';
import { finishTrainerLogin, indianPhone, phoneError } from '../utils/trainerAuth';
import { requestTrainerOtp } from '../utils/trainerOtp';

export function useTrainerPhone(phone, onSuccess, registrationName) {
  const captchaId = useId();
  const verifier = useRef(null);
  const pending = useRef(false);
  const resendAt = useRef(0);
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState('');
  const [secondsLeft, setTimer] = useState(0);
  const [waitingNumber, setWaitingNumber] = useState('');
  const timer = waitingNumber === phone ? secondsLeft : 0;
  const counting = secondsLeft > 0;
  const retryLabel = !challenge && timer ? 'Retry in ' + Math.floor(timer / 60) + ':' + String(timer % 60).padStart(2, '0') : '';
  const [busy, setBusy] = useState(false);

  useEffect(() => () => verifier.current?.clear(), []);
  useEffect(() => {
    if (!counting) return;
    // A backgrounded phone browser can pause timers while the user checks SMS.
    const sync = () => setTimer(Math.max(0, Math.ceil((resendAt.current - Date.now()) / 1000)));
    const interval = setInterval(sync, 1000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [counting]);

  function startTimer(seconds) {
    setWaitingNumber(phone);
    resendAt.current = Date.now() + seconds * 1000;
    setTimer(seconds);
  }

  function resetPhone() {
    if (pending.current) return;
    if (challenge?.serverOtp) setWaitingNumber('');
    setOtp('');
    setChallenge(null);
  }

  async function requestCode(number, resend) {
    if (import.meta.env.VITE_TRAINER_OTP_PROVIDER === 'mobicomm' ||
        (registrationName === undefined && await usesPilotSms(number))) {
      return requestTrainerOtp(auth, number, registrationName === undefined ? 'login' : 'signup', resend);
    }
    const widget = new RecaptchaVerifier(auth, captchaId, { size: 'invisible' });
    verifier.current = widget;
    try {
      return await signInWithPhoneNumber(auth, number, widget);
    } finally {
      widget.clear();
      verifier.current = null;
    }
  }

  async function submitPhone(resend = false) {
    if (pending.current || retryLabel || (resend && (!challenge || timer > 0))) return;
    if (registrationName !== undefined && !registrationName.trim()) {
      alert('Please enter your full name.');
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      if (!challenge || resend) {
        const number = indianPhone(phone);
        const confirmation = await requestCode(number, resend);
        setChallenge(confirmation);
        setOtp('');
        startTimer(confirmation.resendSeconds ?? 60);
      } else {
        const user = await finishTrainerLogin(auth, db, challenge, otp, registrationName);
        onSuccess(user);
      }
    } catch (error) {
      if (challenge && !resend && error.code !== 'auth/invalid-verification-code') {
        setChallenge(null);
      }
      setOtp('');
      if (error.retryAfter) startTimer(error.retryAfter);
      if (error.retryAfter && error.code === 'auth/too-many-requests') return;
      alert(phoneError(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { captchaId, busy, otp, setOtp, timer, retryLabel, resumed: challenge?.resumed, showOtp: !!challenge, resetPhone, submitPhone };
}

// Routing only. The server independently checks the number and Firebase identity.
async function usesPilotSms(number) {
  const target = import.meta.env.VITE_TRAINER_SMS_DIGEST;
  if (!target || !globalThis.crypto?.subtle) return false;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(number));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('') === target;
}
