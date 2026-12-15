/**
 * HỆ THỐNG QUẢN LÝ CLB SINH VIÊN TÌNH NGUYỆN KHOA CNTT - ĐH HẢI PHÒNG
 * File: js/app.js (Pure Vanilla JavaScript)
 * 100% Thuần HTML, CSS và JavaScript - Không TypeScript, Sẵn sàng Deploy Vercel
 * 
 * Tính năng chính:
 * - Đăng nhập / Đăng ký & Phân quyền 3 cấp (Admin, Chủ nhiệm / Quản lý Ban, Sinh viên)
 * - Quản lý Ban / CLB (Ban Truyền thông, Ban Văn nghệ, Ban Hậu cần, Ban Tình nguyện, Ban Chủ nhiệm)
 * - Quản lý Tình nguyện viên, Cấp Thẻ TNV Điện tử & Giấy Chứng Nhận Bằng khen
 * - Quản lý Hoạt động, Quản lý SV tham gia, Điểm danh & Tự động cộng Điểm Rèn Luyện (ĐRL)
 * - Cổng Sinh Viên cá nhân tra cứu ĐRL, lịch sử phong trào & đăng ký hoạt động 1 chạm
 * - Đồng bộ thời gian thực hai chiều với Firebase Firestore
 */

import { INITIAL_DATA } from './data.js';
import {
  firebaseState,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithCredentialsToFirebase,
  registerStudentWithFirebase,
  signOutFirebase,
  subscribeAuthState,
  isFirebaseReadyForWrites,
  checkUserCloudRole,
  fetchUserProfileByUid,
  seedInitialDataIfNeeded,
  subscribeToClubDatabase,
  upsertClubDoc,
  deleteClubDoc,
  upsertMemberDoc,
  deleteMemberDoc,
  upsertCampaignDoc,
  deleteCampaignDoc,
  upsertParticipantDoc,
  deleteParticipantDoc,
  upsertNewsDoc,
  deleteNewsDoc,
  upsertApplicationDoc,
  deleteApplicationDoc,
  upsertNotificationDoc,
  deleteNotificationDoc,
  upsertUserDoc,
  updateUserTrainingPointsDoc,
  deleteUserDoc,
  saveCertFrameSettingDoc,
  sanitizeDocId
} from './firebase-config.js';

// Early forward-declaration to prevent ReferenceError
window.renderCertModal = function(m) {
  if (typeof renderCertModal === 'function') {
    return renderCertModal(m);
  }
};
globalThis.renderCertModal = window.renderCertModal;

let unsubscribeFirestore = null;
let cloudHasBeenSeeded = false;

async function persistCloud(taskFn, errorPrefix = 'Lỗi đồng bộ Firebase') {
  if (!isFirebaseReadyForWrites()) return false;
  try {
    await taskFn();
    cloudHasBeenSeeded = true;
    return true;
  } catch (err) {
    console.error(errorPrefix, err);
    const msg = String(err?.message || err || '');
    if (msg.includes('resource-exhausted') || msg.includes('Quota')) {
      showToast('Firebase đã đạt giới hạn dung lượng/lượt ghi hôm nay. Dữ liệu đã lưu tạm trên máy.', 'warning');
    } else if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
      showToast('Tài khoản hiện tại không đủ quyền ghi thao tác này lên Firebase!', 'error');
    } else {
      showToast(`${errorPrefix}: Đã lưu tạm trên máy, vui lòng kiểm tra kết nối mạng.`, 'warning');
    }
    return false;
  }
}

// ==========================================================================
// STATE TOÀN CỤC CỦA ỨNG DỤNG
// ==========================================================================
let appState = {
  users: [],
  currentUser: null,
  clubs: [],
  members: [],
  campaigns: [],
  applications: [],
  announcements: [],
  notifications: [],
  news: [],
  contacts: [],
  selectedNewsCategory: 'all',
  selectedMemberMajor: 'all',
  notifFilter: 'all',
  currentTab: 'clubs',
  searchQuery: '',
  selectedDepartment: 'all',
  selectedMemberStatus: 'all',
  selectedCampaignStatus: 'all',
  selectedClubForView: 'dept-media',
  activeMemberForCard: null,
  activeMemberForCert: null,
  activeCampaignForDetail: null,
  campAttendeeSearch: '',
  campAttendeeDeptFilter: 'all',
  campAttendeeStatusFilter: 'all'
};

// ==========================================================================
// KHỞI ĐỘNG ỨNG DỤNG (INITIALIZATION & FIREBASE REAL-TIME SYNC)
// ==========================================================================
function startFirestoreRealtimeSync(role, fbUser) {
  if (unsubscribeFirestore) {
    unsubscribeFirestore();
    unsubscribeFirestore = null;
  }

  unsubscribeFirestore = subscribeToClubDatabase({
    role,
    uid: fbUser.uid,
    email: fbUser.email,
    handlers: {
      onClubs: (items) => {
        if (items.length > 0) {
          cloudHasBeenSeeded = true;
          appState.clubs = items.map(c => ({
            ...c,
            leader: c.leader || c.leaderName || 'Đang cập nhật',
            leaderName: c.leader || c.leaderName || 'Đang cập nhật',
            deputyLeader: c.deputyLeader || c.deputy || '',
            deputy: c.deputyLeader || c.deputy || '',
            coverImage: cleanSampleImage(c.coverImage),
            avatar: cleanSampleImage(c.avatar),
            leaderAvatar: cleanSampleImage(c.leaderAvatar)
          }));
          saveToLocalStorage();
          renderClubs();
          renderDepartmentMembersTable();
        }
      },
      onMembers: (items) => {
        if (items.length === 0 && !cloudHasBeenSeeded) return;
        cloudHasBeenSeeded = true;
        appState.members = items.map(m => ({
          ...m,
          avatar: cleanSampleImage(m.avatar)
        }));
        saveToLocalStorage();
        renderMembersTable();
        renderDepartmentMembersTable();
        renderHallOfFame();
        renderStudentPortal();
      },
      onCampaigns: (items) => {
        if (items.length === 0 && !cloudHasBeenSeeded) return;
        cloudHasBeenSeeded = true;
        appState.campaigns = normalizeCampaigns(items).map(cp => ({
          ...cp,
          image: cleanSampleImage(cp.image)
        }));
        if (appState.activeCampaignForDetail) {
          const refreshed = appState.campaigns.find(c => c.id === appState.activeCampaignForDetail.id);
          if (refreshed) {
            appState.activeCampaignForDetail = refreshed;
            renderCampaignDetailModalContent(refreshed);
          } else {
            appState.activeCampaignForDetail = null;
          }
        }
        saveToLocalStorage();
        renderCampaignsList();
        renderStudentPortal();
      },
      onNews: (items) => {
        if (items.length === 0 && !cloudHasBeenSeeded) return;
        cloudHasBeenSeeded = true;
        appState.news = items.map(n => ({
          ...n,
          image: (n.image && n.image.trim()) ? n.image : getDefaultNewsImage(n.id, n.category, n.title)
        }));
        saveToLocalStorage();
        renderNews();
      },
      onContacts: (items) => {
        if (items.length > 0) {
          appState.contacts = items.map(c => ({ ...c, avatar: '' }));
          saveToLocalStorage();
          renderContacts();
        }
      },
      onApplications: (items) => {
        appState.applications = items;
        saveToLocalStorage();
        renderApplicationsTable();
      },
      onUsers: (items) => {
        if (items.length > 0) {
          // Merge cloud users while keeping local fallback passwords only in memory if matched
          const prevMap = new Map(appState.users.map(u => [u.id, u]));
          appState.users = items.map(u => {
            const prev = prevMap.get(u.id);
            return {
              ...u,
              password: prev?.password || ''
            };
          });
          // Ensure currentUser stays fresh
          if (appState.currentUser) {
            const freshMe = appState.users.find(
              u => u.id === appState.currentUser.id || u.ownerUid === fbUser.uid
            );
            if (freshMe) {
              appState.currentUser = { ...appState.currentUser, ...freshMe };
              localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(appState.currentUser));
              updateHeaderUserWidget();
              updateRoleVisibility();
            }
          }
          saveToLocalStorage();
          renderUsersTable();
        }
      },
      onNotifications: (items) => {
        appState.notifications = items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        saveToLocalStorage();
        renderNotifications();
      },
      onCertFrame: (cfg) => {
        appState.customCertFrame = { ...INITIAL_DATA.customCertFrame, ...cfg };
        localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
      }
    }
  });
}

let isManualAuthInProgress = false;

async function handleFirebaseUserSession(fbUser, preferredLocalUser = null) {
  if (!fbUser) {
    if (unsubscribeFirestore) {
      unsubscribeFirestore();
      unsubscribeFirestore = null;
    }
    updateFirebaseIndicator();
    return;
  }

  try {
    const cloudRole = await checkUserCloudRole(fbUser.uid, fbUser.email);

    // Seed dữ liệu ban đầu lên Firestore nếu CSDL còn trống (chỉ admin/manager)
    if (cloudRole === 'admin' || cloudRole === 'manager') {
      await seedInitialDataIfNeeded({
        ...INITIAL_DATA,
        notifications: getDefaultNotifications()
      });
    }

    // Tìm hồ sơ người dùng trên Firestore theo UID
    let profile = await fetchUserProfileByUid(fbUser.uid).catch(() => null);

    if (!profile) {
      const emailLower = String(fbUser.email || '').toLowerCase();
      const emailPrefix = emailLower.split('@')[0];
      const matchedLocal =
        preferredLocalUser ||
        appState.users.find(
          (u) =>
            String(u.email || '').toLowerCase() === emailLower ||
            String(u.username || '').toLowerCase() === emailPrefix ||
            (u.studentId && String(u.studentId).toLowerCase() === emailPrefix)
        ) ||
        INITIAL_DATA.users.find(
          (u) =>
            String(u.email || '').toLowerCase() === emailLower ||
            String(u.username || '').toLowerCase() === emailPrefix
        );

      if (cloudRole === 'admin' && emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        profile = {
          ...(matchedLocal || {}),
          id: 'USR-ADMIN',
          ownerUid: fbUser.uid,
          firebaseUid: fbUser.uid,
          username: 'admin',
          name: matchedLocal?.name || fbUser.displayName || 'Nguyễn Văn Kiên',
          role: 'admin',
          roleTitle: matchedLocal?.roleTitle || 'Tổng phụ trách (Chủ nhiệm CLB)',
          department: matchedLocal?.department || 'Ban Chủ nhiệm',
          studentId: matchedLocal?.studentId || '202211400234',
          faculty: 'Khoa Công nghệ thông tin',
          major: matchedLocal?.major || 'Công nghệ thông tin',
          classGroup: matchedLocal?.classGroup || 'CNTT1.K23',
          email: matchedLocal?.email || fbUser.email || '',
          phone: matchedLocal?.phone || '0912345678',
          avatar: matchedLocal?.avatar || fbUser.photoURL || '',
          trainingPoints: matchedLocal?.trainingPoints || 98
        };
        await upsertUserDoc(profile, false).catch((e) =>
          console.warn('Auto-create admin profile:', e)
        );
      } else {
        const autoMssv = matchedLocal?.studentId || emailPrefix.toUpperCase();
        profile = {
          ...(matchedLocal || {}),
          id: fbUser.uid,
          ownerUid: fbUser.uid,
          firebaseUid: fbUser.uid,
          username: matchedLocal?.username || emailPrefix,
          name: matchedLocal?.name || fbUser.displayName || 'Sinh viên HPUNI',
          role: cloudRole,
          roleTitle:
            matchedLocal?.roleTitle ||
            (cloudRole === 'admin'
              ? 'Tổng phụ trách (Chủ nhiệm CLB)'
              : cloudRole === 'manager'
                ? 'Quản lý Ban CLB'
                : 'Sinh viên Khoa CNTT'),
          department: matchedLocal?.department || 'Ban Hậu cần - Tình nguyện',
          studentId: autoMssv,
          faculty: 'Khoa Công nghệ thông tin',
          major: matchedLocal?.major || 'Công nghệ thông tin',
          classGroup: matchedLocal?.classGroup || 'CNTT1.K26',
          email: matchedLocal?.email || fbUser.email || '',
          phone: matchedLocal?.phone || '',
          avatar: matchedLocal?.avatar || fbUser.photoURL || '',
          trainingPoints: matchedLocal?.trainingPoints || 90
        };
        await upsertUserDoc(profile, cloudRole === 'student').catch((e) =>
          console.warn('Auto-create user profile:', e)
        );
      }
    } else {
      profile = {
        ...(preferredLocalUser || {}),
        ...profile,
        role: cloudRole === 'admin' ? 'admin' : cloudRole === 'manager' ? 'manager' : profile.role || 'student',
        firebaseUid: fbUser.uid,
        ownerUid: fbUser.uid
      };
    }

    appState.currentUser = profile;
    localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(profile));

    // Kết nối lắng nghe thời gian thực với Firebase Firestore
    startFirestoreRealtimeSync(profile.role, fbUser);

    closeModal('modal-auth');
    updateFirebaseIndicator();
    updateHeaderUserWidget();
    updateRoleVisibility();
    renderAllViews();
    const allowedTabs = ROLE_PERMITTED_TABS[profile.role] || [];
    if (!preferredLocalUser || !allowedTabs.includes(appState.currentTab)) {
      switchTab(profile.role === 'student' ? 'student-portal' : 'clubs');
    }
  } catch (err) {
    console.error('Lỗi khởi tạo phiên Firebase:', err);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  loadLocalOrInitialData();
  setupNavigation();
  setupModals();
  setupEventHandlers();

  // Khởi tạo người dùng hiện tại từ bộ nhớ tạm (nếu có)
  initCurrentUser();

  // Lắng nghe trạng thái xác thực Firebase Auth để tự động đồng bộ
  subscribeAuthState((fbUser) => {
    if (isManualAuthInProgress) return;
    if (fbUser) {
      handleFirebaseUserSession(fbUser, appState.currentUser);
    } else {
      updateFirebaseIndicator();
    }
  });

  // Render toàn bộ giao diện theo quyền
  renderAllViews();
  updateRoleVisibility();
  updateHeaderUserWidget();

  // BẮT BUỘC ĐĂNG NHẬP: Mở modal đăng nhập ngay nếu chưa có tài khoản
  if (!appState.currentUser) {
    openAuthModal('login');
  }
});

// Chuẩn hóa dữ liệu campaign để luôn có mảng participants và ID hợp lệ cho từng sinh viên
function normalizeCampaigns(campaignsList) {
  if (!Array.isArray(campaignsList)) return [];
  return campaignsList.map(c => {
    let participants = Array.isArray(c.participants) ? c.participants : [];

    // Tương thích ngược với registeredMembers dạng tên chuỗi cũ
    if (participants.length === 0 && Array.isArray(c.registeredMembers) && c.registeredMembers.length > 0) {
      participants = c.registeredMembers.map((name, i) => {
        const mem = appState.members.find(m => m.name.toLowerCase() === name.toLowerCase());
        return {
          id: 'P-' + c.id + '-' + (i + 1),
          campaignId: c.id,
          memberId: mem ? mem.id : '',
          name: name,
          studentId: mem ? mem.studentId : '2411400' + (i + 10),
          classGroup: mem ? mem.classGroup : 'CNTT1.K25',
          department: mem ? mem.department : 'Ban Hậu cần - Tình nguyện',
          assignedTask: 'Tình nguyện viên hỗ trợ',
          attendanceStatus: c.status === 'completed' ? 'present' : 'registered',
          checkinTime: c.status === 'completed' ? `${c.startDate} 07:30` : '',
          pointsAwarded: c.status === 'completed',
          note: ''
        };
      });
    } else {
      participants = participants.map((p, i) => ({
        ...p,
        id: p.id || ('P-' + c.id + '-' + (i + 1)),
        campaignId: p.campaignId || c.id,
        attendanceStatus: p.attendanceStatus || 'registered',
        pointsAwarded: Boolean(p.pointsAwarded),
        note: p.note || p.notes || ''
      }));
    }

    return {
      ...c,
      trainingPointsReward: Number(c.trainingPointsReward) || 2,
      participants: participants,
      registeredCount: participants.length
    };
  });
}

// ==========================================================================
// QUẢN LÝ LƯU TRỮ DỮ LIỆU CỤC BỘ & FIREBASE
// ==========================================================================
function loadLocalOrInitialData() {
  try {
    const raw = localStorage.getItem('HPUNI_SVTN_LOCAL_DATABASE');
    if (raw) {
      const parsed = JSON.parse(raw);
      appState.users = parsed.users && parsed.users.length > 0 ? parsed.users : [...INITIAL_DATA.users];
      
      // Đồng bộ mật khẩu admin thành admin123
      const adminUser = appState.users.find(u => u.username === 'admin' || u.id === 'USR-ADMIN');
      if (adminUser) {
        adminUser.password = 'admin123';
      }
      
      // Làm sạch dữ liệu ảnh mẫu unsplash cũ và dùng ảnh do user upload thật
      const rawClubs = parsed.clubs && parsed.clubs.length > 0 ? parsed.clubs : [...INITIAL_DATA.clubs];
      appState.clubs = rawClubs.map(c => ({
        ...c,
        coverImage: cleanSampleImage(c.coverImage),
        avatar: cleanSampleImage(c.avatar),
        leaderAvatar: cleanSampleImage(c.leaderAvatar)
      }));

      const rawMembers = parsed.members && parsed.members.length > 0 ? parsed.members : [...INITIAL_DATA.members];
      appState.members = rawMembers.map(m => ({
        ...m,
        avatar: cleanSampleImage(m.avatar)
      }));

      const rawCamps = normalizeCampaigns(parsed.campaigns || INITIAL_DATA.campaigns);
      appState.campaigns = rawCamps.map(cp => ({
        ...cp,
        trainingPointsReward: 2,
        image: cleanSampleImage(cp.image)
      }));

      // Bổ sung Cố vấn / Bí thư LCĐ Khoa CNTT ThS. Quách Duy Thành nếu chưa có
      if (!appState.users.some(u => u.name && u.name.includes('Quách Duy Thành'))) {
        const adv = INITIAL_DATA.users.find(u => u.name && u.name.includes('Quách Duy Thành'));
        if (adv) appState.users.unshift(adv);
      }

      appState.applications = parsed.applications || [...INITIAL_DATA.applications];
      appState.announcements = INITIAL_DATA.announcements;
      appState.notifications = (Array.isArray(parsed.notifications) && parsed.notifications.length > 0)
        ? parsed.notifications
        : getDefaultNotifications();
      appState.news = (parsed.news && parsed.news.length > 0 ? parsed.news : [...(INITIAL_DATA.news || [])]).map(n => ({
        ...n,
        image: (n.image && n.image.trim()) ? n.image : getDefaultNewsImage(n.id, n.category, n.title)
      }));
      const rawContacts = parsed.contacts && parsed.contacts.length > 0 ? parsed.contacts : [...(INITIAL_DATA.contacts || [])];
      appState.contacts = rawContacts.map(c => ({
        ...c,
        avatar: ''
      }));
      if (!appState.contacts.some(c => c.name && c.name.includes('Quách Duy Thành'))) {
        const advC = INITIAL_DATA.contacts.find(c => c.name && c.name.includes('Quách Duy Thành'));
        if (advC) appState.contacts.unshift({ ...advC, avatar: '' });
      }
      
      // Tải cấu hình phôi khung giấy khen tự tải do Admin thiết lập
      try {
        const savedCertFrame = localStorage.getItem('HPUNI_SVTN_CUSTOM_CERT_FRAME');
        if (savedCertFrame) {
          appState.customCertFrame = { ...INITIAL_DATA.customCertFrame, ...JSON.parse(savedCertFrame) };
        } else {
          appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
        }
      } catch (e) {
        appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
      }
      return;
    }
  } catch (e) {
    console.warn("Sử dụng dữ liệu gốc:", e);
  }
  
  appState.users = [...INITIAL_DATA.users];
  appState.clubs = INITIAL_DATA.clubs.map(c => ({
    ...c,
    coverImage: c.coverImage || getDefaultClubImage(c.id),
    avatar: c.avatar || getDefaultClubAvatar(c.id),
    leaderAvatar: c.leaderAvatar || getDefaultAvatar(c.leader || c.leaderName)
  }));
  appState.members = INITIAL_DATA.members.map(m => ({
    ...m,
    avatar: m.avatar || getDefaultAvatar(m.name)
  }));
  appState.campaigns = normalizeCampaigns([...INITIAL_DATA.campaigns]).map(cp => ({
    ...cp,
    trainingPointsReward: 2,
    image: cp.image || getDefaultCampaignImage(cp.id)
  }));
  appState.applications = [...INITIAL_DATA.applications];
  appState.announcements = [...INITIAL_DATA.announcements];
  appState.notifications = getDefaultNotifications();
  appState.news = [...(INITIAL_DATA.news || [])].map(n => ({
    ...n,
    image: (n.image && n.image.trim()) ? n.image : getDefaultNewsImage(n.id, n.category, n.title)
  }));
  appState.contacts = [...(INITIAL_DATA.contacts || [])];
  saveToLocalStorage();
}

// ==========================================================================
// HỆ THỐNG QUẢN LÝ VÀ ĐỔI HÌNH ẢNH THẬT CHO TOÀN BỘ ỨNG DỤNG
// ==========================================================================
// ==========================================================================
// ẢNH HUY HIỆU & HÌNH ẢNH MẶC ĐỊNH VECTOR (THUẦN SVG CỤC BỘ, 0% DÙNG STOCK/UNSPLASH)
// ==========================================================================
function cleanSampleImage(url) {
  if (!url) return '';
  if (url.includes('unsplash.com') || url.includes('dicebear.com') || url.includes('via.placeholder')) {
    return '';
  }
  return url;
}

