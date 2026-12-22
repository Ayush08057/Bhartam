import './environment.js';
import process from 'node:process';
import { checkStorage, storageConfig } from './bunnyStorage.js';
import { otpCredential, trainerOtpConfig } from './trainerOtp.js';

// Local operator check only. Never send an SMS, create a user or upload a file.
const env = process.env;
const storage = await checkStorage(storageConfig(env));
if (storage.ok) {
  console.log('Bunny Storage accepted the read check. Uploads were not tested.');
} else {
  console.error('Storage check failed (' + storage.status + '). ' + storage.error);
  process.exitCode = 1;
}

if (env.VITE_TRAINER_OTP_PROVIDER === 'mobicomm') {
  const { error, projectId } = trainerOtpConfig(env);
  if (error) {
    console.error('MobiComm configuration incomplete. ' + error);
    process.exitCode = 1;
  } else {
    console.log('MobiComm settings present. SMS delivery was not tested.');
  }
  try {
    await otpCredential(env, projectId).getAccessToken();
    console.log('Firebase Admin credentials available. Token signing was not tested.');
  } catch {
    console.error('Firebase Admin credentials unavailable. Check GOOGLE_APPLICATION_CREDENTIALS or the service identity.');
    process.exitCode = 1;
  }
} else {
  console.log('Firebase phone sign-in selected. No SMS sent.');
}
