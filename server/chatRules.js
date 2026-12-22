// Transitional patch for the existing public database only. Never apply
// this template over a project with any other rules.
export function protectChat(source, adminUid) {
  const expected = "rules_version='2';servicecloud.firestore{match/databases/{database}/documents{match/{document=**}{allowread,write:iftrue;}}}";
  if (source.replace(/\s/g, '') !== expected || typeof adminUid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(adminUid)) {
    throw Error('Unexpected rules or admin ID');
  }
  const result = source.replace(/match \/\{document=\*\*\} \{[^}]+\}/, `match /{top}/{id} {
      allow read, write: if true;
      match /{child}/{rest=**} {
        allow read, write: if top != 'careerGuidance' || child != 'messages';
      }
    }
    match /careerGuidance/{student}/messages/{messageId} {
      function admin() {
        return request.auth.uid == '${adminUid}' &&
          get(/databases/$(database)/documents/bharatam_users/$(request.auth.uid)).data.get('isBlocked', false) == false;
      }
      function owner() {
        return request.auth.uid == student && request.auth.token.get('careerStudent', false) == true &&
          get(/databases/$(database)/documents/bharatam_users/$(student)).data.get('isBlocked', false) == false;
      }
      function trainer() {
        return request.auth.token.get('careerTrainerFor', '') == student;
      }
      function valid(m) {
        return m.keys().hasOnly(['senderId','senderRole','senderName','message','createdAt']) &&
          m.senderId == request.auth.uid && m.createdAt == request.time &&
          m.senderName is string && m.senderName.size() > 0 &&
          m.message is string && m.message.matches('(?s).*[^\\\\s].*') &&
          ((m.senderRole == 'admin' && admin()) || (m.senderRole == 'student' && owner()) ||
           (m.senderRole == 'trainer' && trainer()));
      }
      allow read: if request.auth != null && (admin() || owner() || trainer());
      allow create: if request.auth != null && valid(request.resource.data) &&
        get(/databases/$(database)/documents/careerGuidance/$(student)).data.studentId == student;
    }`);
  if (result === source) throw Error('Unrecognized rules formatting');
  return result;
}