function getDefaultClubImage(clubId) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
    <defs>
      <linearGradient id="bgG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f2942"/>
        <stop offset="60%" stop-color="#1e3a8a"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="800" height="400" fill="url(#bgG)"/>
    <rect width="800" height="400" fill="url(#grid)"/>
    <circle cx="400" cy="180" r="70" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
    <text x="400" y="190" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="800" fill="#ffffff" text-anchor="middle">CLB SVTN</text>
    <text x="400" y="275" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#93c5fd" letter-spacing="2" text-anchor="middle">KHOA CÔNG NGHỆ THÔNG TIN • ĐH HẢI PHÒNG</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getDefaultClubAvatar(clubId) {
  const initials = {
    'dept-board': 'BCN',
    'dept-logistics-volunteer': 'HCTN',
    'dept-media': 'TT',
    'dept-arts': 'VN'
  }[clubId] || 'CLB';
  const colors = {
    'dept-board': ['#b91c1c', '#dc2626'],
    'dept-logistics-volunteer': ['#15803d', '#16a34a'],
    'dept-media': ['#1d4ed8', '#2563eb'],
    'dept-arts': ['#7e22ce', '#9333ea']
  }[clubId] || ['#0f2942', '#1e3a8a'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${colors[0]}"/>
        <stop offset="100%" stop-color="${colors[1]}"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" rx="36" fill="url(#g)"/>
    <rect x="6" y="6" width="188" height="188" rx="30" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="3"/>
    <text x="100" y="115" font-family="Plus Jakarta Sans, sans-serif" font-size="44" font-weight="800" fill="#ffffff" text-anchor="middle">${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getDefaultCampaignImage(campId, category = '') {
  const cat = category || 'HOẠT ĐỘNG PHONG TRÀO';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
    <defs>
      <linearGradient id="bgC" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#064e3b"/>
        <stop offset="50%" stop-color="#047857"/>
        <stop offset="100%" stop-color="#059669"/>
      </linearGradient>
      <pattern id="dotPattern" width="25" height="25" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill="rgba(255,255,255,0.08)"/>
      </pattern>
    </defs>
    <rect width="800" height="400" fill="url(#bgC)"/>
    <rect width="800" height="400" fill="url(#dotPattern)"/>
    <rect x="50" y="50" width="700" height="300" rx="16" fill="rgba(0,0,0,0.15)" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
    <text x="400" y="165" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#a7f3d0" letter-spacing="3" text-anchor="middle">SỰ KIỆN TÌNH NGUYỆN • KHOA CNTT HPUNI</text>
    <text x="400" y="215" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="800" fill="#ffffff" text-anchor="middle">${escapeHtml(cat.toUpperCase())}</text>
    <text x="400" y="260" font-family="Plus Jakarta Sans, sans-serif" font-size="15" font-weight="600" fill="#d1fae5" text-anchor="middle">Tích lũy Điểm Rèn Luyện &amp; Cống hiến cộng đồng</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getDefaultNewsImage(newsId = '', category = 'Tin tức', title = 'Tin tức CLB') {
  const catText = escapeHtml((category || 'TIN TỨC HOẠT ĐỘNG').toUpperCase());
  const titleText = (title || 'CLB SINH VIÊN TÌNH NGUYỆN KHOA CNTT').toUpperCase();
  const shortTitle = escapeHtml(titleText.length > 50 ? titleText.substring(0, 48) + '...' : titleText);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
    <defs>
      <linearGradient id="newsBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0369a1"/>
        <stop offset="50%" stop-color="#0284c7"/>
        <stop offset="100%" stop-color="#0f2942"/>
      </linearGradient>
      <pattern id="newsGrid" width="30" height="30" patternUnits="userSpaceOnUse">
        <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="800" height="420" fill="url(#newsBg)"/>
    <rect width="800" height="420" fill="url(#newsGrid)"/>
    <rect x="40" y="40" width="720" height="340" rx="16" fill="rgba(0,0,0,0.18)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
    <text x="400" y="140" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#7dd3fc" letter-spacing="3" text-anchor="middle">KHOA CÔNG NGHỆ THÔNG TIN • ĐH HẢI PHÒNG</text>
    <rect x="250" y="165" width="300" height="32" rx="16" fill="#38bdf8" />
    <text x="400" y="186" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="800" fill="#0f172a" text-anchor="middle">${catText}</text>
    <text x="400" y="250" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="800" fill="#ffffff" text-anchor="middle">${shortTitle}</text>
    <text x="400" y="310" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#e0f2fe" text-anchor="middle">CLB Sinh viên Tình nguyện • Tin tức &amp; Phong trào</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getDefaultAvatar(name = '') {
  return '';
}

// Xử lý lỗi load ảnh an toàn, tuyệt đối không hiện icon camera hay vỡ ảnh
window.handleImgError = function(imgElement, type, key) {
  if (!imgElement) return;
  imgElement.onerror = null;
  if (type === 'news' || type === 'news-cover' || type === 'campaign' || type === 'campaign-cover' || type === 'club-cover') {
    imgElement.src = getDefaultNewsImage(key, 'Tin tức', key);
  } else {
    imgElement.style.display = 'none';
  }
};

// State cho Modal Đổi Ảnh
let currentPhotoEditContext = {
  targetType: null, // 'club' | 'campaign' | 'member'
  targetId: null,
  field: null,      // 'coverImage' | 'avatar' | 'leaderAvatar' | 'image'
  title: ''
};

window.openChangePhotoModal = function(targetType, targetId, field, title) {
  if (!appState.currentUser) {
    showToast('Vui lòng đăng nhập để thay đổi hình ảnh!', 'warning');
    window.openAuthModal('login');
    return;
  }

  if (targetType === 'club' || targetType === 'campaign' || targetType === 'news') {
    if (!isUserManager()) {
      showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền đổi ảnh này!', 'warning');
      return;
    }
  } else if (targetType === 'member') {
    const isSelf = (appState.currentUser.studentId && appState.currentUser.studentId === targetId) ||
                   (appState.currentUser.id === targetId) ||
                   (appState.members.some(m => m.id === targetId && (m.studentId === appState.currentUser.studentId || m.name === appState.currentUser.name)));
    if (!isUserManager() && !isSelf) {
      showToast('Bạn chỉ có quyền thay đổi ảnh hồ sơ cá nhân của mình!', 'warning');
      return;
    }
  }

  currentPhotoEditContext = { targetType, targetId, field, title };
  
  let currentVal = '';
  if (targetType === 'club') {
    const club = appState.clubs.find(c => c.id === targetId);
    if (club) currentVal = club[field] || '';
  } else if (targetType === 'campaign') {
    const camp = appState.campaigns.find(c => c.id === targetId);
    if (camp) currentVal = camp[field] || '';
  } else if (targetType === 'member') {
    const mem = appState.members.find(m => m.id === targetId);
    if (mem) currentVal = mem[field] || '';
  } else if (targetType === 'news') {
    const item = appState.news.find(n => n.id === targetId);
    if (item) currentVal = item[field] || '';
  }

  const modalTitle = document.getElementById('change-photo-modal-title');
  if (modalTitle) modalTitle.textContent = `${title || 'Cập Nhật Hình Ảnh'}`;

  const input = document.getElementById('change-photo-url-input');
  if (input) input.value = currentVal;

  const fileInput = document.getElementById('change-photo-file-input');
  if (fileInput) fileInput.value = '';

  const preview = document.getElementById('change-photo-preview-img');
  if (preview) {
    preview.src = currentVal || getDefaultClubAvatar('dept-board');
  }

  openModal('modal-change-photo');
};

function compressImageDataUrl(dataUrl, maxWidth = 900, quality = 0.8) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', quality);
      resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

window.handlePhotoFileUpload = function(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Vui lòng chỉ chọn tệp hình ảnh (JPG, PNG, WEBP, GIF)!', 'warning');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast('Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhẹ hơn!', 'warning');
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    const compressedUrl = await compressImageDataUrl(e.target.result, 900, 0.8);
    const input = document.getElementById('change-photo-url-input');
    if (input) input.value = compressedUrl;
    const preview = document.getElementById('change-photo-preview-img');
    if (preview) preview.src = compressedUrl;
    showToast('Đã tải và tối ưu ảnh thành công! Bấm Lưu Hình Ảnh để đồng bộ Firebase.', 'info');
  };
  reader.onerror = function() {
    showToast('Không thể đọc file ảnh. Vui lòng thử lại!', 'error');
  };
  reader.readAsDataURL(file);
};

window.updatePhotoPreview = function(urlValue) {
  const preview = document.getElementById('change-photo-preview-img');
  if (preview) {
    preview.src = (urlValue || '').trim();
  }
};

window.clearCustomPhoto = async function() {
  const input = document.getElementById('change-photo-url-input');
  if (input) input.value = '';
  const fileInput = document.getElementById('change-photo-file-input');
  if (fileInput) fileInput.value = '';
  const preview = document.getElementById('change-photo-preview-img');
  if (preview) preview.src = '';
  await window.saveChangedPhoto();
};

window.saveChangedPhoto = async function() {
  const input = document.getElementById('change-photo-url-input');
  const newUrl = input ? input.value.trim() : '';

  const { targetType, targetId, field } = currentPhotoEditContext;
  if (!targetType || !targetId || !field) {
    closeModal('modal-change-photo');
    return;
  }

  if (targetType === 'club') {
    const club = appState.clubs.find(c => c.id === targetId);
    if (club) {
      club[field] = newUrl;
      await persistCloud(() => upsertClubDoc(club), 'Lỗi lưu ảnh Ban CLB');
      await triggerDataChange(`Đã cập nhật hình ảnh cho ${club.name}!`);
    }
  } else if (targetType === 'campaign') {
    const camp = appState.campaigns.find(c => c.id === targetId);
    if (camp) {
      if (!isUserAdmin() && camp.status === 'completed') {
        showToast('Hoạt động đã hoàn thành & chốt ĐRL — chỉ Quản trị viên mới có quyền đổi ảnh!', 'warning');
        closeModal('modal-change-photo');
        return;
      }
      camp[field] = newUrl;
      await persistCloud(() => upsertCampaignDoc(camp), 'Lỗi lưu ảnh Hoạt động');
      await triggerDataChange(`Đã cập nhật ảnh hoạt động ${camp.title}!`);
    }
  } else if (targetType === 'member') {
    const mem = appState.members.find(m => m.id === targetId);
    if (mem) {
      mem[field] = newUrl;
      const myUid = firebaseState.firebaseUser?.uid || '';
      const canSyncMemberCard = isUserManager() || (myUid && mem.ownerUid === myUid);
      if (canSyncMemberCard) {
        await persistCloud(() => upsertMemberDoc(mem, !isUserManager()), 'Lỗi lưu ảnh Thành viên');
      }
      if (appState.currentUser && (appState.currentUser.studentId === mem.studentId || appState.currentUser.name === mem.name)) {
        appState.currentUser.avatar = newUrl;
        localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(appState.currentUser));
        await persistCloud(() => upsertUserDoc(appState.currentUser, !isUserAdmin()), 'Lỗi lưu ảnh đại diện tài khoản');
      }
      await triggerDataChange(`Đã cập nhật ảnh cho ${mem.name}!`);
    }
  } else if (targetType === 'news') {
    const newsItem = appState.news.find(n => n.id === targetId);
    if (newsItem) {
      newsItem[field] = newUrl;
      await persistCloud(() => upsertNewsDoc(newsItem), 'Lỗi lưu ảnh Tin tức');
      await triggerDataChange('Đã cập nhật ảnh bài viết tin tức!');
    }
  }

  closeModal('modal-change-photo');
};

function getDefaultNotifications() {
  return [
    {
      id: "NOTIF-01",
      title: "Đơn ứng tuyển CLB mới",
      message: "Sinh viên Hoàng Văn Tuấn (CNTT1.K27) đã nộp đơn ứng tuyển vào Ban Hậu cần - CLB SVTN.",
      time: "10 phút trước",
      timestamp: Date.now() - 10 * 60 * 1000,
      category: "recruitment",
      read: false,
      linkTab: "recruitment",
      icon: ""
    },
    {
      id: "NOTIF-02",
      title: "Chiến dịch sắp bắt đầu",
      message: "Chiến dịch 'Chào Đón Tân Sinh Viên K27' sẽ diễn ra vào sáng mai tại Sảnh Giảng đường B.",
      time: "1 giờ trước",
      timestamp: Date.now() - 60 * 60 * 1000,
      category: "campaign",
      read: false,
      linkTab: "campaigns",
      icon: ""
    },
    {
      id: "NOTIF-03",
      title: "Cộng Điểm Rèn Luyện (+10 ĐRL)",
      message: "BCH Liên Chi Đoàn Khoa CNTT đã phê duyệt cộng ĐRL cho 45 TNV tham gia Mùa Hè Xanh.",
      time: "3 giờ trước",
      timestamp: Date.now() - 3 * 3600 * 1000,
      category: "points",
      read: false,
      linkTab: "student-portal",
      icon: ""
    },
    {
      id: "NOTIF-04",
      title: "Mở đợt ứng tuyển các CLB",
      message: "Khoa CNTT chính thức mở cổng tiếp nhận đơn đăng ký các CLB Tin học, Tiếng Anh và E-Sports.",
      time: "Hôm qua",
      timestamp: Date.now() - 24 * 3600 * 1000,
      category: "system",
      read: true,
      linkTab: "recruitment",
      icon: ""
    },
    {
      id: "NOTIF-05",
      title: "Thông báo Đoàn Khoa CNTT",
      message: "Kế hoạch tổ chức Hội nghị Kiện toàn Ban Chủ nhiệm nhiệm kỳ 2025 - 2026.",
      time: "2 ngày trước",
      timestamp: Date.now() - 48 * 3600 * 1000,
      category: "system",
      read: true,
      linkTab: "clubs",
      icon: ""
    }
  ];
}

function saveToLocalStorage() {
  try {
    localStorage.setItem('HPUNI_SVTN_LOCAL_DATABASE', JSON.stringify({
      users: appState.users,
      clubs: appState.clubs,
      members: appState.members,
      campaigns: appState.campaigns,
      applications: appState.applications,
      notifications: appState.notifications,
      news: appState.news,
      contacts: appState.contacts
    }));
  } catch (err) {
    console.warn("Lỗi khi ghi dữ liệu vào LocalStorage:", err);
  }
}

async function triggerDataChange(message = null) {
  saveToLocalStorage();
  renderAllViews();
  updateRoleVisibility();
  updateHeaderUserWidget();

  
  if (message) {
    showToast(message, 'success');
  }
}

// ==========================================================================
// HỆ THỐNG XÁC THỰC & PHÂN QUYỀN (AUTHENTICATION & RBAC)
// ==========================================================================
function initCurrentUser() {
  const savedUserJson = localStorage.getItem('HPUNI_SVTN_CURRENT_USER');
  if (savedUserJson && savedUserJson !== 'GUEST') {
    try {
      const parsed = JSON.parse(savedUserJson);
      // Tìm lại trong danh sách user mới nhất
      const match = appState.users.find(u => u.id === parsed.id || u.username === parsed.username);
      if (match) {
        appState.currentUser = match;
        return;
      }
    } catch (e) {}
  }
  // Bỏ khách vãng lai: Yêu cầu đăng nhập tài khoản chính thức
  appState.currentUser = null;
}

// ==========================================================================
// ĐỊNH NGHĨA PHÂN QUYỀN TABS & MENU CHẶT CHẼ THEO VAI TRÒ
// ==========================================================================
export const ROLE_PERMITTED_TABS = {
  admin: [
    'clubs',
    'campaigns',
    'news',
    'contact',
    'members',
    'recruitment',
    'halloffame',
    'users-manager'
  ],
  manager: [
    'clubs',
    'campaigns',
    'news',
    'contact',
    'members',
    'recruitment',
    'halloffame'
  ],
  student: [
    'student-portal',
    'clubs',
    'campaigns',
    'news',
    'contact',
    'halloffame'
  ],
  guest: [] // Không cấp tab cho khách vãng lai — bắt buộc đăng nhập
};

export function isTabAllowedForRole(role, tabId) {
  const currentRole = role || 'guest';
  const allowed = ROLE_PERMITTED_TABS[currentRole] || ROLE_PERMITTED_TABS.guest;
  return allowed.includes(tabId);
}

// Kiểm tra quyền
export function isUserAdmin() {
  return appState.currentUser && appState.currentUser.role === 'admin';
}

export function isUserManager() {
  return appState.currentUser && (appState.currentUser.role === 'manager' || appState.currentUser.role === 'admin');
}

export function isUserStudent() {
  return appState.currentUser && appState.currentUser.role === 'student';
}

export function canManageDepartment(deptName) {
  if (!appState.currentUser) return false;
  if (appState.currentUser.role === 'admin') return true;
  if (appState.currentUser.role === 'manager') {
    if (appState.currentUser.department === 'Ban Chủ nhiệm' || appState.currentUser.department === 'Khoa CNTT') return true;
    return appState.currentUser.department === deptName;
  }
  return false;
}

// Cập nhật hiển thị giao diện và thanh menu chặt chẽ theo quyền
function updateRoleVisibility() {
  const role = appState.currentUser ? appState.currentUser.role : 'guest';
  const isStudent = role === 'student';
  const isManagerOrAdmin = role === 'admin' || role === 'manager';
  const isAdmin = role === 'admin';
  const allowedTabs = ROLE_PERMITTED_TABS[role] || ROLE_PERMITTED_TABS.guest;

  // 1. CẬP NHẬT THANH MENU: Xóa hoàn toàn các tab không được phép khỏi thanh menu
  const navTabMap = [
    { id: 'nav-item-clubs', tab: 'clubs' },
    { id: 'nav-item-campaigns', tab: 'campaigns' },
    { id: 'nav-item-news', tab: 'news' },
    { id: 'nav-item-contact', tab: 'contact' },
    { id: 'nav-item-members', tab: 'members' },
    { id: 'nav-item-student-portal', tab: 'student-portal' },
    { id: 'nav-item-recruitment', tab: 'recruitment' },
    { id: 'nav-item-halloffame', tab: 'halloffame' },
    { id: 'nav-item-users-manager', tab: 'users-manager' }
  ];

  navTabMap.forEach(({ id, tab }) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (allowedTabs.includes(tab)) {
      el.style.display = '';
      el.classList.remove('role-hidden');
    } else {
      el.style.display = 'none';
      el.classList.add('role-hidden');
    }
  });

  // Tùy biến nhãn menu Campaigns:
  // Sinh viên / Khách: "Sự Kiện Hoạt Động"
  // Cán bộ / Admin: "Sự Kiện & Điểm Danh"
  const campNavBtn = document.querySelector('#nav-item-campaigns button');
  if (campNavBtn) {
    campNavBtn.textContent = (isStudent || role === 'guest') ? 'Sự Kiện Hoạt Động' : 'Sự Kiện & Điểm Danh';
  }

  // Tùy biến tiêu đề tab Campaigns
  const campHeaderTitle = document.getElementById('campaigns-tab-title');
  const campHeaderSub = document.getElementById('campaigns-tab-subtitle');
  if (campHeaderTitle) {
    campHeaderTitle.textContent = (isStudent || role === 'guest')
      ? 'Hoạt Động Phong Trào & Sự Kiện Tình Nguyện'
      : 'Hoạt Động Phong Trào, Quản Lý Sinh Viên & Điểm Danh';
  }
  if (campHeaderSub) {
    campHeaderSub.textContent = (isStudent || role === 'guest')
      ? 'Đăng ký tham gia hoạt động tình nguyện để cống hiến cho cộng đồng và tích lũy Điểm Rèn Luyện (ĐRL)'
      : 'Quản lý danh sách SV tham gia, thực hiện điểm danh và tự động cộng Điểm Rèn Luyện';
  }

  // 2. ẨN/HIỆN NÚT ĐỔI ẢNH (Chỉ Manager & Admin)
  document.querySelectorAll('.btn-change-photo-badge, .btn-change-avatar-mini').forEach(btn => {
    btn.style.display = isManagerOrAdmin ? '' : 'none';
  });

  // 3. ẨN/HIỆN CÁC PHẦN CHỈ DÀNH CHO ADMIN
  document.querySelectorAll('.role-admin-only').forEach(el => {
    if (isAdmin) {
      el.style.display = '';
      el.classList.remove('role-hidden');
    } else {
      el.style.display = 'none';
      el.classList.add('role-hidden');
    }
  });

  // 4. ẨN/HIỆN CÁC PHẦN DÀNH CHO CÁN BỘ QUẢN LÝ VÀ ADMIN
  document.querySelectorAll('.role-manager-allowed').forEach(el => {
    if (isManagerOrAdmin) {
      el.style.display = '';
      el.classList.remove('role-hidden');
    } else {
      el.style.display = 'none';
      el.classList.add('role-hidden');
    }
  });

  // 5. CẬP NHẬT LIÊN KẾT FOOTER
  const footerMem = document.getElementById('footer-link-members');
  if (footerMem) {
    footerMem.style.display = isManagerOrAdmin ? '' : 'none';
  }
  const footerPortal = document.getElementById('footer-link-student-portal');
  if (footerPortal) {
    footerPortal.style.display = (role === 'guest') ? 'none' : '';
  }

  // 6. NẾU USER ĐANG ĐỨNG TẠI TAB BỊ CẤM, TỰ ĐỘNG CHUYỂN VỀ TAB HỢP LỆ
  if (!allowedTabs.includes(appState.currentTab)) {
    const defaultTab = isStudent ? 'student-portal' : 'clubs';
    switchTab(defaultTab);
  }
}

// Render thanh chuyển đổi vai trò nhanh (đã gỡ bỏ khỏi giao diện)
function renderRoleQuickBar() {
  // Đã gỡ bỏ theo yêu cầu
}

// Chuyển đổi tác nhân kiểm thử nhanh 1 chạm
window.quickSwitchActor = function(actorKey) {
  let targetUser = appState.users.find(u => u.id === actorKey || u.username === actorKey);
  
  if (!targetUser) {
    if (actorKey === 'USR-ADMIN') {
      targetUser = appState.users.find(u => u.role === 'admin') || appState.users[0];
    } else if (actorKey === 'USR-DEPUTY') {
      targetUser = appState.users.find(u => (u.roleTitle && u.roleTitle.includes('Phó')) || (u.name && u.name.includes('Mai Phương'))) || appState.users[1];
    } else if (actorKey === 'USR-LOGISTICS-LEADER') {
      targetUser = appState.users.find(u => u.department && u.department.includes('Hậu cần') && u.role === 'manager');
    } else if (actorKey === 'USR-MEDIA-LEADER') {
      targetUser = appState.users.find(u => u.department === 'Ban Truyền thông' && u.role === 'manager');
    } else if (actorKey === 'USR-ARTS-LEADER') {
      targetUser = appState.users.find(u => u.department === 'Ban Văn nghệ' && u.role === 'manager');
    } else if (actorKey === 'USR-STUDENT-01') {
      targetUser = appState.users.find(u => u.role === 'student') || appState.users.find(u => u.username === '2611400199');
    }
  }

  if (!targetUser) {
    showToast('Chưa tìm thấy tài khoản tương ứng, hãy đăng nhập qua Modal!', 'warning');
    return;
  }

  appState.currentUser = targetUser;
  localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(targetUser));

  renderRoleQuickBar();
  updateHeaderUserWidget();
  updateRoleVisibility();
  renderAllViews();

  showToast(`Chuyển vai trò thành công: ${targetUser.name} [${targetUser.roleTitle || targetUser.role}]`, 'success');
  
  if (targetUser.role === 'student') {
    switchTab('student-portal');
  }
};

window.quickFillLogin = function(username, password) {
  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  if (uInput) uInput.value = username;
  if (pInput) pInput.value = password;
  showToast(`Đã chọn tài khoản: ${username}. Bấm "Đăng Nhập Hệ Thống" để tiếp tục!`, 'info');
};

// Ẩn/Hiện Mật khẩu trong Cổng Đăng Nhập
window.toggleLoginPasswordVisibility = function() {
  const pInput = document.getElementById('login-password');
  const btn = document.getElementById('btn-toggle-login-pwd');
  if (!pInput) return;
  if (pInput.type === 'password') {
    pInput.type = 'text';
    if (btn) btn.textContent = 'Ẩn';
  } else {
    pInput.type = 'password';
    if (btn) btn.textContent = 'Hiện';
  }
};

// Mở Modal Thông Tin Liên Hệ Quản Trị Viên Khi Cần Cấp Tài Khoản
window.showAdminContactModal = function() {
  openModal('modal-admin-contact');
};

// Cập nhật thông tin người dùng trên thanh Header
function updateHeaderUserWidget() {
  const avatarEl = document.getElementById('header-user-avatar');
  const nameEl = document.getElementById('header-user-name');
  const roleTagEl = document.getElementById('header-user-role-tag');
  const subtextEl = document.getElementById('header-user-subtext');
  const btnAuthText = document.getElementById('btn-auth-text');
  const btnLogout = document.getElementById('btn-logout');

  if (!appState.currentUser) {
    if (avatarEl) {
      avatarEl.textContent = 'SV';
      avatarEl.style.background = 'rgba(255, 255, 255, 0.15)';
    }
    if (nameEl) nameEl.textContent = 'Khách vãng lai';
    if (roleTagEl) {
      roleTagEl.className = 'user-role-tag';
      roleTagEl.textContent = 'Chưa đăng nhập';
    }
    if (subtextEl) subtextEl.textContent = 'Khoa Công Nghệ Thông Tin - HPUNI';
    if (btnAuthText) btnAuthText.textContent = 'Đăng nhập / Đăng ký';
    if (btnLogout) btnLogout.style.display = 'none';
    return;
  }

  const u = appState.currentUser;
  if (btnLogout) btnLogout.style.display = '';
  if (btnAuthText) btnAuthText.textContent = 'Đổi tài khoản';

  if (avatarEl) avatarEl.style.display = 'none';

  if (nameEl) nameEl.textContent = u.name;

  if (roleTagEl) {
    roleTagEl.className = 'user-role-tag';
    if (u.role === 'admin') {
      roleTagEl.classList.add('role-admin');
      roleTagEl.textContent = 'Quản trị viên';
    } else if (u.role === 'manager') {
      roleTagEl.classList.add('role-manager');
      roleTagEl.textContent = u.department || 'Quản lý Ban';
    } else {
      roleTagEl.classList.add('role-student');
      roleTagEl.textContent = 'Sinh viên';
    }
  }

  if (subtextEl) {
    subtextEl.textContent = u.role === 'admin' 
      ? 'Ban Quản Trị Hệ Thống' 
      : (u.studentId ? `MSSV: ${u.studentId}` : (u.department || 'Khoa CNTT'));
  }
}

// Đăng nhập nhanh cho trải nghiệm & kiểm thử
window.quickLoginAs = function(userId) {
  const user = appState.users.find(u => u.id === userId);
  if (!user) {
    showToast('Không tìm thấy tài khoản người dùng!', 'error');
    return;
  }
  appState.currentUser = user;
  localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(user));
  
  closeModal('modal-auth');
  updateHeaderUserWidget();
  updateRoleVisibility();
  renderAllViews();
  
  // Tự động chuyển tab phù hợp
  if (user.role === 'student') {
    switchTab('student-portal');
    showToast(`Đã chuyển sang tài khoản Sinh viên: ${user.name} (${user.studentId})`, 'success');
  } else if (user.role === 'manager') {
    switchTab('clubs');
    showToast(`Đã chuyển sang tài khoản Quản lý: ${user.name} (${user.department})`, 'success');
  } else {
    switchTab('clubs');
    showToast(`Đã đăng nhập Quản Trị Viên (Admin) - Toàn quyền hệ thống`, 'success');
  }
};

// Mở Cổng Đăng nhập Hệ Thống (Tài khoản do Quản trị viên cấp)
window.openAuthModal = function(tab = 'login') {
  if (typeof window.switchAuthTab === 'function') {
    window.switchAuthTab(tab);
  }
  openModal('modal-auth');
};

window.switchAuthTab = function(tab = 'login') {
  const loginBtn = document.getElementById('auth-tab-btn-login');
  const regBtn = document.getElementById('auth-tab-btn-register');
  const formLogin = document.getElementById('form-login');
  const formReg = document.getElementById('form-register-student');

  if (tab === 'register') {
    if (loginBtn) loginBtn.classList.remove('active');
    if (regBtn) regBtn.classList.add('active');
    if (formLogin) {
      formLogin.style.display = 'none';
      formLogin.classList.remove('active');
    }
    if (formReg) {
      formReg.style.display = 'block';
      formReg.classList.add('active');
    }
  } else {
    if (regBtn) regBtn.classList.remove('active');
    if (loginBtn) loginBtn.classList.add('active');
    if (formReg) {
      formReg.style.display = 'none';
      formReg.classList.remove('active');
    }
    if (formLogin) {
      formLogin.style.display = 'block';
      formLogin.classList.add('active');
    }
  }
};

window.handleStudentRegister = async function(event) {
  if (event) event.preventDefault();

  const nameInput = document.getElementById('reg-fullname');
  const mssvInput = document.getElementById('reg-mssv');
  const classInput = document.getElementById('reg-class');
  const majorInput = document.getElementById('reg-major');
  const deptInput = document.getElementById('reg-department');
  const phoneInput = document.getElementById('reg-phone');
  const emailInput = document.getElementById('reg-email');
  const pwdInput = document.getElementById('reg-password');
  const pwdConfirmInput = document.getElementById('reg-password-confirm');

  const fullName = nameInput ? nameInput.value.trim() : '';
  const mssv = mssvInput ? mssvInput.value.trim() : '';
  const classGroup = classInput ? classInput.value.trim() : '';
  const major = majorInput ? majorInput.value : 'Công nghệ thông tin';
  const department = deptInput ? deptInput.value : 'Ban Hậu cần - Tình nguyện';
  const phone = phoneInput ? phoneInput.value.trim() : '';
  const email = emailInput ? emailInput.value.trim() : '';
  const password = pwdInput ? pwdInput.value : '';
  const passwordConfirm = pwdConfirmInput ? pwdConfirmInput.value : '';

  if (!fullName || !mssv || !classGroup || !phone || !email || !password) {
    showToast('Vui lòng điền đầy đủ các thông tin bắt buộc (*)', 'warning');
    return;
  }

  if (password.length < 3) {
    showToast('Mật khẩu tối thiểu phải từ 3 ký tự trở lên!', 'warning');
    return;
  }

  if (password !== passwordConfirm) {
    showToast('Mật khẩu và xác nhận mật khẩu không trùng khớp!', 'warning');
    return;
  }

  const reservedNames = ['admin', 'kien.admin', 'phuong.pcn', 'nam.media', 'minh.haucan', 'linh.vannghe'];
  if (reservedNames.includes(mssv.toLowerCase())) {
    showToast('Tên đăng nhập này thuộc quyền quản trị hệ thống, vui lòng nhập đúng Mã số sinh viên của bạn!', 'warning');
    return;
  }

  const existingUser = appState.users.find(u =>
    (u.studentId && u.studentId.toUpperCase() === mssv.toUpperCase()) ||
    (u.username && u.username.toLowerCase() === mssv.toLowerCase())
  );

  if (existingUser) {
    showToast(`MSSV [${mssv}] đã có tài khoản trên hệ thống. Hãy đăng nhập!`, 'warning');
    window.switchAuthTab('login');
    const uInput = document.getElementById('login-username');
    if (uInput) uInput.value = mssv;
    return;
  }

  const submitBtn = document.querySelector('#form-register-student button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.textContent : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang đăng ký & đồng bộ Firebase...';
  }

  isManualAuthInProgress = true;
  try {
    // Tạo tài khoản xác thực trực tiếp trên Firebase Auth để đồng bộ dữ liệu
    const fbReg = await registerStudentWithFirebase(mssv, password, fullName);
    if (!fbReg.success && fbReg.code === 'auth/email-already-in-use') {
      showToast(fbReg.message, 'warning');
      window.switchAuthTab('login');
      const uInput = document.getElementById('login-username');
      if (uInput) uInput.value = mssv;
      return;
    }

    const fbUid = fbReg.success && fbReg.user ? fbReg.user.uid : null;
    const todayIso = new Date().toISOString().split('T')[0];
    const newUser = {
      id: fbUid || sanitizeDocId('USR-' + mssv.toUpperCase(), 'USR'),
      ownerUid: fbUid || sanitizeDocId('USR-' + mssv.toUpperCase(), 'USR'),
      firebaseUid: fbUid || '',
      username: mssv.toLowerCase(),
      password: password,
      name: fullName,
      studentId: mssv.toUpperCase(),
      role: 'student',
      roleTitle: 'Sinh viên Khoa CNTT',
      faculty: 'Khoa Công nghệ thông tin',
      major: major,
      classGroup: classGroup,
      department: department,
      phone: phone,
      email: email,
      avatar: '',
      trainingPoints: 90,
      createdAt: todayIso
    };

    appState.users.push(newUser);
    if (fbUid) {
      await persistCloud(() => upsertUserDoc(newUser, true), 'Lỗi lưu tài khoản Sinh viên lên Firebase');
    }

    // Thêm hồ sơ thành viên/sinh viên nếu chưa có
    const existingMem = appState.members.find(m => m.studentId && m.studentId.toUpperCase() === mssv.toUpperCase());
    if (!existingMem) {
      const newMem = {
        id: sanitizeDocId('HPUNI-V' + Date.now().toString().slice(-5), 'HPUNI-V'),
        ownerUid: newUser.ownerUid,
        name: fullName,
        studentId: mssv.toUpperCase(),
        faculty: 'Khoa Công nghệ thông tin',
        classGroup: classGroup,
        major: major,
        department: department,
        role: 'Thành viên / Sinh viên',
        status: 'active',
        phone: phone,
        email: email,
        avatar: '',
        trainingPoints: 90,
        campaignsCount: 0,
        joinDate: todayIso,
        notes: 'Đăng ký tài khoản trực tuyến'
      };
      appState.members.push(newMem);
      if (fbUid) {
        await persistCloud(() => upsertMemberDoc(newMem, true), 'Lỗi lưu hồ sơ Thành viên lên Firebase');
      }
    }

    appState.currentUser = newUser;
    localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(newUser));
    saveToLocalStorage();

    if (fbReg.success && fbReg.user) {
      startFirestoreRealtimeSync('student', fbReg.user);
    }

    if (document.getElementById('form-register-student')) {
      document.getElementById('form-register-student').reset();
    }

    closeModal('modal-auth');
    updateFirebaseIndicator();
    updateRoleVisibility();
    updateHeaderUserWidget();
    renderAllViews();
    switchTab('student-portal');

    if (!fbReg.success && fbReg.code === 'auth/operation-not-allowed') {
      showToast(`Đăng ký thành công cho ${fullName} (lưu tạm cục bộ). Hãy bật Email/Password trong Firebase Console để đồng bộ Cloud!`, 'warning');
    } else {
      showToast(`Đăng ký tài khoản sinh viên thành công & đã đồng bộ Firebase! Chào mừng ${fullName}.`, 'success');
    }
  } finally {
    isManualAuthInProgress = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }
  }
};

window.handleLogout = async function() {
  if (unsubscribeFirestore) {
    unsubscribeFirestore();
    unsubscribeFirestore = null;
  }
  cloudHasBeenSeeded = false;
  await signOutFirebase();
  appState.currentUser = null;
  localStorage.removeItem('HPUNI_SVTN_CURRENT_USER');
  updateFirebaseIndicator();
  updateHeaderUserWidget();
  updateRoleVisibility();
  renderAllViews();
  showToast('Đã đăng xuất tài khoản thành công. Vui lòng đăng nhập lại để tiếp tục sử dụng hệ thống!', 'info');
  window.openAuthModal('login');
};

window.handleRegisterRoleChange = function(role) {
  const deptSelect = document.getElementById('reg-dept');
  if (deptSelect) {
    if (role === 'manager') {
      deptSelect.value = 'Ban Truyền thông';
    }
  }
};

// ==========================================================================
// ĐIỀU HƯỚNG TABS (SPA NAVIGATION)
// ==========================================================================
function setupNavigation() {
  const navBtns = document.querySelectorAll('[data-tab-target]');
  navBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetTab = btn.getAttribute('data-tab-target');
      switchTab(targetTab);
    });
  });
}

