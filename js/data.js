/**
 * DỮ LIỆU BAN ĐẦU - CLB SINH VIÊN TÌNH NGUYỆN KHOA CNTT - ĐẠI HỌC HẢI PHÒNG
 * Quản lý Thành viên, Quản lý các Ban / CLB, Hoạt động phong trào, Điểm danh sinh viên & Điểm Rèn Luyện
 * Theo đúng cơ cấu:
 * - 3 Ngành đào tạo Khoa CNTT: Công nghệ thông tin, Trí tuệ nhân tạo và Khoa học dữ liệu, Thiết kế game và Multimedia
 * - Các Ban trực thuộc: Ban Hậu cần - Tình nguyện, Ban Truyền thông, Ban Văn nghệ (và Ban Chủ nhiệm)
 * - Tác nhân: Tổng phụ trách (Chủ nhiệm CLB), Trưởng / Phó các ban, Thành viên
 * - Chức năng: Tin tức (link FB), Sự kiện (DS, Đăng ký, Điểm danh), Liên hệ (Zalo + FB), Quản lý Ban
 */

// 3 NGÀNH ĐÀO TẠO DUY NHẤT CỦA KHOA CÔNG NGHỆ THÔNG TIN - ĐH HẢI PHÒNG
export const FACULTY_MAJORS = [
  "Công nghệ thông tin",
  "Trí tuệ nhân tạo và Khoa học dữ liệu",
  "Thiết kế game và Multimedia (CLC)"
];

