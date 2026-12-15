/**
 * CẤU HÌNH & KẾT NỐI FIREBASE CHÍNH THỨC (AUTH + FIRESTORE)
 * CLB SINH VIÊN TÌNH NGUYỆN KHOA CNTT - TRƯỜNG ĐẠI HỌC HẢI PHÒNG (HPUNI)
 */
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kien1722004@gmail.com';
export const BOOTSTRAPPED_MANAGER_EMAILS = [
  'phuong.pcn@svtn.hpuni.edu.vn',
  'nam.media@svtn.hpuni.edu.vn',
  'minh.haucan@svtn.hpuni.edu.vn',
  'linh.vannghe@svtn.hpuni.edu.vn'
];
const LOCAL_DB_KEY = 'HPUNI_SVTN_LOCAL_DATABASE';

// ==========================================================================
// 1. KHỞI TẠO FIREBASE APP, AUTH & FIRESTORE (NAMED DATABASE)
// ==========================================================================
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const firebaseState = {
  isConfigured: Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId),
  isConnected: false,
  isAuthenticated: false,
  lastSyncTime: null,
  app,
  db,
  auth,
  firebaseUser: null,
  mode: 'firebase',
  projectId: firebaseConfig.projectId,
  databaseId: firebaseConfig.firestoreDatabaseId
};

// ==========================================================================
// 2. STRUCTURED FIRESTORE ERROR HANDLER (MANDATORY)
// ==========================================================================
export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ==========================================================================
// 3. BOOT CONNECTION VALIDATION (getDocFromServer)
// ==========================================================================
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    firebaseState.isConnected = true;
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return { success: true, online: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      firebaseState.isConnected = false;
      return { success: false, online: false, message: 'Không thể kết nối máy chủ Firebase (Offline).' };
    }
    // Permission denied on test/connection confirms live server reachability
    firebaseState.isConnected = true;
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return { success: true, online: true };
  }
}

testConnection();

// ==========================================================================
// 4. FIREBASE AUTHENTICATION (USERNAME / MSSV + PASSWORD SYNC)
// ==========================================================================
export function toFirebaseAuthEmail(usernameOrEmail) {
  const raw = String(usernameOrEmail || '').trim().toLowerCase();
  if (raw === 'admin' || raw === 'kien.admin' || raw === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  }
  if (raw.includes('@')) {
    return raw;
  }
  const slug = raw.replace(/[^a-z0-9._-]/g, '') || 'user';
  return `${slug}@svtn.hpuni.edu.vn`;
}

export function toFirebaseAuthPassword(password) {
  const raw = String(password || '');
  return raw.length >= 6 ? raw : `HPUNI#${raw}#2026`;
}

export async function signInWithCredentialsToFirebase(usernameOrEmail, password, options = {}) {
  const { allowAutoProvision = false, displayName = '' } = options;
  const authEmail = toFirebaseAuthEmail(usernameOrEmail);
  const authPassword = toFirebaseAuthPassword(password);

  try {
    const result = await signInWithEmailAndPassword(auth, authEmail, authPassword);
    firebaseState.firebaseUser = result.user;
    firebaseState.isAuthenticated = true;
    firebaseState.isConnected = true;
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return { success: true, user: result.user };
  } catch (error) {
    const code = error?.code || '';
    if (allowAutoProvision && (code === 'auth/user-not-found' || code === 'auth/invalid-credential')) {
      try {
        const created = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        if (displayName) {
          await updateProfile(created.user, { displayName }).catch(() => {});
        }
        firebaseState.firebaseUser = created.user;
        firebaseState.isAuthenticated = true;
        firebaseState.isConnected = true;
        firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
        return { success: true, user: created.user, provisioned: true };
      } catch (createErr) {
        return {
          success: false,
          code: createErr?.code || code,
          error: createErr,
          message: createErr?.message || 'Không thể khởi tạo phiên đồng bộ Firebase.'
        };
      }
    }

    let msg = error?.message || 'Đăng nhập Firebase không thành công.';
    if (code === 'auth/operation-not-allowed') {
      msg = 'Chưa bật phương thức đăng nhập Email/Password trong Firebase Console.';
    } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      msg = 'Tên đăng nhập hoặc mật khẩu không chính xác!';
    } else if (code === 'auth/too-many-requests') {
      msg = 'Thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
    }
    return { success: false, code, error, message: msg };
  }
}

export async function registerStudentWithFirebase(usernameOrMssv, password, displayName = '') {
  const authEmail = toFirebaseAuthEmail(usernameOrMssv);
  const authPassword = toFirebaseAuthPassword(password);

  try {
    const result = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
    if (displayName) {
      await updateProfile(result.user, { displayName }).catch(() => {});
    }
    firebaseState.firebaseUser = result.user;
    firebaseState.isAuthenticated = true;
    firebaseState.isConnected = true;
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return { success: true, user: result.user };
  } catch (error) {
    const code = error?.code || '';
    let msg = error?.message || 'Đăng ký tài khoản Firebase không thành công.';
    if (code === 'auth/email-already-in-use') {
      msg = 'MSSV / Tên đăng nhập này đã tồn tại trên hệ thống Firebase. Vui lòng đăng nhập!';
    } else if (code === 'auth/operation-not-allowed') {
      msg = 'Chưa bật phương thức đăng nhập Email/Password trong Firebase Console.';
    } else if (code === 'auth/weak-password') {
      msg = 'Mật khẩu chưa đủ mạnh (tối thiểu 6 ký tự).';
    }
    return { success: false, code, error, message: msg };
  }
}

export async function signOutFirebase() {
  try {
    await signOut(auth);
    firebaseState.firebaseUser = null;
    firebaseState.isAuthenticated = false;
    return { success: true };
  } catch (error) {
    console.error('Sign-Out Error:', error);
    return { success: false, message: error?.message || 'Lỗi đăng xuất Firebase' };
  }
}