export function switchTab(tabId) {
  if (!appState.currentUser) {
    showToast('Vui lòng đăng nhập tài khoản để truy cập hệ thống!', 'warning');
    openAuthModal('login');
    return;
  }

  const role = appState.currentUser.role;
  const allowed = ROLE_PERMITTED_TABS[role] || [];

  // Kiểm tra quyền nghiêm ngặt: Nếu không được phép, chặn và cảnh báo
  if (!allowed.includes(tabId)) {
    if (tabId === 'student-portal') {
      showToast('Cổng Sinh Viên & Điểm Rèn Luyện chỉ dành riêng cho tài khoản Sinh viên!', 'warning');
    } else if (tabId === 'users-manager') {
      showToast('Khu vực Quản Lý & Phân Quyền chỉ dành cho Quản Trị Viên (Admin) Khoa CNTT!', 'error');
    } else if (tabId === 'members' || tabId === 'recruitment') {
      showToast('Chức năng này chỉ dành cho Ban Quản Lý và Quản Trị Viên!', 'warning');
    } else {
      showToast('Bạn không có quyền truy cập chức năng này!', 'warning');
    }
    tabId = (role === 'student') ? 'student-portal' : 'clubs';
  }

  appState.currentTab = tabId;
  
  // Cập nhật class active cho menu
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
    const btn = item.querySelector('[data-tab-target]');
    if (btn && btn.getAttribute('data-tab-target') === tabId) {
      item.classList.add('active');
    }
  });

  // Ẩn/hiện nội dung tab
  document.querySelectorAll('.tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });
  const activePane = document.getElementById(`tab-${tabId}`);
  if (activePane) {
    activePane.classList.add('active');
  }

  // Render lại dữ liệu cho tab tương ứng
  if (tabId === 'clubs') renderClubs();
  if (tabId === 'members') renderMembersTable();
  if (tabId === 'campaigns') renderCampaignsList();
  if (tabId === 'news') renderNews();
  if (tabId === 'contact') renderContacts();
  if (tabId === 'student-portal') renderStudentPortal();
  if (tabId === 'recruitment') renderApplicationsTable();
  if (tabId === 'halloffame') renderHallOfFame();
  if (tabId === 'users-manager') renderUsersTable();

  // Đảm bảo hiển thị chuẩn các nút theo quyền
  updateRoleVisibility();
}
window.switchTab = switchTab;

// ==========================================================================
// RENDER TOÀN BỘ CÁC VIEW
// ==========================================================================
function renderAllViews() {
  renderClubs();
  renderMembersTable();
  renderCampaignsList();
  renderNews();
  renderContacts();
  renderStudentPortal();
  renderApplicationsTable();
  renderHallOfFame();
  renderUsersTable();
  renderNotifications();

  // Cập nhật lại các modal chi tiết đang mở (nếu có)
  if (appState.activeMemberForCard && typeof window.renderEcardModal === 'function') {
    const updated = appState.members.find(m => m.id === appState.activeMemberForCard.id);
    if (updated) {
      appState.activeMemberForCard = updated;
      window.renderEcardModal(updated);
    }
  }
  if (appState.activeMemberForCert && typeof window.renderCertModal === 'function') {
    const updated = appState.members.find(m => m.id === appState.activeMemberForCert.id);
    if (updated) {
      appState.activeMemberForCert = updated;
      window.renderCertModal(updated);
    }
  }
  if (appState.activeCampaignForDetail && typeof renderCampaignDetailModalContent === 'function') {
    const updated = appState.campaigns.find(c => c.id === appState.activeCampaignForDetail.id);
    if (updated) {
      appState.activeCampaignForDetail = updated;
      renderCampaignDetailModalContent(updated);
    }
  }
}

