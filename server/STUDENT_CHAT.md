# Career Guidance student chat

The admin website reads and writes the selected application's messages directly through Firebase. Only the phone needs the OTP server. Student chat uses a separate Firebase session. Leaving the page signs out that session.

## Approving a student

1. Have an authorized enrollment officer check the student's identity, registration ID and phone against an independent admission record. If that is missing, confirm them directly with the student through an established channel or in person. Do not use an editable application or profile alone as proof.
2. Match the verified ID to both the career application and student profile. Resolve missing or conflicting profiles before enabling chat. Never copy another person's ID.
3. Set the server-only environment variable `CAREER_CHAT_ROSTER` to a JSON object mapping each approved document ID to its registered phone. A fictional example is `{"exampleStudentId":"+919000000000"}`. Keep it out of the browser, Flutter build, Git and chat logs. Restart the chat server after changing it.
4. A student opens Messages & Queries, requests an SMS and enters it on their own phone. Only after verification does the server create or reuse a matching Firebase Auth identity. The administrator never needs the code.

## USB development

From the website root run `node server/localStudentChat.js`. On an authorized Android debug device use `adb reverse tcp:4000 tcp:4011` only if port 4000 has no existing mapping. Open the updated debug build. To disconnect this mapping use `adb reverse --remove tcp:4000` and stop the chat process. No other web server routes are forwarded.

## Off-device deployment

Use a single continuously running Node process behind HTTPS with only the student chat endpoints exposed. Challenge and rate-limit state are in memory. Do not distribute requests across serverless instances. Use the existing server's Firebase credential and SMS settings on a trusted host. Build Flutter with `--dart-define=CHAT_SERVER=https://your-approved-host.example`. The debug loopback setting is unavailable in release builds.

## Rules

The live chat patch is scoped to `careerGuidance/{studentId}/messages`. The rest of the existing database still permits public access. The general repository rules differ from the live deployment. Do not deploy the general rules file as a chat update. The previous ruleset allowed public chat access and is unsafe to restore.