export const INITIAL_DATA = {
  // 1. DANH SÁCH CÁC CÂU LẠC BỘ / BAN CHUYÊN MÔN TRỰC THUỘC
  clubs: [
    {
      id: "dept-board",
      name: "Ban Chủ nhiệm",
      shortName: "Executive Board",
      category: "Điều hành & Chỉ đạo chung",
      color: "#dc2626",
      bgLight: "#fee2e2",
      icon: "BCN",
      coverImage: "",
      avatar: "",
      leader: "Nguyễn Văn Kiên",
      leaderAvatar: "",
      leaderRole: "Tổng phụ trách (Chủ nhiệm CLB)",
      leaderPhone: "0912345678",
      leaderZalo: "https://zalo.me/0912345678",
      leaderFacebook: "https://facebook.com/kien.dhhp",
      deputyLeader: "Trần Thị Mai Phương",
      deputyRole: "Phó phụ trách (Phó Chủ nhiệm)",
      deputyPhone: "0987654321",
      deputyZalo: "https://zalo.me/0987654321",
      deputyFacebook: "https://facebook.com/maiphuong.hpuni",
      slogan: "Gương mẫu — Trách nhiệm — Kết nối và phát triển",
      description: "Điều hành tổng thể toàn bộ hoạt động của CLB, chỉ đạo các ban trực thuộc, làm việc trực tiếp với Ban Thường vụ Đoàn Khoa CNTT và Đoàn Trường ĐH Hải Phòng, theo dõi & chốt Điểm Rèn Luyện (ĐRL) cho sinh viên.",
      memberCount: 5,
      tasks: [
        "Lập kế hoạch chuỗi hoạt động Chào năm học mới và Chào Tân Sinh Viên K27",
        "Ký duyệt danh sách cộng Điểm Rèn Luyện chính thức gửi về Văn phòng Đoàn Khoa",
        "Phân quyền quản trị cho các Phó phụ trách và Trưởng, Phó các ban",
        "Giám sát tiến độ và đánh giá thi đua khen thưởng cuối kỳ"
      ]
    },
    {
      id: "dept-logistics-volunteer",
      name: "Ban Hậu cần - Tình nguyện",
      shortName: "Logistics & Volunteer Operations",
      category: "Hậu cần, Kỹ thuật & Xung kích Hiện trường",
      color: "#16a34a",
      bgLight: "#dcfce7",
      icon: "HCTN",
      coverImage: "",
      avatar: "",
      leader: "Vũ Đức Minh",
      leaderAvatar: "",
      leaderRole: "Trưởng ban Hậu cần - Tình nguyện",
      leaderPhone: "0978901234",
      leaderZalo: "https://zalo.me/0978901234",
      leaderFacebook: "https://facebook.com/minh.logistics",
      deputyLeader: "Phạm Thu Trang",
      deputyRole: "Phó ban (Phụ trách Đội Tình nguyện xung kích)",
      deputyPhone: "0945678123",
      deputyZalo: "https://zalo.me/0945678123",
      deputyFacebook: "https://facebook.com/trang.volunteer",
      slogan: "Chu đáo tận tâm — Tiên phong xung kích — Đâu cần thanh niên có",
      description: "Hợp nhất lực lượng Hậu cần và Tình nguyện xung kích: Chịu trách nhiệm chuẩn bị cơ sở vật chất, âm thanh, ánh sáng, bàn ghế, in ấn cẩm nang sinh viên, quà tặng; đồng thời trực tiếp điều phối hiện trường các chiến dịch Tiếp sức mùa thi, đón Tân sinh viên K27, Hiến máu nhân đạo và Mùa hè xanh.",
      memberCount: 20,
      tasks: [
        "In ấn và đóng gói 500 cuốn Cẩm nang Tân sinh viên CNTT K27",
        "Bố trí bàn ghế, standee đón tiếp và điều phối phân luồng tại Giảng đường B",
        "Đội hình xe ôm tình nguyện đón tân sinh viên tại bến xe Cầu Rào & Niệm Nghĩa",
        "Chuẩn bị nước uống, quà tặng và quản lý kho trang thiết bị, loa kéo, áo xanh"
      ]
    },
    {
      id: "dept-media",
      name: "Ban Truyền thông",
      shortName: "Media & Content",
      category: "Truyền thông, Thiết kế & Fanpage",
      color: "#0284c7",
      bgLight: "#e0f2fe",
      icon: "TT",
      coverImage: "",
      avatar: "",
      leader: "Lê Hoàng Nam",
      leaderAvatar: "",
      leaderRole: "Trưởng ban Truyền thông",
      leaderPhone: "0934567890",
      leaderZalo: "https://zalo.me/0934567890",
      leaderFacebook: "https://facebook.com/nam.media",
      deputyLeader: "Bùi Tuấn Anh",
      deputyRole: "Phó ban Truyền thông",
      deputyPhone: "0904123789",
      deputyZalo: "https://zalo.me/0904123789",
      deputyFacebook: "https://facebook.com/tuananh.media",
      slogan: "Sáng tạo nội dung — Lan tỏa sắc xanh CNTT Hải Phòng",
      description: "Chịu trách nhiệm thiết kế bộ nhận diện thương hiệu, poster, banner, chụp ảnh phóng sự, quay dựng recap, quản trị Fanpage Facebook và các kênh mạng xã hội chính thức của CLB.",
      memberCount: 9,
      tasks: [
        "Thiết kế bộ nhận diện & khung avatar Facebook Chào Tân Sinh Viên K27",
        "Sản xuất video cẩm nang hướng dẫn nhập học tại cơ sở Kiến An ĐH Hải Phòng",
        "Viết bài truyền thông các hoạt động hiến máu, thiện nguyện lên Fanpage",
        "Cập nhật tin tức và dẫn link Facebook cho các bài viết trên hệ thống"
      ]
    },
    {
      id: "dept-arts",
      name: "Ban Văn nghệ",
      shortName: "Arts & Performance",
      category: "Văn hóa & Nghệ thuật biểu diễn",
      color: "#9333ea",
      bgLight: "#f3e8ff",
      icon: "VN",
      coverImage: "",
      avatar: "",
      leader: "Đỗ Khánh Linh",
      leaderAvatar: "",
      leaderRole: "Trưởng ban Văn nghệ",
      leaderPhone: "0923456711",
      leaderZalo: "https://zalo.me/0923456711",
      leaderFacebook: "https://facebook.com/linh.arts",
      deputyLeader: "Trần Bảo Trân",
      deputyRole: "Phó ban Văn nghệ",
      deputyPhone: "0982345112",
      deputyZalo: "https://zalo.me/0982345112",
      deputyFacebook: "https://facebook.com/baotran.arts",
      slogan: "Bùng nổ đam mê — Thắp sáng sân khấu và tinh thần tuổi trẻ",
      description: "Tập hợp các tài năng ca hát, vũ đạo flashmob, kịch, MC song ngữ và ban nhạc acoustic; phụ trách các tiết mục biểu diễn tại Đêm hội Chào Tân Sinh Viên K27, Lễ ra quân và giao lưu thiện nguyện.",
      memberCount: 8,
      tasks: [
        "Dàn dựng tiết mục nhảy flashmob mở màn Đêm hội Chào Tân Sinh Viên K27",
        "Tập luyện các ca khúc thanh niên tình nguyện và acoustic",
        "Đào tạo đội ngũ MC song ngữ dẫn dắt các sự kiện lớn của Khoa",
        "Biểu diễn giao lưu văn nghệ phục vụ các em nhỏ Làng trẻ SOS Hải Phòng"
      ]
    }
  ],

  // 2. DANH SÁCH THÀNH VIÊN / TÌNH NGUYỆN VIÊN (3 NGÀNH KHOA CNTT)
  members: [
    {
      id: "HPUNI-V001",
      name: "Nguyễn Văn Kiên",
      studentId: "202211400234",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K23",
      department: "Ban Chủ nhiệm",
      role: "Tổng phụ trách (Chủ nhiệm CLB)",
      avatar: "",
      phone: "0912345678",
      email: "kien1722004@gmail.com",
      campaignsCount: 12,
      trainingPoints: 98,
      joinDate: "2022-09-15",
      status: "active",
      notes: "Tổng phụ trách, điều hành chung và kết nối Đoàn Khoa CNTT HPUNI"
    },
    {
      id: "HPUNI-V002",
      name: "Trần Thị Mai Phương",
      studentId: "202311400112",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT2.K24",
      department: "Ban Chủ nhiệm",
      role: "Phó phụ trách (Phó Chủ nhiệm)",
      avatar: "",
      phone: "0987654321",
      email: "maiphuong.hpuni@gmail.com",
      campaignsCount: 10,
      trainingPoints: 96,
      joinDate: "2023-09-20",
      status: "active",
      notes: "Phó phụ trách, tổ chức sự kiện và theo dõi điểm rèn luyện sinh viên"
    },
    {
      id: "HPUNI-V003",
      name: "Lê Hoàng Nam",
      studentId: "202311400589",
      faculty: "Khoa Công nghệ thông tin",
      major: "Thiết kế game và Multimedia (CLC)",
      classGroup: "ĐH Thiết kế Game & Multimedia (CLC) K24",
      department: "Ban Truyền thông",
      role: "Trưởng ban Truyền thông",
      avatar: "",
      phone: "0934567890",
      email: "nam.le.hpuni@gmail.com",
      campaignsCount: 8,
      trainingPoints: 94,
      joinDate: "2023-10-01",
      status: "active",
      notes: "Quản trị fanpage, quay chụp và thiết kế ấn phẩm đồ họa"
    },
    {
      id: "HPUNI-V004",
      name: "Vũ Đức Minh",
      studentId: "202411400344",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K25",
      department: "Ban Hậu cần - Tình nguyện",
      role: "Trưởng ban Hậu cần - Tình nguyện",
      avatar: "",
      phone: "0978901234",
      email: "ducminh.hpuni@gmail.com",
      campaignsCount: 8,
      trainingPoints: 94,
      joinDate: "2024-09-12",
      status: "active",
      notes: "Quản lý vật tư, trang thiết bị và điều phối hiện trường"
    },
    {
      id: "HPUNI-V005",
      name: "Phạm Thu Trang",
      studentId: "202411400781",
      faculty: "Khoa Công nghệ thông tin",
      major: "Trí tuệ nhân tạo và Khoa học dữ liệu",
      classGroup: "ĐH TTNT & KHDL K25",
      department: "Ban Hậu cần - Tình nguyện",
      role: "Phó ban Hậu cần - Tình nguyện",
      avatar: "",
      phone: "0945678123",
      email: "thutrang.ai@hpuni.edu.vn",
      campaignsCount: 7,
      trainingPoints: 93,
      joinDate: "2024-09-10",
      status: "active",
      notes: "Đội trưởng xung kích tiếp sức mùa thi và đón tân sinh viên K27"
    },
    {
      id: "HPUNI-V006",
      name: "Đỗ Khánh Linh",
      studentId: "202511400045",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K26",
      department: "Ban Văn nghệ",
      role: "Trưởng ban Văn nghệ",
      avatar: "",
      phone: "0923456711",
      email: "khanhlinh.k26@gmail.com",
      campaignsCount: 6,
      trainingPoints: 93,
      joinDate: "2025-09-15",
      status: "active",
      notes: "Biên đạo múa, hát solo và MC dẫn chương trình các sự kiện Khoa"
    },
    {
      id: "HPUNI-V007",
      name: "Trần Bảo Trân",
      studentId: "202511400199",
      faculty: "Khoa Công nghệ thông tin",
      major: "Thiết kế game và Multimedia (CLC)",
      classGroup: "ĐH Thiết kế Game & Multimedia (CLC) K26",
      department: "Ban Văn nghệ",
      role: "Phó ban Văn nghệ",
      avatar: "",
      phone: "0982345112",
      email: "baotran.k26@gmail.com",
      campaignsCount: 5,
      trainingPoints: 91,
      joinDate: "2025-09-20",
      status: "active",
      notes: "Trưởng nhóm nhảy hiện đại K26, phụ trách âm nhạc & tiết mục văn nghệ"
    },
    {
      id: "HPUNI-V008",
      name: "Hoàng Gia Bảo",
      studentId: "202411400892",
      faculty: "Khoa Công nghệ thông tin",
      major: "Trí tuệ nhân tạo và Khoa học dữ liệu",
      classGroup: "ĐH TTNT & KHDL K25",
      department: "Ban Truyền thông",
      role: "Thành viên",
      avatar: "",
      phone: "0961234890",
      email: "giabao.ai@gmail.com",
      campaignsCount: 5,
      trainingPoints: 90,
      joinDate: "2024-10-05",
      status: "active",
      notes: "Nhiếp ảnh gia chính của CLB, chụp ảnh và dựng video sự kiện"
    },
    {
      id: "HPUNI-V009",
      name: "Lương Thế Vinh",
      studentId: "202411400999",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT2.K25",
      department: "Ban Hậu cần - Tình nguyện",
      role: "Phó ban Hậu cần - Tình nguyện",
      avatar: "",
      phone: "0977889900",
      email: "vinh.luong@gmail.com",
      campaignsCount: 6,
      trainingPoints: 91,
      joinDate: "2024-10-10",
      status: "active",
      notes: "Phụ trách âm thanh, ánh sáng và quản lý phương tiện di chuyển"
    }
  ],

  // 3. DANH SÁCH SỰ KIỆN / HOẠT ĐỘNG (DS SỰ KIỆN, ĐĂNG KÝ, ĐIỂM DANH)
  campaigns: [
    {
      id: "CAMP-2026-01",
      title: "Chào Đón Tân Sinh Viên K27 Khoa CNTT - Hướng Dẫn Nhập Học",
      category: "Chào Tân Sinh Viên",
      startDate: "2026-09-05",
      endDate: "2026-09-08",
      location: "Sảnh Giảng đường B & Hội trường A - Trường Đại học Hải Phòng",
      targetVolunteers: 35,
      registeredCount: 7,
      trainingPointsReward: 2, // +2 ĐRL cho mỗi hoạt động
      leader: "Nguyễn Văn Kiên",
      leaderPhone: "0912345678",
      status: "ongoing", // recruiting, ongoing, completed
      image: "",
      description: "Hỗ trợ các bạn Tân sinh viên K27 làm thủ tục nhập học 3 ngành (Công nghệ thông tin, Trí tuệ nhân tạo và Khoa học dữ liệu, Thiết kế game và Multimedia (CLC)), hướng dẫn KTX, phát cẩm nang và tổ chức văn nghệ chào mừng.",
      participants: [
        {
          memberId: "HPUNI-V001",
          name: "Nguyễn Văn Kiên",
          studentId: "202211400234",
          classGroup: "CNTT1.K23",
          department: "Ban Chủ nhiệm",
          assignedTask: "Tổng chỉ huy & Điều phối đón tiếp sảnh B",
          attendanceStatus: "present", // present, late, excused, absent
          checkinTime: "07:10 05/09/2026",
          pointsAwarded: true,
          note: "Có mặt sớm chuẩn bị sơ đồ chỉ dẫn"
        },
        {
          memberId: "HPUNI-V002",
          name: "Trần Thị Mai Phương",
          studentId: "202311400112",
          classGroup: "CNTT2.K24",
          department: "Ban Chủ nhiệm",
          assignedTask: "Tiếp đón phụ huynh & Hướng dẫn hồ sơ",
          attendanceStatus: "present",
          checkinTime: "07:15 05/09/2026",
          pointsAwarded: true,
          note: "Nhiệt tình, chu đáo"
        },
        {
          memberId: "HPUNI-V003",
          name: "Lê Hoàng Nam",
          studentId: "202311400589",
          classGroup: "ĐH Thiết kế Game & Multimedia (CLC) K24",
          department: "Ban Truyền thông",
          assignedTask: "Chụp ảnh tư liệu & Livestream sảnh B",
          attendanceStatus: "present",
          checkinTime: "07:20 05/09/2026",
          pointsAwarded: true,
          note: "Chụp ảnh sắc nét, đưa tin nhanh"
        },
        {
          memberId: "HPUNI-V004",
          name: "Vũ Đức Minh",
          studentId: "202411400344",
          classGroup: "CNTT1.K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Setup bàn ghế & Phát 500 cẩm nang K27",
          attendanceStatus: "present",
          checkinTime: "07:05 05/09/2026",
          pointsAwarded: true,
          note: "Hoàn thành xuất sắc khâu hậu cần"
        },
        {
          memberId: "HPUNI-V005",
          name: "Phạm Thu Trang",
          studentId: "202411400781",
          classGroup: "ĐH TTNT & KHDL K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Điều phối đội xe ôm tình nguyện",
          attendanceStatus: "present",
          checkinTime: "07:10 05/09/2026",
          pointsAwarded: true,
          note: "Đón dẫn chu đáo các tân sinh viên"
        },
        {
          memberId: "HPUNI-V006",
          name: "Đỗ Khánh Linh",
          studentId: "202511400045",
          classGroup: "CNTT1.K26",
          department: "Ban Văn nghệ",
          assignedTask: "MC dẫn dắt chương trình giao lưu K27",
          attendanceStatus: "present",
          checkinTime: "07:12 05/09/2026",
          pointsAwarded: true,
          note: "Dẫn chương trình lôi cuốn, tự tin"
        },
        {
          memberId: "HPUNI-V007",
          name: "Trần Bảo Trân",
          studentId: "202511400199",
          classGroup: "ĐH Thiết kế Game & Multimedia (CLC) K26",
          department: "Ban Văn nghệ",
          assignedTask: "Đội trưởng biểu diễn flashmob Chào K27",
          attendanceStatus: "present",
          checkinTime: "07:15 05/09/2026",
          pointsAwarded: true,
          note: "Tiết mục nhảy mở màn ấn tượng"
        }
      ]
    },
    {
      id: "CAMP-2026-02",
      title: "Chiến Dịch Mùa Hè Xanh 2026 - Áo Xanh CNTT Hải Phòng",
      category: "Tình nguyện Mùa Hè",
      startDate: "2026-07-10",
      endDate: "2026-07-18",
      location: "Huyện Tiên Lãng & Huyện Vĩnh Bảo, Thành phố Hải Phòng",
      targetVolunteers: 40,
      registeredCount: 6,
      trainingPointsReward: 2, // +2 ĐRL cho mỗi hoạt động
      leader: "Nguyễn Văn Kiên",
      leaderPhone: "0912345678",
      status: "completed",
      image: "",
      description: "Phổ cập kỹ năng số, chuyển đổi số cộng đồng cho người dân địa phương; sửa chữa và cài đặt máy tính miễn phí; sơn sửa điểm trường mầm non và tặng quà các gia đình chính sách.",
      participants: [
        {
          memberId: "HPUNI-V001",
          name: "Nguyễn Văn Kiên",
          studentId: "202211400234",
          classGroup: "CNTT1.K23",
          department: "Ban Chủ nhiệm",
          assignedTask: "Chỉ huy trưởng chiến dịch",
          attendanceStatus: "present",
          checkinTime: "06:30 10/07/2026",
          pointsAwarded: true,
          note: "Chỉ đạo an toàn tuyệt đối"
        },
        {
          memberId: "HPUNI-V004",
          name: "Vũ Đức Minh",
          studentId: "202411400344",
          classGroup: "CNTT1.K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Quản lý vật tư & đồ nghề sửa máy tính",
          attendanceStatus: "present",
          checkinTime: "06:40 10/07/2026",
          pointsAwarded: true,
          note: "Bảo đảm đầy đủ trang thiết bị"
        },
        {
          memberId: "HPUNI-V005",
          name: "Phạm Thu Trang",
          studentId: "202411400781",
          classGroup: "ĐH TTNT & KHDL K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Tổ chức lớp tập huấn kỹ năng số cho bà con",
          attendanceStatus: "present",
          checkinTime: "06:45 10/07/2026",
          pointsAwarded: true,
          note: "Nhiệt tình, bà con khen ngợi"
        },
        {
          memberId: "HPUNI-V008",
          name: "Hoàng Gia Bảo",
          studentId: "202411400892",
          classGroup: "ĐH TTNT & KHDL K25",
          department: "Ban Truyền thông",
          assignedTask: "Quay phim, chụp ảnh phóng sự hè xanh",
          attendanceStatus: "present",
          checkinTime: "06:45 10/07/2026",
          pointsAwarded: true,
          note: "Ra mắt video recap Mùa hè xanh đạt 10k view"
        }
      ]
    },
    {
      id: "CAMP-2026-03",
      title: "Ngày Hội Hiến Máu Nhân Đạo 'Giọt Hồng Tuổi Trẻ CNTT'",
      category: "Hiến máu & Thiện nguyện",
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      location: "Sảnh Hội trường A - Trường Đại học Hải Phòng",
      targetVolunteers: 25,
      registeredCount: 4,
      trainingPointsReward: 2, // +2 ĐRL cho mỗi hoạt động
      leader: "Phạm Thu Trang",
      leaderPhone: "0945678123",
      status: "recruiting",
      image: "",
      description: "Phối hợp với Bệnh viện Hữu nghị Việt Tiệp Hải Phòng tổ chức ngày hội hiến máu; hỗ trợ đo huyết áp, phát sữa, hướng dẫn ghi phiếu và trao chứng nhận hiến máu tình nguyện.",
      participants: [
        {
          memberId: "HPUNI-V004",
          name: "Vũ Đức Minh",
          studentId: "202411400344",
          classGroup: "CNTT1.K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Chuẩn bị bàn ghế, cân đo và sữa dinh dưỡng",
          attendanceStatus: "present",
          checkinTime: "07:00 15/10/2026",
          pointsAwarded: false,
          note: "Setup chu đáo"
        },
        {
          memberId: "HPUNI-V005",
          name: "Phạm Thu Trang",
          studentId: "202411400781",
          classGroup: "ĐH TTNT & KHDL K25",
          department: "Ban Hậu cần - Tình nguyện",
          assignedTask: "Điều phối đăng ký và tiếp đón người hiến máu",
          attendanceStatus: "present",
          checkinTime: "07:00 15/10/2026",
          pointsAwarded: false,
          note: "Đang mở đăng ký tiếp nhận tình nguyện viên"
        }
      ]
    }
  ],

  // 4. DANH SÁCH TIN TỨC HOẠT ĐỘNG KÈM LINK FACEBOOK (THEO YÊU CẦU BẢN THẢO)
  news: [
    {
      id: "NEWS-001",
      title: "Khoa CNTT - ĐH Hải Phòng Ra Quân Chiến Dịch Tiếp Sức Mùa Thi 2026",
      summary: "Hơn 80 tình nguyện viên áo xanh thuộc 3 ngành: CNTT, Trí tuệ nhân tạo & Khoa học dữ liệu, Thiết kế game & Multimedia đã chính thức ra quân hỗ trợ thí sinh và phụ huynh.",
      content: "Sáng nay, tại khuôn viên Giảng đường B Trường Đại học Hải Phòng, Đoàn Thanh niên Khoa Công nghệ thông tin cùng CLB Sinh viên Tình nguyện đã tổ chức Lễ ra quân Tiếp sức mùa thi năm 2026. Đội hình túc trực tại các nút giao thông trọng điểm, bến xe và điểm thi để hướng dẫn đường đi, phát nước khoáng và hỗ trợ xe ôm miễn phí.",
      image: "",
      date: "2026-06-25",
      author: "Ban Truyền thông CNTT",
      category: "Tin tức Hoạt động",
      facebookUrl: "https://www.facebook.com/dhhp.fit.volunteer/posts/1015892345678",
      views: 1420,
      pinned: true
    },
    {
      id: "NEWS-002",
      title: "Đêm Hội Chào Tân Sinh Viên K27 Khoa CNTT Bùng Nổ Sắc Màu Công Nghệ",
      summary: "Chương trình nghệ thuật chào đón các tân sinh viên 3 ngành đào tạo với các tiết mục nhảy flashmob, acoustic, kịch ngắn và trao học bổng khuyến học.",
      content: "Hội trường A tối qua ngập tràn ánh sáng và tiếng vỗ tay của hơn 600 tân sinh viên K27 Khoa Công nghệ thông tin. Ban Văn nghệ CLB SVTN đã mang đến những tiết mục đặc sắc, tiếp lửa đam mê học tập và gắn kết tình bạn ngay từ những ngày đầu bước chân vào giảng đường ĐH Hải Phòng.",
      image: "",
      date: "2026-09-06",
      author: "Ban Văn nghệ & BCN",
      category: "Sự kiện & Văn nghệ",
      facebookUrl: "https://www.facebook.com/dhhp.fit.volunteer/posts/1015893456789",
      views: 2180,
      pinned: true
    },
    {
      id: "NEWS-003",
      title: "Thanh Niên CNTT Thu Được 180 Đơn Vị Máu Trong Ngày Hội 'Giọt Hồng Tri Ân'",
      summary: "Nghĩa cử cao đẹp của cán bộ giảng viên và sinh viên Khoa Công nghệ thông tin hướng về cộng đồng và cứu sống người bệnh.",
      content: "Ngày hội hiến máu nhân đạo do CLB SVTN Khoa CNTT phối hợp cùng Trung tâm Huyết học Bệnh viện Việt Tiệp đã diễn ra thành công rực rỡ. Ban Hậu cần - Tình nguyện đã chuẩn bị chu đáo khu vực nghỉ ngơi, suất ăn nhẹ và giấy khen cho từng sinh viên tham gia hiến máu.",
      image: "",
      date: "2026-08-20",
      author: "Ban Hậu cần - Tình nguyện",
      category: "Hiến máu & Thiện nguyện",
      facebookUrl: "https://www.facebook.com/dhhp.fit.volunteer/posts/1015894567890",
      views: 980,
      pinned: false
    },
    {
      id: "NEWS-004",
      title: "Recap Chiến Dịch Mùa Hè Xanh: Tuổi Trẻ CNTT Lan Tỏa Kỹ Năng Số Tại Cơ Sở",
      summary: "Hành trình 8 ngày đêm của 40 chiến sĩ tình nguyện hỗ trợ người dân cài đặt định danh điện tử, sửa chữa phòng máy tính trường làng.",
      content: "Chiến dịch Mùa hè xanh 2026 khép lại với nhiều kỷ niệm xúc động tại huyện Tiên Lãng. Đoàn tình nguyện Khoa CNTT đã hoàn thành xuất sắc các chỉ tiêu đề ra, được Đoàn Trường ĐH Hải Phòng và chính quyền địa phương trao tặng giấy khen vì thành tích xuất sắc trong công tác an sinh xã hội.",
      image: "",
      date: "2026-07-22",
      author: "Ban Truyền thông CNTT",
      category: "Tình nguyện Mùa Hè",
      facebookUrl: "https://www.facebook.com/dhhp.fit.volunteer/posts/1015895678901",
      views: 1650,
      pinned: false
    }
  ],

  // 5. THÔNG TIN LIÊN HỆ BAN CHỦ NHIỆM & TRƯỞNG/PHÓ CÁC BAN KÈM LINK ZALO + FB (THEO YÊU CẦU BẢN THẢO)
  contacts: [
    {
      id: "CONT-00",
      name: "ThS. Quách Duy Thành",
      role: "Bí thư Liên chi đoàn Khoa CNTT",
      department: "Liên chi đoàn Khoa CNTT",
      major: "Khoa Công nghệ thông tin",
      phone: "0912.000.171",
      email: "thanhqd@dhhp.edu.vn",
      zaloUrl: "https://zalo.me/0912000171",
      facebookUrl: "https://facebook.com/dhhp.cntt",
      avatar: "",
      scope: "Chỉ đạo toàn diện công tác Đoàn & phong trào Sinh viên Tình nguyện Khoa CNTT",
      office: "Văn phòng Khoa CNTT - Tầng 3 Nhà A, Trường ĐH Hải Phòng"
    },

    {
      id: "CONT-01",
      name: "Nguyễn Văn Kiên",
      role: "Tổng phụ trách (Chủ nhiệm CLB)",
      department: "Ban Chủ nhiệm",
      major: "Công nghệ thông tin (CNTT1.K23)",
      phone: "0912.345.678",
      email: "kien1722004@gmail.com",
      zaloUrl: "https://zalo.me/0912345678",
      facebookUrl: "https://facebook.com/kien.dhhp",
      avatar: "",
      scope: "Toàn quyền chỉ đạo và điều hành mọi hoạt động CLB",
      office: "Văn phòng Đoàn Khoa CNTT - Tầng 2 Giảng đường B, ĐH Hải Phòng"
    },
    {
      id: "CONT-02",
      name: "Trần Thị Mai Phương",
      role: "Phó phụ trách (Phó Chủ nhiệm)",
      department: "Ban Chủ nhiệm",
      major: "Công nghệ thông tin (CNTT2.K24)",
      phone: "0987.654.321",
      email: "maiphuong.hpuni@gmail.com",
      zaloUrl: "https://zalo.me/0987654321",
      facebookUrl: "https://facebook.com/maiphuong.hpuni",
      avatar: "",
      scope: "Phụ trách tổ chức phong trào, nhân sự & Điểm Rèn Luyện",
      office: "Văn phòng Đoàn Khoa CNTT - Giảng đường B"
    },
    {
      id: "CONT-03",
      name: "Vũ Đức Minh",
      role: "Trưởng ban Hậu cần - Tình nguyện",
      department: "Ban Hậu cần - Tình nguyện",
      major: "Công nghệ thông tin (CNTT1.K25)",
      phone: "0978.901.234",
      email: "ducminh.hpuni@gmail.com",
      zaloUrl: "https://zalo.me/0978901234",
      facebookUrl: "https://facebook.com/minh.logistics",
      avatar: "",
      scope: "Quản trị cơ sở vật chất, hậu cần và kỹ thuật sân khấu",
      office: "Kho trang thiết bị Giảng đường B"
    },
    {
      id: "CONT-04",
      name: "Phạm Thu Trang",
      role: "Phó ban Hậu cần - Tình nguyện",
      department: "Ban Hậu cần - Tình nguyện",
      major: "Trí tuệ nhân tạo và Khoa học dữ liệu (K25)",
      phone: "0945.678.123",
      email: "thutrang.ai@hpuni.edu.vn",
      zaloUrl: "https://zalo.me/0945678123",
      facebookUrl: "https://facebook.com/trang.volunteer",
      avatar: "",
      scope: "Chỉ huy hiện trường, Tiếp sức mùa thi và đón Tân SV K27",
      office: "Văn phòng Đoàn Khoa CNTT"
    },
    {
      id: "CONT-05",
      name: "Lê Hoàng Nam",
      role: "Trưởng ban Truyền thông",
      department: "Ban Truyền thông",
      major: "Thiết kế game và Multimedia (K24)",
      phone: "0934.567.890",
      email: "nam.le.hpuni@gmail.com",
      zaloUrl: "https://zalo.me/0934567890",
      facebookUrl: "https://facebook.com/nam.media",
      avatar: "",
      scope: "Quản trị Fanpage Facebook, bộ nhận diện & truyền thông số",
      office: "Phòng Media Studio Khoa CNTT"
    },
    {
      id: "CONT-06",
      name: "Bùi Tuấn Anh",
      role: "Phó ban Truyền thông",
      department: "Ban Truyền thông",
      major: "Thiết kế game và Multimedia (K25)",
      phone: "0904.123.789",
      email: "tuananh.media@gmail.com",
      zaloUrl: "https://zalo.me/0904123789",
      facebookUrl: "https://facebook.com/tuananh.media",
      avatar: "",
      scope: "Phụ trách chụp ảnh phóng sự và video recap sự kiện",
      office: "Phòng Media Studio Khoa CNTT"
    },
    {
      id: "CONT-07",
      name: "Đỗ Khánh Linh",
      role: "Trưởng ban Văn nghệ",
      department: "Ban Văn nghệ",
      major: "Công nghệ thông tin (CNTT1.K26)",
      phone: "0923.456.711",
      email: "khanhlinh.k26@gmail.com",
      zaloUrl: "https://zalo.me/0923456711",
      facebookUrl: "https://facebook.com/linh.arts",
      avatar: "",
      scope: "Tổ chức tập luyện vũ đạo, ca nhạc và điều phối MC",
      office: "Hội trường A ĐH Hải Phòng"
    },
    {
      id: "CONT-08",
      name: "Trần Bảo Trân",
      role: "Phó ban Văn nghệ",
      department: "Ban Văn nghệ",
      major: "Thiết kế game và Multimedia (K26)",
      phone: "0982.345.112",
      email: "baotran.k26@gmail.com",
      zaloUrl: "https://zalo.me/0982345112",
      facebookUrl: "https://facebook.com/baotran.arts",
      avatar: "",
      scope: "Trưởng nhóm nhảy flashmob K26 & âm nhạc sân khấu",
      office: "Hội trường A ĐH Hải Phòng"
    }
  ],

  // 6. ĐƠN ỨNG TUYỂN THÀNH VIÊN VÀO CÁC BAN KHOA CNTT
  applications: [
    {
      id: "APP-001",
      name: "Hoàng Minh Đức",
      studentId: "202611400101",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K27",
      phone: "0987654321",
      email: "minhduc.k27@gmail.com",
      desiredDepartment: "Ban Hậu cần - Tình nguyện",
      skills: "Có sức khỏe tốt, nhiệt tình, từng tham gia đội thanh niên tình nguyện cấp 3",
      experience: "Bí thư chi đoàn lớp 12, tham gia Tiếp sức mùa thi 2025",
      reason: "Em muốn rèn luyện kỹ năng mềm, làm quen nhiều anh chị đi trước trong Khoa CNTT và tích lũy Điểm Rèn Luyện.",
      applyDate: "2026-09-01",
      status: "approved" // pending, approved, rejected
    },
    {
      id: "APP-002",
      name: "Nguyễn Thùy Dung",
      studentId: "202611400205",
      faculty: "Khoa Công nghệ thông tin",
      major: "Thiết kế game và Multimedia",
      classGroup: "ĐH Thiết kế Game & Multimedia K27",
      phone: "0976543210",
      email: "thuydung.k27@gmail.com",
      desiredDepartment: "Ban Truyền thông",
      skills: "Biết sử dụng Photoshop, Canva, dựng video TikTok bằng CapCut, chụp ảnh tốt",
      experience: "Admin fanpage CLB Báo chí trường THPT Chuyên Trần Phú",
      reason: "Em muốn ứng dụng kiến thức chuyên ngành Thiết kế Game & Multimedia để sáng tạo ấn phẩm cho CLB và Khoa.",
      applyDate: "2026-09-02",
      status: "pending"
    },
    {
      id: "APP-003",
      name: "Trần Minh Quang",
      studentId: "202611400318",
      faculty: "Khoa Công nghệ thông tin",
      major: "Trí tuệ nhân tạo và Khoa học dữ liệu",
      classGroup: "ĐH TTNT & KHDL K27",
      phone: "0965432109",
      email: "minhquang.ai@gmail.com",
      desiredDepartment: "Ban Văn nghệ",
      skills: "Chơi guitar acoustic, hát pop ballad, tự tin dẫn chương trình trước đám đông",
      experience: "Giải Nhì cuộc thi Giai điệu Tuổi hồng cấp Quận Ngô Quyền",
      reason: "Em muốn tham gia đội tuyển văn nghệ Khoa CNTT biểu diễn tại Đêm hội Chào tân sinh viên K27.",
      applyDate: "2026-09-02",
      status: "pending"
    }
  ],

  // 7. BẢNG TIN THÔNG BÁO NỘI BỘ
  announcements: [
    {
      id: "ANN-01",
      title: "Triển khai Điểm danh & Duyệt Điểm Rèn Luyện (+2 ĐRL) Chào Tân Sinh Viên K27",
      date: "2026-09-01",
      author: "Nguyễn Văn Kiên (Tổng phụ trách)",
      content: "Các Ban Hậu cần - Tình nguyện, Ban Truyền thông và Ban Văn nghệ khẩn trương hoàn tất danh sách tình nguyện viên trực sảnh B. Trưởng/Phó các ban sẽ thực hiện điểm danh trực tiếp trên hệ thống để chốt cộng +2 Điểm Rèn Luyện cho sinh viên có mặt.",
      tag: "Chào Tân SV K27"
    },
    {
      id: "ANN-02",
      title: "Phân công nhiệm vụ cụ thể 3 Ban trực thuộc: Hậu cần - Tình nguyện, Truyền thông, Văn nghệ",
      date: "2026-08-30",
      author: "Trần Thị Mai Phương (Phó phụ trách)",
      content: "Ban Văn nghệ tập duyệt tiết mục flashmob; Ban Truyền thông hoàn thiện bộ nhận diện và đưa tin lên Fanpage; Ban Hậu cần - Tình nguyện kiểm tra 500 cuốn cẩm nang và đội xe ôm đón tân sinh viên.",
      tag: "Phân công Ban"
    },
    {
      id: "ANN-03",
      title: "Quy định phân quyền và quyền hạn trên Hệ thống Website CLB SVTN Khoa CNTT",
      date: "2026-08-28",
      author: "Ban Chủ nhiệm",
      content: "Tổng phụ trách có toàn quyền phân quyền tài khoản. Trưởng và Phó các ban có quyền quản lý thành viên, sự kiện và điểm danh trong phạm vi ban của mình. Thành viên có quyền xem đơn, đăng ký sự kiện và theo dõi điểm rèn luyện.",
      tag: "Phân quyền tác nhân"
    }
  ],

  // 8. DANH SÁCH TÀI KHOẢN & PHÂN QUYỀN HỆ THỐNG
  // Roles:
  // - 'admin': Tổng phụ trách (Chủ nhiệm CLB) - Full quyền, phân quyền cho người khác
  // - 'manager': Trưởng, Phó các ban (hoặc Phó phụ trách) - Full quyền quản lý ban, sự kiện, điểm danh
  // - 'student': Thành viên CLB / Sinh viên - Xem đơn, đăng ký sự kiện, xem ĐRL (Không tạo sự kiện, không điểm danh)
  users: [
    {
      id: "USR-ADVISOR",
      username: "thanh.advisor",
      email: "thanhqd@dhhp.edu.vn",
      password: "123",
      name: "ThS. Quách Duy Thành",
      roleTitle: "Bí thư Liên chi đoàn Khoa CNTT",
      role: "admin",
      department: "Khoa CNTT",
      studentId: "CB-CNTT-01",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "Cán bộ Giảng viên",
      phone: "0912.000.171",
      avatar: "",
      trainingPoints: 100,
      createdAt: "2026-01-01"
    },

    {
      id: "USR-ADMIN",
      username: "admin",
      email: "kien1722004@gmail.com",
      password: "admin123",
      name: "Nguyễn Văn Kiên",
      roleTitle: "Tổng phụ trách (Chủ nhiệm CLB)",
      role: "admin",
      department: "Ban Chủ nhiệm",
      studentId: "202211400234",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K23",
      phone: "0912345678",
      avatar: "",
      trainingPoints: 98,
      createdAt: "2026-08-01"
    },
    {
      id: "USR-DEPUTY",
      username: "maiphuong.pho",
      email: "maiphuong.hpuni@gmail.com",
      password: "123",
      name: "Trần Thị Mai Phương",
      roleTitle: "Phó phụ trách (Phó Chủ nhiệm CLB)",
      role: "manager",
      department: "Ban Chủ nhiệm",
      studentId: "202311400112",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT2.K24",
      phone: "0987654321",
      avatar: "",
      trainingPoints: 96,
      createdAt: "2026-08-10"
    },
    {
      id: "USR-LOGISTICS-LEADER",
      username: "minh.logistics",
      email: "ducminh.hpuni@gmail.com",
      password: "123",
      name: "Vũ Đức Minh",
      roleTitle: "Trưởng ban Hậu cần - Tình nguyện",
      role: "manager",
      department: "Ban Hậu cần - Tình nguyện",
      studentId: "202411400344",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K25",
      phone: "0978901234",
      avatar: "",
      trainingPoints: 94,
      createdAt: "2026-08-15"
    },
    {
      id: "USR-VOLUNTEER-LEADER",
      username: "trang.volunteer",
      email: "thutrang.ai@hpuni.edu.vn",
      password: "123",
      name: "Phạm Thu Trang",
      roleTitle: "Phó ban Hậu cần - Tình nguyện",
      role: "manager",
      department: "Ban Hậu cần - Tình nguyện",
      studentId: "202411400781",
      faculty: "Khoa Công nghệ thông tin",
      major: "Trí tuệ nhân tạo và Khoa học dữ liệu",
      classGroup: "ĐH TTNT & KHDL K25",
      phone: "0945678123",
      avatar: "",
      trainingPoints: 93,
      createdAt: "2026-08-15"
    },
    {
      id: "USR-MEDIA-LEADER",
      username: "nam.media",
      email: "nam.le.hpuni@gmail.com",
      password: "123",
      name: "Lê Hoàng Nam",
      roleTitle: "Trưởng ban Truyền thông",
      role: "manager",
      department: "Ban Truyền thông",
      studentId: "202311400589",
      faculty: "Khoa Công nghệ thông tin",
      major: "Thiết kế game và Multimedia",
      classGroup: "ĐH Thiết kế Game & Multimedia K24",
      phone: "0934567890",
      avatar: "",
      trainingPoints: 94,
      createdAt: "2026-08-15"
    },
    {
      id: "USR-ARTS-LEADER",
      username: "linh.arts",
      email: "khanhlinh.k26@gmail.com",
      password: "123",
      name: "Đỗ Khánh Linh",
      roleTitle: "Trưởng ban Văn nghệ",
      role: "manager",
      department: "Ban Văn nghệ",
      studentId: "202511400045",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K26",
      phone: "0923456711",
      avatar: "",
      trainingPoints: 93,
      createdAt: "2026-08-15"
    },
    {
      id: "USR-MEMBER1",
      username: "tranbaotran",
      email: "baotran.k26@gmail.com",
      password: "123",
      name: "Trần Bảo Trân",
      roleTitle: "Thành viên Ban Văn nghệ",
      role: "student",
      department: "Ban Văn nghệ",
      studentId: "202511400199",
      faculty: "Khoa Công nghệ thông tin",
      major: "Thiết kế game và Multimedia",
      classGroup: "ĐH Thiết kế Game & Multimedia K26",
      phone: "0982345112",
      avatar: "",
      trainingPoints: 91,
      createdAt: "2026-08-20"
    },
    {
      id: "USR-MEMBER2",
      username: "hoangduc",
      email: "minhduc.k27@gmail.com",
      password: "123",
      name: "Hoàng Minh Đức",
      roleTitle: "Thành viên K27",
      role: "student",
      department: "Ban Hậu cần - Tình nguyện",
      studentId: "202611400101",
      faculty: "Khoa Công nghệ thông tin",
      major: "Công nghệ thông tin",
      classGroup: "CNTT1.K27",
      phone: "0987654321",
      avatar: "",
      trainingPoints: 90,
      createdAt: "2026-09-01"
    }
  ],

  // 10. CẤU HÌNH MẪU KHUNG PHÔI GIẤY CHỨNG NHẬN DO ADMIN TỰ TẢI (CHỈ THAY TÊN)
  customCertFrame: {
    enabled: true,
    frameImage: "", // Để trống sẽ dùng phôi chuẩn mặc định
    nameTop: 48, // Vị trí % từ trên xuống
    nameFontSize: 36, // Cỡ chữ px
    nameColor: "#991b1b", // Màu chữ đỏ son trang trọng
    nameFontFamily: "'Playfair Display', serif", // Font chữ
    nameFontWeight: "700",
    nameTransform: "uppercase",
    nameLetterSpacing: 1,

    // Thông tin phụ sinh viên
    showStudentIdClass: true,
    metaTop: 56,
    metaFontSize: 15,
    metaColor: "#334155",

    // Thành tích / Nội dung khen
    showAchievement: true,
    achievementTop: 63,
    achievementFontSize: 13,
    achievementColor: "#475569",
    achievementText: "Đã có thành tích đặc biệt xuất sắc trong phong trào Tình nguyện & Hoạt động Cộng đồng Khoa CNTT năm học 2025 - 2026",

    // Ngày cấp
    showDate: true,
    dateTop: 75,
    dateRight: 10,
    dateFontSize: 13,
    dateColor: "#1e293b",

    // Chữ ký & Con dấu mộc đỏ
    showSignatureAndStamp: true,
    sigTop: 80,

    // Mã QR xác thực số
    showQrCode: false,
    qrTop: 80,
    qrLeft: 7
  }
};