// ==========================================================================
// 1. QUẢN LÝ CÁC BAN & CÂU LẠC BỘ (CLUBS / DEPARTMENTS)
// ==========================================================================
function renderClubs() {
  const container = document.getElementById('clubs-cards-container');
  if (!container) return;

  container.innerHTML = appState.clubs.map(club => {
    const deptMembers = appState.members.filter(m => m.department === club.name);
    const memberCount = deptMembers.length > 0 ? deptMembers.length : (club.memberCount || 10);
    const avgPts = deptMembers.length > 0 
      ? Math.round(deptMembers.reduce((sum, m) => sum + (Number(m.trainingPoints) || 92), 0) / deptMembers.length)
      : 92;

    const leaderName = club.leader || club.leaderName || 'Nguyễn Văn Kiên';
    const leaderRole = club.leaderRole || (club.name === 'Ban Chủ nhiệm' ? 'Chủ nhiệm CLB' : 'Trưởng ban');
    const isSelected = appState.selectedClubForView === club.id;
    const canEdit = isUserAdmin() || (isUserManager() && canManageDepartment(club.name));

    const initials = club.icon || (club.name ? club.name.split(/\s+/).map(w => w[0]).join('').substring(0, 3).toUpperCase() : 'CLB');

    return `
      <div class="club-card ${isSelected ? 'selected' : ''}" id="club-card-${club.id}">
        <div class="club-card-header" style="padding-top:1.25rem;">
          <div style="flex:1; min-width:0;">
            <div class="club-name" style="font-size:1.15rem; font-weight:700; color:var(--primary-dark);">${escapeHtml(club.name)}</div>
            <div class="club-leader-badge-row" style="margin-top:4px;">
              <span class="badge ${getDeptBadgeClass(club.name)}">${escapeHtml(leaderRole)}: <strong>${escapeHtml(leaderName)}</strong></span>
            </div>
          </div>
        </div>

        ${club.slogan ? `
          <div style="padding:0.5rem 1.25rem; font-size:0.8rem; font-style:italic; color:var(--primary-dark); background:rgba(2,132,199,0.06); border-bottom:1px solid var(--border-color);">
            "${escapeHtml(club.slogan)}"
          </div>
        ` : ''}

        <div class="club-description">
          ${escapeHtml(club.description)}
        </div>

        <div class="club-stats-row">
          <div class="club-stat-box">
            <span class="club-stat-val">${memberCount}</span>
            <span class="club-stat-lbl">Tình nguyện viên</span>
          </div>
          <div class="club-stat-box">
            <span class="club-stat-val" style="color:var(--success);">${avgPts} ĐRL</span>
            <span class="club-stat-lbl">Điểm RL Trung bình</span>
          </div>
          <div class="club-stat-box">
            <span class="club-stat-val" style="color:var(--primary);">${escapeHtml(club.established || '2020')}</span>
            <span class="club-stat-lbl">Năm thành lập</span>
          </div>
        </div>

        <div class="club-actions" style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem;">
          <button class="btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline-primary'}" onclick="window.selectDepartmentForView('${escapeJsAttr(club.name)}')">
            Xem SV Ban (${memberCount})
          </button>
          <div style="display:flex; gap:0.35rem;">
            ${canEdit ? `
              <button class="btn btn-sm btn-secondary" onclick="window.openEditClubModal('${club.id}')" title="Sửa thông tin Ban">
                Sửa
              </button>
            ` : ''}
            ${isUserAdmin() && appState.clubs.length > 1 ? `
              <button class="btn btn-sm btn-danger" onclick="window.deleteClub('${club.id}')" title="Xóa Ban này">Xóa</button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Cập nhật dropdown chọn ban
  const deptSelect = document.getElementById('dept-switch-select');
  if (deptSelect) {
    deptSelect.innerHTML = appState.clubs.map(c => `
      <option value="${c.name}" ${appState.selectedDepartment === c.name ? 'selected' : ''}>${c.name}</option>
    `).join('');
  }

  renderDepartmentMembersTable();
}

window.selectDepartmentForView = function(deptName) {
  appState.selectedDepartment = deptName;
  const matchedClub = appState.clubs.find(c => c.name === deptName);
  if (matchedClub) {
    appState.selectedClubForView = matchedClub.id;
  }
  
  // Highlight card
  document.querySelectorAll('.club-card').forEach(card => card.classList.remove('selected'));
  if (matchedClub) {
    const cardEl = document.getElementById(`club-card-${matchedClub.id}`);
    if (cardEl) cardEl.classList.add('selected');
  }

  renderDepartmentMembersTable();

  const titleEl = document.getElementById('dept-member-title');
  if (titleEl) {
    titleEl.textContent = `Danh Sách Tình Nguyện Viên: ${deptName}`;
  }

  // Cuộn nhẹ xuống bảng thành viên
  const sec = document.getElementById('department-members-section');
  if (sec) {
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

function renderDepartmentMembersTable() {
  const tbody = document.getElementById('dept-members-table-body');
  if (!tbody) return;

  const currentDept = appState.selectedDepartment === 'all' ? (appState.clubs[0] ? appState.clubs[0].name : 'Ban Truyền thông') : appState.selectedDepartment;
  const filtered = appState.members.filter(m => m.department === currentDept);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted);">
          Chưa có sinh viên nào trong ${escapeHtml(currentDept)}. Bấm "Thêm SV Vào Ban Này" để thêm mới.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(m => {
    const canManage = isUserAdmin() || (isUserManager() && canManageDepartment(m.department));
    const hasPhoto = m.avatar && m.avatar.trim() && !m.avatar.includes('data:image/svg');

    return `
      <tr>
        <td>
          <div class="member-cell" style="display:flex; gap:0.6rem; align-items:center;">
            ${hasPhoto ? `
              <div class="member-avatar-wrap" onclick="window.openChangePhotoModal('member', '${m.id}', 'avatar', 'Ảnh thẻ ${escapeJsAttr(m.name)}')" title="Nhấp để đổi ảnh thẻ">
                <img class="member-avatar-img" src="${m.avatar}" alt="${escapeHtml(m.name)}" onerror="this.style.display='none'" style="width:36px; height:36px; object-fit:cover; border-radius:6px;" />
              </div>
            ` : ''}
            <div>
              <div class="member-name">${escapeHtml(m.name)}</div>
              <div class="member-meta">MSSV: <strong>${escapeHtml(m.studentId)}</strong></div>
            </div>
          </div>
        </td>
        <td>
          <strong>${escapeHtml(m.classGroup)}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(m.faculty || 'Khoa CNTT')}</div>
        </td>
        <td>
          <span class="badge ${getDeptBadgeClass(m.department)}">${escapeHtml(m.department)}</span>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(m.role)}</div>
        </td>
        <td>
          <div style="font-size:0.8rem;">SĐT: ${escapeHtml(m.phone)}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">Email: ${escapeHtml(m.email)}</div>
        </td>
        <td style="text-align:center;">
          <strong style="color:var(--success); font-size:1.05rem;">${m.trainingPoints || 90}</strong>
          <span style="font-size:0.75rem; color:var(--text-muted);"> ĐRL</span>
        </td>
        <td style="text-align:center;">
          <span class="badge badge-primary">${m.campaignsCount || 0} hoạt động</span>
        </td>
        <td>
          <span class="badge ${m.status === 'active' ? 'badge-success' : 'badge-secondary'}">
            ${m.status === 'active' ? 'Đang hoạt động' : 'Tạm nghỉ'}
          </span>
        </td>
        <td style="text-align:right;">
          <div class="table-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCard('${m.id}')" title="Thẻ TNV">Thẻ</button>
            <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCert('${m.id}')" title="Bằng khen">Bằng Khen</button>
            ${canManage ? `
              <button class="btn btn-sm btn-secondary" onclick="window.openEditMemberModal('${m.id}')" title="Sửa">Sửa</button>
              <button class="btn btn-sm btn-danger" onclick="window.deleteMember('${m.id}')" title="Xóa">Xóa</button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 2. QUẢN LÝ THÀNH VIÊN TOÀN CLB (MEMBERS)
// ==========================================================================
function renderMembersTable() {
  const tbody = document.getElementById('members-table-body');
  if (!tbody) return;

  const search = appState.searchQuery.toLowerCase().trim();
  const deptFilter = appState.selectedDepartment;
  const statusFilter = appState.selectedMemberStatus;
  const majorFilter = appState.selectedMemberMajor || 'all';

  const filtered = appState.members.filter(m => {
    const matchesSearch = !search || 
      m.name.toLowerCase().includes(search) || 
      m.studentId.toLowerCase().includes(search) ||
      (m.classGroup && m.classGroup.toLowerCase().includes(search)) ||
      (m.phone && m.phone.includes(search));

    const matchesDept = deptFilter === 'all' || m.department === deptFilter;
    const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
    const matchesMajor = majorFilter === 'all' || m.major === majorFilter;

    return matchesSearch && matchesDept && matchesStatus && matchesMajor;
  });

  const countEl = document.getElementById('member-filtered-count');
  if (countEl) {
    countEl.textContent = `${filtered.length} / ${appState.members.length} thành viên`;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted);">
          Không tìm thấy tình nguyện viên nào phù hợp với điều kiện tìm kiếm.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(m => {
    const canManage = isUserAdmin() || (isUserManager() && canManageDepartment(m.department));
    const hasPhoto = m.avatar && m.avatar.trim() && !m.avatar.includes('data:image/svg');

    return `
      <tr>
        <td>
          <div class="member-cell" style="display:flex; gap:0.6rem; align-items:center;">
            ${hasPhoto ? `
              <div class="member-avatar-wrap" onclick="window.openChangePhotoModal('member', '${m.id}', 'avatar', 'Ảnh thẻ ${escapeJsAttr(m.name)}')" title="Nhấp để đổi ảnh thẻ">
                <img class="member-avatar-img" src="${m.avatar}" alt="${escapeHtml(m.name)}" onerror="this.style.display='none'" style="width:36px; height:36px; object-fit:cover; border-radius:6px;" />
              </div>
            ` : ''}
            <div>
              <div class="member-name">${escapeHtml(m.name)}</div>
              <div class="member-meta">MSSV: <strong>${escapeHtml(m.studentId)}</strong></div>
            </div>
          </div>
        </td>
        <td>
          <strong>${escapeHtml(m.classGroup)}</strong>
          <div style="font-size:0.75rem; color:#0284c7; font-weight:600;">Ngành: ${escapeHtml(m.major || 'Công nghệ thông tin')}</div>
        </td>
        <td>
          <span class="badge ${getDeptBadgeClass(m.department)}">${escapeHtml(m.department)}</span>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(m.role)}</div>
        </td>
        <td>
          <div style="font-size:0.8rem;">SĐT: ${escapeHtml(m.phone)}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">Email: ${escapeHtml(m.email)}</div>
        </td>
        <td style="text-align:center;">
          <span class="badge badge-primary">${m.campaignsCount || 0} hoạt động</span>
        </td>
        <td style="text-align:center;">
          <strong style="color:var(--success); font-size:1.1rem;">${m.trainingPoints || 90}</strong>
          <span style="font-size:0.75rem; color:var(--text-muted);"> ĐRL</span>
        </td>
        <td>
          <span class="badge ${m.status === 'active' ? 'badge-success' : 'badge-secondary'}">
            ${m.status === 'active' ? 'Đang sinh hoạt' : 'Tạm nghỉ'}
          </span>
        </td>
        <td style="text-align:right;">
          <div class="table-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCard('${m.id}')" title="Xem Thẻ TNV">Thẻ</button>
            <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCert('${m.id}')" title="Xem Bằng khen">Bằng khen</button>
            ${canManage ? `
              <button class="btn btn-sm btn-secondary" onclick="window.openEditMemberModal('${m.id}')" title="Chỉnh sửa">Sửa</button>
              <button class="btn btn-sm btn-danger" onclick="window.deleteMember('${m.id}')" title="Xóa TNV">Xóa</button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 3. QUẢN LÝ HOẠT ĐỘNG & ĐIỂM DANH SINH VIÊN (CAMPAIGNS)
// ==========================================================================
function renderCampaignsList() {
  const container = document.getElementById('campaigns-grid-container');
  if (!container) return;

  const statusFilter = appState.selectedCampaignStatus;
  const filtered = appState.campaigns.filter(c => {
    return statusFilter === 'all' || c.status === statusFilter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding:3rem; background:var(--bg-card); border-radius:var(--radius-lg); border:1px solid var(--border-color);">
        <p style="color:var(--text-muted);">Không có hoạt động nào trong danh mục đã chọn.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(c => {
    const participants = c.participants || [];
    const count = participants.length;
    const target = c.targetVolunteers || 20;
    const percent = Math.min(100, Math.round((count / target) * 100));
    
    // Đếm số người đã có mặt điểm danh
    const presentCount = participants.filter(p => p.attendanceStatus === 'present').length;

    // Kiểm tra xem sinh viên hiện tại đã đăng ký chưa
    const isStudent = isUserStudent();
    let isRegistered = false;
    if (appState.currentUser && isStudent) {
      isRegistered = participants.some(p => 
        p.studentId === appState.currentUser.studentId || 
        p.name.toLowerCase() === appState.currentUser.name.toLowerCase()
      );
    }

    const canManage = isUserAdmin() || isUserManager();
    const campImg = c.image || getDefaultCampaignImage(c.category);

    return `
      <div class="campaign-card">
        <div class="campaign-header">
          <div>
            <span class="badge ${getCampaignStatusBadge(c.status)}">
              ${getCampaignStatusText(c.status)}
            </span>
            <span class="badge badge-purple" style="margin-left:0.3rem;">${escapeHtml(c.category || 'Phong trào')}</span>
          </div>
          <div class="training-point-tag">
            +${c.trainingPointsReward || 2} Điểm Rèn Luyện
          </div>
        </div>

        <h3 class="campaign-title">${escapeHtml(c.title)}</h3>
        <p class="campaign-desc">${escapeHtml(c.description)}</p>

        <div class="campaign-meta-row">
          <div class="campaign-meta-item">
            <span>Địa điểm:</span>
            <strong>${escapeHtml(c.location)}</strong>
          </div>
          <div class="campaign-meta-item">
            <span>Thời gian:</span>
            <strong>${formatDate(c.startDate)} → ${formatDate(c.endDate)}</strong>
          </div>
        </div>

        <!-- Thanh tiến độ đăng ký & điểm danh -->
        <div class="campaign-progress-wrapper">
          <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:4px;">
            <span>Sinh viên tham gia: <strong>${count}/${target} SV</strong></span>
            <span style="color:var(--success); font-weight:700;">Đã điểm danh: ${presentCount}/${count}</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width: ${percent}%;"></div>
          </div>
        </div>

        <!-- Hành động hoạt động -->
        <div class="campaign-footer-actions">
          <button class="btn btn-primary" onclick="window.viewCampaignDetails('${c.id}')">
            ${canManage ? 'Quản Lý SV & Điểm Danh' : 'Xem Danh Sách & Điểm Danh'}
          </button>
          
          ${isStudent ? `
            <button class="btn ${isRegistered ? 'btn-secondary' : 'btn-success'}" onclick="window.registerForCampaignAsStudent('${c.id}')" ${isRegistered ? 'disabled' : ''}>
              ${isRegistered ? 'Đã Đăng Ký' : 'Đăng Ký Hoạt Động'}
            </button>
          ` : `
            <button class="btn btn-secondary" onclick="window.openRegisterAttendeeModal('${c.id}')" title="Thêm sinh viên vào hoạt động">
              Thêm SV
            </button>
          `}

          ${canManage ? `
            <button class="btn btn-secondary" onclick="window.openEditCampaignModal('${c.id}')" title="Sửa">Sửa</button>
            <button class="btn btn-danger" onclick="window.deleteCampaign('${c.id}')" title="Xóa">Xóa</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================================================
// 4. CỔNG SINH VIÊN & ĐIỂM RÈN LUYỆN CÁ NHÂN (STUDENT PORTAL)
// ==========================================================================
function renderStudentPortal() {
  const container = document.getElementById('student-portal-content');
  if (!container) return;

  const u = appState.currentUser;
  
  // Tìm thông tin thành viên tương ứng
  let currentStudent = null;
  if (u) {
    currentStudent = appState.members.find(m => 
      (u.studentId && m.studentId === u.studentId) || 
      (u.name && m.name.toLowerCase() === u.name.toLowerCase())
    );
  }
  
  // Nếu đang là Admin/Manager thì hiển thị profile demo của sinh viên tiêu biểu để preview
  if (!currentStudent) {
    currentStudent = appState.members[0] || {
      id: 'HPUNI-DEMO',
      name: u ? u.name : 'Sinh Viên HPUNI',
      studentId: u && u.studentId ? u.studentId : '241140089',
      faculty: 'Công nghệ thông tin',
      classGroup: 'CNTT2.K24',
      department: 'Ban Truyền thông',
      role: 'Tình nguyện viên',
      trainingPoints: 94,
      campaignsCount: 6,
      phone: '0912.345.678',
      email: 'sinhvien@dhhp.edu.vn',
      joinDate: '2024-09-15',
      status: 'active'
    };
  }

  const drScore = Number(currentStudent.trainingPoints) || 90;
  const ratingText = drScore >= 90 ? 'Xuất Sắc' : (drScore >= 80 ? 'Tốt' : (drScore >= 65 ? 'Khá' : 'Trung Bình'));
  const ratingColor = drScore >= 90 ? '#15803d' : (drScore >= 80 ? '#0284c7' : '#ca8a04');

  // Lấy danh sách các hoạt động mà sinh viên này tham gia
  const attendedCampaigns = appState.campaigns.filter(c => {
    if (!c.participants) return false;
    return c.participants.some(p => 
      p.studentId === currentStudent.studentId || 
      p.name.toLowerCase() === currentStudent.name.toLowerCase()
    );
  });

  // Lấy danh sách các hoạt động đang tuyển TNV mà sinh viên chưa tham gia
  const availableCampaigns = appState.campaigns.filter(c => {
    if (c.status === 'completed') return false;
    if (!c.participants) return true;
    return !c.participants.some(p => 
      p.studentId === currentStudent.studentId || 
      p.name.toLowerCase() === currentStudent.name.toLowerCase()
    );
  });

  const hasCustomStudentPhoto = currentStudent.avatar && currentStudent.avatar.trim() && !currentStudent.avatar.includes('data:image/svg');

  container.innerHTML = `
    <!-- CỘT TRÁI: THẺ HỒ SƠ SINH VIÊN & ĐRL -->
    <div>
      <div class="student-card-main">
        ${hasCustomStudentPhoto ? `
          <div class="student-avatar-large" style="position:relative; overflow:hidden; padding:0; cursor:pointer; margin:0 auto 0.75rem auto; width:80px; height:80px;" onclick="window.openChangePhotoModal('member', '${currentStudent.id}', 'avatar', 'Ảnh đại diện ${escapeJsAttr(currentStudent.name)}')" title="Nhấp để đổi ảnh đại diện">
            <img class="student-avatar-img" src="${currentStudent.avatar}" alt="${escapeHtml(currentStudent.name)}" style="width:100%; height:100%; object-fit:cover; border-radius:var(--radius-md);" onerror="this.style.display='none'" />
            <button type="button" class="btn-change-photo-badge" style="font-size:0.65rem; padding:0.2rem 0.4rem; bottom:2px; right:2px;" title="Đổi ảnh đại diện">Đổi ảnh</button>
          </div>
        ` : `
          <div style="margin-bottom:0.75rem;">
            <button type="button" class="btn btn-sm btn-outline-primary" onclick="window.openChangePhotoModal('member', '${currentStudent.id}', 'avatar', 'Ảnh đại diện ${escapeJsAttr(currentStudent.name)}')">Tải ảnh đại diện</button>
          </div>
        `}
        <h3 style="font-size:1.3rem; font-weight:800; color:var(--text-main); margin-bottom:2px;">
          ${escapeHtml(currentStudent.name)}
        </h3>
        <p style="font-size:0.85rem; color:var(--text-muted);">
          MSSV: <strong>${escapeHtml(currentStudent.studentId)}</strong> • ${escapeHtml(currentStudent.classGroup)}
        </p>

        <!-- KHỐI ĐIỂM RÈN LUYỆN -->
        <div class="student-dr-badge">
          <div class="student-dr-number">${drScore}</div>
          <div class="student-dr-label">Điểm Rèn Luyện (ĐRL) Chính Thức</div>
          <div class="dr-rating-pill" style="background:${ratingColor};">
            Xếp loại: ${ratingText}
          </div>
        </div>

        <div style="margin:1rem 0; text-align:left;">
          <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:4px;">
            <span>Tiến độ hoàn thành chỉ tiêu ĐRL:</span>
            <strong>${drScore}/100 ĐRL</strong>
          </div>
          <div class="progress-bar-bg" style="height:10px;">
            <div class="progress-bar-fill" style="width:${Math.min(100, drScore)}%; background:${ratingColor};"></div>
          </div>
        </div>

        <!-- THÔNG TIN CHI TIẾT -->
        <div class="student-detail-rows">
          <div class="student-detail-row">
            <span>Khoa đào tạo:</span>
            <span>${escapeHtml(currentStudent.faculty || 'Công nghệ thông tin')}</span>
          </div>
          <div class="student-detail-row">
            <span>Ban trực thuộc:</span>
            <span class="badge ${getDeptBadgeClass(currentStudent.department)}">${escapeHtml(currentStudent.department)}</span>
          </div>
          <div class="student-detail-row">
            <span>Vị trí / Chức vụ:</span>
            <span>${escapeHtml(currentStudent.role || 'Tình nguyện viên')}</span>
          </div>
          <div class="student-detail-row">
            <span>Số hoạt động đã tham gia:</span>
            <span><strong>${attendedCampaigns.length} hoạt động</strong></span>
          </div>
          <div class="student-detail-row">
            <span>Số điện thoại:</span>
            <span>${escapeHtml(currentStudent.phone || '---')}</span>
          </div>
          <div class="student-detail-row">
            <span>Email liên hệ:</span>
            <span>${escapeHtml(currentStudent.email || '---')}</span>
          </div>
          <div class="student-detail-row">
            <span>Ngày gia nhập CLB:</span>
            <span>${formatDate(currentStudent.joinDate || '2024-09-01')}</span>
          </div>
        </div>

        <div style="margin-top:1.25rem; display:flex; gap:0.5rem; justify-content:center;">
          <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCard('${currentStudent.id}')">Xem Thẻ TNV</button>
          <button class="btn btn-sm btn-primary" onclick="window.viewMemberCert('${currentStudent.id}')">In Bằng Khen</button>
        </div>
      </div>
    </div>

    <!-- CỘT PHẢI: LỊCH SỬ HOẠT ĐỘNG & ĐIỂM DANH + ĐĂNG KÝ MỚI -->
    <div>
      <!-- 1. BẢNG HOẠT ĐỘNG ĐÃ THAM GIA VÀ ĐIỂM DANH -->
      <div class="card" style="margin-bottom:1.5rem;">
        <div class="card-title">
          <span>Hoạt Động Đã Tham Gia & Kết Quả Điểm Danh (+ĐRL)</span>
          <span class="badge badge-success">${attendedCampaigns.length} chương trình</span>
        </div>

        ${attendedCampaigns.length === 0 ? `
          <div style="padding:1.5rem; text-align:center; color:var(--text-muted); font-size:0.9rem;">
            Bạn chưa tham gia hoạt động nào. Hãy bấm "Đăng Ký Tham Gia" các hoạt động bên dưới để tích lũy Điểm Rèn Luyện nhé!
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tên Hoạt Động & Địa Điểm</th>
                  <th>Thời gian</th>
                  <th style="text-align:center;">Trạng thái Điểm danh</th>
                  <th style="text-align:center;">Điểm Rèn Luyện</th>
                </tr>
              </thead>
              <tbody>
                ${attendedCampaigns.map(c => {
                  const myRecord = c.participants.find(p => 
                    p.studentId === currentStudent.studentId || 
                    p.name.toLowerCase() === currentStudent.name.toLowerCase()
                  );
                  const isPresent = myRecord && myRecord.attendanceStatus === 'present';
                  const isLate = myRecord && myRecord.attendanceStatus === 'late';
                  const isAbsent = myRecord && myRecord.attendanceStatus === 'absent';

                  return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(c.title)}</strong>
                        <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(c.location)}</div>
                      </td>
                      <td style="font-size:0.8rem;">
                        ${formatDate(c.startDate)}
                      </td>
                      <td style="text-align:center;">
                        ${isPresent ? `
                          <span class="badge badge-success">Đã có mặt (${myRecord.checkinTime || '07:30'})</span>
                        ` : (isLate ? `
                          <span class="badge badge-warning">Đi muộn</span>
                        ` : (isAbsent ? `
                          <span class="badge badge-danger">Vắng mặt</span>
                        ` : `
                          <span class="badge badge-primary">Chờ điểm danh</span>
                        `))}
                      </td>
                      <td style="text-align:center;">
                        <span class="badge badge-success" style="font-size:0.85rem; font-weight:800;">
                          +${c.trainingPointsReward} ĐRL
                        </span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <!-- 2. CÁC HOẠT ĐỘNG ĐANG MỞ ĐĂNG KÝ CHO SINH VIÊN -->
      <div class="card">
        <div class="card-title">
          <span>Hoạt Động Đang Tuyển Tình Nguyện Viên (Đăng Ký 1 Chạm)</span>
          <span class="badge badge-primary">${availableCampaigns.length} đang mở</span>
        </div>

        ${availableCampaigns.length === 0 ? `
          <div style="padding:1.5rem; text-align:center; color:var(--text-muted); font-size:0.9rem;">
            Hiện tại bạn đã đăng ký tham gia tất cả các hoạt động đang mở. Hãy theo dõi thông báo mới từ Ban Chủ nhiệm!
          </div>
        ` : `
          <div style="display:flex; flex-direction:column; gap:0.75rem;">
            ${availableCampaigns.map(c => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:0.85rem; background:var(--gray-50); border:1px solid var(--border-color); border-radius:var(--radius-md); flex-wrap:wrap; gap:0.75rem;">
                <div style="flex:1; min-width:260px;">
                  <div style="display:flex; gap:0.4rem; align-items:center; margin-bottom:2px;">
                    <strong style="color:var(--primary); font-size:0.95rem;">${escapeHtml(c.title)}</strong>
                    <span class="badge badge-success">+${c.trainingPointsReward} ĐRL</span>
                  </div>
                  <div style="font-size:0.8rem; color:var(--text-muted);">
                    ${escapeHtml(c.location)} | ${formatDate(c.startDate)} → ${formatDate(c.endDate)}
                  </div>
                </div>
                <button class="btn btn-sm btn-primary" onclick="window.registerForCampaignAsStudent('${c.id}')">
                  Đăng Ký Tham Gia Ngay
                </button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}

// Đăng ký 1 chạm cho sinh viên
window.registerForCampaignAsStudent = function(campaignId) {
  const c = appState.campaigns.find(item => item.id === campaignId);
  if (!c) return;

  if (c.status === 'completed' && !isUserManager()) {
    showToast('Hoạt động này đã kết thúc và chốt Điểm Rèn Luyện, không thể đăng ký thêm!', 'warning');
    return;
  }

  const u = appState.currentUser;
  if (!u) {
    showToast('Vui lòng đăng nhập để đăng ký hoạt động!', 'warning');
    openModal('modal-auth');
    return;
  }

  if (!c.participants) c.participants = [];

  // Kiểm tra trùng
  const existed = c.participants.some(p =>
    (p.studentId && u.studentId && p.studentId.toLowerCase() === u.studentId.toLowerCase()) ||
    p.name.toLowerCase() === u.name.toLowerCase()
  );

  if (existed) {
    showToast('Bạn đã đăng ký tham gia hoạt động này rồi!', 'info');
    return;
  }

  const isMgr = isUserManager();
  const newAttendee = {
    id: 'P-' + c.id + '-' + Date.now().toString(36).toUpperCase(),
    campaignId: c.id,
    memberId: u.id || '',
    ownerUid: firebaseState.firebaseUser?.uid || u.firebaseUid || u.ownerUid || '',
    studentUid: firebaseState.firebaseUser?.uid || u.firebaseUid || u.ownerUid || '',
    name: u.name,
    studentId: u.studentId || u.username || '241140099',
    classGroup: u.classGroup || 'CNTT2.K24',
    department: u.department || 'Ban Hậu cần - Tình nguyện',
    assignedTask: 'Tình nguyện viên hỗ trợ',
    attendanceStatus: isMgr ? 'present' : 'registered',
    pointsAwarded: false,
    checkinTime: isMgr ? new Date().toISOString().slice(11, 16) : '',
    notes: 'Đăng ký trực tuyến qua Cổng Sinh Viên'
  };

  c.participants.push(newAttendee);
  c.registeredCount = c.participants.length;

  persistCloud(
    () => upsertParticipantDoc(c.id, newAttendee, !isMgr),
    'Lỗi lưu đăng ký hoạt động lên Firebase'
  );

  triggerDataChange(`Đăng ký thành công hoạt động "${c.title}"! (+${c.trainingPointsReward || 2} ĐRL sau khi chốt điểm danh)`);
};

window.viewCurrentStudentCard = function() {
  const u = appState.currentUser;
  const mem = appState.members.find(m => (u && u.studentId && m.studentId === u.studentId) || (u && m.name === u.name)) || appState.members[0];
  if (mem) window.viewMemberCard(mem.id);
};

window.viewCurrentStudentCert = function() {
  const u = appState.currentUser;
  const mem = appState.members.find(m => (u && u.studentId && m.studentId === u.studentId) || (u && m.name === u.name)) || appState.members[0];
  if (mem) window.viewMemberCert(mem.id);
};

// ==========================================================================
// 5. QUẢN LÝ TÀI KHOẢN & PHÂN QUYỀN (USERS MANAGER - ADMIN ONLY)
// ==========================================================================
function renderUsersTable() {
  const tbody = document.getElementById('users-table-body');
  if (!tbody) return;

  if (appState.users.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted);">
          Chưa có tài khoản người dùng nào.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = appState.users.map(u => {
    const isCurrent = appState.currentUser && appState.currentUser.id === u.id;

    return `
      <tr style="${isCurrent ? 'background:var(--primary-light);' : ''}">
        <td>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <div class="user-avatar" style="width:30px; height:30px; font-size:0.9rem;">
              ${u.role === 'admin' ? 'AD' : (u.role === 'manager' ? 'QL' : 'SV')}
            </div>
            <div>
              <strong>${escapeHtml(u.name)}</strong> ${isCurrent ? '<span class="badge badge-primary" style="font-size:0.65rem;">Đang dùng</span>' : ''}
              <div style="font-size:0.75rem; color:var(--text-muted);">User: <code>${escapeHtml(u.username)}</code></div>
            </div>
          </div>
        </td>
        <td>
          <div style="font-size:0.85rem;">${escapeHtml(u.email || '---')}</div>
          ${u.studentId ? `<div style="font-size:0.75rem; color:var(--text-muted);">MSSV: <strong>${escapeHtml(u.studentId)}</strong></div>` : ''}
        </td>
        <td>
          <div style="font-weight:600; font-size:0.8rem; color:var(--text-main); margin-bottom:3px;">
            ${escapeHtml(u.roleTitle || (u.role === 'admin' ? 'Tổng phụ trách (Admin)' : (u.role === 'manager' ? 'Quản lý Ban' : 'Thành viên CLB')))}
          </div>
          <select class="filter-select" style="padding:0.25rem 0.5rem; font-size:0.75rem;" onchange="window.changeUserRole('${u.id}', this.value)">
            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Tổng phụ trách (Admin)</option>
            <option value="manager" ${u.role === 'manager' ? 'selected' : ''}>Quản Lý Ban / Phó phụ trách</option>
            <option value="student" ${u.role === 'student' ? 'selected' : ''}>Thành viên / Sinh viên</option>
          </select>
        </td>
        <td>
          <span class="badge ${getDeptBadgeClass(u.department || 'Khoa CNTT')}">${escapeHtml(u.department || 'Khoa CNTT')}</span>
          <div style="font-size:0.75rem; color:#0284c7; margin-top:3px; font-weight:600;">
            ${escapeHtml(u.major || 'Công nghệ thông tin')}
          </div>
        </td>
        <td style="font-size:0.8rem;">
          ${escapeHtml(u.phone || '---')}
        </td>
        <td style="font-size:0.8rem; font-family:monospace; color:var(--text-muted);">
          ••••••••
        </td>
        <td style="text-align:right;">
          <div class="table-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.editUser('${u.id}')" title="Sửa tài khoản">Sửa</button>
            <button class="btn btn-sm btn-outline-primary" onclick="window.quickLoginAs('${u.id}')" title="Chuyển sang tài khoản này">Đăng nhập</button>
            ${u.role !== 'admin' || appState.users.filter(x => x.role === 'admin').length > 1 ? `
              <button class="btn btn-sm btn-danger" onclick="window.deleteUser('${u.id}')" title="Xóa tài khoản">Xóa</button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.openAddUserModal = function() {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền thêm tài khoản!', 'warning');
    return;
  }
  const form = document.getElementById('form-manage-user');
  if (form) form.reset();
  const idEl = document.getElementById('user-edit-id');
  if (idEl) idEl.value = '';
  const roleTitleEl = document.getElementById('user-edit-role-title');
  if (roleTitleEl) roleTitleEl.value = 'Thành viên CLB / Tình nguyện viên';
  const majorEl = document.getElementById('user-edit-major');
  if (majorEl) majorEl.value = 'Công nghệ thông tin';
  const titleEl = document.getElementById('modal-user-title');
  if (titleEl) titleEl.textContent = 'Thêm / Cấp Quyền Tài Khoản Mới';
  openModal('modal-user-edit');
};

window.editUser = function(userId) {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền chỉnh sửa tài khoản!', 'warning');
    return;
  }
  const u = appState.users.find(item => item.id === userId);
  if (!u) return;

  document.getElementById('user-edit-id').value = u.id;
  document.getElementById('user-edit-name').value = u.name;
  document.getElementById('user-edit-username').value = u.username;
  document.getElementById('user-edit-role').value = u.role;
  const roleTitleEl = document.getElementById('user-edit-role-title');
  if (roleTitleEl) roleTitleEl.value = u.roleTitle || (u.role === 'admin' ? 'Tổng phụ trách (Chủ nhiệm CLB)' : 'Thành viên CLB / Tình nguyện viên');
  const majorEl = document.getElementById('user-edit-major');
  if (majorEl) majorEl.value = u.major || 'Công nghệ thông tin';
  document.getElementById('user-edit-dept').value = u.department || 'Ban Chủ nhiệm';
  document.getElementById('user-edit-email').value = u.email || '';
  document.getElementById('user-edit-phone').value = u.phone || '';
  document.getElementById('user-edit-password').value = u.password || (u.role === 'admin' ? 'admin123' : '123');
  document.getElementById('modal-user-title').textContent = `Sửa Phân Quyền: ${u.name}`;

  openModal('modal-user-edit');
};

window.changeUserRole = function(userId, newRole) {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền thay đổi vai trò tài khoản!', 'warning');
    renderUsersTable();
    return;
  }
  const u = appState.users.find(item => item.id === userId);
  if (!u) return;

  if (u.role === 'admin' && newRole !== 'admin' && appState.users.filter(x => x.role === 'admin').length <= 1) {
    showToast('Hệ thống phải có ít nhất 1 Quản trị viên (Admin)!', 'warning');
    renderUsersTable();
    return;
  }

  u.role = newRole;
  if (!u.roleTitle || u.roleTitle.includes('Admin') || u.roleTitle.includes('Quản Trị') || u.roleTitle.includes('Thành viên')) {
    u.roleTitle = newRole === 'admin' ? 'Tổng phụ trách (Chủ nhiệm CLB)' : (newRole === 'manager' ? 'Quản lý Ban / Trưởng ban' : 'Thành viên CLB / Tình nguyện viên');
  }
  if (appState.currentUser && appState.currentUser.id === userId) {
    appState.currentUser.role = newRole;
    appState.currentUser.roleTitle = u.roleTitle;
    localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(appState.currentUser));
  }

  persistCloud(
    () => upsertUserDoc(u, false),
    'Lỗi cập nhật vai trò tài khoản trên Firebase'
  );

  triggerDataChange(`Đã cập nhật vai trò của ${u.name} thành [${newRole}]`);
};

window.deleteUser = function(userId) {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền xóa tài khoản!', 'warning');
    return;
  }
  if (appState.currentUser && appState.currentUser.id === userId) {
    showToast('Không thể xóa tài khoản bạn đang đăng nhập!', 'warning');
    return;
  }
  const u = appState.users.find(item => item.id === userId);
  if (!u) return;

  if (u.role === 'admin' && appState.users.filter(x => x.role === 'admin').length <= 1) {
    showToast('Không thể xóa tài khoản Quản trị viên duy nhất của hệ thống!', 'warning');
    return;
  }

  showCustomConfirm({
    title: 'Xóa tài khoản người dùng',
    message: `Bạn có chắc chắn muốn xóa tài khoản "${u.name}" (${u.username})?`,
    detail: `Vai trò: ${u.role} • Đơn vị: ${u.department}`,
    confirmText: 'Xác Nhận Xóa Tài Khoản',
    onConfirm: () => {
      appState.users = appState.users.filter(item => item.id !== userId);
      persistCloud(
        () => deleteUserDoc(u.id || userId, u.firebaseUid || u.ownerUid),
        'Lỗi xóa tài khoản trên Firebase'
      );
      triggerDataChange(`Đã xóa tài khoản ${u.name}`);
    }
  });
};

// ==========================================================================
// 6. ĐƠN ỨNG TUYỂN / TUYỂN QUÂN (RECRUITMENT)
// ==========================================================================
function renderApplicationsTable() {
  const tbody = document.getElementById('applications-table-body');
  if (!tbody) return;

  if (appState.applications.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted);">
          Hiện chưa có đơn ứng tuyển nào.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = appState.applications.map(a => {
    const canManage = isUserAdmin() || (isUserManager() && canManageDepartment(a.desiredDepartment));

    return `
      <tr>
        <td>
          <strong>${escapeHtml(a.name)}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted);">MSSV: ${escapeHtml(a.studentId)} • ${escapeHtml(a.classGroup)}</div>
          <div style="font-size:0.7rem; color:#0284c7; font-weight:600;">Ngành: ${escapeHtml(a.major || 'Công nghệ thông tin')}</div>
        </td>
        <td>
          <div style="font-size:0.8rem;">SĐT: ${escapeHtml(a.phone)}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">Email: ${escapeHtml(a.email)}</div>
        </td>
        <td>
          <span class="badge ${getDeptBadgeClass(a.desiredDepartment)}">${escapeHtml(a.desiredDepartment)}</span>
        </td>
        <td>
          <div style="font-size:0.8rem; font-weight:600;">Kỹ năng: ${escapeHtml(a.skills || 'Nhiệt tình')}</div>
          <div style="font-size:0.75rem; color:var(--text-muted); max-width:280px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
            ${escapeHtml(a.reason || '')}
          </div>
        </td>
        <td style="font-size:0.8rem; color:var(--text-muted);">
          ${formatDate(a.submittedAt)}
        </td>
        <td>
          <span class="badge ${getAppStatusBadge(a.status)}">${getAppStatusText(a.status)}</span>
        </td>
        <td style="text-align:right;">
          <div class="table-actions">
            ${canManage ? `
              <button class="btn btn-sm btn-success" onclick="window.convertAppToMember('${a.id}')" title="Duyệt & Kết nạp">Kết Nạp</button>
              <button class="btn btn-sm btn-secondary" onclick="window.changeAppStatus('${a.id}', 'interview')" title="Hẹn phỏng vấn">Phỏng vấn</button>
              <button class="btn btn-sm btn-danger" onclick="window.deleteApp('${a.id}')" title="Xóa">Xóa</button>
            ` : `
              <span style="font-size:0.75rem; color:var(--text-muted);">Đã tiếp nhận</span>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 6B. HỆ THỐNG THÔNG BÁO (NOTIFICATIONS SYSTEM)
// ==========================================================================
function renderNotifications() {
  const badge = document.getElementById('notif-badge-count');
  const countPill = document.getElementById('notif-dropdown-count');
  const body = document.getElementById('notif-dropdown-body');

  const notifs = appState.notifications || [];
  const unreadCount = notifs.filter(n => !n.read).length;

  if (badge) {
    badge.textContent = unreadCount;
    if (unreadCount === 0) {
      badge.classList.add('empty');
    } else {
      badge.classList.remove('empty');
    }
  }

  if (countPill) {
    countPill.textContent = `${unreadCount} chưa đọc`;
  }

  if (!body) return;

  const filter = appState.notifFilter || 'all';
  const displayedNotifs = filter === 'unread' ? notifs.filter(n => !n.read) : notifs;

  if (displayedNotifs.length === 0) {
    body.innerHTML = `
      <div class="notif-empty-message">
        
        ${filter === 'unread' ? 'Không có thông báo chưa đọc nào.' : 'Hiện chưa có thông báo nào.'}
      </div>
    `;
    return;
  }

  body.innerHTML = displayedNotifs.map(n => `
    <div class="notif-item ${!n.read ? 'unread' : ''}" onclick="window.handleNotificationClick('${n.id}')">
      <div class="notif-icon-box ${n.category || 'system'}">
        ${n.icon || ""}
      </div>
      <div class="notif-content-box">
        <div class="notif-item-title">
          <span>${escapeHtml(n.title)}</span>
          <span class="notif-item-time">${escapeHtml(n.time || '')}</span>
        </div>
        <div class="notif-item-desc">${escapeHtml(n.message)}</div>
      </div>
      ${!n.read ? '<span class="notif-unread-dot" title="Chưa đọc"></span>' : ''}
    </div>
  `).join('');
}

window.toggleNotificationsDropdown = function(e) {
  if (e) e.stopPropagation();
  const dropdown = document.getElementById('notifications-dropdown');
  if (dropdown) {
    dropdown.classList.toggle('active');
  }
};

window.markAllNotificationsRead = function() {
  if (!appState.notifications) return;
  const uid = firebaseState.firebaseUser?.uid || '';
  const toPersist = [];
  appState.notifications.forEach(n => {
    if (!n.read) {
      n.read = true;
      if (isUserManager() || (!n.isBroadcast && n.recipientUid && n.recipientUid === uid)) {
        toPersist.push(n);
      }
    }
  });
  saveToLocalStorage();
  renderNotifications();
  if (toPersist.length > 0) {
    persistCloud(
      () => Promise.all(toPersist.map(n => upsertNotificationDoc(n))),
      'Lỗi cập nhật trạng thái thông báo trên Firebase'
    );
  }
  showToast('Đã đánh dấu tất cả thông báo là đã đọc', 'success');
};

window.filterNotifications = function(filter) {
  appState.notifFilter = filter;
  const btnAll = document.getElementById('notif-filter-all');
  const btnUnread = document.getElementById('notif-filter-unread');
  if (btnAll && btnUnread) {
    if (filter === 'all') {
      btnAll.classList.add('active');
      btnUnread.classList.remove('active');
    } else {
      btnUnread.classList.add('active');
      btnAll.classList.remove('active');
    }
  }
  renderNotifications();
};

window.clearAllNotifications = function() {
  const existing = [...(appState.notifications || [])];
  appState.notifications = [];
  saveToLocalStorage();
  renderNotifications();
  if (isUserManager() && existing.length > 0) {
    persistCloud(
      () => Promise.all(existing.map(n => deleteNotificationDoc(n.id))),
      'Lỗi xóa thông báo trên Firebase'
    );
  }
  showToast('Đã xóa tất cả thông báo hệ thống', 'info');
};

window.handleNotificationClick = function(id) {
  const notif = (appState.notifications || []).find(n => n.id === id);
  if (notif) {
    const wasUnread = !notif.read;
    notif.read = true;
    saveToLocalStorage();
    renderNotifications();
    const uid = firebaseState.firebaseUser?.uid || '';
    if (wasUnread && (isUserManager() || (!notif.isBroadcast && notif.recipientUid && notif.recipientUid === uid))) {
      persistCloud(
        () => upsertNotificationDoc(notif),
        'Lỗi cập nhật trạng thái thông báo'
      );
    }
    if (notif.linkTab) {
      switchTab(notif.linkTab);
    }
    const dropdown = document.getElementById('notifications-dropdown');
    if (dropdown) dropdown.classList.remove('active');
  }
};

function mapNotificationType(rawCategory) {
  const c = String(rawCategory || 'system').toLowerCase();
  if (c === 'recruitment' || c === 'application') return 'application';
  if (c === 'event' || c === 'campaign') return 'event';
  if (c === 'contact') return 'contact';
  if (c === 'points') return 'points';
  if (c === 'info') return 'info';
  return 'system';
}

window.addNotification = function(data) {
  if (!appState.notifications) appState.notifications = [];
  const validType = mapNotificationType(data.type || data.category);
  const newNotif = {
    id: 'NOTIF-' + Date.now().toString(36).toUpperCase(),
    title: data.title || 'Thông báo hệ thống',
    message: data.message || '',
    type: validType,
    category: data.category || validType,
    time: 'Vừa xong',
    dateLabel: new Date().toLocaleDateString('vi-VN'),
    timestamp: Date.now(),
    read: false,
    isBroadcast: typeof data.isBroadcast === 'boolean' ? data.isBroadcast : isUserManager(),
    senderUid: firebaseState.firebaseUser?.uid || appState.currentUser?.uid || '',
    senderName: appState.currentUser?.name || 'Hệ thống HPUNI',
    recipientUid: data.recipientUid || '',
    linkTab: data.linkTab || 'clubs',
    icon: data.icon || ""
  };
  appState.notifications.unshift(newNotif);
  saveToLocalStorage();
  renderNotifications();
  persistCloud(
    () => upsertNotificationDoc(newNotif),
    'Lỗi lưu thông báo lên Firebase'
  );
};

// ==========================================================================
// 7. BẢNG VINH DANH & KHEN THƯỞNG (HALL OF FAME)
// ==========================================================================
function renderHallOfFame() {
  const container = document.getElementById('hall-of-fame-cards');
  if (!container) return;

  // Sắp xếp thành viên theo điểm rèn luyện cao nhất và số hoạt động
  const sorted = [...appState.members].sort((a, b) => {
    const ptA = Number(a.trainingPoints) || 90;
    const ptB = Number(b.trainingPoints) || 90;
    if (ptB !== ptA) return ptB - ptA;
    return (b.campaignsCount || 0) - (a.campaignsCount || 0);
  }).slice(0, 6);

  container.innerHTML = sorted.map((m, idx) => {
    const medal = `#${idx + 1}`;
    const hasCustomPhoto = m.avatar && m.avatar.trim() && !m.avatar.includes('data:image/svg');
    return `
      <div class="fame-card">
        <div class="fame-badge-crown" style="font-size:1.1rem; font-weight:800; color:#b45309;">${medal}</div>
        ${hasCustomPhoto ? `
          <div class="fame-avatar" style="position:relative; overflow:hidden; padding:0; cursor:pointer; margin:0.5rem auto; width:80px; height:80px;" onclick="window.openChangePhotoModal('member', '${m.id}', 'avatar', 'Ảnh chân dung ${escapeJsAttr(m.name)}')" title="Nhấp để đổi ảnh chân dung">
            <img class="fame-avatar-img" src="${m.avatar}" alt="${escapeHtml(m.name)}" onerror="this.style.display='none'" style="width:100%; height:100%; object-fit:cover; border-radius:var(--radius-md);" />
          </div>
        ` : ''}
        <h3 style="font-size:1.15rem; font-weight:800; color:var(--text-main); margin-top:0.35rem;">${escapeHtml(m.name)}</h3>
        <div style="color:var(--primary); font-weight:700; font-size:0.85rem; margin-bottom:0.75rem;">MSSV: ${escapeHtml(m.studentId)} • ${escapeHtml(m.classGroup)}</div>
        <div style="margin:0.35rem 0;">
          <span class="badge ${getDeptBadgeClass(m.department)}">${escapeHtml(m.department)}</span>
        </div>
        <div class="fame-stats">
          <div>
            <strong>${m.trainingPoints || 90}</strong>
            <span>Điểm Rèn Luyện</span>
          </div>
          <div>
            <strong>${m.campaignsCount || 0}</strong>
            <span>Hoạt động</span>
          </div>
        </div>
        <div style="margin-top:0.85rem; display:flex; gap:0.4rem; justify-content:center;">
          <button class="btn btn-sm btn-secondary" onclick="window.viewMemberCard('${m.id}')">Thẻ</button>
          <button class="btn btn-sm btn-primary" onclick="window.viewMemberCert('${m.id}')">Bằng Khen</button>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================================================
// TRẠNG THÁI DỮ LIỆU HỆ THỐNG
// ==========================================================================
function renderFirebaseSettings() {
  // Đã gỡ bỏ cấu hình Firebase Firestore theo yêu cầu
}

function updateFirebaseIndicator() {
  const dot = document.getElementById('header-status-dot');
  const text = document.getElementById('header-status-text');
  if (dot && text) {
    if (firebaseState.isConnected && firebaseState.isAuthenticated) {
      dot.className = 'status-dot online';
      text.textContent = 'Firebase Cloud';
    } else if (firebaseState.isConnected) {
      dot.className = 'status-dot';
      text.textContent = 'Firebase Sẵn Sàng';
    } else {
      dot.className = 'status-dot';
      text.textContent = 'Dữ Liệu Nội Bộ';
    }
  }
}

// ==========================================================================
// THIẾT LẬP MODALS & EVENT HANDLERS
// ==========================================================================
let currentConfirmCallback = null;

function setupModals() {
  // Đóng modal khi bấm vào nút close hoặc backdrop
  document.querySelectorAll('[data-modal-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-backdrop');
      if (modal && modal.id === 'modal-auth' && !appState.currentUser) {
        showToast('Vui lòng đăng nhập để truy cập hệ thống CLB SVTN HPUNI!', 'warning');
        return;
      }
      if (modal) {
        closeModal(modal.id);
      }
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (backdrop.id === 'modal-auth' && !appState.currentUser) {
          showToast('Vui lòng đăng nhập để truy cập hệ thống CLB SVTN HPUNI!', 'warning');
          return;
        }
        closeModal(backdrop.id);
      }
    });
  });

  // Sự kiện nút xác nhận trong modal xác nhận xóa
  const confirmBtn = document.getElementById('confirm-dialog-btn-confirm');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      closeModal('modal-confirm-action');
      if (typeof currentConfirmCallback === 'function') {
        const cb = currentConfirmCallback;
        currentConfirmCallback = null;
        cb();
      }
    });
  }
}

export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
}
window.openModal = openModal;

export function closeModal(modalId) {
  if (modalId === 'modal-auth' && !appState.currentUser) {
    showToast('Vui lòng đăng nhập để truy cập hệ thống CLB SVTN HPUNI!', 'warning');
    return;
  }
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    modal.classList.remove('show');
    document.body.style.overflow = '';
  }
}
window.closeModal = closeModal;

/**
 * Hộp thoại xác nhận tùy chỉnh (Hoạt động hoàn hảo trong iFrame và Preview)
 */
export function showCustomConfirm({ title, message, detail, confirmText = 'Xác Nhận Xóa', confirmClass = 'btn-danger', onConfirm }) {
  const modal = document.getElementById('modal-confirm-action');
  if (!modal) {
    if (window.confirm(`${title ? title + ':\n' : ''}${message}`)) {
      if (typeof onConfirm === 'function') onConfirm();
    }
    return;
  }

  const titleEl = document.getElementById('confirm-dialog-title');
  if (titleEl) titleEl.innerHTML = `${escapeHtml(title || 'Xác nhận thao tác')}`;

  const msgEl = document.getElementById('confirm-dialog-message');
  if (msgEl) msgEl.textContent = message || 'Bạn có chắc chắn muốn thực hiện thao tác này?';

  const detailEl = document.getElementById('confirm-dialog-detail');
  if (detailEl) {
    if (detail) {
      detailEl.textContent = detail;
      detailEl.style.display = 'block';
    } else {
      detailEl.style.display = 'none';
    }
  }

  const confirmBtn = document.getElementById('confirm-dialog-btn-confirm');
  if (confirmBtn) {
    confirmBtn.textContent = confirmText;
    confirmBtn.className = `btn ${confirmClass}`;
  }

  currentConfirmCallback = onConfirm;
  openModal('modal-confirm-action');
}
window.showCustomConfirm = showCustomConfirm;

function setupEventHandlers() {
  // Tìm kiếm thành viên
  const searchInput = document.getElementById('member-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      appState.searchQuery = e.target.value;
      renderMembersTable();
    });
  }

  // Lọc Ban chuyên môn
  const deptFilter = document.getElementById('member-dept-filter');
  if (deptFilter) {
    deptFilter.addEventListener('change', (e) => {
      appState.selectedDepartment = e.target.value;
      renderMembersTable();
    });
  }

  // Lọc trạng thái thành viên
  const statusFilter = document.getElementById('member-status-filter');
  if (statusFilter) {
    statusFilter.addEventListener('change', (e) => {
      appState.selectedMemberStatus = e.target.value;
      renderMembersTable();
    });
  }

  // Lọc 3 Ngành đào tạo Khoa CNTT
  const majorFilter = document.getElementById('member-major-filter');
  if (majorFilter) {
    majorFilter.addEventListener('change', (e) => {
      appState.selectedMemberMajor = e.target.value;
      renderMembersTable();
    });
  }

  // Lọc trạng thái hoạt động
  const campStatusFilter = document.getElementById('campaign-status-filter');
  if (campStatusFilter) {
    campStatusFilter.addEventListener('change', (e) => {
      appState.selectedCampaignStatus = e.target.value;
      renderCampaignsList();
    });
  }

  // Form Đăng Nhập (Xác thực & đồng bộ trực tiếp với Firebase Auth + Firestore)
  const loginForm = document.getElementById('form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value.trim();

      if (!username || !password) {
        showToast('Vui lòng nhập đầy đủ Tên đăng nhập / MSSV và Mật khẩu!', 'warning');
        return;
      }

      const searchName = username.toLowerCase();
      let user = appState.users.find(u =>
        (u.username && u.username.toLowerCase() === searchName) ||
        (u.studentId && u.studentId.toLowerCase() === searchName) ||
        (u.email && u.email.toLowerCase() === searchName)
      );

      // Cho phép alias 'kien.admin' hoặc email admin map thẳng tới tài khoản quản trị viên
      if (!user && (searchName === 'kien.admin' || searchName === 'admin' || searchName === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase())) {
        user = appState.users.find(u => u.username === 'admin' || u.id === 'USR-ADMIN');
      }

      const isAdmin = Boolean(user && ((user.username && user.username.toLowerCase() === 'admin') || user.id === 'USR-ADMIN'));
      const localPasswordOk = Boolean(
        user && (
          (isAdmin && (password === 'admin123' || user.password === password)) ||
          (!isAdmin && (!user.password || user.password === password))
        )
      );

      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang đăng nhập & đồng bộ Firebase...';
      }

      isManualAuthInProgress = true;
      try {
        const authIdentifier = user ? (user.username || user.studentId || username) : username;
        const fbRes = await signInWithCredentialsToFirebase(authIdentifier, password, {
          allowAutoProvision: Boolean(user && localPasswordOk),
          displayName: user ? user.name : ''
        });

        if (fbRes.success && fbRes.user) {
          if (isAdmin && user && (password === 'admin123' || user.password === password)) {
            user.password = password;
          }
          await handleFirebaseUserSession(fbRes.user, user || null);
          const signedInName = appState.currentUser?.name || user?.name || username;
          showToast(`Chào mừng ${signedInName} đã đăng nhập & đồng bộ Firebase!`, 'success');
          return;
        }

        // Nếu dự án Firebase chưa bật phương thức Email/Password nhưng khớp tài khoản nội bộ, vẫn cho vào tạm và nhắc bật
        if (fbRes.code === 'auth/operation-not-allowed' && user && localPasswordOk) {
          appState.currentUser = user;
          localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(user));
          closeModal('modal-auth');
          updateFirebaseIndicator();
          updateHeaderUserWidget();
          updateRoleVisibility();
          renderAllViews();
          if (user.role === 'student') switchTab('student-portal');
          else switchTab('clubs');
          showToast(`Đăng nhập thành công (${user.name}). Hãy bật Email/Password trong Firebase Console để đồng bộ Cloud!`, 'warning');
          return;
        }

        if (user && !localPasswordOk) {
          showToast('Mật khẩu không chính xác!', 'error');
        } else {
          showToast(fbRes.message || 'Tài khoản không tồn tại hoặc mật khẩu không chính xác!', 'error');
        }
      } finally {
        isManualAuthInProgress = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }
    });
  }

  // Form Đăng Ký Tài Khoản Sinh Viên (1 listener duy nhất)
  const registerStudentForm = document.getElementById('form-register-student');
  if (registerStudentForm) {
    registerStudentForm.addEventListener('submit', (e) => {
      window.handleStudentRegister(e);
    });
  }

  // Form Thêm / Sửa Thành Viên
  const memberForm = document.getElementById('form-add-member') || document.getElementById('form-save-member');
  if (memberForm) {
    memberForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isUserManager()) {
        showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền lưu thông tin thành viên!', 'warning');
        return;
      }
      const idEl = document.getElementById('member-edit-id') || document.getElementById('member-id');
      const id = idEl ? idEl.value : '';
      const name = ((document.getElementById('member-name') || {}).value || '').trim();
      const studentId = ((document.getElementById('member-student-id') || {}).value || '').trim();
      const majorEl = document.getElementById('member-major');
      const major = majorEl ? majorEl.value : 'Công nghệ thông tin';
      const faculty = 'Khoa Công nghệ thông tin';
      const classGroup = ((document.getElementById('member-class') || {}).value || '').trim();
      const deptEl = document.getElementById('member-dept') || document.getElementById('member-department');
      const department = deptEl ? deptEl.value : 'Ban Truyền thông';
      const role = ((document.getElementById('member-role') || {}).value || 'Tình nguyện viên').trim();
      const status = (document.getElementById('member-status') || {}).value || 'active';
      const phone = ((document.getElementById('member-phone') || {}).value || '').trim();
      const email = ((document.getElementById('member-email') || {}).value || '').trim();
      const pointsEl = document.getElementById('member-points');
      const rawPoints = pointsEl ? Number(pointsEl.value) : 90;
      const trainingPoints = Math.max(0, Math.min(100, Number.isFinite(rawPoints) ? rawPoints : 90));
      const campaignsEl = document.getElementById('member-campaigns') || document.getElementById('member-campaigns-count');
      const rawCamps = campaignsEl ? Number(campaignsEl.value) : 0;
      const campaignsCount = Math.max(0, Number.isFinite(rawCamps) ? rawCamps : 0);
      const notes = ((document.getElementById('member-notes') || {}).value || '').trim();
      const avatar = ((document.getElementById('member-avatar') || {}).value || '').trim();
      const joinDateEl = document.getElementById('member-join-date');
      const joinDate = (joinDateEl && joinDateEl.value) ? joinDateEl.value : new Date().toISOString().split('T')[0];

      if (!name || !studentId) {
        showToast('Vui lòng nhập đầy đủ Họ và Tên cùng Mã sinh viên!', 'warning');
        return;
      }

      if (id) {
        const m = appState.members.find(item => item.id === id);
        if (m) {
          Object.assign(m, { name, studentId, faculty, major, classGroup, department, role, phone, email, trainingPoints, campaignsCount, status, notes, joinDate });
          if (avatar) m.avatar = avatar;
          persistCloud(
            () => upsertMemberDoc(m, false),
            'Lỗi cập nhật thành viên lên Firebase'
          );
          triggerDataChange(`Đã cập nhật thông tin tình nguyện viên ${name}`);
        }
      } else {
        if (appState.members.some(m => m.studentId && m.studentId.toLowerCase() === studentId.toLowerCase())) {
          showToast(`Mã sinh viên ${studentId} đã tồn tại trong danh sách thành viên CLB!`, 'error');
          return;
        }
        const newMember = {
          id: 'HPUNI-V' + Date.now().toString(36).toUpperCase().slice(-5),
          name,
          studentId,
          faculty,
          major,
          classGroup: classGroup || 'CNTT2.K24',
          department,
          role: role || 'Tình nguyện viên',
          avatar: avatar || '',
          phone,
          email,
          campaignsCount,
          trainingPoints,
          joinDate,
          status,
          notes
        };
        appState.members.unshift(newMember);
        persistCloud(
          () => upsertMemberDoc(newMember, false),
          'Lỗi thêm thành viên lên Firebase'
        );
        triggerDataChange(`Đã thêm mới tình nguyện viên ${name}`);
      }

      closeModal('modal-member');
    });
  }

  // Form Thêm / Sửa Ban CLB
  const clubForm = document.getElementById('form-edit-club') || document.getElementById('form-save-club');
  if (clubForm) {
    clubForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isUserManager()) {
        showToast('Bạn không có quyền thêm/sửa thông tin Ban CLB!', 'warning');
        return;
      }
      const idEl = document.getElementById('club-edit-id') || document.getElementById('club-id');
      const id = idEl ? idEl.value : '';
      const name = ((document.getElementById('club-name') || {}).value || '').trim();
      const icon = ((document.getElementById('club-icon') || {}).value || '').trim();
      const coverImage = ((document.getElementById('club-cover-image') || {}).value || '').trim();
      const avatar = ((document.getElementById('club-avatar-image') || {}).value || '').trim();
      const leaderName = ((document.getElementById('club-leader') || document.getElementById('club-leader-name') || {}).value || 'Nguyễn Văn Kiên').trim();
      const leaderAvatar = ((document.getElementById('club-leader-avatar') || {}).value || '').trim();
      const leaderPhone = ((document.getElementById('club-leader-phone') || {}).value || '').trim();
      const deputy = ((document.getElementById('club-deputy') || {}).value || '').trim();
      const deputyPhone = ((document.getElementById('club-deputy-phone') || {}).value || '').trim();
      const slogan = ((document.getElementById('club-slogan') || {}).value || '').trim();
      const description = ((document.getElementById('club-desc') || document.getElementById('club-description') || {}).value || '').trim();

      if (!name) {
        showToast('Vui lòng nhập tên Ban / CLB!', 'warning');
        return;
      }

      if (id) {
        const c = appState.clubs.find(item => item.id === id);
        if (c) {
          const oldName = c.name;
          Object.assign(c, {
            name,
            icon,
            leader: leaderName,
            leaderName,
            leaderPhone,
            deputyLeader: deputy,
            deputy,
            deputyPhone,
            slogan,
            description,
            tasks: Array.isArray(c.tasks) ? c.tasks : []
          });
          if (coverImage) c.coverImage = coverImage;
          if (avatar) c.avatar = avatar;
          if (leaderAvatar) c.leaderAvatar = leaderAvatar;

          const renamedMembers = [];
          if (oldName !== name) {
            appState.members.forEach(m => {
              if (m.department === oldName) {
                m.department = name;
                renamedMembers.push(m);
              }
            });
            if (appState.selectedDepartment === oldName) {
              appState.selectedDepartment = name;
            }
          }

          persistCloud(async () => {
            await upsertClubDoc(c);
            if (renamedMembers.length > 0) {
              await Promise.all(renamedMembers.map(m => upsertMemberDoc(m, false)));
            }
          }, 'Lỗi cập nhật Ban CLB lên Firebase');

          triggerDataChange(`Đã cập nhật thông tin Ban: ${name}`);
        }
      } else {
        if (!isUserAdmin()) {
          showToast('Chỉ Quản trị viên (Admin) mới có quyền tạo Ban / CLB mới!', 'warning');
          return;
        }
        const newClubId = 'dept-' + Date.now().toString(36).toLowerCase();
        const newClub = {
          id: newClubId,
          name,
          icon,
          coverImage: coverImage || getDefaultClubImage(newClubId),
          avatar: avatar || '',
          leaderAvatar: leaderAvatar || '',
          leader: leaderName,
          leaderName,
          leaderRole: 'Trưởng ban',
          leaderPhone,
          deputyLeader: deputy,
          deputy,
          deputyPhone,
          slogan,
          established: new Date().getFullYear().toString(),
          description,
          tasks: []
        };
        appState.clubs.push(newClub);
        persistCloud(
          () => upsertClubDoc(newClub),
          'Lỗi thêm mới Ban CLB lên Firebase'
        );
        triggerDataChange(`Đã thêm mới Ban / CLB: ${name}`);
      }

      closeModal('modal-club');
    });
  }

  // Form Thêm / Sửa Hoạt Động
  const campForm = document.getElementById('form-add-campaign') || document.getElementById('form-save-campaign');
  if (campForm) {
    campForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isUserManager()) {
        showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền thêm/sửa hoạt động!', 'warning');
        return;
      }
      const idEl = document.getElementById('camp-edit-id') || document.getElementById('campaign-id');
      const id = idEl ? idEl.value : '';
      const title = ((document.getElementById('camp-title') || document.getElementById('campaign-title') || {}).value || '').trim();
      const image = ((document.getElementById('camp-image') || {}).value || '').trim();
      const location = ((document.getElementById('camp-location') || document.getElementById('campaign-location') || {}).value || 'Giảng đường B ĐH Hải Phòng').trim();
      const startDate = (document.getElementById('camp-start') || document.getElementById('campaign-start-date') || {}).value || new Date().toISOString().split('T')[0];
      let endDate = (document.getElementById('camp-end') || document.getElementById('campaign-end-date') || {}).value || startDate;
      if (endDate < startDate) endDate = startDate;
      const category = (document.getElementById('camp-category') || document.getElementById('campaign-category') || {}).value || 'Tình nguyện';
      const status = (document.getElementById('camp-status') || document.getElementById('campaign-status') || {}).value || 'ongoing';
      const volEl = document.getElementById('camp-volunteers') || document.getElementById('campaign-target-volunteers');
      const targetVolunteers = Math.max(1, Number(volEl ? volEl.value : 30) || 30);
      const ptEl = document.getElementById('camp-points') || document.getElementById('campaign-points-reward');
      const trainingPointsReward = Math.max(0, Math.min(20, Number(ptEl ? ptEl.value : 2) || 2));
      const leader = ((document.getElementById('camp-leader') || {}).value || 'Nguyễn Văn Kiên').trim();
      const leaderPhone = ((document.getElementById('camp-leader-phone') || {}).value || '0912.345.678').trim();
      const description = ((document.getElementById('camp-desc') || document.getElementById('campaign-description') || {}).value || '').trim();

      if (!title) {
        showToast('Vui lòng nhập tên hoạt động!', 'warning');
        return;
      }

      if (id) {
        const c = appState.campaigns.find(item => item.id === id);
        if (c) {
          if (!isUserAdmin() && c.status === 'completed') {
            showToast('Hoạt động này đã chốt điểm danh & hoàn thành — chỉ Quản trị viên mới có quyền chỉnh sửa!', 'warning');
            closeModal('modal-campaign');
            return;
          }
          Object.assign(c, { title, location, startDate, endDate, category, status, targetVolunteers, trainingPointsReward, leader, leaderPhone, description });
          if (image) c.image = image;
          persistCloud(
            () => upsertCampaignDoc(c),
            'Lỗi cập nhật hoạt động lên Firebase'
          );
          triggerDataChange(`Đã cập nhật hoạt động "${title}"`);
        }
      } else {
        const newCamp = {
          id: 'CAMP-' + Date.now().toString(36).toUpperCase().slice(-5),
          title,
          image: image || getDefaultCampaignImage(category),
          location,
          startDate,
          endDate,
          category,
          status,
          targetVolunteers,
          registeredCount: 0,
          trainingPointsReward,
          leader,
          leaderPhone,
          description,
          participants: []
        };
        appState.campaigns.unshift(newCamp);
        persistCloud(
          () => upsertCampaignDoc(newCamp),
          'Lỗi tạo hoạt động mới lên Firebase'
        );
        triggerDataChange(`Đã tạo hoạt động mới: "${title}" (+${trainingPointsReward} ĐRL)`);
      }

      closeModal('modal-campaign');
    });
  }

  // Form Quản lý Tài Khoản Người Dùng (Admin - 1 listener duy nhất)
  const userForm = document.getElementById('form-manage-user');
  if (userForm) {
    userForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isUserAdmin()) {
        showToast('Chỉ Quản trị viên (Admin) mới có quyền quản lý tài khoản!', 'warning');
        return;
      }
      const idEl = document.getElementById('user-edit-id');
      const id = idEl ? idEl.value : '';
      const name = ((document.getElementById('user-edit-name') || {}).value || '').trim();
      const username = ((document.getElementById('user-edit-username') || {}).value || '').trim().toLowerCase();
      const role = (document.getElementById('user-edit-role') || {}).value || 'student';
      const roleTitle = ((document.getElementById('user-edit-role-title') || {}).value || '').trim() || (role === 'admin' ? 'Tổng phụ trách (Chủ nhiệm CLB)' : (role === 'manager' ? 'Quản lý Ban / Trưởng ban' : 'Thành viên CLB / Tình nguyện viên'));
      const major = (document.getElementById('user-edit-major') || {}).value || 'Công nghệ thông tin';
      const department = (document.getElementById('user-edit-dept') || {}).value || 'Ban Chủ nhiệm';
      const email = ((document.getElementById('user-edit-email') || {}).value || '').trim();
      const phone = ((document.getElementById('user-edit-phone') || {}).value || '').trim();
      const password = ((document.getElementById('user-edit-password') || {}).value || '123').trim();

      if (!name || !username) {
        showToast('Vui lòng điền họ tên và tên đăng nhập!', 'warning');
        return;
      }

      if (id) {
        const duplicate = appState.users.some(item => item.id !== id && item.username && item.username.toLowerCase() === username);
        if (duplicate) {
          showToast('Tên đăng nhập đã được tài khoản khác sử dụng!', 'error');
          return;
        }
        const u = appState.users.find(item => item.id === id);
        if (u) {
          Object.assign(u, { name, username, role, roleTitle, major, department, email, phone, password });
          if (appState.currentUser && appState.currentUser.id === id) {
            Object.assign(appState.currentUser, { name, username, role, roleTitle, major, department, email, phone });
            localStorage.setItem('HPUNI_SVTN_CURRENT_USER', JSON.stringify(appState.currentUser));
            updateHeaderUserWidget();
          }
          persistCloud(
            () => upsertUserDoc(u, false),
            'Lỗi cập nhật tài khoản lên Firebase'
          );
          triggerDataChange(`Đã cập nhật tài khoản: ${name} [${roleTitle}]`);
        }
      } else {
        if (appState.users.some(u => u.username && u.username.toLowerCase() === username)) {
          showToast('Tên đăng nhập đã tồn tại! Vui lòng chọn tên khác.', 'error');
          return;
        }

        const newUser = {
          id: 'USR-' + Date.now().toString(36).toUpperCase().slice(-5),
          name,
          username,
          studentId: username,
          classGroup: 'CNTT2.K24',
          role,
          roleTitle,
          major,
          department,
          email,
          phone,
          password,
          trainingPoints: 90
        };
        appState.users.push(newUser);
        persistCloud(
          () => upsertUserDoc(newUser, false),
          'Lỗi tạo tài khoản mới trên Firebase'
        );
        triggerDataChange(`Đã tạo tài khoản mới: ${name} (${roleTitle})`);
      }

      closeModal('modal-user-edit');
    });
  }

  // Form Thêm SV vào Hoạt Động Điểm Danh
  const registerAttendeeForm = document.getElementById('form-register-attendee');
  if (registerAttendeeForm) {
    registerAttendeeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      window.submitCampaignRegistration();
    });
  }

  // Form Nộp Đơn Ứng Tuyển Các CLB
  const applyForm = document.getElementById('form-submit-application');
  if (applyForm) {
    applyForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = ((document.getElementById('apply-name') || {}).value || '').trim();
      const studentId = ((document.getElementById('apply-student-id') || {}).value || '').trim();
      const major = (document.getElementById('apply-major') || {}).value || 'Công nghệ thông tin';
      const classGroup = ((document.getElementById('apply-class') || {}).value || '').trim();
      const desiredDepartment = (document.getElementById('apply-dept') || {}).value || 'Ban Hậu cần - Tình nguyện';
      const phone = ((document.getElementById('apply-phone') || {}).value || '').trim();
      const email = ((document.getElementById('apply-email') || {}).value || '').trim();
      const skills = ((document.getElementById('apply-skills') || {}).value || '').trim();
      const experience = ((document.getElementById('apply-exp') || {}).value || '').trim();
      const reason = ((document.getElementById('apply-reason') || {}).value || '').trim();

      if (!name || !studentId || !phone) {
        showToast('Vui lòng nhập đầy đủ Họ tên, MSSV và Số điện thoại!', 'warning');
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      const newApp = {
        id: 'APP-' + Date.now().toString(36).toUpperCase().slice(-5),
        applicantUid: firebaseState.firebaseUser?.uid || appState.currentUser?.uid || '',
        name,
        studentId,
        faculty: 'Khoa Công nghệ thông tin',
        major,
        classGroup: classGroup || 'CNTT2.K24',
        desiredDepartment,
        phone,
        email,
        skills,
        experience,
        reason,
        status: 'pending',
        applyDate: today,
        submittedAt: today
      };

      appState.applications.unshift(newApp);
      const reviewerUids = appState.users
        .filter(u => (u.role === 'admin' || u.role === 'manager') && (u.firebaseUid || u.ownerUid))
        .map(u => u.firebaseUid || u.ownerUid);

      persistCloud(
        () => upsertApplicationDoc(newApp, reviewerUids),
        'Lỗi gửi đơn ứng tuyển lên Firebase'
      );

      triggerDataChange(`Cảm ơn bạn ${name}! Đơn ứng tuyển vào ${desiredDepartment} đã được gửi tới Ban Chủ nhiệm.`);

      // Thêm thông báo hệ thống về đơn ứng tuyển mới
      window.addNotification({
        title: 'Đơn ứng tuyển CLB mới',
        message: `Sinh viên ${name} (${classGroup || 'Khoa CNTT'}) vừa nộp đơn ứng tuyển vào: ${desiredDepartment}.`,
        category: 'recruitment',
        type: 'application',
        linkTab: 'recruitment',
        icon: ''
      });

      closeModal('modal-apply');
      applyForm.reset();
    });
  }

  // Form Đăng / Sửa Tin Tức (Tin tức Hoạt động & Link Facebook)
  const newsForm = document.getElementById('form-news');
  if (newsForm) {
    newsForm.addEventListener('submit', window.handleSaveNews);
  }

  // Form Gửi Tin Nhắn Liên Hệ Nhanh (Zalo / SĐT)
  const quickContactForm = document.getElementById('form-quick-contact');
  if (quickContactForm) {
    quickContactForm.addEventListener('submit', window.handleQuickContactSubmit);
  }

  // Đóng dropdown thông báo khi click bên ngoài
  document.addEventListener('click', (e) => {
    const wrapper = document.getElementById('notifications-wrapper');
    if (wrapper && !wrapper.contains(e.target)) {
      const dropdown = document.getElementById('notifications-dropdown');
      if (dropdown) dropdown.classList.remove('active');
    }
  });
}

// ==========================================================================
// WINDOW ACTIONS: QUẢN LÝ BAN, THÀNH VIÊN, HOẠT ĐỘNG & ĐIỂM DANH
// ==========================================================================
window.openAddMemberModal = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền thêm thành viên!', 'warning');
    return;
  }
  const form = document.getElementById('form-add-member') || document.getElementById('form-save-member');
  if (form) form.reset();
  const idEl = document.getElementById('member-edit-id') || document.getElementById('member-id');
  if (idEl) idEl.value = '';
  const titleEl = document.getElementById('modal-member-title');
  if (titleEl) titleEl.textContent = 'Thêm Tình Nguyện Viên Mới';
  const joinDateEl = document.getElementById('member-join-date');
  if (joinDateEl) joinDateEl.value = new Date().toISOString().split('T')[0];
  openModal('modal-member');
};

window.openAddMemberModalForDept = function(deptName) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền thêm thành viên!', 'warning');
    return;
  }
  window.openAddMemberModal();
  const targetDept = deptName || (appState.selectedDepartment === 'all' ? 'Ban Truyền thông' : appState.selectedDepartment);
  const deptSelect = document.getElementById('member-dept') || document.getElementById('member-department');
  if (deptSelect) deptSelect.value = targetDept;
};

// Xem danh sách tình nguyện viên theo từng Ban ngay tại tab Ban/CLB
window.selectDepartmentForView = function(deptName) {
  appState.selectedDepartment = deptName;
  const matchedClub = appState.clubs.find(c => c.name === deptName);
  if (matchedClub) {
    appState.selectedClubForView = matchedClub.id;
  }
  
  document.querySelectorAll('.club-card').forEach(card => card.classList.remove('selected'));
  if (matchedClub) {
    const cardEl = document.getElementById(`club-card-${matchedClub.id}`);
    if (cardEl) cardEl.classList.add('selected');
  }

  renderDepartmentMembersTable();

  const titleEl = document.getElementById('dept-member-title');
  if (titleEl) {
    titleEl.textContent = `Danh Sách Tình Nguyện Viên: ${deptName}`;
  }

  const sec = document.getElementById('department-members-section');
  if (sec) {
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

window.openEditMemberModal = function(memberId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền sửa thông tin thành viên!', 'warning');
    return;
  }
  const m = appState.members.find(item => item.id === memberId);
  if (!m) return;

  const idEl = document.getElementById('member-edit-id') || document.getElementById('member-id');
  if (idEl) idEl.value = m.id;
  const nameEl = document.getElementById('member-name');
  if (nameEl) nameEl.value = m.name;
  const studentIdEl = document.getElementById('member-student-id');
  if (studentIdEl) studentIdEl.value = m.studentId;
  const majorEl = document.getElementById('member-major');
  if (majorEl) majorEl.value = m.major || 'Công nghệ thông tin';
  const facultyEl = document.getElementById('member-faculty');
  if (facultyEl) facultyEl.value = m.faculty || 'Khoa Công nghệ thông tin';
  const classEl = document.getElementById('member-class');
  if (classEl) classEl.value = m.classGroup;
  const deptEl = document.getElementById('member-dept') || document.getElementById('member-department');
  if (deptEl) deptEl.value = m.department;
  const roleEl = document.getElementById('member-role');
  if (roleEl) roleEl.value = m.role;
  const phoneEl = document.getElementById('member-phone');
  if (phoneEl) phoneEl.value = m.phone || '';
  const emailEl = document.getElementById('member-email');
  if (emailEl) emailEl.value = m.email || '';
  const pointsEl = document.getElementById('member-points');
  if (pointsEl) pointsEl.value = m.trainingPoints || 90;
  const campaignsEl = document.getElementById('member-campaigns') || document.getElementById('member-campaigns-count');
  if (campaignsEl) campaignsEl.value = m.campaignsCount || 0;
  const joinDateEl = document.getElementById('member-join-date');
  if (joinDateEl) joinDateEl.value = m.joinDate || '';
  const statusEl = document.getElementById('member-status');
  if (statusEl) statusEl.value = m.status || 'active';
  const avatarEl = document.getElementById('member-avatar');
  if (avatarEl) avatarEl.value = (m.avatar && !String(m.avatar).startsWith('data:image/svg')) ? m.avatar : '';
  const notesEl = document.getElementById('member-notes');
  if (notesEl) notesEl.value = m.notes || '';
  const titleEl = document.getElementById('modal-member-title');
  if (titleEl) titleEl.textContent = `Sửa Thông Tin: ${m.name}`;

  openModal('modal-member');
};

window.deleteMember = function(memberId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền xóa thành viên!', 'warning');
    return;
  }
  const m = appState.members.find(item => item.id === memberId);
  if (!m) return;

  showCustomConfirm({
    title: 'Xóa Tình Nguyện Viên',
    message: `Bạn có chắc chắn muốn xóa tình nguyện viên "${m.name}"?`,
    detail: `MSSV: ${m.studentId} • Lớp: ${m.classGroup} • Đơn vị: ${m.department}`,
    confirmText: 'Xác Nhận Xóa Thành Viên',
    onConfirm: () => {
      appState.members = appState.members.filter(item => item.id !== memberId);
      persistCloud(
        () => deleteMemberDoc(memberId),
        'Lỗi xóa thành viên trên Firebase'
      );
      triggerDataChange(`Đã xóa tình nguyện viên ${m.name}`);
    }
  });
};

window.openAddClubModal = function() {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền tạo Ban / CLB mới!', 'warning');
    return;
  }
  const form = document.getElementById('form-edit-club') || document.getElementById('form-save-club');
  if (form) form.reset();
  const idEl = document.getElementById('club-edit-id') || document.getElementById('club-id');
  if (idEl) idEl.value = '';
  const titleEl = document.getElementById('modal-club-title');
  if (titleEl) titleEl.textContent = 'Thêm Ban / Câu Lạc Bộ Mới';
  openModal('modal-club');
};

window.openEditClubModal = function(clubId) {
  if (!isUserAdmin() && !isUserManager()) {
    showToast('Bạn không có quyền sửa thông tin Ban này!', 'warning');
    return;
  }
  const c = appState.clubs.find(item => item.id === clubId);
  if (!c) return;

  if (!isUserAdmin() && !canManageDepartment(c.name)) {
    showToast('Bạn chỉ có quyền quản lý và sửa ban do bạn phụ trách!', 'warning');
    return;
  }

  const idEl = document.getElementById('club-edit-id') || document.getElementById('club-id');
  if (idEl) idEl.value = c.id;
  const nameEl = document.getElementById('club-name');
  if (nameEl) nameEl.value = c.name || '';
  const iconEl = document.getElementById('club-icon');
  if (iconEl) iconEl.value = c.icon || '';
  const coverEl = document.getElementById('club-cover-image');
  if (coverEl) coverEl.value = (c.coverImage && !String(c.coverImage).startsWith('data:image/svg')) ? c.coverImage : '';
  const avatarEl = document.getElementById('club-avatar-image');
  if (avatarEl) avatarEl.value = (c.avatar && !String(c.avatar).startsWith('data:image/svg')) ? c.avatar : '';
  const leaderNameEl = document.getElementById('club-leader') || document.getElementById('club-leader-name');
  if (leaderNameEl) leaderNameEl.value = c.leaderName || c.leader || '';
  const leaderAvatarEl = document.getElementById('club-leader-avatar');
  if (leaderAvatarEl) leaderAvatarEl.value = (c.leaderAvatar && !String(c.leaderAvatar).startsWith('data:image/svg')) ? c.leaderAvatar : '';
  const leaderPhoneEl = document.getElementById('club-leader-phone');
  if (leaderPhoneEl) leaderPhoneEl.value = c.leaderPhone || '';
  const deputyEl = document.getElementById('club-deputy');
  if (deputyEl) deputyEl.value = c.deputyLeader || c.deputy || '';
  const deputyPhoneEl = document.getElementById('club-deputy-phone');
  if (deputyPhoneEl) deputyPhoneEl.value = c.deputyPhone || '';
  const sloganEl = document.getElementById('club-slogan');
  if (sloganEl) sloganEl.value = c.slogan || '';
  const descEl = document.getElementById('club-desc') || document.getElementById('club-description');
  if (descEl) descEl.value = c.description || '';
  const titleEl = document.getElementById('modal-club-title');
  if (titleEl) titleEl.textContent = `Sửa Thông Tin: ${c.name}`;

  openModal('modal-club');
};

window.deleteClub = function(clubId) {
  if (!isUserAdmin()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền xóa Ban / CLB!', 'warning');
    return;
  }
  if (appState.clubs.length <= 1) {
    showToast('Không thể xóa ban/CLB cuối cùng của hệ thống!', 'warning');
    return;
  }
  const c = appState.clubs.find(item => item.id === clubId);
  if (!c) return;

  const count = appState.members.filter(m => m.department === c.name).length;
  const fallbackDept = (appState.clubs.find(item => item.id !== clubId) || {}).name || 'Khoa CNTT';

  showCustomConfirm({
    title: 'Xóa Ban / Câu Lạc Bộ',
    message: `Bạn có chắc chắn muốn xóa "${c.name}"?`,
    detail: `Hiện có ${count} thành viên thuộc ban này. Các thành viên sẽ được tự động chuyển sang "${fallbackDept}".`,
    confirmText: 'Xác Nhận Xóa Ban',
    onConfirm: () => {
      const reassigned = [];
      appState.members.forEach(m => {
        if (m.department === c.name) {
          m.department = fallbackDept;
          reassigned.push(m);
        }
      });
      appState.clubs = appState.clubs.filter(item => item.id !== clubId);
      if (appState.selectedDepartment === c.name) {
        appState.selectedDepartment = fallbackDept;
      }
      persistCloud(async () => {
        await deleteClubDoc(clubId);
        if (reassigned.length > 0) {
          await Promise.all(reassigned.map(m => upsertMemberDoc(m, false)));
        }
      }, 'Lỗi xóa Ban CLB trên Firebase');
      triggerDataChange(`Đã xóa ban ${c.name} thành công`);
    }
  });
};

window.openAddCampaignModal = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền tạo hoạt động mới!', 'warning');
    return;
  }
  const form = document.getElementById('form-add-campaign') || document.getElementById('form-save-campaign');
  if (form) form.reset();
  const idEl = document.getElementById('camp-edit-id') || document.getElementById('campaign-id');
  if (idEl) idEl.value = '';
  const ptEl = document.getElementById('camp-points') || document.getElementById('campaign-points-reward');
  if (ptEl) ptEl.value = 2;
  const modalTitleEl = document.getElementById('modal-campaign-title');
  if (modalTitleEl) modalTitleEl.textContent = 'Tạo Hoạt Động Mới & Quy Định Điểm Rèn Luyện';
  openModal('modal-campaign');
};

window.openEditCampaignModal = function(campaignId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền chỉnh sửa hoạt động!', 'warning');
    return;
  }
  const c = appState.campaigns.find(item => item.id === campaignId);
  if (!c) return;

  const idEl = document.getElementById('camp-edit-id') || document.getElementById('campaign-id');
  if (idEl) idEl.value = c.id;
  const titleEl = document.getElementById('camp-title') || document.getElementById('campaign-title');
  if (titleEl) titleEl.value = c.title || '';
  const imgEl = document.getElementById('camp-image');
  if (imgEl) imgEl.value = (c.image && !String(c.image).startsWith('data:image/svg')) ? c.image : '';
  const locEl = document.getElementById('camp-location') || document.getElementById('campaign-location');
  if (locEl) locEl.value = c.location || '';
  const startEl = document.getElementById('camp-start') || document.getElementById('campaign-start-date');
  if (startEl) startEl.value = c.startDate || '';
  const endEl = document.getElementById('camp-end') || document.getElementById('campaign-end-date');
  if (endEl) endEl.value = c.endDate || '';
  const catEl = document.getElementById('camp-category') || document.getElementById('campaign-category');
  if (catEl) catEl.value = c.category || 'Tình nguyện';
  const statusEl = document.getElementById('camp-status') || document.getElementById('campaign-status');
  if (statusEl) statusEl.value = c.status || 'ongoing';
  const volEl = document.getElementById('camp-volunteers') || document.getElementById('campaign-target-volunteers');
  if (volEl) volEl.value = c.targetVolunteers || 30;
  const ptEl = document.getElementById('camp-points') || document.getElementById('campaign-points-reward');
  if (ptEl) ptEl.value = c.trainingPointsReward || 2;
  const leaderEl = document.getElementById('camp-leader');
  if (leaderEl) leaderEl.value = c.leader || 'Nguyễn Văn Kiên';
  const leaderPhoneEl = document.getElementById('camp-leader-phone');
  if (leaderPhoneEl) leaderPhoneEl.value = c.leaderPhone || '0912.345.678';
  const descEl = document.getElementById('camp-desc') || document.getElementById('campaign-description');
  if (descEl) descEl.value = c.description || '';

  const modalTitleEl = document.getElementById('modal-campaign-title');
  if (modalTitleEl) modalTitleEl.textContent = `Sửa Hoạt Động: ${c.title}`;

  openModal('modal-campaign');
};

window.deleteCampaign = function(campaignId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền xóa hoạt động!', 'warning');
    return;
  }
  const c = appState.campaigns.find(item => item.id === campaignId);
  if (!c) return;

  const participantIds = (c.participants || []).map(p => p.id).filter(Boolean);
  const count = participantIds.length;
  showCustomConfirm({
    title: 'Xóa Hoạt Động',
    message: `Bạn có chắc chắn muốn xóa hoạt động "${c.title}"?`,
    detail: `Địa điểm: ${c.location} • Hiện có ${count} sinh viên đăng ký tham gia.`,
    confirmText: 'Xác Nhận Xóa Hoạt Động',
    onConfirm: () => {
      appState.campaigns = appState.campaigns.filter(item => item.id !== campaignId);
      persistCloud(
        () => deleteCampaignDoc(campaignId, participantIds),
        'Lỗi xóa hoạt động trên Firebase'
      );
      triggerDataChange(`Đã xóa hoạt động ${c.title}`);
    }
  });
};

// ==========================================================================
// CHI TIẾT HOẠT ĐỘNG, QUẢN LÝ SINH VIÊN & ĐIỂM DANH CHỐT ĐRL
// ==========================================================================
window.viewCampaignDetails = function(campaignId) {
  window.openAttendanceModal(campaignId);
};

window.openAttendanceModal = function(campTitleOrId) {
  let c = appState.campaigns.find(item => item.id === campTitleOrId || item.title.toLowerCase().includes(String(campTitleOrId).toLowerCase().trim()));
  if (!c) c = appState.campaigns[0];
  if (!c) return;

  appState.activeCampaignForDetail = c;
  renderCampaignDetailModalContent(c);
  openModal('modal-campaign-detail');
};

function renderCampaignDetailModalContent(c) {
  if (!c) return;

  const headerName = document.getElementById('camp-modal-header-name') || document.getElementById('camp-detail-title-header');
  if (headerName) headerName.textContent = c.title;

  const headerPoints = document.getElementById('camp-modal-header-points') || document.getElementById('camp-detail-points-reward');
  if (headerPoints) headerPoints.textContent = `+${c.trainingPointsReward || 2} Điểm Rèn Luyện`;

  const headerTime = document.getElementById('camp-modal-header-time');
  if (headerTime) headerTime.textContent = `${formatDate(c.startDate)} — ${formatDate(c.endDate)}`;

  const headerLoc = document.getElementById('camp-modal-header-loc');
  if (headerLoc) headerLoc.textContent = c.location || 'Trường ĐH Hải Phòng';

  const headerLead = document.getElementById('camp-modal-header-lead');
  if (headerLead) headerLead.textContent = `${c.leader || 'Nguyễn Văn Kiên'} (${c.leaderPhone || '0912.345.678'})`;

  const subEl = document.getElementById('camp-detail-sub');
  if (subEl) subEl.textContent = `Địa điểm: ${c.location} • Thời gian: ${formatDate(c.startDate)} - ${formatDate(c.endDate)}`;

  const participants = c.participants || [];
  const memberCount = document.getElementById('camp-modal-member-count');
  if (memberCount) memberCount.textContent = participants.length;

  const tbody = document.getElementById('camp-modal-attendance-table-body') || document.getElementById('camp-attendees-tbody');
  if (tbody) {
    if (participants.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted);">
            Chưa có sinh viên nào trong danh sách. Bấm "Thêm Sinh Viên Vào Danh Sách" để thêm mới.
          </td>
        </tr>
      `;
    } else {
      const canManage = isUserAdmin() || isUserManager();
      const points = c.trainingPointsReward || 2;
      tbody.innerHTML = participants.map((p, idx) => `
        <tr>
          <td>
            <strong>${escapeHtml(p.name)}</strong><br/>
            <small style="color:var(--text-muted);">MSSV: ${escapeHtml(p.studentId || '---')}</small>
          </td>
          <td>${escapeHtml(p.classGroup || 'Khoa CNTT')}</td>
          <td>
            <span class="badge ${getDeptBadgeClass(p.department)}">${escapeHtml(p.department)}</span>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(p.assignedTask || 'TNV Hỗ trợ')}</div>
          </td>
          <td style="text-align:center;">
            ${canManage ? `
              <button type="button" class="btn btn-sm ${p.attendanceStatus === 'present' ? 'btn-success' : 'btn-secondary'}" onclick="window.toggleAttendeeCheckin('${c.id}', '${p.id}')">
                ${p.attendanceStatus === 'present' ? 'Đã điểm danh (Có mặt)' : 'Vắng mặt'}
              </button>
            ` : `
              <span class="badge ${p.attendanceStatus === 'present' ? 'badge-success' : 'badge-danger'}">
                ${p.attendanceStatus === 'present' ? 'Có mặt' : 'Vắng mặt'}
              </span>
            `}
          </td>
          <td style="text-align:center;"><span class="badge badge-success">+${points} ĐRL</span></td>
          <td style="text-align:right;">
            ${canManage ? `
              <button type="button" class="btn btn-sm btn-danger" onclick="window.removeAttendeeFromCampaign('${c.id}', '${p.id}')" title="Xóa">Xóa</button>
            ` : `
              <span style="font-size:0.75rem; color:var(--text-muted);">Đã ghi nhận</span>
            `}
          </td>
        </tr>
      `).join('');
    }
  }

  const footerActions = document.getElementById('camp-attendance-footer-actions');
  if (footerActions) {
    const canManage = isUserAdmin() || isUserManager();
    if (canManage) {
      footerActions.innerHTML = `
        <button type="button" class="btn btn-secondary" onclick="window.markAllAttendeesPresent()">
          Điểm Danh Tất Cả Có Mặt
        </button>
        <button type="button" class="btn btn-success" onclick="window.finalizeAttendanceAndPoints()">
          Chốt Điểm Danh & Tự Động Cộng +${c.trainingPointsReward || 2} ĐRL
        </button>
      `;
    } else {
      footerActions.innerHTML = `
        <button type="button" class="btn btn-primary" onclick="window.quickRegisterForCurrentStudent('${c.id}')">
          Tôi Muốn Đăng Ký Tham Gia Hoạt Động Này
        </button>
      `;
    }
  }
}

window.toggleAttendeeCheckin = function(campId, attendeeId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền điểm danh sinh viên!', 'warning');
    return;
  }
  const c = appState.campaigns.find(item => item.id === campId);
  if (!c || !c.participants) return;

  const p = c.participants.find(item => item.id === attendeeId);
  if (p) {
    p.attendanceStatus = p.attendanceStatus === 'present' ? 'absent' : 'present';
    if (p.attendanceStatus === 'present' && !p.checkinTime) {
      p.checkinTime = new Date().toISOString().slice(11, 16);
    }
    saveToLocalStorage();
    renderCampaignDetailModalContent(c);
    persistCloud(
      () => upsertParticipantDoc(c.id, p, false),
      'Lỗi lưu trạng thái điểm danh lên Firebase'
    );
  }
};

window.updateAttendeeStatus = function(campId, attendeeId, status) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền điểm danh sinh viên!', 'warning');
    return;
  }
  const c = appState.campaigns.find(item => item.id === campId);
  if (!c || !c.participants) return;

  const p = c.participants.find(item => item.id === attendeeId);
  if (p) {
    p.attendanceStatus = status;
    if (status === 'present' && !p.checkinTime) {
      p.checkinTime = new Date().toISOString().slice(11, 16);
    }
    saveToLocalStorage();
    renderCampaignDetailModalContent(c);
    persistCloud(
      () => upsertParticipantDoc(c.id, p, false),
      'Lỗi lưu trạng thái điểm danh lên Firebase'
    );
  }
};

window.removeAttendeeFromCampaign = function(campId, attendeeId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền xóa sinh viên khỏi hoạt động!', 'warning');
    return;
  }
  const c = appState.campaigns.find(item => item.id === campId);
  if (!c || !c.participants) return;

  if (!isUserAdmin() && c.status === 'completed') {
    showToast('Hoạt động đã chốt điểm danh & hoàn thành — chỉ Quản trị viên mới có quyền xóa sinh viên khỏi danh sách!', 'warning');
    return;
  }

  const p = c.participants.find(item => item.id === attendeeId);
  if (!p) return;

  showCustomConfirm({
    title: 'Xóa sinh viên khỏi hoạt động',
    message: `Xóa sinh viên "${p.name}" khỏi danh sách tham gia?`,
    detail: `MSSV: ${p.studentId || '---'} • Hoạt động: ${c.title}`,
    confirmText: 'Xóa Khỏi Danh Sách',
    onConfirm: () => {
      c.participants = c.participants.filter(item => item.id !== attendeeId);
      c.registeredCount = c.participants.length;
      saveToLocalStorage();
      renderCampaignDetailModalContent(c);
      renderCampaignsList();
      persistCloud(async () => {
        await deleteParticipantDoc(c.id, attendeeId);
        if (isUserAdmin() || c.status !== 'completed') {
          await upsertCampaignDoc(c);
        }
      }, 'Lỗi xóa sinh viên khỏi hoạt động trên Firebase');
      showToast(`Đã xóa ${p.name} khỏi hoạt động`, 'info');
    }
  });
};

window.markAllAttendeesPresent = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền điểm danh hàng loạt!', 'warning');
    return;
  }
  const c = appState.activeCampaignForDetail;
  if (!c || !c.participants) return;

  const timeStr = new Date().toISOString().slice(11, 16);
  c.participants.forEach(p => {
    p.attendanceStatus = 'present';
    if (!p.checkinTime) p.checkinTime = timeStr;
  });

  saveToLocalStorage();
  renderCampaignDetailModalContent(c);
  persistCloud(
    () => Promise.all(c.participants.map(p => upsertParticipantDoc(c.id, p, false))),
    'Lỗi đồng bộ điểm danh hàng loạt lên Firebase'
  );
  showToast(`Đã đánh dấu có mặt cho tất cả ${c.participants.length} sinh viên!`, 'success');
};

// Chốt điểm danh & Tự động cộng Điểm Rèn Luyện (chống cộng trùng ĐRL)
window.finalizeAttendanceAndPoints = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền chốt điểm danh và cộng ĐRL!', 'warning');
    return;
  }
  const c = appState.activeCampaignForDetail;
  if (!c || !c.participants || c.participants.length === 0) {
    showToast('Chưa có sinh viên nào trong danh sách hoạt động!', 'error');
    return;
  }

  const presentUnrewarded = c.participants.filter(p => p.attendanceStatus === 'present' && !p.pointsAwarded);
  if (presentUnrewarded.length === 0) {
    const anyAlreadyRewarded = c.participants.some(p => p.pointsAwarded);
    if (anyAlreadyRewarded) {
      showToast('Tất cả sinh viên có mặt trong hoạt động này đã được cộng Điểm Rèn Luyện trước đó!', 'info');
    } else {
      showToast('Chưa có sinh viên nào được điểm danh "Có mặt" để chốt ĐRL!', 'warning');
    }
    return;
  }

  const points = Number(c.trainingPointsReward) || 2;

  showCustomConfirm({
    title: 'Chốt Điểm Danh & Tự Động Cộng ĐRL',
    message: `Xác nhận chốt điểm danh và cộng +${points} ĐRL cho ${presentUnrewarded.length} sinh viên có mặt (chưa cộng điểm)?`,
    detail: `Trạng thái hoạt động sẽ chuyển sang [Đã hoàn thành] và cập nhật Điểm Rèn Luyện tối đa 100 điểm vào hồ sơ cá nhân.`,
    confirmText: 'Xác Nhận Chốt & Cộng Điểm',
    confirmClass: 'btn-success',
    onConfirm: () => {
      c.status = 'completed';
      const updatedMembers = [];
      const updatedUsers = [];

      presentUnrewarded.forEach(p => {
        p.pointsAwarded = true;
        const mem = appState.members.find(m =>
          (p.studentId && m.studentId && m.studentId.toLowerCase() === p.studentId.toLowerCase()) ||
          m.name.toLowerCase() === p.name.toLowerCase()
        );
        if (mem) {
          mem.trainingPoints = Math.min(100, (Number(mem.trainingPoints) || 90) + points);
          mem.campaignsCount = (Number(mem.campaignsCount) || 0) + 1;
          updatedMembers.push(mem);
        }

        const usr = appState.users.find(u =>
          (p.studentId && u.studentId && u.studentId.toLowerCase() === p.studentId.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === p.name.toLowerCase())
        );
        if (usr) {
          usr.trainingPoints = mem ? mem.trainingPoints : Math.min(100, (Number(usr.trainingPoints) || 90) + points);
          updatedUsers.push(usr);
        }
      });

      persistCloud(async () => {
        await upsertCampaignDoc(c);
        await Promise.all(presentUnrewarded.map(p => upsertParticipantDoc(c.id, p, false)));
        await Promise.all(updatedMembers.map(mem => upsertMemberDoc(mem, false)));
        await Promise.all(updatedUsers.map(usr => updateUserTrainingPointsDoc(usr.id, usr.trainingPoints)));
      }, 'Lỗi đồng bộ chốt điểm danh & ĐRL lên Firebase');

      triggerDataChange(`Đã chốt điểm danh thành công! Đã cộng +${points} ĐRL cho ${presentUnrewarded.length} sinh viên.`);
      closeModal('modal-campaign-detail');
    }
  });
};

// ==========================================================================
// THẺ TÌNH NGUYỆN VIÊN ĐIỆN TỬ & GIẤY CHỨNG NHẬN
// ==========================================================================
function renderCardModal(m) {
  const wrapper = document.getElementById('ecard-preview-wrapper');
  if (!wrapper) return;
  wrapper.innerHTML = `
    <div class="volunteer-id-card printable-area" id="volunteer-id-card-view">
      <div class="card-header-badge">
        <div style="font-size:0.75rem; font-weight:800; letter-spacing:0.5px;">ĐẠI HỌC HẢI PHÒNG</div>
        <div style="font-size:0.65rem; opacity:0.9;">ĐOÀN THANH NIÊN - HỘI SINH VIÊN KHOA CNTT</div>
        <div style="font-size:0.9rem; font-weight:900; margin-top:4px; color:#fef08a;">THẺ TÌNH NGUYỆN VIÊN</div>
      </div>
      <div class="card-body-badge">
        <div class="card-photo-box" id="ecard-avatar" style="position:relative; overflow:hidden; padding:0;">
          <img class="ecard-photo-img" src="${m.avatar || getDefaultAvatar(m.name)}" alt="${escapeHtml(m.name)}" style="width:100%; height:100%; object-fit:cover;" onerror="window.handleImgError(this, 'avatar', '${escapeJsAttr(m.name)}')" />
          <button type="button" class="btn-change-photo-badge no-print" style="font-size:0.55rem; padding:0.15rem 0.35rem; bottom:2px; right:2px;" onclick="window.openChangePhotoModal('member', '${m.id}', 'avatar', 'Ảnh thẻ ${escapeJsAttr(m.name)}')" title="Đổi ảnh thẻ">Đổi</button>
        </div>
        <div class="card-student-name" id="ecard-name">${escapeHtml(m.name)}</div>
        <div class="card-student-mssv">MSSV: <span id="ecard-mssv">${escapeHtml(m.studentId)}</span></div>
        
        <div class="card-info-table">
          <div><span>Lớp:</span> <strong id="ecard-class">${escapeHtml(m.classGroup)}</strong></div>
          <div><span>Ban:</span> <strong id="ecard-dept">${escapeHtml(m.department)}</strong></div>
          <div><span>Điểm RL:</span> <strong id="ecard-points" style="color:#16a34a;">${m.trainingPoints || 90} ĐRL</strong></div>
          <div><span>Niên khóa:</span> <strong>2024 - 2028</strong></div>
        </div>

        <div class="card-qr-box">
          <div style="font-size:0.9rem; font-weight:700; color:var(--primary);">HPUNI-QR</div>
          <div style="font-size:0.65rem; color:#64748b;">MÃ XÁC THỰC SỐ<br/>HPUNI-SVTN-2026</div>
        </div>
      </div>
      <div class="card-footer-badge">
        CLB SINH VIÊN TÌNH NGUYỆN KHOA CNTT — HPUNI
      </div>
    </div>
  `;
}

// Chế độ mặc định là 'custom' để hỗ trợ tối đa việc tải khung phôi riêng và chỉ thay tên
let activeCertStyle = 'custom';

window.setCertStyle = function(style) {
  activeCertStyle = style;
  const btnCustom = document.getElementById('btn-cert-style-custom');
  const btnGold = document.getElementById('btn-cert-style-gold');
  const btnBlue = document.getElementById('btn-cert-style-blue');
  if (btnCustom) btnCustom.classList.toggle('active', style === 'custom');
  if (btnGold) btnGold.classList.toggle('active', style === 'gold');
  if (btnBlue) btnBlue.classList.toggle('active', style === 'blue');

  if (appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
};

// Đóng mở bảng điều khiển tùy chỉnh khung phôi cho Admin
window.toggleCertAdminDrawer = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản trị và Quản lý mới có quyền điều chỉnh khung phôi khen thưởng!', 'warning');
    return;
  }
  const drawer = document.getElementById('cert-admin-drawer');
  if (!drawer) return;
  drawer.classList.toggle('active');
  if (drawer.classList.contains('active')) {
    syncCertAdminFormControls();
  }
};

// Xử lý upload file ảnh phôi từ máy tính (PNG, JPG, WEBP)
window.handleCertFrameUpload = function(event) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản trị và Quản lý mới có quyền tải lên phôi bằng khen mới!', 'warning');
    return;
  }
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (file.size > 8 * 1024 * 1024) {
    showToast('Kích thước ảnh phôi tối đa là 8MB!', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64Data = await compressImageDataUrl(e.target.result, 1280, 0.8);
    if (!appState.customCertFrame) appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
    appState.customCertFrame.frameImage = base64Data;

    // Tự động kích hoạt chế độ phôi tự tải
    window.setCertStyle('custom');

    // Lưu vào LocalStorage & Firebase để sử dụng lâu dài
    try {
      localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
    } catch (err) {
      console.warn('Không thể lưu khung giấy khen vào LocalStorage:', err);
    }
    persistCloud(
      () => saveCertFrameSettingDoc(appState.customCertFrame),
      'Lỗi lưu mẫu phôi bằng khen lên Firebase'
    );

    // Render lại ngay lập tức
    if (appState.activeMemberForCert) {
      renderCertModal(appState.activeMemberForCert);
    }

    showToast('Đã tải mẫu khung phôi mới thành công! Hệ thống đã tự động điền tên sinh viên.', 'success');
  };
  reader.readAsDataURL(file);
};

// Xử lý dán liên kết URL ảnh phôi
window.handleCertFrameUrlApply = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản trị và Quản lý mới có quyền đổi phôi bằng khen!', 'warning');
    return;
  }
  const input = document.getElementById('cert-frame-url-input');
  if (!input) return;
  const url = input.value.trim();
  if (!url) {
    showToast('Vui lòng nhập đường dẫn URL ảnh phôi hợp lệ!', 'warning');
    return;
  }
  if (!appState.customCertFrame) appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
  appState.customCertFrame.frameImage = url;
  window.setCertStyle('custom');
  localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
  persistCloud(
    () => saveCertFrameSettingDoc(appState.customCertFrame),
    'Lỗi lưu đường dẫn phôi lên Firebase'
  );
  if (appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
  showToast('Đã áp dụng ảnh phôi từ liên kết URL!', 'success');
};

// Dùng mẫu phôi HPUNI chuẩn có sẵn
window.useSampleCertFrame = function() {
  if (!appState.customCertFrame) appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
  appState.customCertFrame.frameImage = ""; // Rỗng = tự động dùng phôi chuẩn SVG A4
  window.setCertStyle('custom');
  localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
  if (isUserManager()) {
    persistCloud(
      () => saveCertFrameSettingDoc(appState.customCertFrame),
      'Lỗi lưu cấu hình phôi chuẩn lên Firebase'
    );
  }
  if (appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
  showToast('Đã chuyển sang mẫu phôi chuẩn HPUNI A4!', 'info');
};

// Xóa ảnh phôi đã tải
window.clearCustomCertFrame = function() {
  if (!appState.customCertFrame) return;
  appState.customCertFrame.frameImage = "";
  localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
  if (isUserManager()) {
    persistCloud(
      () => saveCertFrameSettingDoc(appState.customCertFrame),
      'Lỗi lưu cấu hình phôi lên Firebase'
    );
  }
  if (appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
  showToast('Đã xóa mẫu ảnh phôi riêng, trở về phôi chuẩn mặc định.', 'info');
};

// Cập nhật live các thông số khi kéo slider hoặc đổi select
window.updateCertFrameLiveConfig = function() {
  if (!appState.customCertFrame) appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
  
  const nameTop = parseInt(document.getElementById('cfg-name-top')?.value || '48', 10);
  const nameSize = parseInt(document.getElementById('cfg-name-size')?.value || '36', 10);
  const nameFont = document.getElementById('cfg-name-font')?.value || "'Playfair Display', serif";
  const nameColor = document.getElementById('cfg-name-color')?.value || '#991b1b';
  const nameUppercase = !!document.getElementById('cfg-name-uppercase')?.checked;

  const showMeta = !!document.getElementById('cfg-show-meta')?.checked;
  const metaTop = parseInt(document.getElementById('cfg-meta-top')?.value || '56', 10);

  const showAchieve = !!document.getElementById('cfg-show-achieve')?.checked;
  const achieveTop = parseInt(document.getElementById('cfg-achieve-top')?.value || '63', 10);

  const showDate = !!document.getElementById('cfg-show-date')?.checked;
  const showSigs = !!document.getElementById('cfg-show-sigs')?.checked;

  // Cập nhật nhãn giá trị
  const valNameTop = document.getElementById('val-name-top');
  if (valNameTop) valNameTop.textContent = nameTop + '%';
  const valNameSize = document.getElementById('val-name-size');
  if (valNameSize) valNameSize.textContent = nameSize + 'px';
  const valMetaTop = document.getElementById('val-meta-top');
  if (valMetaTop) valMetaTop.textContent = metaTop + '%';
  const valAchieveTop = document.getElementById('val-achieve-top');
  if (valAchieveTop) valAchieveTop.textContent = achieveTop + '%';

  const rowMetaTop = document.getElementById('row-cfg-meta-top');
  if (rowMetaTop) rowMetaTop.style.display = showMeta ? 'flex' : 'none';
  const rowAchieveTop = document.getElementById('row-cfg-achieve-top');
  if (rowAchieveTop) rowAchieveTop.style.display = showAchieve ? 'flex' : 'none';

  // Lưu tạm vào appState
  appState.customCertFrame.nameTop = nameTop;
  appState.customCertFrame.nameFontSize = nameSize;
  appState.customCertFrame.nameFontFamily = nameFont;
  appState.customCertFrame.nameColor = nameColor;
  appState.customCertFrame.nameTransform = nameUppercase ? 'uppercase' : 'none';

  appState.customCertFrame.showStudentIdClass = showMeta;
  appState.customCertFrame.metaTop = metaTop;

  appState.customCertFrame.showAchievement = showAchieve;
  appState.customCertFrame.achievementTop = achieveTop;

  appState.customCertFrame.showDate = showDate;
  appState.customCertFrame.showSignatureAndStamp = showSigs;

  // Render lại live tức thì
  if (activeCertStyle === 'custom' && appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
};

window.saveCertFrameConfig = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản trị và Quản lý mới có quyền lưu cấu hình phôi!', 'warning');
    return;
  }
  localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
  persistCloud(
    () => saveCertFrameSettingDoc(appState.customCertFrame),
    'Lỗi lưu cấu hình phôi giấy khen lên Firebase'
  );
  showToast('Đã lưu cấu hình mẫu khung giấy chứng nhận!', 'success');
};

window.resetCertFrameConfig = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản trị và Quản lý mới có quyền đặt lại cấu hình phôi!', 'warning');
    return;
  }
  appState.customCertFrame = { ...INITIAL_DATA.customCertFrame };
  localStorage.setItem('HPUNI_SVTN_CUSTOM_CERT_FRAME', JSON.stringify(appState.customCertFrame));
  persistCloud(
    () => saveCertFrameSettingDoc(appState.customCertFrame),
    'Lỗi đặt lại cấu hình phôi trên Firebase'
  );
  syncCertAdminFormControls();
  if (appState.activeMemberForCert) {
    renderCertModal(appState.activeMemberForCert);
  }
  showToast('Đã đặt lại toàn bộ cài đặt phôi khung về mặc định.', 'info');
};

function syncCertAdminFormControls() {
  const cfg = appState.customCertFrame || INITIAL_DATA.customCertFrame;
  if (!cfg) return;

  const topInput = document.getElementById('cfg-name-top');
  if (topInput) topInput.value = cfg.nameTop || 48;
  const sizeInput = document.getElementById('cfg-name-size');
  if (sizeInput) sizeInput.value = cfg.nameFontSize || 36;
  const fontInput = document.getElementById('cfg-name-font');
  if (fontInput) fontInput.value = cfg.nameFontFamily || "'Playfair Display', serif";
  const colorInput = document.getElementById('cfg-name-color');
  if (colorInput) colorInput.value = cfg.nameColor || '#991b1b';
  const upperInput = document.getElementById('cfg-name-uppercase');
  if (upperInput) upperInput.checked = (cfg.nameTransform !== 'none');

  const metaCheck = document.getElementById('cfg-show-meta');
  if (metaCheck) metaCheck.checked = !!cfg.showStudentIdClass;
  const metaTopInput = document.getElementById('cfg-meta-top');
  if (metaTopInput) metaTopInput.value = cfg.metaTop || 56;

  const achCheck = document.getElementById('cfg-show-achieve');
  if (achCheck) achCheck.checked = !!cfg.showAchievement;
  const achTopInput = document.getElementById('cfg-achieve-top');
  if (achTopInput) achTopInput.value = cfg.achievementTop || 63;

  const dateCheck = document.getElementById('cfg-show-date');
  if (dateCheck) dateCheck.checked = !!cfg.showDate;
  const sigCheck = document.getElementById('cfg-show-sigs');
  if (sigCheck) sigCheck.checked = !!cfg.showSignatureAndStamp;

  const valNameTop = document.getElementById('val-name-top');
  if (valNameTop) valNameTop.textContent = (cfg.nameTop || 48) + '%';
  const valNameSize = document.getElementById('val-name-size');
  if (valNameSize) valNameSize.textContent = (cfg.nameFontSize || 36) + 'px';
  const valMetaTop = document.getElementById('val-meta-top');
  if (valMetaTop) valMetaTop.textContent = (cfg.metaTop || 56) + '%';
  const valAchieveTop = document.getElementById('val-achieve-top');
  if (valAchieveTop) valAchieveTop.textContent = (cfg.achievementTop || 63) + '%';
}

// Phôi giấy khen SVG mẫu chuẩn A4 ngang
function getDefaultSampleFrameSvgDataUrl() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1188 840" width="1188" height="840">
  <defs>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="30%" stop-color="#f59e0b"/>
      <stop offset="70%" stop-color="#d97706"/>
      <stop offset="100%" stop-color="#92400e"/>
    </linearGradient>
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#b45309"/>
      <stop offset="50%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
    <radialGradient id="centerGlow" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="70%" stop-color="#fffef5"/>
      <stop offset="100%" stop-color="#fef9c3" stop-opacity="0.6"/>
    </radialGradient>
  </defs>

  <!-- NỀN PHÔI CHUẨN A4 NGANG -->
  <rect width="1188" height="840" fill="url(#centerGlow)"/>

  <!-- KHUNG VIỀN NGOÀI CÙNG HOÀNG GIA -->
  <rect x="20" y="20" width="1148" height="800" fill="none" stroke="url(#borderGrad)" stroke-width="8" rx="6"/>
  <rect x="34" y="34" width="1120" height="772" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="10,4"/>
  <rect x="42" y="42" width="1104" height="756" fill="none" stroke="url(#goldGrad)" stroke-width="3"/>

  <!-- 4 GÓC HOA VĂN QUÝ TỘC -->
  <g fill="url(#goldGrad)">
    <!-- Top-Left -->
    <path d="M 46,46 L 140,46 C 90,70 70,90 46,140 Z"/>
    <circle cx="58" cy="58" r="6" fill="#b91c1c"/>
    <circle cx="105" cy="58" r="4"/>
    <circle cx="58" cy="105" r="4"/>
    <!-- Top-Right -->
    <path d="M 1142,46 L 1048,46 C 1098,70 1118,90 1142,140 Z"/>
    <circle cx="1130" cy="58" r="6" fill="#b91c1c"/>
    <circle cx="1083" cy="58" r="4"/>
    <circle cx="1130" cy="105" r="4"/>
    <!-- Bottom-Left -->
    <path d="M 46,794 L 140,794 C 90,770 70,750 46,700 Z"/>
    <circle cx="58" cy="782" r="6" fill="#b91c1c"/>
    <circle cx="105" cy="782" r="4"/>
    <circle cx="58" cy="735" r="4"/>
    <!-- Bottom-Right -->
    <path d="M 1142,794 L 1048,794 C 1098,770 1118,750 1142,700 Z"/>
    <circle cx="1130" cy="782" r="6" fill="#b91c1c"/>
    <circle cx="1083" cy="782" r="4"/>
    <circle cx="1130" cy="735" r="4"/>
  </g>

  <!-- HOA VĂN MỜ TRỐNG ĐỒNG Ở TÂM -->
  <g transform="translate(594, 430)" stroke="#d97706" stroke-width="1.5" fill="none" opacity="0.08">
    <circle r="220" stroke-dasharray="6,4"/>
    <circle r="185"/>
    <circle r="140" stroke-dasharray="8,6"/>
    <circle r="90"/>
    <circle r="40" fill="#d97706" fill-opacity="0.1"/>
  </g>

  <!-- QUỐC HIỆU PHÍA TRÊN BÊN PHẢI -->
  <text x="890" y="85" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="14.5" fill="#1e293b" letter-spacing="1">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</text>
  <text x="890" y="110" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="13" fill="#1e293b">Độc lập - Tự do - Hạnh phúc</text>
  <line x1="780" y1="122" x2="1000" y2="122" stroke="#b91c1c" stroke-width="2"/>

  <!-- TÊN ĐOÀN THỂ PHÍA TRÊN BÊN TRÁI -->
  <text x="290" y="82" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="14" fill="#1e3a8a" letter-spacing="0.5">ĐOÀN TNCS HỒ CHÍ MINH</text>
  <text x="290" y="104" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="13" fill="#b91c1c">TRƯỜNG ĐẠI HỌC HẢI PHÒNG</text>
  <text x="290" y="125" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="12" fill="#334155">BCH LIÊN CHI ĐOÀN KHOA CNTT</text>

  <!-- HUY HIỆU ĐOÀN Ở TRÊN CÙNG -->
  <circle cx="594" cy="98" r="38" fill="#b91c1c" stroke="url(#goldGrad)" stroke-width="3"/>
  <circle cx="594" cy="98" r="32" fill="#15803d"/>
  <polygon points="594,76 598,88 610,88 600,96 604,108 594,100 584,108 588,96 578,88 590,88" fill="#fde047"/>
  <text x="594" y="122" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="8" fill="#fef08a">ĐTN HPUNI</text>

  <!-- TIÊU ĐỀ GIẤY KHEN VÀ LỜI DẪN -->
  <g transform="translate(594, 210)">
    <text x="0" y="0" text-anchor="middle" font-family="'Playfair Display', serif" font-weight="800" font-size="44" fill="#b91c1c" letter-spacing="4">GIẤY KHEN</text>
    <text x="0" y="32" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="13" fill="#475569" letter-spacing="2">BAN CHẤP HÀNH LIÊN CHI ĐOÀN KHOA CÔNG NGHỆ THÔNG TIN</text>
    <text x="0" y="58" text-anchor="middle" font-family="'Playfair Display', serif" font-weight="700" font-style="italic" font-size="16" fill="#b45309">TẶNG DANH HIỆU TÌNH NGUYỆN VIÊN TIÊU BIỂU</text>
    <text x="0" y="105" text-anchor="middle" font-family="'Playfair Display', serif" font-weight="600" font-style="italic" font-size="18" fill="#334155">Tặng đồng chí:</text>
  </g>
</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function getCornerFlourishSvg() {
  return `
    <svg viewBox="0 0 100 100" fill="currentColor">
      <path d="M4,4 L40,4 C22,12 12,22 4,40 Z" opacity="0.9"/>
      <path d="M8,8 C24,8 36,20 36,36 C28,24 20,20 8,8 Z" opacity="0.75"/>
      <circle cx="8" cy="8" r="4" fill="#b91c1c"/>
      <circle cx="28" cy="14" r="2.5"/>
      <circle cx="14" cy="28" r="2.5"/>
      <path d="M12,48 C16,32 32,16 48,12 C40,24 24,40 12,48 Z" opacity="0.6"/>
      <path d="M4,70 C10,50 30,30 50,20 C60,40 40,60 20,70 Z" opacity="0.3"/>
    </svg>
  `;
}

function getDongSonDrumSvg() {
  return `
    <svg class="cert-drum-watermark" viewBox="0 0 400 400" fill="none" stroke="#b45309" stroke-width="1.2">
      <circle cx="200" cy="200" r="190" stroke-width="2" stroke-dasharray="4,2"/>
      <circle cx="200" cy="200" r="175" stroke-width="1.5"/>
      <circle cx="200" cy="200" r="150" stroke-width="1"/>
      <circle cx="200" cy="200" r="120" stroke-width="1.5" stroke-dasharray="8,4"/>
      <circle cx="200" cy="200" r="85" stroke-width="1"/>
      <circle cx="200" cy="200" r="50" stroke-width="1.5"/>
      <circle cx="200" cy="200" r="24" fill="#b45309" fill-opacity="0.12"/>
      <g stroke-width="1.2">
        <polygon points="200,120 206,170 200,185 194,170" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="200,280 206,230 200,215 194,230" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="120,200 170,194 185,200 170,206" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="280,200 230,194 215,200 230,206" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="143,143 180,172 189,189 172,180" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="257,257 220,228 211,211 228,220" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="143,257 172,220 189,211 180,228" fill="#b45309" fill-opacity="0.15"/>
        <polygon points="257,143 228,180 211,189 220,172" fill="#b45309" fill-opacity="0.15"/>
      </g>
    </svg>
  `;
}

function getDoanEmblemSvg() {
  return `
    <svg class="cert-doan-crest" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="50%" stop-color="#f59e0b" />
          <stop offset="100%" stop-color="#b45309" />
        </linearGradient>
        <radialGradient id="crestGreen" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#15803d" />
          <stop offset="85%" stop-color="#166534" />
          <stop offset="100%" stop-color="#14532d" />
        </radialGradient>
        <linearGradient id="crestRed" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ef4444" />
          <stop offset="100%" stop-color="#b91c1c" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#b91c1c" stroke="url(#crestGold)" stroke-width="6"/>
      <circle cx="100" cy="100" r="86" fill="url(#crestGreen)" stroke="url(#crestGold)" stroke-width="3"/>
      <g transform="translate(10, 0)">
        <path d="M 75,45 Q 110,30 145,45 Q 125,75 140,105 Q 105,90 75,105 Z" fill="url(#crestRed)" stroke="#7f1d1d" stroke-width="1.5"/>
        <line x1="72" y1="38" x2="72" y2="140" stroke="#fef08a" stroke-width="4.5" stroke-linecap="round"/>
        <polygon points="108,55 112,67 124,67 114,75 118,87 108,79 98,87 102,75 92,67 104,67" fill="#facc15" stroke="#ca8a04" stroke-width="0.8"/>
        <path d="M 60,145 Q 70,118 78,112 Q 88,115 88,125 Q 86,138 72,148 Z" fill="#fde047" stroke="#b45309" stroke-width="1.5"/>
      </g>
      <path d="M 24,142 Q 100,166 176,142 L 176,168 Q 100,192 24,168 Z" fill="url(#crestRed)" stroke="url(#crestGold)" stroke-width="2"/>
      <text x="100" y="163" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="9" fill="#fef08a" letter-spacing="1">ĐOÀN TNCS HỒ CHÍ MINH</text>
    </svg>
  `;
}

function getRedStampSvg() {
  return `
    <svg class="cert-stamp-overlay" viewBox="0 0 200 200">
      <defs>
        <path id="stamp-arc-top" d="M 28,100 A 72,72 0 1,1 172,100" fill="none" />
        <path id="stamp-arc-bottom" d="M 172,100 A 72,72 0 0,1 28,100" fill="none" />
      </defs>
      <circle cx="100" cy="100" r="92" fill="none" stroke="#dc2626" stroke-width="4.5" stroke-dasharray="120, 2, 60, 1" opacity="0.95"/>
      <circle cx="100" cy="100" r="82" fill="none" stroke="#dc2626" stroke-width="2" opacity="0.92"/>
      <text font-family="'Plus Jakarta Sans', sans-serif" font-weight="900" font-size="11.5" fill="#dc2626" letter-spacing="1.2">
        <textPath href="#stamp-arc-top" startOffset="50%" text-anchor="middle">
          ĐOÀN TNCS HỒ CHÍ MINH
        </textPath>
      </text>
      <text font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="10.5" fill="#dc2626" letter-spacing="1">
        <textPath href="#stamp-arc-bottom" startOffset="50%" text-anchor="middle">
          TRƯỜNG ĐẠI HỌC HẢI PHÒNG
        </textPath>
      </text>
      <circle cx="100" cy="100" r="48" fill="none" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2" opacity="0.85"/>
      <polygon points="100,68 103,77 112,77 105,83 108,92 100,86 92,92 95,83 88,77 97,77" fill="#dc2626"/>
      <text x="100" y="106" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="900" font-size="11.5" fill="#dc2626" letter-spacing="0.5">
        BCH LIÊN CHI ĐOÀN
      </text>
      <text x="100" y="122" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="10.5" fill="#dc2626" letter-spacing="0.8">
        KHOA CNTT
      </text>
    </svg>
  `;
}

function getGoldMedalSvg() {
  return `
    <svg class="cert-gold-medal" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="goldRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="50%" stop-color="#f59e0b" />
          <stop offset="100%" stop-color="#b45309" />
        </linearGradient>
      </defs>
      <polygon points="35,60 20,95 38,88 48,95 44,60" fill="#b91c1c"/>
      <polygon points="65,60 80,95 62,88 52,95 56,60" fill="#991b1b"/>
      <circle cx="50" cy="45" r="32" fill="url(#goldRibbon)" stroke="#78350f" stroke-width="1.5"/>
      <circle cx="50" cy="45" r="26" fill="none" stroke="#fef08a" stroke-width="1.5" stroke-dasharray="3,1.5"/>
      <polygon points="50,28 53,38 63,38 55,44 58,54 50,48 42,54 45,44 37,38 47,38" fill="#78350f"/>
      <text x="50" y="62" text-anchor="middle" font-size="7" font-weight="900" fill="#78350f" font-family="'Plus Jakarta Sans', sans-serif">HPUNI 2026</text>
    </svg>
  `;
}

export function renderCertModal(m) {
  if (!m && appState.activeMemberForCert) {
    m = appState.activeMemberForCert;
  }
  if (!m) return;
  const wrapper = document.getElementById('certificate-render-wrapper');
  if (!wrapper) return;
  const today = new Date();
  const dateStr = `Hải Phòng, ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;

  // =========================================================================
  // CHẾ ĐỘ 1: PHÔI KHUNG DO ADMIN TỰ TẢI (HỆ THỐNG CHỈ ĐIỀN TÊN & THÔNG TIN)
  // =========================================================================
  if (activeCertStyle === 'custom') {
    const cfg = appState.customCertFrame || INITIAL_DATA.customCertFrame;
    const bgImage = cfg.frameImage && cfg.frameImage.trim() ? cfg.frameImage : getDefaultSampleFrameSvgDataUrl();
    const formattedName = cfg.nameTransform === 'none' ? escapeHtml(m.name) : escapeHtml(m.name).toUpperCase();

    wrapper.innerHTML = `
      <div class="cert-custom-frame-wrapper printable-area" id="cert-view-container" style="background-image: url('${bgImage}');">
        
        <!-- 1. HỌ VÀ TÊN SINH VIÊN (CĂN CHUẨN TỌA ĐỘ TRỰC QUAN DO ADMIN CHỈNH) -->
        <div class="cert-custom-name-overlay" id="cert-name-custom" style="
          top: ${cfg.nameTop || 48}%;
          font-family: ${cfg.nameFontFamily || "'Playfair Display', serif"};
          font-size: ${cfg.nameFontSize || 36}px;
          font-weight: ${cfg.nameFontWeight || '700'};
          color: ${cfg.nameColor || '#991b1b'};
          letter-spacing: ${cfg.nameLetterSpacing || 1}px;
        ">
          ${formattedName}
        </div>

        <!-- 2. THÔNG TIN PHỤ MSSV & CHI ĐOÀN (NẾU BẬT) -->
        ${cfg.showStudentIdClass ? `
          <div class="cert-custom-meta-overlay" style="
            top: ${cfg.metaTop || 56}%;
            font-size: ${cfg.metaFontSize || 15}px;
            color: ${cfg.metaColor || '#334155'};
            font-family: 'Plus Jakarta Sans', sans-serif;
          ">
            Mã sinh viên: <strong style="color:#0f172a;">${escapeHtml(m.studentId)}</strong> &nbsp;—&nbsp; Chi đoàn: <strong style="color:#0f172a;">${escapeHtml(m.classGroup)}</strong> &nbsp;—&nbsp; Đơn vị: <strong style="color:#0f172a;">${escapeHtml(m.department)}</strong>
          </div>
        ` : ''}

        <!-- 3. THÀNH TÍCH KHEN THƯỞNG (NẾU BẬT) -->
        ${cfg.showAchievement ? `
          <div class="cert-custom-achievement-overlay" style="
            top: ${cfg.achievementTop || 63}%;
            font-size: ${cfg.achievementFontSize || 13}px;
            color: ${cfg.achievementColor || '#475569'};
            font-family: 'Playfair Display', serif;
          ">
            ${cfg.achievementText || 'Đã có thành tích đặc biệt xuất sắc trong phong trào Tình nguyện & Hoạt động Cộng đồng Khoa CNTT năm học 2025 - 2026; tích cực cống hiến trong chiến dịch tình nguyện.'}
          </div>
        ` : ''}

        <!-- 4. NGÀY CẤP (NẾU BẬT) -->
        ${cfg.showDate ? `
          <div class="cert-custom-date-overlay" style="
            top: ${cfg.dateTop || 75}%;
            right: ${cfg.dateRight || 10}%;
            font-size: ${cfg.dateFontSize || 13}px;
            color: ${cfg.dateColor || '#1e293b'};
            font-family: 'Plus Jakarta Sans', sans-serif;
          ">
            ${dateStr}
          </div>
        ` : ''}

        <!-- 5. CHỮ KÝ & CON DẤU MỘC ĐỎ LIÊN CHI ĐOÀN KHOA CNTT (NẾU BẬT) -->
        ${cfg.showSignatureAndStamp ? `
          <div class="cert-custom-signatures-overlay" style="bottom: 5%;">
            <!-- Bên trái: Ban Chủ Nhiệm CLB -->
            <div class="cert-sig-column">
              <div class="cert-sig-position-title">TM. BAN CHỦ NHIỆM CLB</div>
              <div class="cert-sig-role-sub">CHỦ NHIỆM</div>
              <div class="cert-signature-art">Nguyễn Văn Kiên</div>
              <div class="cert-signer-fullname">Nguyễn Văn Kiên</div>
            </div>

            <!-- Bên phải: Bí Thư Liên Chi Đoàn có DẤU ĐỎ MỘC TRÒN đóng đè -->
            <div class="cert-sig-column">
              <div class="cert-sig-position-title">TM. BCH LIÊN CHI ĐOÀN KHOA CNTT</div>
              <div class="cert-sig-role-sub">BÍ THƯ LIÊN CHI ĐOÀN</div>
              ${getRedStampSvg()}
              <div class="cert-signature-art" style="transform: rotate(-3deg);">Quách Duy Thành</div>
              <div class="cert-signer-fullname">ThS. Quách Duy Thành</div>
            </div>
          </div>
        ` : ''}

      </div>
    `;
    return;
  }

  // =========================================================================
  // CHẾ ĐỘ 2 & 3: MẪU TRUYỀN THỐNG (ĐỎ VÀNG HOẶC ĐOÀN THANH NIÊN)
  // =========================================================================
  const isGold = activeCertStyle === 'gold';
  const certTitleText = isGold ? 'GIẤY KHEN' : 'GIẤY CHỨNG NHẬN';
  const certAuthorityText = isGold
    ? 'BAN CHẤP HÀNH LIÊN CHI ĐOÀN KHOA CÔNG NGHỆ THÔNG TIN'
    : 'BAN CHẤP HÀNH ĐOÀN TRƯỜNG ĐẠI HỌC HẢI PHÒNG';
  const certMottoText = isGold
    ? 'TẶNG DANH HIỆU TÌNH NGUYỆN VIÊN XUẤT SẮC'
    : 'CHỨNG NHẬN HOÀN THÀNH XUẤT SẮC CHIẾN DỊCH TÌNH NGUYỆN';

  const certBorderColor = isGold ? '#b45309' : '#0369a1';
  const certHeaderColor = isGold ? '#b91c1c' : '#0284c7';
  const certNameColor = isGold ? '#1e3a8a' : '#0369a1';
  const decisionNumber = `Số: ${String(m.studentId || '88').slice(-3)}/QĐ-KT/ĐTN-CNTT`;

  wrapper.innerHTML = `
    <div class="cert-outer-border printable-area" id="cert-view-container" style="border-color: ${certBorderColor};">
      <div class="cert-inner-border" style="border-color: ${certBorderColor}; outline-color: ${isGold ? '#d97706' : '#38bdf8'};">
        
        <!-- 4 HOA VĂN GÓC GIẤY KHEN CHÍNH QUY -->
        <div class="cert-corner-flourish cert-corner-tl" style="color: ${certBorderColor};">${getCornerFlourishSvg()}</div>
        <div class="cert-corner-flourish cert-corner-tr" style="color: ${certBorderColor};">${getCornerFlourishSvg()}</div>
        <div class="cert-corner-flourish cert-corner-bl" style="color: ${certBorderColor};">${getCornerFlourishSvg()}</div>
        <div class="cert-corner-flourish cert-corner-br" style="color: ${certBorderColor};">${getCornerFlourishSvg()}</div>

        <!-- HỌA TIẾT TRỐNG ĐỒNG ĐÔNG SƠN CHÌM Ở TÂM -->
        ${getDongSonDrumSvg()}

        <!-- 1. KHU VỰC QUỐC HIỆU & HUY HIỆU ĐOÀN THANH NIÊN -->
        <div class="cert-header-layout">
          <div class="cert-header-left">
            <div class="cert-org-parent">ĐOÀN TNCS HỒ CHÍ MINH</div>
            <div class="cert-org-branch">TRƯỜNG ĐẠI HỌC HẢI PHÒNG</div>
            <div style="font-size:0.75rem; font-weight:700; color:#334155; margin-top:2px;">BCH LIÊN CHI ĐOÀN KHOA CNTT</div>
            <div class="cert-decision-no">${decisionNumber}</div>
          </div>

          <div class="cert-emblem-wrapper">
            ${getDoanEmblemSvg()}
          </div>

          <div class="cert-header-right">
            <div class="cert-motto-country">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div class="cert-motto-freedom">Độc lập - Tự do - Hạnh phúc</div>
            <div class="cert-motto-divider" style="background:${certHeaderColor};"></div>
          </div>
        </div>

        <!-- 2. TIÊU ĐỀ CHÍNH GIẤY KHEN / GIẤY CHỨNG NHẬN -->
        <div class="cert-title-section">
          <div class="cert-laurel-divider">
            <span></span>
            <span style="font-size:0.9rem; letter-spacing:2px; font-weight:700; color:#78716c;"></span>
            <span></span>
          </div>
          <h1 class="cert-title-word" style="color:${certHeaderColor};">${certTitleText}</h1>
          <div class="cert-award-authority">${certAuthorityText}</div>
          <div class="cert-award-motto" style="color:${isGold ? '#b45309' : '#0369a1'};">${certMottoText}</div>
        </div>

        <!-- 3. NỘI DUNG TÔN VINH SINH VIÊN -->
        <div class="cert-body-section">
          <div class="cert-praise-intro">Tặng đồng chí:</div>
          <div class="cert-student-highlight-name" id="cert-name" style="color:${certNameColor};">
            ${escapeHtml(m.name).toUpperCase()}
          </div>
          <div class="cert-student-meta-row">
            Mã sinh viên: <strong id="cert-mssv">${escapeHtml(m.studentId)}</strong> &nbsp;—&nbsp; Chi đoàn: <strong id="cert-class">${escapeHtml(m.classGroup)}</strong><br/>
            Đơn vị sinh hoạt: <strong id="cert-dept">${escapeHtml(m.department)}</strong>
          </div>
          <p class="cert-achievement-text">
            Đã có thành tích đặc biệt xuất sắc trong phong trào Tình nguyện & Hoạt động Cộng đồng Khoa CNTT năm học 2025 - 2026; tích cực cống hiến trong <strong id="cert-act-count">${m.campaignsCount || 1} chiến dịch tình nguyện</strong> và đạt mức Điểm Rèn Luyện cao (<strong id="cert-points">${m.trainingPoints || 90} ĐRL</strong>).
          </p>
        </div>

        <!-- 4. KHU VỰC KÝ TÊN VÀ CON DẤU MỘC ĐỎ -->
        <div class="cert-signatures-row">
          <!-- Phía trái: Ban Chủ Nhiệm CLB -->
          <div class="cert-sig-column">
            <div class="cert-sig-position-title">TM. BAN CHỦ NHIỆM CLB</div>
            <div class="cert-sig-role-sub">CHỦ NHIỆM</div>
            <div class="cert-signature-art">Nguyễn Văn Kiên</div>
            <div class="cert-signer-fullname">Nguyễn Văn Kiên</div>
          </div>

          <!-- Phía phải: Bí Thư Liên Chi Đoàn có DẤU ĐỎ MỘC TRÒN đóng đè -->
          <div class="cert-sig-column">
            <div class="cert-sig-date-str">${dateStr}</div>
            <div class="cert-sig-position-title">TM. BCH LIÊN CHI ĐOÀN KHOA CNTT</div>
            <div class="cert-sig-role-sub">BÍ THƯ LIÊN CHI ĐOÀN</div>
            
            <!-- Con dấu đỏ tròn đóng chồng lên chữ ký -->
            ${getRedStampSvg()}

            <div class="cert-signature-art" style="transform: rotate(-3deg);">Quách Duy Thành</div>
            <div class="cert-signer-fullname">ThS. Quách Duy Thành</div>
          </div>
        </div>

        <!-- 5. BẢO MẬT & HUY HIỆU VÀNG DẬP NỔI GÓC DƯỚI -->
        <div class="cert-bottom-decorations">
          <div class="cert-gold-ribbon-badge">
            ${getGoldMedalSvg()}
            <div class="cert-gold-badge-label">
              XÁC NHẬN CHÍNH THỨC<br/>
              <span style="color:#64748b; font-weight:500;">HPUNI VOLUNTEER 2026</span>
            </div>
          </div>

          <div style="text-align:center; font-size:0.75rem; color:#78716c; font-style:italic;">
            Vào sổ khen thưởng số: <strong>2026/GCN-SVTN-HPUNI</strong>
          </div>

          <div class="cert-security-qr">
            <div class="cert-security-info">
              MÃ XÁC THỰC SỐ<br/>
              <strong style="color:#0f172a;">${escapeHtml(m.studentId)}</strong>
            </div>
            <div class="cert-qr-mini">
              <svg viewBox="0 0 32 32" width="100%" height="100%">
                <rect width="32" height="32" fill="white"/>
                <rect x="2" y="2" width="10" height="10" fill="black"/>
                <rect x="4" y="4" width="6" height="6" fill="white"/>
                <rect x="5" y="5" width="4" height="4" fill="black"/>
                <rect x="20" y="2" width="10" height="10" fill="black"/>
                <rect x="22" y="4" width="6" height="6" fill="white"/>
                <rect x="23" y="5" width="4" height="4" fill="black"/>
                <rect x="2" y="20" width="10" height="10" fill="black"/>
                <rect x="4" y="22" width="6" height="6" fill="white"/>
                <rect x="5" y="23" width="4" height="4" fill="black"/>
                <rect x="14" y="4" width="3" height="3" fill="black"/>
                <rect x="14" y="10" width="3" height="3" fill="black"/>
                <rect x="14" y="16" width="4" height="4" fill="black"/>
                <rect x="20" y="16" width="3" height="3" fill="black"/>
                <rect x="25" y="22" width="5" height="5" fill="black"/>
                <rect x="15" y="25" width="4" height="4" fill="black"/>
              </svg>
            </div>
          </div>
        </div>

      </div>
    </div>
  `;
}

window.renderCertModal = renderCertModal;
globalThis.renderCertModal = renderCertModal;

window.viewMemberCard = function(memberId) {
  const m = appState.members.find(item => item.id === memberId);
  if (!m) return;

  appState.activeMemberForCard = m;
  renderCardModal(m);
  openModal('modal-ecard');
};

window.viewMemberCert = function(memberId) {
  const m = appState.members.find(item => item.id === memberId);
  if (!m) return;

  appState.activeMemberForCert = m;
  setCertStyle(activeCertStyle || 'custom');
  renderCertModal(m);
  syncCertAdminFormControls();
  openModal('modal-cert');
};

window.viewStudentCardByName = function(name, mssv, classGroup, dept, points) {
  const m = {
    id: 'HPUNI-V' + (mssv ? String(mssv).slice(-4) : '0001'),
    name: name || 'Tình nguyện viên HPUNI',
    studentId: mssv || '2411400001',
    classGroup: classGroup || 'CNTT2.K24',
    department: dept || 'Ban Truyền thông',
    role: 'Tình nguyện viên',
    trainingPoints: points || 90
  };
  appState.activeMemberForCard = m;
  renderCardModal(m);
  openModal('modal-ecard');
};

window.viewStudentCertByName = function(name, mssv, classGroup, dept, points, acts) {
  const m = {
    id: 'HPUNI-V' + (mssv ? String(mssv).slice(-4) : '0001'),
    name: name || 'Tình nguyện viên HPUNI',
    studentId: mssv || '2411400001',
    classGroup: classGroup || 'CNTT2.K24',
    department: dept || 'Ban Truyền thông',
    role: 'Tình nguyện viên',
    trainingPoints: points || 90,
    campaignsCount: acts || 5
  };
  appState.activeMemberForCert = m;
  setCertStyle(activeCertStyle || 'custom');
  renderCertModal(m);
  syncCertAdminFormControls();
  openModal('modal-cert');
};

window.viewCurrentStudentCard = function() {
  const u = appState.currentUser;
  const mem = u ? appState.members.find(m => m.studentId === u.studentId || m.name === u.name) : null;
  const m = mem || {
    id: 'HPUNI-V2026',
    name: u ? u.name : 'Trần Bảo Trân',
    studentId: u && u.studentId ? u.studentId : '2411400089',
    classGroup: u && u.classGroup ? u.classGroup : 'CNTT2.K24',
    department: u && u.department ? u.department : 'Ban Truyền thông',
    role: 'Tình nguyện viên',
    trainingPoints: 94
  };
  window.viewStudentCardByName(m.name, m.studentId, m.classGroup, m.department, m.trainingPoints);
};

window.viewCurrentStudentCert = function() {
  const u = appState.currentUser;
  const mem = u ? appState.members.find(m => m.studentId === u.studentId || m.name === u.name) : null;
  const m = mem || {
    id: 'HPUNI-V2026',
    name: u ? u.name : 'Trần Bảo Trân',
    studentId: u && u.studentId ? u.studentId : '2411400089',
    classGroup: u && u.classGroup ? u.classGroup : 'CNTT2.K24',
    department: u && u.department ? u.department : 'Ban Truyền thông',
    role: 'Tình nguyện viên',
    trainingPoints: 94,
    campaignsCount: 10
  };
  window.viewStudentCertByName(m.name, m.studentId, m.classGroup, m.department, m.trainingPoints, m.campaignsCount);
};

window.openRegisterCampaignModal = function(campTitleOrId) {
  let c = appState.campaigns.find(item => item.id === campTitleOrId || item.title.toLowerCase().includes(String(campTitleOrId).toLowerCase().trim()));
  if (!c) c = appState.campaigns[0];
  if (!c) return;

  const campIdInput = document.getElementById('reg-camp-id') || document.getElementById('attendee-campaign-id');
  const campTitleDisplay = document.getElementById('reg-camp-title-display') || document.getElementById('reg-attendee-camp-title');
  if (campIdInput) campIdInput.value = c.id;
  if (campTitleDisplay) campTitleDisplay.textContent = `Hoạt động: ${c.title} (+${c.trainingPointsReward || 2} ĐRL)`;

  const memberSelect = document.getElementById('reg-member-select') || document.getElementById('attendee-select-member');
  if (memberSelect) {
    memberSelect.innerHTML = `
      <option value="">-- Chọn thành viên từ CLB (hoặc nhập tự do bên dưới) --</option>
      ${appState.members.map(m => `
        <option value="${m.id}">${m.name} (${m.studentId} - ${m.department})</option>
      `).join('')}
    `;
    memberSelect.onchange = function() {
      const selected = appState.members.find(m => m.id === this.value);
      if (selected) {
        const nameInp = document.getElementById('reg-custom-name') || document.getElementById('attendee-custom-name');
        const mssvInp = document.getElementById('reg-custom-student-id') || document.getElementById('attendee-custom-studentid');
        const classInp = document.getElementById('reg-custom-class') || document.getElementById('attendee-custom-class');
        const deptInp = document.getElementById('reg-custom-dept') || document.getElementById('attendee-custom-dept');
        if (nameInp) nameInp.value = selected.name;
        if (mssvInp) mssvInp.value = selected.studentId;
        if (classInp) classInp.value = selected.classGroup;
        if (deptInp) deptInp.value = selected.department;
      }
    };
  }

  // Tự động điền nếu là sinh viên đăng nhập
  if (appState.currentUser && appState.currentUser.role === 'student') {
    const nameInp = document.getElementById('reg-custom-name') || document.getElementById('attendee-custom-name');
    const mssvInp = document.getElementById('reg-custom-student-id') || document.getElementById('attendee-custom-studentid');
    const classInp = document.getElementById('reg-custom-class') || document.getElementById('attendee-custom-class');
    const deptInp = document.getElementById('reg-custom-dept') || document.getElementById('attendee-custom-dept');
    if (nameInp) nameInp.value = appState.currentUser.name;
    if (mssvInp) mssvInp.value = appState.currentUser.studentId || '';
    if (classInp) classInp.value = appState.currentUser.classGroup || 'CNTT2.K24';
    if (deptInp) deptInp.value = appState.currentUser.department || 'Ban Truyền thông';
  }

  openModal('modal-register-camp');
};

window.openRegisterAttendeeModal = function(campaignId) {
  window.openRegisterCampaignModal(campaignId);
};

window.openRegisterModalForCurrentCamp = function() {
  if (appState.activeCampaignForDetail) {
    window.openRegisterCampaignModal(appState.activeCampaignForDetail.id);
  } else {
    window.openRegisterCampaignModal(appState.campaigns[0] ? appState.campaigns[0].id : '');
  }
};

window.quickRegisterForCurrentStudent = function(campTitleOrId) {
  let c = appState.campaigns.find(item => item.id === campTitleOrId || item.title.toLowerCase().includes(String(campTitleOrId).toLowerCase().trim()));
  if (!c) c = appState.campaigns[0];
  if (!c) return;

  if (c.status === 'completed' && !isUserManager()) {
    showToast('Hoạt động này đã kết thúc và chốt Điểm Rèn Luyện, không thể đăng ký thêm!', 'warning');
    return;
  }

  const user = appState.currentUser;
  if (!user) {
    showToast('Vui lòng đăng nhập để đăng ký hoạt động!', 'warning');
    openModal('modal-auth');
    return;
  }
  if (!c.participants) c.participants = [];

  const already = c.participants.some(p =>
    (p.studentId && user.studentId && p.studentId.toLowerCase() === user.studentId.toLowerCase()) ||
    p.name.toLowerCase() === user.name.toLowerCase()
  );
  if (already) {
    showToast(`Bạn đã đăng ký tham gia hoạt động "${c.title}" rồi!`, 'info');
    return;
  }

  const isMgr = isUserManager();
  const newP = {
    id: 'P-' + c.id + '-' + Date.now().toString(36).toUpperCase(),
    campaignId: c.id,
    memberId: user.id || '',
    ownerUid: firebaseState.firebaseUser?.uid || user.firebaseUid || user.ownerUid || '',
    studentUid: firebaseState.firebaseUser?.uid || user.firebaseUid || user.ownerUid || '',
    name: user.name,
    studentId: user.studentId || user.username || '2411400089',
    classGroup: user.classGroup || 'CNTT2.K24',
    department: user.department || 'Ban Truyền thông',
    assignedTask: 'Tình nguyện viên hỗ trợ',
    attendanceStatus: isMgr ? 'present' : 'registered',
    pointsAwarded: false,
    checkinTime: isMgr ? new Date().toISOString().slice(11, 16) : '',
    notes: 'Đăng ký nhanh từ Cổng SV'
  };

  c.participants.push(newP);
  c.registeredCount = c.participants.length;

  persistCloud(
    () => upsertParticipantDoc(c.id, newP, !isMgr),
    'Lỗi lưu đăng ký hoạt động lên Firebase'
  );

  triggerDataChange(`Đăng ký thành công hoạt động "${c.title}"! (+${c.trainingPointsReward || 2} ĐRL khi hoàn thành)`);
  if (appState.activeCampaignForDetail && appState.activeCampaignForDetail.id === c.id) {
    renderCampaignDetailModalContent(c);
  }
};

window.submitCampaignRegistration = function() {
  const campId = ((document.getElementById('reg-camp-id') || document.getElementById('attendee-campaign-id') || {}).value) || '';
  const name = ((document.getElementById('reg-custom-name') || document.getElementById('attendee-custom-name') || {}).value || '').trim();
  const studentId = ((document.getElementById('reg-custom-student-id') || document.getElementById('attendee-custom-studentid') || {}).value || '').trim();
  const classGroup = ((document.getElementById('reg-custom-class') || document.getElementById('attendee-custom-class') || {}).value || '').trim();
  const dept = (document.getElementById('reg-custom-dept') || document.getElementById('attendee-custom-dept') || {}).value || 'Ban Hậu cần - Tình nguyện';
  const task = ((document.getElementById('reg-custom-task') || document.getElementById('attendee-task') || {}).value || '').trim();

  if (!name) {
    showToast('Vui lòng nhập họ tên sinh viên!', 'error');
    return;
  }

  const c = appState.campaigns.find(item => item.id === campId) || appState.activeCampaignForDetail || appState.campaigns[0];
  if (!c) return;

  const isMgr = isUserManager();
  if (c.status === 'completed' && !isMgr) {
    showToast('Hoạt động này đã kết thúc và chốt Điểm Rèn Luyện, không thể đăng ký thêm!', 'warning');
    return;
  }

  if (!c.participants) c.participants = [];
  const normalizedMssv = studentId || '2511400' + Math.floor(Math.random() * 900 + 100);
  const duplicate = c.participants.some(p =>
    (studentId && p.studentId && p.studentId.toLowerCase() === studentId.toLowerCase()) ||
    p.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    showToast(`Sinh viên "${name}" đã có trong danh sách hoạt động "${c.title}"!`, 'warning');
    return;
  }

  const matchedMember = appState.members.find(m => (studentId && m.studentId === studentId) || m.name.toLowerCase() === name.toLowerCase());
  const newP = {
    id: 'P-' + c.id + '-' + Date.now().toString(36).toUpperCase(),
    campaignId: c.id,
    memberId: matchedMember ? matchedMember.id : '',
    ownerUid: isMgr ? (firebaseState.firebaseUser?.uid || '') : (firebaseState.firebaseUser?.uid || appState.currentUser?.firebaseUid || ''),
    studentUid: isMgr ? '' : (firebaseState.firebaseUser?.uid || appState.currentUser?.firebaseUid || ''),
    name: name,
    studentId: normalizedMssv,
    classGroup: classGroup || 'CNTT1.K26',
    department: dept,
    assignedTask: task || 'Tình nguyện viên hỗ trợ',
    attendanceStatus: isMgr ? 'present' : 'registered',
    pointsAwarded: false,
    checkinTime: isMgr ? new Date().toISOString().slice(11, 16) : '',
    notes: isMgr ? 'Được Ban Chủ nhiệm thêm trực tiếp' : 'Đăng ký qua biểu mẫu hoạt động'
  };

  c.participants.push(newP);
  c.registeredCount = c.participants.length;

  persistCloud(
    () => upsertParticipantDoc(c.id, newP, !isMgr),
    'Lỗi lưu sinh viên tham gia hoạt động lên Firebase'
  );

  triggerDataChange(`Đã thêm ${name} vào danh sách hoạt động "${c.title}"`);
  closeModal('modal-register-camp');

  if (appState.activeCampaignForDetail && appState.activeCampaignForDetail.id === c.id) {
    renderCampaignDetailModalContent(c);
  }
};

window.fillAttendeeFromMember = function(memberId) {
  if (!memberId) return;
  const m = appState.members.find(item => item.id === memberId);
  if (m) {
    const nameInp = document.getElementById('reg-custom-name') || document.getElementById('attendee-custom-name');
    const mssvInp = document.getElementById('reg-custom-student-id') || document.getElementById('attendee-custom-studentid');
    const classInp = document.getElementById('reg-custom-class') || document.getElementById('attendee-custom-class');
    const deptInp = document.getElementById('reg-custom-dept') || document.getElementById('attendee-custom-dept');
    if (nameInp) nameInp.value = m.name;
    if (mssvInp) mssvInp.value = m.studentId;
    if (classInp) classInp.value = m.classGroup;
    if (deptInp) deptInp.value = m.department;
  }
};

window.printActiveDocument = function() {
  window.print();
};

window.changeAppStatus = function(appId, newStatus) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Admin mới có quyền cập nhật đơn ứng tuyển!', 'warning');
    return;
  }
  const a = appState.applications.find(item => item.id === appId);
  if (a) {
    a.status = newStatus;
    persistCloud(
      () => upsertApplicationDoc(a, Array.isArray(a.reviewerUids) ? a.reviewerUids : []),
      'Lỗi cập nhật trạng thái đơn ứng tuyển lên Firebase'
    );
    triggerDataChange(`Đã cập nhật trạng thái đơn của ${a.name} thành [${getAppStatusText(newStatus)}]`);
  }
};

window.convertAppToMember = function(appId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Admin mới có quyền kết nạp thành viên!', 'warning');
    return;
  }
  const a = appState.applications.find(item => item.id === appId);
  if (!a) return;

  const existingMember = appState.members.find(m =>
    a.studentId && m.studentId && m.studentId.toLowerCase() === a.studentId.toLowerCase()
  );

  let targetMember;
  if (existingMember) {
    existingMember.department = a.desiredDepartment || existingMember.department;
    existingMember.status = 'active';
    targetMember = existingMember;
  } else {
    targetMember = {
      id: 'HPUNI-V' + Date.now().toString(36).toUpperCase().slice(-5),
      name: a.name,
      studentId: a.studentId,
      faculty: 'Khoa Công nghệ thông tin',
      major: a.major || 'Công nghệ thông tin',
      classGroup: a.classGroup || 'CNTT2.K24',
      department: a.desiredDepartment || 'Ban Hậu cần - Tình nguyện',
      role: 'Tình nguyện viên',
      avatar: '',
      phone: a.phone,
      email: a.email,
      campaignsCount: 0,
      trainingPoints: 90,
      joinDate: new Date().toISOString().split('T')[0],
      status: 'active',
      notes: `Tuyển từ đợt tuyển quân (${a.skills || 'Ứng tuyển trực tuyến'})`
    };
    appState.members.unshift(targetMember);
  }

  appState.applications = appState.applications.filter(item => item.id !== appId);

  persistCloud(async () => {
    await upsertMemberDoc(targetMember, false);
    await deleteApplicationDoc(appId);
  }, 'Lỗi đồng bộ kết nạp thành viên lên Firebase');

  triggerDataChange(`Chúc mừng thành viên mới ${targetMember.name} đã gia nhập ${targetMember.department}!`);

  window.addNotification({
    title: 'Kết nạp thành viên CLB',
    message: `Đã duyệt đơn và kết nạp sinh viên ${targetMember.name} vào ${targetMember.department}.`,
    category: 'recruitment',
    type: 'application',
    linkTab: 'members',
    icon: ''
  });

  switchTab('members');
};

window.deleteApp = function(appId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Admin mới có quyền xóa đơn ứng tuyển!', 'warning');
    return;
  }
  const a = appState.applications.find(item => item.id === appId);
  if (!a) return;

  showCustomConfirm({
    title: 'Xóa đơn ứng tuyển',
    message: `Xác nhận xóa đơn ứng tuyển của sinh viên "${a.name}"?`,
    detail: `MSSV: ${a.studentId} • Nguyện vọng: ${a.desiredDepartment}`,
    confirmText: 'Xác Nhận Xóa Đơn',
    onConfirm: () => {
      appState.applications = appState.applications.filter(item => item.id !== appId);
      persistCloud(
        () => deleteApplicationDoc(appId),
        'Lỗi xóa đơn ứng tuyển trên Firebase'
      );
      triggerDataChange(`Đã xóa đơn ứng tuyển của ${a.name}`);
    }
  });
};

// ==========================================================================
// TIỆN ÍCH HỖ TRỢ (UTILITIES)
// ==========================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icon = '';
  toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
window.showToast = showToast;

function formatDate(dateStr) {
  if (!dateStr) return '';
  const str = String(dateStr);
  const parts = str.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return str;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeJsAttr(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, ' ');
}

function getAvatarInitials(name) {
  if (!name) return 'HPUNI';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getDeptBadgeClass(dept) {
  if (!dept) return 'badge-secondary';
  if (dept.includes('Chủ nhiệm')) return 'badge-danger';
  if (dept.includes('Truyền thông')) return 'badge-primary';
  if (dept.includes('Văn nghệ')) return 'badge-purple';
  if (dept.includes('Hậu cần')) return 'badge-warning';
  if (dept.includes('Tình nguyện')) return 'badge-success';
  if (dept.includes('Đối ngoại')) return 'badge-orange';
  if (dept.includes('Tin học') || dept.includes('Coding') || dept.includes('Lập trình')) return 'badge-primary';
  if (dept.includes('Tiếng Anh')) return 'badge-success';
  if (dept.includes('Thể thao') || dept.includes('Sports') || dept.includes('Bóng đá')) return 'badge-orange';
  return 'badge-secondary';
}

function getCampaignStatusBadge(status) {
  switch (status) {
    case 'recruiting': return 'badge-orange';
    case 'ongoing': return 'badge-primary';
    case 'completed': return 'badge-success';
    default: return 'badge-secondary';
  }
}

function getCampaignStatusText(status) {
  switch (status) {
    case 'recruiting': return 'Đang tuyển TNV';
    case 'ongoing': return 'Đang triển khai / Điểm danh';
    case 'completed': return 'Đã hoàn thành & Chốt ĐRL';
    default: return status;
  }
}

function getAppStatusBadge(status) {
  switch (status) {
    case 'pending': return 'badge-warning';
    case 'interview': return 'badge-primary';
    case 'approved': return 'badge-success';
    case 'rejected': return 'badge-danger';
    default: return 'badge-secondary';
  }
}

function getAppStatusText(status) {
  switch (status) {
    case 'pending': return 'Chờ duyệt';
    case 'interview': return 'Hẹn phỏng vấn';
    case 'approved': return 'Trúng tuyển';
    case 'rejected': return 'Từ chối';
    default: return status;
  }
}

// ==========================================================================
// 8. MODULE TIN TỨC HOẠT ĐỘNG (NEWS) & LIÊN KẾT BÀI VIẾT FACEBOOK
// ==========================================================================
function renderNews() {
  const container = document.getElementById('news-grid-container');
  if (!container) return;

  const catFilter = appState.selectedNewsCategory || 'all';
  const newsList = Array.isArray(appState.news) ? appState.news : [];
  const filtered = newsList.filter(n => catFilter === 'all' || n.category === catFilter);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding:3.5rem 1.5rem; background:var(--bg-card); border-radius:var(--radius-lg); border:1px solid var(--border-color);">
        
        <h4 style="font-size:1.1rem; color:var(--text-main); margin-bottom:0.5rem;">Không có bài viết trong chuyên mục này</h4>
        <p style="color:var(--text-muted); font-size:0.9rem;">Hãy chọn "Tất cả chuyên mục" hoặc đăng bài viết hoạt động mới.</p>
      </div>
    `;
    return;
  }

  const canManage = isUserAdmin() || isUserManager();

  container.innerHTML = filtered.map(n => {
    const coverSrc = (n.image && n.image.trim()) ? n.image : getDefaultNewsImage(n.id, n.category, n.title);
    return `
    <article class="news-card" id="news-item-${n.id}">
      <div class="news-cover-wrap">
        <img class="news-cover-img" src="${coverSrc}" alt="${escapeHtml(n.title)}" onerror="window.handleImgError(this, 'news-cover', '${escapeJsAttr(n.title)}')" />
        ${n.pinned ? '<span class="news-pinned-badge">Nổi Bật</span>' : ''}
        <span class="news-category-badge">${escapeHtml(n.category || 'Tin tức')}</span>
      </div>
      <div class="news-card-body">
        <div class="news-meta">
          <span>${formatDate(n.date || '2026-09-01')}</span>
          <span>${escapeHtml(n.author || 'Ban Truyền thông')}</span>
          ${n.views ? `<span>${n.views} lượt xem</span>` : ''}
        </div>
        <h3 class="news-title">${escapeHtml(n.title)}</h3>
        <p class="news-summary">${escapeHtml(n.summary || '')}</p>
        <div class="news-footer">
          <a href="${n.facebookUrl || 'https://www.facebook.com/dhhp.fit.volunteer'}" target="_blank" rel="noopener noreferrer" class="btn-facebook-link" title="Xem trực tiếp trên Fanpage Facebook Khoa CNTT">
            Xem bài viết Facebook
          </a>
          ${canManage ? `
            <div style="display:flex; gap:0.35rem;">
              <button type="button" class="btn btn-sm btn-secondary" onclick="window.openEditNewsModal('${n.id}')" title="Sửa bài viết">Sửa</button>
              <button type="button" class="btn btn-sm btn-danger" onclick="window.deleteNews('${n.id}')" title="Xóa bài viết">Xóa</button>
            </div>
          ` : ''}
        </div>
      </div>
    </article>
    `;
  }).join('');
}

window.filterNewsByCategory = function(category) {
  appState.selectedNewsCategory = category;
  document.querySelectorAll('.news-filter-btn').forEach(btn => {
    btn.classList.remove('active');
    const text = btn.textContent || '';
    if ((category === 'all' && text.includes('Tất cả')) || text.includes(category)) {
      btn.classList.add('active');
    }
  });
  renderNews();
};

window.openAddNewsModal = function() {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền đăng tin tức mới!', 'warning');
    return;
  }
  const form = document.getElementById('form-news');
  if (form) form.reset();
  const idEl = document.getElementById('news-edit-id');
  if (idEl) idEl.value = '';
  const titleEl = document.getElementById('modal-news-title');
  if (titleEl) titleEl.textContent = 'Đăng Tin Tức Mới';
  openModal('modal-news');
};

window.openEditNewsModal = function(newsId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền chỉnh sửa tin tức!', 'warning');
    return;
  }
  const n = (appState.news || []).find(item => item.id === newsId);
  if (!n) return;
  const idEl = document.getElementById('news-edit-id');
  if (idEl) idEl.value = n.id;
  const titleInput = document.getElementById('news-title-input');
  if (titleInput) titleInput.value = n.title;
  const catInput = document.getElementById('news-category-input');
  if (catInput) catInput.value = n.category || 'Tin tức Hoạt động';
  const authorInput = document.getElementById('news-author-input');
  if (authorInput) authorInput.value = n.author || 'Ban Truyền thông';
  const fbInput = document.getElementById('news-fb-link-input');
  if (fbInput) fbInput.value = n.facebookUrl || '';
  const imgInput = document.getElementById('news-image-input');
  if (imgInput) imgInput.value = n.image || '';
  const sumInput = document.getElementById('news-summary-input');
  if (sumInput) sumInput.value = n.summary || '';
  const contInput = document.getElementById('news-content-input');
  if (contInput) contInput.value = n.content || '';
  const modalTitle = document.getElementById('modal-news-title');
  if (modalTitle) modalTitle.textContent = `Chỉnh Sửa Tin: ${n.title}`;
  openModal('modal-news');
};

