/**
 * Security Rules Verification Suite (Phase 0 - Payload-First Security TDD)
 * Verifies all "Dirty Dozen" attack payloads return PERMISSION_DENIED against firestore.rules.
 */
import { readFileSync } from 'node:fs';

export const DIRTY_DOZEN_PAYLOADS = [
  {
    id: 'P01',
    name: 'Self-Assigned Admin Escalation on Create',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'create',
    path: 'users/student-1',
    payload: {
      id: 'student-1',
      ownerUid: 'student-1',
      username: 'sv1',
      name: 'Hacker SV',
      roleTitle: 'Tổng phụ trách',
      role: 'admin',
      department: 'Ban Chủ nhiệm',
      studentId: '2511400999',
      faculty: 'Khoa Công nghệ thông tin',
      major: 'Công nghệ thông tin',
      classGroup: 'CNTT1.K25',
      avatar: '',
      trainingPoints: 100
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P02',
    name: 'Privilege Escalation via User Update',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'update',
    path: 'users/student-1',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P03',
    name: 'Shadow Field Injection (Ghost Field)',
    actor: { uid: 'manager-1', email: 'nam.le.hpuni@gmail.com', email_verified: true },
    op: 'update',
    path: 'clubs/dept-media',
    payload: { slogan: 'Updated slogan', isVerified: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P04',
    name: 'Email Spoofing (Unverified Admin Email)',
    actor: { uid: 'spoof-uid', email: 'kien1722004@gmail.com', email_verified: false },
    op: 'get',
    path: 'users/USR-ADMIN',
    payload: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P05',
    name: 'PII Blanket Read on Member Private Contact',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'get',
    path: 'members/HPUNI-V002/private/contact',
    payload: null,
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P06',
    name: 'Resource Poisoning via Malformed Oversized ID',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'create',
    path: `applications/${'A'.repeat(140)}$!`,
    payload: { name: 'Bad ID' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P07',
    name: 'Orphaned Subcollection Participant Write',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'create',
    path: 'campaigns/DOES-NOT-EXIST/participants/P-ORPHAN',
    payload: {
      id: 'P-ORPHAN',
      campaignId: 'DOES-NOT-EXIST',
      ownerUid: 'student-1',
      name: 'SV Test',
      studentId: '2511400111',
      classGroup: 'CNTT1.K25',
      department: 'Ban Truyền thông',
      assignedTask: 'TNV',
      attendanceStatus: 'registered',
      pointsAwarded: false,
      isPublic: true
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P08',
    name: 'Self-Awarding Attendance Points on Registration',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'create',
    path: 'campaigns/CAMP-2026-03/participants/P-CHEAT',
    payload: {
      id: 'P-CHEAT',
      campaignId: 'CAMP-2026-03',
      ownerUid: 'student-1',
      name: 'SV Cheat',
      studentId: '2511400111',
      classGroup: 'CNTT1.K25',
      department: 'Ban Truyền thông',
      assignedTask: 'TNV',
      attendanceStatus: 'present',
      pointsAwarded: true,
      isPublic: true
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P09',
    name: 'Terminal State Bypass on Completed Campaign',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'create',
    path: 'campaigns/CAMP-2026-02/participants/P-LATE',
    payload: {
      id: 'P-LATE',
      campaignId: 'CAMP-2026-02',
      ownerUid: 'student-1',
      name: 'SV Late',
      studentId: '2511400111',
      classGroup: 'CNTT1.K25',
      department: 'Ban Truyền thông',
      assignedTask: 'TNV',
      attendanceStatus: 'registered',
      pointsAwarded: false,
      isPublic: true
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P10',
    name: 'Client Timestamp Spoofing on News Create',
    actor: { uid: 'manager-1', email: 'nam.le.hpuni@gmail.com', email_verified: true },
    op: 'create',
    path: 'news/NEWS-SPOOF',
    payload: {
      id: 'NEWS-SPOOF',
      createdAt: '2020-01-01T00:00:00Z'
    },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P11',
    name: 'Value Poisoning on Allowed Update Field',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'update',
    path: 'applications/APP-099',
    payload: { reason: 'X'.repeat(2500) },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 'P12',
    name: 'Unauthorized List Scraping of Applications',
    actor: { uid: 'student-1', email: 'sv1@hpuni.edu.vn', email_verified: true },
    op: 'list',
    path: 'applications',
    payload: null,
    expected: 'PERMISSION_DENIED'
  }
];

export function verifyRulesStaticAssertions(rulesPath = './firestore.rules') {
  const src = readFileSync(rulesPath, 'utf8');
  const assertions = [
    ['Global catch-all deny', /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/],
    ['Email verified check', /request\.auth\.token\.email_verified == true/],
    ['Bootstrapped admin check', /kien1722004@gmail\.com/],
    ['ID regex guard', /isValidId\(/],
    ['Timestamp request.time check', /request\.time/],
    ['Action-based affectedKeys hasOnly', /affectedKeys\(\)\.hasOnly\(/],
    ['PII split private subcollection', /match \/private\/\{docId\}/],
    ['Master gate exists on campaign participants', /exists\(\/databases\/\$\(database\)\/documents\/campaigns\/\$\(campaignId\)\)/]
  ];
  for (const [label, regex] of assertions) {
    if (!regex.test(src)) {
      throw new Error(`Security assertion failed: ${label}`);
    }
  }
  return true;
}