export function subscribeAuthState(callback) {
  return onAuthStateChanged(auth, (user) => {
    firebaseState.firebaseUser = user;
    firebaseState.isAuthenticated = Boolean(user);
    callback(user);
  });
}

export function isFirebaseReadyForWrites() {
  return Boolean(auth.currentUser);
}

export function isBootstrappedAdminUser(user = auth.currentUser) {
  return Boolean(
    user &&
      String(user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

// ==========================================================================
// 5. SCHEMA SANITIZERS (100% KHỚP VỚI firestore.rules)
// ==========================================================================
export function sanitizeDocId(rawId, prefix = 'DOC') {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function str(val, maxLen = 200, fallback = '') {
  const s = val == null ? fallback : String(val);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function num(val, min = 0, max = 1000000, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function currentUid() {
  return sanitizeDocId(auth.currentUser?.uid || 'system', 'UID');
}

function buildClubPayload(club, isCreate) {
  const id = sanitizeDocId(club.id, 'DEPT');
  const tasks = Array.isArray(club.tasks)
    ? club.tasks
        .map((t) => str(t, 300).trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  const common = {
    name: str(club.name, 150, 'Ban chuyên môn') || 'Ban chuyên môn',
    shortName: str(club.shortName || club.code, 120),
    category: str(club.category, 150, 'Ban chuyên môn') || 'Ban chuyên môn',
    color: str(club.color, 30, '#0284c7'),
    bgLight: str(club.bgLight, 30, '#e0f2fe'),
    icon: str(club.icon, 20, 'CLB'),
    coverImage: str(club.coverImage, 480000),
    avatar: str(club.avatar, 480000),
    leader: str(club.leader || club.leaderName, 120, 'Đang cập nhật') || 'Đang cập nhật',
    leaderAvatar: str(club.leaderAvatar, 480000),
    leaderRole: str(club.leaderRole, 120, 'Trưởng ban'),
    leaderHotline: str(club.leaderPhone || club.leaderHotline, 30),
    leaderZalo: str(club.leaderZalo, 300),
    leaderFacebook: str(club.leaderFacebook, 300),
    deputyLeader: str(club.deputyLeader || club.deputy, 120),
    deputyRole: str(club.deputyRole, 120),
    deputyHotline: str(club.deputyPhone || club.deputyHotline, 30),
    deputyZalo: str(club.deputyZalo, 300),
    deputyFacebook: str(club.deputyFacebook, 300),
    slogan: str(club.slogan, 300),
    description: str(club.description, 2500),
    memberCount: num(club.memberCount, 0, 5000, 0),
    tasks,
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ...common,
      isPublic: true,
      createdByUid: currentUid(),
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildMemberPublicPayload(member, isCreate, ownerUidOverride = null) {
  const id = sanitizeDocId(member.id, 'HPUNI-V');
  const status = ['active', 'inactive', 'alumnus'].includes(member.status) ? member.status : 'active';
  const common = {
    name: str(member.name, 120, 'Sinh viên') || 'Sinh viên',
    studentId: str(member.studentId, 40, '0000000000') || '0000000000',
    faculty: str(member.faculty, 120, 'Khoa Công nghệ thông tin'),
    major: str(member.major, 120, 'Công nghệ thông tin') || 'Công nghệ thông tin',
    classGroup: str(member.classGroup, 80, 'CNTT1.K25') || 'CNTT1.K25',
    department: str(member.department, 120, 'Ban Hậu cần - Tình nguyện') || 'Ban Hậu cần - Tình nguyện',
    role: str(member.role, 120, 'Thành viên'),
    avatar: str(member.avatar, 480000),
    campaignsCount: num(member.campaignsCount, 0, 500, 0),
    trainingPoints: num(member.trainingPoints, 0, 100, 90),
    joinDate: str(member.joinDate, 30, new Date().toISOString().split('T')[0]),
    status,
    notes: str(member.notes, 1000),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ownerUid: sanitizeDocId(ownerUidOverride || member.ownerUid || currentUid(), 'UID'),
      ...common,
      isPublic: true,
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildCampaignPayload(camp, isCreate) {
  const id = sanitizeDocId(camp.id, 'CAMP');
  const status = ['recruiting', 'ongoing', 'completed'].includes(camp.status) ? camp.status : 'ongoing';
  const today = new Date().toISOString().split('T')[0];
  const common = {
    title: str(camp.title, 250, 'Hoạt động CLB') || 'Hoạt động CLB',
    category: str(camp.category, 120, 'Tình nguyện') || 'Tình nguyện',
    startDate: str(camp.startDate, 30, today) || today,
    endDate: str(camp.endDate || camp.startDate, 30, today) || today,
    location: str(camp.location, 250, 'Trường ĐH Hải Phòng') || 'Trường ĐH Hải Phòng',
    targetVolunteers: num(camp.targetVolunteers, 1, 5000, 30),
    registeredCount: num(
      camp.registeredCount ?? (Array.isArray(camp.participants) ? camp.participants.length : 0),
      0,
      5000,
      0
    ),
    trainingPointsReward: num(camp.trainingPointsReward, 1, 20, 2),
    leader: str(camp.leader, 120, 'Ban Chủ nhiệm') || 'Ban Chủ nhiệm',
    leaderHotline: str(camp.leaderPhone || camp.leaderHotline, 30),
    status,
    image: str(camp.image, 480000),
    description: str(camp.description, 2500),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ...common,
      isPublic: true,
      createdByUid: currentUid(),
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildParticipantPayload(campaignId, p, isCreate, isStudentSelfReg = false) {
  const id = sanitizeDocId(p.id, 'P');
  const campId = sanitizeDocId(campaignId, 'CAMP');
  const allowedStatuses = ['registered', 'present', 'late', 'excused', 'absent'];
  const status = isStudentSelfReg
    ? 'registered'
    : allowedStatuses.includes(p.attendanceStatus)
      ? p.attendanceStatus
      : 'registered';

  const common = {
    assignedTask: str(p.assignedTask, 250, 'Tình nguyện viên tham gia'),
    attendanceStatus: status,
    checkinTime: str(p.checkinTime, 60),
    pointsAwarded: isStudentSelfReg ? false : Boolean(p.pointsAwarded),
    note: str(p.note || p.notes, 500),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      campaignId: campId,
      memberId: str(p.memberId, 128),
      ownerUid: sanitizeDocId(p.ownerUid || currentUid(), 'UID'),
      name: str(p.name, 120, 'Tình nguyện viên') || 'Tình nguyện viên',
      studentId: str(p.studentId, 40, '0000000000') || '0000000000',
      classGroup: str(p.classGroup, 80, 'Khoa CNTT'),
      department: str(p.department, 120, 'Ban Hậu cần - Tình nguyện'),
      ...common,
      isPublic: true,
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildNewsPayload(article, isCreate) {
  const id = sanitizeDocId(article.id, 'NEWS');
  const today = new Date().toISOString().split('T')[0];
  const common = {
    title: str(article.title, 250, 'Tin tức CLB') || 'Tin tức CLB',
    summary: str(article.summary, 1000, 'Thông tin hoạt động CLB') || 'Thông tin hoạt động CLB',
    content: str(article.content, 5000),
    image: str(article.image, 480000),
    date: str(article.date, 30, today) || today,
    author: str(article.author, 120, 'Ban Truyền thông CLB') || 'Ban Truyền thông CLB',
    category: str(article.category, 100, 'Tin tức Hoạt động') || 'Tin tức Hoạt động',
    facebookUrl: str(article.facebookUrl, 500),
    views: num(article.views, 0, 10000000, 1),
    pinned: Boolean(article.pinned),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ...common,
      isPublic: true,
      createdByUid: currentUid(),
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildContactPayload(contact, isCreate) {
  const id = sanitizeDocId(contact.id, 'CONT');
  const common = {
    name: str(contact.name, 120, 'Cán bộ CLB') || 'Cán bộ CLB',
    role: str(contact.role, 150, 'Thành viên BCN') || 'Thành viên BCN',
    department: str(contact.department, 120, 'Ban Chủ nhiệm') || 'Ban Chủ nhiệm',
    major: str(contact.major, 120),
    hotline: str(contact.phone || contact.hotline, 30),
    officeEmail: str(contact.email || contact.officeEmail, 200),
    zaloUrl: str(contact.zaloUrl, 300),
    facebookUrl: str(contact.facebookUrl, 300),
    scope: str(contact.scope, 400),
    office: str(contact.office, 250),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ...common,
      isPublic: true,
      createdByUid: currentUid(),
      createdAt: serverTimestamp()
    };
  }
  return common;
}

function buildApplicationPayload(appItem, isCreate, reviewerUids = []) {
  const id = sanitizeDocId(appItem.id, 'APP');
  const status = ['pending', 'interview', 'approved', 'rejected'].includes(appItem.status) ? appItem.status : 'pending';
  const today = new Date().toISOString().split('T')[0];
  const reviewers = Array.isArray(reviewerUids)
    ? reviewerUids.map((u) => str(u, 128)).filter(Boolean).slice(0, 20)
    : [];

  if (isCreate) {
    return {
      id,
      ownerUid: sanitizeDocId(appItem.ownerUid || currentUid(), 'UID'),
      reviewerUids: reviewers,
      name: str(appItem.name, 120, 'Ứng viên') || 'Ứng viên',
      studentId: str(appItem.studentId, 40, '0000000000') || '0000000000',
      faculty: str(appItem.faculty, 120, 'Khoa Công nghệ thông tin'),
      major: str(appItem.major, 120, 'Công nghệ thông tin') || 'Công nghệ thông tin',
      classGroup: str(appItem.classGroup, 80, 'CNTT1.K27') || 'CNTT1.K27',
      desiredDepartment: str(appItem.desiredDepartment, 120, 'Ban Hậu cần - Tình nguyện') || 'Ban Hậu cần - Tình nguyện',
      skills: str(appItem.skills, 1000),
      experience: str(appItem.experience, 1000),
      reason: str(appItem.reason, 1500),
      applyDate: str(appItem.applyDate, 30, today),
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
  }

  return {
    status,
    reviewerUids: reviewers,
    updatedAt: serverTimestamp()
  };
}

function buildNotificationPayload(notif, isCreate) {
  const id = sanitizeDocId(notif.id, 'NOTIF');
  const allowedTypes = ['system', 'event', 'contact', 'application', 'points', 'info'];
  const type = allowedTypes.includes(notif.type) ? notif.type : 'info';

  if (isCreate) {
    return {
      id,
      title: str(notif.title, 200, 'Thông báo mới') || 'Thông báo mới',
      message: str(notif.message, 2000, 'Nội dung thông báo') || 'Nội dung thông báo',
      type,
      senderName: str(notif.senderName || notif.sender, 120, 'Hệ thống CLB') || 'Hệ thống CLB',
      senderUid: sanitizeDocId(notif.senderUid || currentUid(), 'UID'),
      recipientUid: str(notif.recipientUid, 128),
      isBroadcast: Boolean(notif.isBroadcast),
      read: Boolean(notif.read),
      dateLabel: str(notif.dateLabel || notif.time || notif.date, 60, new Date().toLocaleString('vi-VN')),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
  }

  return {
    read: Boolean(notif.read),
    updatedAt: serverTimestamp()
  };
}

function buildUserProfilePayload(user, isCreate, forceStudent = false) {
  const id = sanitizeDocId(user.id, 'USR');
  const role = forceStudent
    ? 'student'
    : ['admin', 'manager', 'student'].includes(user.role)
      ? user.role
      : 'student';

  const common = {
    username: str(user.username || user.studentId || id, 80, 'sv_hpuni') || 'sv_hpuni',
    name: str(user.name, 120, 'Thành viên CLB') || 'Thành viên CLB',
    roleTitle: str(user.roleTitle, 120, 'Thành viên CLB / Sinh viên') || 'Thành viên CLB / Sinh viên',
    role,
    department: str(user.department, 120, 'Ban Hậu cần - Tình nguyện') || 'Ban Hậu cần - Tình nguyện',
    studentId: str(user.studentId, 40),
    faculty: str(user.faculty, 120, 'Khoa Công nghệ thông tin'),
    major: str(user.major, 120, 'Công nghệ thông tin'),
    classGroup: str(user.classGroup, 80, 'CNTT1.K25'),
    avatar: str(user.avatar, 480000),
    trainingPoints: forceStudent ? 90 : num(user.trainingPoints, 0, 100, 90),
    updatedAt: serverTimestamp()
  };

  if (isCreate) {
    return {
      id,
      ownerUid: sanitizeDocId(user.ownerUid || currentUid(), 'UID'),
      ...common,
      createdAt: serverTimestamp()
    };
  }

  return common;
}

function buildCertFramePayload(cfg) {
  return {
    id: 'certFrame',
    enabled: Boolean(cfg.enabled ?? true),
    frameImage: str(cfg.frameImage, 480000),
    nameTop: num(cfg.nameTop, 0, 100, 48),
    nameFontSize: num(cfg.nameFontSize, 8, 120, 36),
    nameColor: str(cfg.nameColor, 30, '#991b1b'),
    nameFontFamily: str(cfg.nameFontFamily, 120, "'Playfair Display', serif"),
    nameFontWeight: str(cfg.nameFontWeight, 20, '700'),
    nameTransform: str(cfg.nameTransform, 20, 'uppercase'),
    nameLetterSpacing: num(cfg.nameLetterSpacing, 0, 20, 1),
    showStudentIdClass: Boolean(cfg.showStudentIdClass ?? true),
    metaTop: num(cfg.metaTop, 0, 100, 56),
    metaFontSize: num(cfg.metaFontSize, 8, 60, 15),
    metaColor: str(cfg.metaColor, 30, '#334155'),
    showAchievement: Boolean(cfg.showAchievement ?? true),
    achievementTop: num(cfg.achievementTop, 0, 100, 63),
    achievementFontSize: num(cfg.achievementFontSize, 8, 60, 13),
    achievementColor: str(cfg.achievementColor, 30, '#475569'),
    achievementText: str(
      cfg.achievementText,
      500,
      'Đã có thành tích đặc biệt xuất sắc trong phong trào Tình nguyện & Hoạt động Cộng đồng Khoa CNTT năm học 2025 - 2026'
    ),
    showDate: Boolean(cfg.showDate ?? true),
    dateTop: num(cfg.dateTop, 0, 100, 75),
    dateRight: num(cfg.dateRight, 0, 100, 10),
    dateFontSize: num(cfg.dateFontSize, 8, 60, 13),
    dateColor: str(cfg.dateColor, 30, '#1e293b'),
    showSignatureAndStamp: Boolean(cfg.showSignatureAndStamp ?? true),
    sigTop: num(cfg.sigTop, 0, 100, 80),
    showQrCode: Boolean(cfg.showQrCode ?? false),
    qrTop: num(cfg.qrTop, 0, 100, 80),
    qrLeft: num(cfg.qrLeft, 0, 100, 7),
    isPublic: true,
    updatedByUid: currentUid(),
    updatedAt: serverTimestamp()
  };
}

// ==========================================================================
// 6. FIRESTORE CRUD OPERATIONS (DIRECT PER-COLLECTION PERSISTENCE)
// ==========================================================================

export async function checkUserCloudRole(uid, email) {
  if (!uid) return 'student';
  const emailLower = String(email || '').toLowerCase();
  if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return 'admin';
  }
  if (BOOTSTRAPPED_MANAGER_EMAILS.includes(emailLower)) {
    return 'manager';
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) return 'admin';
  } catch (_) {
    // Expected when non-admin checks admin doc
  }
  try {
    const mgrSnap = await getDoc(doc(db, 'managers', uid));
    if (mgrSnap.exists()) return 'manager';
  } catch (_) {
    // Expected when non-manager checks manager doc
  }
  return 'student';
}

export async function fetchUserProfileByUid(uid) {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    let email = '';
    let phone = '';
    try {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (privSnap.exists()) {
        email = privSnap.data().email || '';
        phone = privSnap.data().phone || '';
      }
    } catch (_) {
      // Ignore if private info not yet created
    }
    return { ...data, email, phone };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function upsertClubDoc(club) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(club.id, 'DEPT');
  const path = `clubs/${id}`;
  const ref = doc(db, 'clubs', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildClubPayload({ ...club, id }, false));
    } else {
      await setDoc(ref, buildClubPayload({ ...club, id }, true));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteClubDoc(clubId) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(clubId, 'DEPT');
  const path = `clubs/${id}`;
  try {
    await deleteDoc(doc(db, 'clubs', id));
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertMemberDoc(member, isStudentSelfCreate = false) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(member.id, 'HPUNI-V');
  const path = `members/${id}`;
  const pubRef = doc(db, 'members', id);
  const privRef = doc(db, 'members', id, 'private', 'contact');
  try {
    const snap = await getDoc(pubRef);
    const batch = writeBatch(db);
    if (snap.exists()) {
      const existingOwner = snap.data().ownerUid || currentUid();
      const updatePayload = isStudentSelfCreate
        ? {
            avatar: str(member.avatar, 480000),
            classGroup: str(member.classGroup, 80, snap.data().classGroup),
            major: str(member.major, 120, snap.data().major),
            updatedAt: serverTimestamp()
          }
        : buildMemberPublicPayload({ ...member, id }, false);
      batch.update(pubRef, updatePayload);
      const privSnap = await getDoc(privRef).catch(() => null);
      if (privSnap && privSnap.exists()) {
        batch.update(privRef, {
          phone: str(member.phone, 30),
          email: str(member.email, 200),
          updatedAt: serverTimestamp()
        });
      } else {
        batch.set(privRef, {
          memberId: id,
          ownerUid: existingOwner,
          phone: str(member.phone, 30),
          email: str(member.email, 200),
          updatedAt: serverTimestamp()
        });
      }
    } else {
      const ownerUid = sanitizeDocId(member.ownerUid || currentUid(), 'UID');
      const createData = buildMemberPublicPayload(
        isStudentSelfCreate
          ? { ...member, id, trainingPoints: 90, campaignsCount: 0, status: 'active' }
          : { ...member, id },
        true,
        ownerUid
      );
      batch.set(pubRef, createData);
      batch.set(privRef, {
        memberId: id,
        ownerUid,
        phone: str(member.phone, 30),
        email: str(member.email, 200),
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteMemberDoc(memberId) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(memberId, 'HPUNI-V');
  const path = `members/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'members', id, 'private', 'contact'));
    batch.delete(doc(db, 'members', id));
    await batch.commit();
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertCampaignDoc(campaign) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(campaign.id, 'CAMP');
  const path = `campaigns/${id}`;
  const ref = doc(db, 'campaigns', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildCampaignPayload({ ...campaign, id }, false));
    } else {
      await setDoc(ref, buildCampaignPayload({ ...campaign, id }, true));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteCampaignDoc(campaignId, participantIds = []) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(campaignId, 'CAMP');
  const path = `campaigns/${id}`;
  try {
    const batch = writeBatch(db);
    (participantIds || []).forEach((pid) => {
      batch.delete(doc(db, 'campaigns', id, 'participants', sanitizeDocId(pid, 'P')));
    });
    batch.delete(doc(db, 'campaigns', id));
    await batch.commit();
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertParticipantDoc(campaignId, participant, isStudentSelfReg = false) {
  if (!isFirebaseReadyForWrites()) return false;
  const campId = sanitizeDocId(campaignId, 'CAMP');
  const partId = sanitizeDocId(participant.id, 'P');
  const path = `campaigns/${campId}/participants/${partId}`;
  const ref = doc(db, 'campaigns', campId, 'participants', partId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildParticipantPayload(campId, { ...participant, id: partId }, false, false));
    } else {
      await setDoc(ref, buildParticipantPayload(campId, { ...participant, id: partId }, true, isStudentSelfReg));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteParticipantDoc(campaignId, participantId) {
  if (!isFirebaseReadyForWrites()) return false;
  const campId = sanitizeDocId(campaignId, 'CAMP');
  const partId = sanitizeDocId(participantId, 'P');
  const path = `campaigns/${campId}/participants/${partId}`;
  try {
    await deleteDoc(doc(db, 'campaigns', campId, 'participants', partId));
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertNewsDoc(article) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(article.id, 'NEWS');
  const path = `news/${id}`;
  const ref = doc(db, 'news', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildNewsPayload({ ...article, id }, false));
    } else {
      await setDoc(ref, buildNewsPayload({ ...article, id }, true));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function incrementNewsViewDoc(newsId, currentViews) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(newsId, 'NEWS');
  const path = `news/${id}`;
  try {
    await updateDoc(doc(db, 'news', id), {
      views: num(currentViews, 0, 10000000, 0) + 1,
      updatedAt: serverTimestamp()
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return false;
  }
}

export async function deleteNewsDoc(newsId) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(newsId, 'NEWS');
  const path = `news/${id}`;
  try {
    await deleteDoc(doc(db, 'news', id));
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertContactDoc(contact) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(contact.id, 'CONT');
  const path = `contacts/${id}`;
  const ref = doc(db, 'contacts', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildContactPayload({ ...contact, id }, false));
    } else {
      await setDoc(ref, buildContactPayload({ ...contact, id }, true));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function upsertApplicationDoc(appItem, reviewerUids = []) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(appItem.id, 'APP');
  const path = `applications/${id}`;
  const ref = doc(db, 'applications', id);
  const privRef = doc(db, 'applications', id, 'private', 'contact');
  try {
    const snap = await getDoc(ref);
    const batch = writeBatch(db);
    if (snap.exists()) {
      batch.update(ref, buildApplicationPayload({ ...appItem, id }, false, reviewerUids));
    } else {
      const ownerUid = sanitizeDocId(appItem.ownerUid || currentUid(), 'UID');
      batch.set(ref, buildApplicationPayload({ ...appItem, id, ownerUid }, true, reviewerUids));
      batch.set(privRef, {
        applicationId: id,
        ownerUid,
        phone: str(appItem.phone, 30),
        email: str(appItem.email, 200),
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteApplicationDoc(appId) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(appId, 'APP');
  const path = `applications/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'applications', id, 'private', 'contact'));
    batch.delete(doc(db, 'applications', id));
    await batch.commit();
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertNotificationDoc(notif) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(notif.id, 'NOTIF');
  const path = `notifications/${id}`;
  const ref = doc(db, 'notifications', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, buildNotificationPayload({ ...notif, id }, false));
    } else {
      await setDoc(ref, buildNotificationPayload({ ...notif, id }, true));
    }
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteNotificationDoc(notifId) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(notifId, 'NOTIF');
  const path = `notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'notifications', id));
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function upsertUserDoc(user, isStudentSelfRegister = false) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = isStudentSelfRegister ? currentUid() : sanitizeDocId(user.id, 'USR');
  const ownerUid = isStudentSelfRegister ? currentUid() : sanitizeDocId(user.ownerUid || id, 'UID');
  const path = `users/${id}`;
  const ref = doc(db, 'users', id);
  const privRef = doc(db, 'users', id, 'private', 'info');
  try {
    const snap = await getDoc(ref);
    const batch = writeBatch(db);
    if (snap.exists()) {
      const updatePayload = isStudentSelfRegister
        ? {
            name: str(user.name, 120, snap.data().name),
            classGroup: str(user.classGroup, 80, snap.data().classGroup),
            major: str(user.major, 120, snap.data().major),
            department: str(user.department, 120, snap.data().department),
            studentId: str(user.studentId, 40, snap.data().studentId),
            avatar: str(user.avatar, 480000, snap.data().avatar || ''),
            updatedAt: serverTimestamp()
          }
        : buildUserProfilePayload({ ...user, id }, false, false);
      batch.update(ref, updatePayload);
      const privSnap = await getDoc(privRef).catch(() => null);
      if (privSnap && privSnap.exists()) {
        batch.update(privRef, {
          email: str(user.email, 200),
          phone: str(user.phone, 30),
          updatedAt: serverTimestamp()
        });
      } else {
        batch.set(privRef, {
          ownerUid: snap.data().ownerUid || ownerUid,
          email: str(user.email, 200),
          phone: str(user.phone, 30),
          updatedAt: serverTimestamp()
        });
      }
    } else {
      batch.set(ref, buildUserProfilePayload({ ...user, id, ownerUid }, true, isStudentSelfRegister));
      batch.set(privRef, {
        ownerUid,
        email: str(user.email, 200),
        phone: str(user.phone, 30),
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();

    // Sync RBAC role registry if admin is updating a Firebase-linked UID
    const rawTargetUid = user.firebaseUid || (user.ownerUid && user.ownerUid !== id ? user.ownerUid : '');
    if (!isStudentSelfRegister && isBootstrappedAdminUser() && rawTargetUid) {
      const targetUid = sanitizeDocId(rawTargetUid, 'UID');
      if (user.role === 'admin') {
        await setDoc(doc(db, 'admins', targetUid), {
          uid: targetUid,
          email: str(user.email, 200, 'admin@hpuni.edu.vn') || 'admin@hpuni.edu.vn',
          name: str(user.name, 120, 'Admin'),
          grantedByUid: currentUid(),
          createdAt: serverTimestamp()
        });
        await deleteDoc(doc(db, 'managers', targetUid)).catch(() => {});
      } else if (user.role === 'manager') {
        await setDoc(doc(db, 'managers', targetUid), {
          uid: targetUid,
          email: str(user.email, 200, 'manager@hpuni.edu.vn') || 'manager@hpuni.edu.vn',
          name: str(user.name, 120, 'Manager'),
          department: str(user.department, 120, 'Ban Chủ nhiệm'),
          grantedByUid: currentUid(),
          createdAt: serverTimestamp()
        });
        if (targetUid !== currentUid()) {
          await deleteDoc(doc(db, 'admins', targetUid)).catch(() => {});
        }
      } else if (targetUid !== currentUid()) {
        await deleteDoc(doc(db, 'admins', targetUid)).catch(() => {});
        await deleteDoc(doc(db, 'managers', targetUid)).catch(() => {});
      }
    }

    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function updateUserTrainingPointsDoc(userId, trainingPoints) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(userId, 'USR');
  const path = `users/${id}`;
  const ref = doc(db, 'users', id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    await updateDoc(ref, {
      trainingPoints: num(trainingPoints, 0, 100, 90),
      updatedAt: serverTimestamp()
    });
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return false;
  }
}

export async function deleteUserDoc(userId, firebaseUid = null) {
  if (!isFirebaseReadyForWrites()) return false;
  const id = sanitizeDocId(userId, 'USR');
  const path = `users/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', id, 'private', 'info'));
    batch.delete(doc(db, 'users', id));
    await batch.commit();

    if (isBootstrappedAdminUser() && firebaseUid) {
      const targetUid = sanitizeDocId(firebaseUid, 'UID');
      if (targetUid !== currentUid()) {
        await deleteDoc(doc(db, 'admins', targetUid)).catch(() => {});
        await deleteDoc(doc(db, 'managers', targetUid)).catch(() => {});
      }
    }

    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function saveCertFrameSettingDoc(cfg) {
  if (!isFirebaseReadyForWrites()) return false;
  const path = 'settings/certFrame';
  try {
    await setDoc(doc(db, 'settings', 'certFrame'), buildCertFramePayload(cfg));
    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

// ==========================================================================
// 7. SEED DỮ LIỆU BAN ĐẦU LÊN FIRESTORE (CHỈ KHI CSDL TRỐNG)
// ==========================================================================
export async function seedInitialDataIfNeeded(initialData) {
  if (!isFirebaseReadyForWrites()) return false;
  try {
    const clubsSnap = await getDocs(query(collection(db, 'clubs'), where('isPublic', '==', true)));
    if (!clubsSnap.empty) {
      return false; // Đã có dữ liệu trên Firebase
    }

    // Chỉ admin hoặc manager mới được seed toàn bộ dữ liệu gốc
    const cloudRole = await checkUserCloudRole(auth.currentUser.uid, auth.currentUser.email);
    if (cloudRole !== 'admin' && cloudRole !== 'manager') {
      return false;
    }

    const uid = currentUid();
    const batch1 = writeBatch(db);

    (initialData.clubs || []).forEach((c) => {
      const id = sanitizeDocId(c.id, 'DEPT');
      batch1.set(doc(db, 'clubs', id), buildClubPayload({ ...c, id }, true));
    });

    (initialData.members || []).forEach((m) => {
      const id = sanitizeDocId(m.id, 'HPUNI-V');
      batch1.set(doc(db, 'members', id), buildMemberPublicPayload({ ...m, id }, true, uid));
      batch1.set(doc(db, 'members', id, 'private', 'contact'), {
        memberId: id,
        ownerUid: uid,
        phone: str(m.phone, 30),
        email: str(m.email, 200),
        updatedAt: serverTimestamp()
      });
    });

    (initialData.news || []).forEach((n) => {
      const id = sanitizeDocId(n.id, 'NEWS');
      batch1.set(doc(db, 'news', id), buildNewsPayload({ ...n, id }, true));
    });

    (initialData.contacts || []).forEach((ct) => {
      const id = sanitizeDocId(ct.id, 'CONT');
      batch1.set(doc(db, 'contacts', id), buildContactPayload({ ...ct, id }, true));
    });

    await batch1.commit();

    const batch2 = writeBatch(db);

    (initialData.campaigns || []).forEach((cp) => {
      const campId = sanitizeDocId(cp.id, 'CAMP');
      batch2.set(doc(db, 'campaigns', campId), buildCampaignPayload({ ...cp, id: campId }, true));
    });

    (initialData.applications || []).forEach((ap) => {
      const id = sanitizeDocId(ap.id, 'APP');
      batch2.set(doc(db, 'applications', id), buildApplicationPayload({ ...ap, id, ownerUid: uid }, true, [uid]));
      batch2.set(doc(db, 'applications', id, 'private', 'contact'), {
        applicationId: id,
        ownerUid: uid,
        phone: str(ap.phone, 30),
        email: str(ap.email, 200),
        updatedAt: serverTimestamp()
      });
    });

    (initialData.notifications || []).forEach((nt) => {
      const id = sanitizeDocId(nt.id, 'NOTIF');
      batch2.set(
        doc(db, 'notifications', id),
        buildNotificationPayload({ ...nt, id, senderUid: uid, isBroadcast: true }, true)
      );
    });

    if (cloudRole === 'admin') {
      (initialData.users || []).forEach((u) => {
        const id = sanitizeDocId(u.id, 'USR');
        const owner = String(u.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ? uid : id;
        batch2.set(doc(db, 'users', id), buildUserProfilePayload({ ...u, id, ownerUid: owner }, true, false));
        batch2.set(doc(db, 'users', id, 'private', 'info'), {
          ownerUid: owner,
          email: str(u.email, 200),
          phone: str(u.phone, 30),
          updatedAt: serverTimestamp()
        });
      });

      if (initialData.customCertFrame) {
        batch2.set(doc(db, 'settings', 'certFrame'), buildCertFramePayload(initialData.customCertFrame));
      }
    }

    await batch2.commit();

    // Seed participants subcollections AFTER campaigns exist (Master Gate requirement)
    const batch3 = writeBatch(db);
    (initialData.campaigns || []).forEach((cp) => {
      const campId = sanitizeDocId(cp.id, 'CAMP');
      (cp.participants || []).forEach((p, idx) => {
        const partId = sanitizeDocId(p.id || `P-${campId}-${idx + 1}`, 'P');
        batch3.set(
          doc(db, 'campaigns', campId, 'participants', partId),
          buildParticipantPayload(campId, { ...p, id: partId, ownerUid: uid }, true, false)
        );
      });
    });
    await batch3.commit();

    firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedInitialData');
    return false;
  }
}

// ==========================================================================
// 8. REAL-TIME SUBSCRIPTIONS (onSnapshot) VỚI PII HYDRATION AN TOÀN
// ==========================================================================
export function subscribeToClubDatabase({ role, uid, email, handlers }) {
  const unsubscribers = [];
  const participantUnsubs = new Map();
  const participantsByCamp = new Map();
  let latestCampaigns = [];

  const emailLower = String(email || '').toLowerCase();
  const isBootAdmin = emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const isBootManager = BOOTSTRAPPED_MANAGER_EMAILS.includes(emailLower);
  const canReadAllPrivate = isBootAdmin || isBootManager || role === 'admin' || role === 'manager';

  // 1. Clubs
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'clubs'), where('isPublic', '==', true)),
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...data,
            id: d.id,
            leaderPhone: data.leaderHotline || '',
            deputyPhone: data.deputyHotline || ''
          };
        });
        firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
        handlers.onClubs?.(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'clubs')
    )
  );

  // 2. Members + isolated PII contact hydration
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'members'), where('isPublic', '==', true)),
      async (snap) => {
        const baseMembers = snap.docs.map((d) => ({ ...d.data(), id: d.id, phone: '', email: '' }));
        const hydrated = await Promise.all(
          baseMembers.map(async (m) => {
            if (canReadAllPrivate || m.ownerUid === uid) {
              try {
                const pSnap = await getDoc(doc(db, 'members', m.id, 'private', 'contact'));
                if (pSnap.exists()) {
                  return { ...m, phone: pSnap.data().phone || '', email: pSnap.data().email || '' };
                }
              } catch (_) {
                // Keep empty PII if not authorized
              }
            }
            return m;
          })
        );
        firebaseState.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
        handlers.onMembers?.(hydrated);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'members')
    )
  );

  // 3. Campaigns + Participants Subcollections (Master Gate)
  const emitMergedCampaigns = () => {
    const merged = latestCampaigns.map((c) => {
      const parts = participantsByCamp.get(c.id) || [];
      return {
        ...c,
        leaderPhone: c.leaderHotline || '',
        participants: parts,
        registeredCount: parts.length
      };
    });
    handlers.onCampaigns?.(merged);
  };

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'campaigns'), where('isPublic', '==', true)),
      (snap) => {
        const currentIds = new Set();
        latestCampaigns = snap.docs.map((d) => {
          currentIds.add(d.id);
          return { ...d.data(), id: d.id };
        });

        // Cleanup listeners for deleted campaigns
        for (const [campId, unsub] of participantUnsubs.entries()) {
          if (!currentIds.has(campId)) {
            unsub();
            participantUnsubs.delete(campId);
            participantsByCamp.delete(campId);
          }
        }

        // Attach subcollection listeners for new campaigns
        latestCampaigns.forEach((c) => {
          if (!participantUnsubs.has(c.id)) {
            const pPath = `campaigns/${c.id}/participants`;
            const unsubP = onSnapshot(
              query(collection(db, 'campaigns', c.id, 'participants'), where('isPublic', '==', true)),
              (pSnap) => {
                participantsByCamp.set(
                  c.id,
                  pSnap.docs.map((pd) => ({ ...pd.data(), id: pd.id }))
                );
                emitMergedCampaigns();
              },
              (error) => handleFirestoreError(error, OperationType.LIST, pPath)
            );
            participantUnsubs.set(c.id, unsubP);
          }
        });

        emitMergedCampaigns();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'campaigns')
    )
  );

  // 4. News
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'news'), where('isPublic', '==', true)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        handlers.onNews?.(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'news')
    )
  );

  // 5. Contacts
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'contacts'), where('isPublic', '==', true)),
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...data,
            id: d.id,
            phone: data.hotline || '',
            email: data.officeEmail || '',
            avatar: ''
          };
        });
        handlers.onContacts?.(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'contacts')
    )
  );

  // 6. Applications (Secure Query Enforcer + Isolated Private Contact)
  const appsQuery = isBootAdmin || isBootManager
    ? collection(db, 'applications')
    : role === 'manager'
      ? query(collection(db, 'applications'), where('reviewerUids', 'array-contains', uid))
      : query(collection(db, 'applications'), where('ownerUid', '==', uid));

  unsubscribers.push(
    onSnapshot(
      appsQuery,
      async (snap) => {
        const baseApps = snap.docs.map((d) => ({ ...d.data(), id: d.id, phone: '', email: '' }));
        const hydrated = await Promise.all(
          baseApps.map(async (ap) => {
            try {
              const pSnap = await getDoc(doc(db, 'applications', ap.id, 'private', 'contact'));
              if (pSnap.exists()) {
                return { ...ap, phone: pSnap.data().phone || '', email: pSnap.data().email || '' };
              }
            } catch (_) {
              // Ignore if private contact missing
            }
            return ap;
          })
        );
        handlers.onApplications?.(hydrated);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'applications')
    )
  );

  // 7. Users (Secure Query Enforcer + Isolated Private Info)
  const usersQuery = isBootAdmin
    ? collection(db, 'users')
    : query(collection(db, 'users'), where('ownerUid', '==', uid));

  unsubscribers.push(
    onSnapshot(
      usersQuery,
      async (snap) => {
        const baseUsers = snap.docs.map((d) => ({ ...d.data(), id: d.id, email: '', phone: '' }));
        const hydrated = await Promise.all(
          baseUsers.map(async (u) => {
            try {
              const pSnap = await getDoc(doc(db, 'users', u.id, 'private', 'info'));
              if (pSnap.exists()) {
                return { ...u, email: pSnap.data().email || '', phone: pSnap.data().phone || '' };
              }
            } catch (_) {
              // Ignore if not authorized
            }
            return u;
          })
        );
        handlers.onUsers?.(hydrated);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    )
  );

  // 8. Notifications
  if (isBootAdmin || isBootManager) {
    unsubscribers.push(
      onSnapshot(
        collection(db, 'notifications'),
        (snap) => {
          const items = snap.docs.map((d) => {
            const data = d.data();
            return { ...data, id: d.id, sender: data.senderName, time: data.dateLabel };
          });
          handlers.onNotifications?.(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
      )
    );
  } else {
    const notifMap = new Map();
    const emitNotifs = () => handlers.onNotifications?.(Array.from(notifMap.values()));

    const attachNotifQuery = (q, tag) => {
      unsubscribers.push(
        onSnapshot(
          q,
          (snap) => {
            for (const [k, v] of notifMap.entries()) {
              if (v._src === tag) notifMap.delete(k);
            }
            snap.docs.forEach((d) => {
              const data = d.data();
              notifMap.set(d.id, {
                ...data,
                id: d.id,
                sender: data.senderName,
                time: data.dateLabel,
                _src: tag
              });
            });
            emitNotifs();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
        )
      );
    };

    attachNotifQuery(query(collection(db, 'notifications'), where('isBroadcast', '==', true)), 'broadcast');
    attachNotifQuery(query(collection(db, 'notifications'), where('recipientUid', '==', uid)), 'recipient');
    attachNotifQuery(query(collection(db, 'notifications'), where('senderUid', '==', uid)), 'sender');
  }

  // 9. Settings (Certificate Frame)
  unsubscribers.push(
    onSnapshot(
      doc(db, 'settings', 'certFrame'),
      (snap) => {
        if (snap.exists()) {
          handlers.onCertFrame?.(snap.data());
        }
      },
      (error) => {
        // Non-fatal if certFrame hasn't been created yet
        console.warn('Settings listener info:', error?.message || error);
      }
    )
  );

  return () => {
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch (_) {}
    });
    for (const unsub of participantUnsubs.values()) {
      try {
        unsub();
      } catch (_) {}
    }
    participantUnsubs.clear();
  };
}

// ==========================================================================
// 9. COMPATIBILITY EXPORTS (LOCAL CACHE FALLBACK)
// ==========================================================================
export function getSavedFirebaseConfig() {
  return { ...firebaseConfig };
}

export async function syncAllDataToFirebase(appData) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(appData));
  } catch (_) {}

  if (!isFirebaseReadyForWrites()) {
    return {
      success: false,
      mode: 'offline',
      message: 'Vui lòng đăng nhập để đồng bộ trực tuyến lên Firebase Firestore.'
    };
  }

  try {
    await seedInitialDataIfNeeded(appData);
    return {
      success: true,
      mode: 'firebase',
      message: `Đã đồng bộ dữ liệu lên Firebase Firestore [${firebaseConfig.projectId}]!`
    };
  } catch (error) {
    return {
      success: false,
      mode: 'firebase',
      message: `Lỗi đồng bộ Firebase: ${error.message}`
    };
  }
}