window.deleteNews = function(newsId) {
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền xóa bài viết tin tức!', 'warning');
    return;
  }
  const n = (appState.news || []).find(item => item.id === newsId);
  if (!n) return;
  showCustomConfirm({
    title: 'Xóa bài viết tin tức',
    message: `Bạn có chắc muốn xóa bài viết "${n.title}"?`,
    detail: `Chuyên mục: ${n.category} • Ngày đăng: ${formatDate(n.date)}`,
    confirmText: 'Xác Nhận Xóa Bài Viết',
    onConfirm: () => {
      appState.news = (appState.news || []).filter(item => item.id !== newsId);
      persistCloud(
        () => deleteNewsDoc(newsId),
        'Lỗi xóa bài viết tin tức trên Firebase'
      );
      triggerDataChange(`Đã xóa bài viết "${n.title}"`);
    }
  });
};

window.handleSaveNews = function(e) {
  e.preventDefault();
  if (!isUserManager()) {
    showToast('Chỉ Cán bộ Quản lý và Quản trị viên mới có quyền lưu bài viết tin tức!', 'warning');
    return;
  }
  const id = ((document.getElementById('news-edit-id') || {}).value || '').trim();
  const title = ((document.getElementById('news-title-input') || {}).value || '').trim();
  const category = (document.getElementById('news-category-input') || {}).value || 'Tin tức Hoạt động';
  const author = ((document.getElementById('news-author-input') || {}).value || '').trim() || 'Ban Truyền thông';
  const facebookUrl = ((document.getElementById('news-fb-link-input') || {}).value || '').trim() || 'https://www.facebook.com/dhhp.fit.volunteer';
  const image = ((document.getElementById('news-image-input') || {}).value || '').trim();
  const summary = ((document.getElementById('news-summary-input') || {}).value || '').trim();
  const content = ((document.getElementById('news-content-input') || {}).value || '').trim();

  if (!title) {
    showToast('Vui lòng nhập tiêu đề bài viết tin tức!', 'warning');
    return;
  }

  if (!appState.news) appState.news = [];

  if (id) {
    const n = appState.news.find(item => item.id === id);
    if (n) {
      Object.assign(n, { title, category, author, facebookUrl, image, summary, content });
      persistCloud(
        () => upsertNewsDoc(n),
        'Lỗi cập nhật tin tức lên Firebase'
      );
      triggerDataChange(`Đã cập nhật bài viết "${title}"`);
    }
  } else {
    const newArticle = {
      id: 'NEWS-' + Date.now().toString(36).toUpperCase().slice(-5),
      title,
      category,
      author,
      facebookUrl,
      image: image || '',
      summary,
      content,
      date: new Date().toISOString().split('T')[0],
      views: 1,
      pinned: false
    };
    appState.news.unshift(newArticle);
    persistCloud(
      () => upsertNewsDoc(newArticle),
      'Lỗi đăng bài viết tin tức lên Firebase'
    );
    triggerDataChange(`Đã xuất bản tin mới: "${title}" kèm link Facebook!`);
  }
  closeModal('modal-news');
};

