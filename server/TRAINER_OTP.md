# Trainer phone login with MobiComm

The existing trainer login and registration forms use the same phone hook. With MobiComm selected, the Express server delivers and checks the code. Firebase Authentication still owns the UID and session. Email sign-in uses its existing flow.

## Local setup

On a development machine with no explicit `GOOGLE_APPLICATION_CREDENTIALS`, the OTP service also accepts a private service account file at `%USERPROFILE%\.firebase-private\service-account.json` (Windows). Use the matching Firebase project and keep this file accessible only to the server user. Restart the backend after adding or replacing it. Production uses application default credentials. The local file applies only to OTP.

1. Revoke the MobiComm key that previously appeared in browser code and issue a new key. Confirm the sender, approved message template, SMS balance, and support for HTTPS form POST to `https://mobicomm.dove-sms.com/submitsms.jsp`. The request uses the Android sender, template, +91 phone prefix and `accusage=1`. HTTPS form encoding preserves the plus sign. The website never uses the Android bypass number or writes OTPs to a log. Confirm the positive response format before rollout. A gateway acknowledgement alone does not guarantee delivery.
2. Put the following variables in the ignored **server/.env** file or the backend secret manager. Use the real account values locally. Keep the API key out of Git, Vite variables, screenshots and chat.

   ```dotenv
   MOBICOMM_USERNAME=
   MOBICOMM_SENDER_ID=
   MOBICOMM_AUTH_KEY=
   MOBICOMM_WEB_ORIGIN=
   ```

3. Give only the backend [Firebase Admin credentials](https://firebase.google.com/docs/admin/setup) for the same project as the client. Prefer an attached service account in production. For local development, set `GOOGLE_APPLICATION_CREDENTIALS` to the absolute path of a protected service account credential **outside the web project**. The identity needs Firebase Authentication user lookup and creation, profile reads, and [custom token signing](https://firebase.google.com/docs/auth/admin/create-custom-tokens). The server reads the project ID from `FIREBASE_PROJECT_ID` or the existing `VITE_FIREBASE_PROJECT_ID`. If both are supplied they must match.
4. Select `VITE_TRAINER_OTP_PROVIDER=mobicomm` in the root **.env** and run `npm run dev` from the project root after restarting any existing dev instance. Vite proxies `/api/trainer-otp` to the existing backend on port 4000. A blank web origin permits only local development on localhost or 127.0.0.1 with a port. Setting the provider to `firebase` and restarting restores the previous Firebase SMS client. Remove the MobiComm key from the running server to disable its send route.
5. Run `npm run check:services` from the project root. It checks Bunny read access, MobiComm settings and Firebase Admin credentials separately. It sends no messages. A successful credential check does not verify token signing or SMS delivery. Restart the API after changing its environment.
6. With an authorized test number, verify that an SMS reaches the phone. Check login, a wrong code, resend after 120 seconds, and logout. For an existing trainer verify that the same UID still owns their courses. If an old profile is linked only by a phone field, have the project owner verify account ownership and link the correct Firebase identity before retrying. Do not create a second profile to bypass the check.

## Before production

- The current live Firestore rules allow public writes. Review, test and deploy appropriate access rules before relying on profile roles or block flags. This OTP change does not deploy rules.
- Run the web app and API on one HTTPS origin. Set `NODE_ENV=production` and `MOBICOMM_WEB_ORIGIN` to that exact origin, without a path or trailing slash. Do not log request bodies, token responses, SMS bodies or gateway credentials at proxies or monitoring services.
- Run one Express process. It holds short-lived challenge digests and request counters in memory. A restart clears them. For multiple processes, move this state to a private shared store with atomic updates first. Set spending limits with the provider and enforce abuse protection at the gateway. Per-IP limits use the direct peer address, which can be shared behind a proxy.
- Each code lasts five minutes with five attempts. A successful resend invalidates the previous code. Limits are one request per two minutes and three per 15 minutes per number, ten per 15 minutes per source IP, and 100 per hour per process. Failed deliveries count.
- Run `npm run test:firebase` with the existing emulator prerequisites for automated tests. These use simulated SMS delivery and isolated Firebase accounts.