// ==========================================================================
// 9. MODULE LIÊN HỆ ĐỘI NGŨ PHỤ TRÁCH CLB & CÁC BAN (ZALO, FACEBOOK, SĐT)
// ==========================================================================
function renderContacts() {
  const container = document.getElementById('contacts-grid-container');
  if (!container) return;

  const contactsList = appState.contacts && appState.contacts.length > 0 ? appState.contacts : (INITIAL_DATA.contacts || []);

  container.innerHTML = contactsList.map(c => `
    <div class="contact-card" id="contact-${c.id}">
      <div class="contact-card-header">
        <div class="contact-info" style="flex-grow:1;">
          <h4 class="contact-name" style="font-size:1.05rem; font-weight:800; color:var(--text-main); margin-bottom:0.2rem;">${escapeHtml(c.name)}</h4>
          <div class="contact-role-tag" style="font-size:0.85rem; color:var(--text-muted); font-weight:600; margin-bottom:0.35rem;">${escapeHtml(c.role)}</div>
          <span class="badge ${getDeptBadgeClass(c.department)}">${escapeHtml(c.department)}</span>
        </div>
      </div>
      <div class="contact-meta-list">
        <div class="contact-meta-item">
          <span class="contact-meta-label">Ngành đào tạo:</span>
          <span class="contact-meta-val" style="color:#0284c7; font-weight:600;">${escapeHtml(c.major || 'Công nghệ thông tin')}</span>
        </div>
        <div class="contact-meta-item">
          <span class="contact-meta-label">Điện thoại:</span>
          <span class="contact-meta-val"><strong>${escapeHtml(c.phone)}</strong></span>
        </div>
        <div class="contact-meta-item">
          <span class="contact-meta-label">Email:</span>
          <span class="contact-meta-val">${escapeHtml(c.email)}</span>
        </div>
        <div class="contact-meta-item">
          <span class="contact-meta-label">Phụ trách:</span>
          <span class="contact-meta-val">${escapeHtml(c.scope || 'Công tác chỉ đạo & phong trào')}</span>
        </div>
        <div class="contact-meta-item">
          <span class="contact-meta-label">Trực tại:</span>
          <span class="contact-meta-val">${escapeHtml(c.office || 'Văn phòng Đoàn Khoa CNTT - Giảng đường B')}</span>
        </div>
      </div>
      <div class="contact-actions">
        <a href="${c.zaloUrl || `https://zalo.me/${c.phone.replace(/[^0-9]/g, '')}`}" target="_blank" rel="noopener noreferrer" class="btn-contact-zalo" title="Nhắn tin trực tiếp qua Zalo">
          Nhắn Zalo
        </a>
        <a href="${c.facebookUrl || 'https://facebook.com'}" target="_blank" rel="noopener noreferrer" class="btn-contact-fb" title="Trang cá nhân Facebook">
          Facebook
        </a>
        <a href="tel:${c.phone}" class="btn-contact-tel" title="Gọi điện thoại trực tiếp">
          Gọi
        </a>
      </div>
    </div>
  `).join('');
}

window.handleQuickContactSubmit = function(e) {
  if (e) e.preventDefault();
  const name = ((document.getElementById('contact-msg-name') || document.getElementById('contact-sender-name') || {}).value || '').trim();
  const phone = ((document.getElementById('contact-msg-phone') || document.getElementById('contact-sender-phone') || {}).value || '').trim();
  const dept = (document.getElementById('contact-msg-target') || document.getElementById('contact-target-dept') || {}).value || 'Ban Chủ nhiệm';
  const msg = ((document.getElementById('contact-msg-content') || document.getElementById('contact-sender-message') || {}).value || '').trim();

  if (!name || !phone || !msg) {
    showToast('Vui lòng điền họ tên, số điện thoại và nội dung cần hỗ trợ!', 'warning');
    return;
  }

  // Ghi nhận thông báo cho Ban Chủ nhiệm / Trưởng ban
  window.addNotification({
    title: `Tin nhắn hỗ trợ từ SV ${name}`,
    message: `[Gửi ${dept}] ${name} (${phone}): "${msg}"`,
    category: 'contact',
    type: 'contact',
    linkTab: 'contact',
    icon: ''
  });

  showToast(`Cảm ơn bạn ${name}! Ban Chủ nhiệm và ${dept} đã nhận được tin nhắn và sẽ liên hệ hỗ trợ bạn qua Zalo/SĐT ${phone} sớm nhất!`, 'success');
  const form = document.getElementById('form-quick-contact');
  if (form) form.reset();
};
