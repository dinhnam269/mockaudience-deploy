export type Locale = "vi" | "en" | "ja";

export interface TranslationDict {
  common: {
    brandSubtitle: string;
    signOut: string;
    signIn: string;
    getStarted: string;
    loading: string;
    refresh: string;
    close: string;
    buy: string;
    consider: string;
    notBuy: string;
    positive: string;
    neutral: string;
    negative: string;
    lightMode: string;
    darkMode: string;
  };
  nav: {
    personas: string;
    newCampaign: string;
    sessions: string;
    home: string;
    examples: string;
    compare: string;
    guide: string;
    admin: string;
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    footerNote: string;
    sidebarNote: string;
  };
  landing: {
    badge: string;
    heroTitlePrefix: string;
    heroTitleHighlight: string;
    heroDesc: string;
    ctaTryNow: string;
    ctaExamples: string;
    stepsTitle: string;
    stepsSubtitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    metricsTitle: string;
    metricsSubtitle: string;
    metricsLink: string;
    metric1Label: string;
    metric1Detail: string;
    metric2Label: string;
    metric2Detail: string;
    metric3Label: string;
    metric3Detail: string;
    metric4Label: string;
    metric4Detail: string;
    trustBadge: string;
    trustTitle: string;
    trust1Title: string;
    trust1Desc: string;
    trust2Title: string;
    trust2Desc: string;
    trust3Title: string;
    trust3Desc: string;
  };
  examples: {
    publicBadge: string;
    title: string;
    subtitle: string;
    cta: string;
    competitorLabel: string;
    scaleLabel: string;
    timeTokenLabel: string;
    transcriptTitle: string;
    reportTitle: string;
    intentRate: string;
    prosTitle: string;
    consTitle: string;
    citationBtn: string;
    fixItTitle: string;
    newPriceLabel: string;
    newMessageLabel: string;
  };
  campaignNew: {
    breadcrumb: string;
    title: string;
    subtitle: string;
    productSection: string;
    productName: string;
    price: string;
    description: string;
    message: string;
    imagesLabel: string;
    imagesDrop: string;
    imagesHint: string;
    docLabel: string;
    docHintBadge: string;
    docEmpty: string;
    docEmptyHint: string;
    configTitle: string;
    configSubtitle: string;
    roundsLabel: string;
    roundUnit: string;
    selectPersona: string;
    selectedCount: string;
    submitBtn: string;
    submittingBtn: string;
    presetsLabel: string;
    preset1Label: string;
    preset2Label: string;
    clearFormBtn: string;
    competitorLabel: string;
    competitorPlaceholder: string;
    industryPacksLabel: string;
    packClearBtn: string;
    packFnb: string;
    packBeauty: string;
    packTech: string;
    packMomBaby: string;
    fixPrefillPrefix: string;
    validateMissingFields: string;
    validateImagesRange: string;
    validatePersonaRange: string;
    batchModeActiveHint: string;
    batchModeDefaultHint: string;
    preset1Data: {
      productName: string;
      price: string;
      description: string;
      message: string;
      competitor: string;
    };
    preset2Data: {
      productName: string;
      price: string;
      description: string;
      message: string;
      competitor: string;
    };
  };
  sessionDetail: {
    breadcrumb: string;
    tabReport: string;
    tabAggregate: string;
    tabLogs: string;
    overviewTitle: string;
    exportPdf: string;
    purchaseIntent: string;
    distribution: string;
    sentiment: string;
    decisionChart: string;
    votesUnit: string;
    pros: string;
    cons: string;
    noPros: string;
    noCons: string;
    citationPrefix: string;
    noReportYet: string;
    totalTokensUsed: string;
    groupsUnit: string;
    groupLabel: string;
    aggregateLoadError: string;
    fixItHeading: string;
    noFixIt: string;
    newPrice: string;
    newMessage: string;
    retestBtn: string;
    stopBtn: string;
    resumeBtn: string;
    interjectLabel: string;
    interjectPlaceholder: string;
    sendBtn: string;
    statusRunning: string;
    statusCompleted: string;
    statusStopped: string;
    statusStoppedBudget: string;
    statusFailed: string;
    statusPending: string;
    aggregateBadge: string;
    avgIntent: string;
    totalDist: string;
    topPros: string;
    topCons: string;
    roundtableTitle: string;
    roundtableLive: string;
    roundtableDone: string;
    stanceSupport: string;
    stanceCritique: string;
    stanceNeutral: string;
    speakingNow: string;
    roundShort: string;
    waitingTurn: string;
  };
  compare: {
    breadcrumb: string;
    title: string;
    subtitle: string;
    sessionALabel: string;
    sessionBLabel: string;
    compareBtn: string;
    conclusionHeading: string;
    deltaLabel: string;
    winnerBadge: string;
    diffBadge: string;
    prosHeading: string;
    consHeading: string;
    sessionA: string;
    sessionB: string;
  };
  personas: {
    breadcrumb: string;
    title: string;
    subtitle: string;
    aiCardTitle: string;
    aiBtn: string;
    aiGenerating: string;
    detailCardTitle: string;
    libraryTitle: string;
    nextCampaignBtn: string;
    systemBadge: string;
    customBadge: string;
    ageUnit: string;
    loading: string;
    empty: string;
    samplesLabel: string;
    samples: Array<{ label: string; prompt: string }>;
  };
  sessionsPage: {
    breadcrumb: string;
    title: string;
    demoReady: string;
    demoDesc: string;
    openDemoBtn: string;
    openByIdTitle: string;
    openByIdBtn: string;
    createOwnPrompt: string;
    createOwnBtn: string;
    campaignsTitle: string;
    noCampaigns: string;
    multiGroupBadge: string;
    showAggregate: string;
    hideAggregate: string;
    softDeleteBtn: string;
    restoreBtn: string;
    historyTitle: string;
    historySubtitle: string;
    searchPlaceholder: string;
    filterAll: string;
    statusCompleted: string;
    statusRunning: string;
    statusStopped: string;
    statusFailed: string;
    statusCreated: string;
    viewResultBtn: string;
    compareSelectedBtn: string;
    compareHint: string;
    personaUnit: string;
    intentLabel: string;
    costLabel: string;
    emptyTitle: string;
    emptyDesc: string;
    createFirstBtn: string;
    clearSelectionBtn: string;
  };
  admin: {
    breadcrumb: string;
    title: string;
    subtitle: string;
    refreshBtn: string;
    tabPersonas: string;
    tabMetrics: string;
    tabQuotas: string;
    noPendingPersonas: string;
  };
  guide: {
    badge: string;
    title: string;
    subtitle: string;
    openApp: string;
    quickFlowTitle: string;
  };
  login: {
    backHome: string;
    title: string;
    subtitle: string;
    passwordLabel: string;
    submitBtn: string;
    submittingBtn: string;
    quickTitle: string;
    quickMarketer: string;
    quickAdmin: string;
    noAccount: string;
    registerNow: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  vi: {
    common: {
      brandSubtitle: "AI Focus Group",
      signOut: "Đăng xuất",
      signIn: "Đăng nhập",
      getStarted: "Vào ứng dụng",
      loading: "Đang tải...",
      refresh: "Làm mới",
      close: "Đóng",
      buy: "Mua",
      consider: "Cân nhắc",
      notBuy: "Không mua",
      positive: "Tích cực",
      neutral: "Trung lập",
      negative: "Tiêu cực",
      lightMode: "Sáng",
      darkMode: "Tối",
    },
    nav: {
      personas: "1. Khách hàng ảo",
      newCampaign: "2. Tạo chiến dịch",
      sessions: "3. Lịch sử phiên",
      home: "Giới thiệu",
      examples: "Demo mẫu",
      compare: "So sánh A/B",
      guide: "Hướng dẫn",
      admin: "Quản trị Admin",
      step1: "Khách hàng ảo",
      step2: "Tạo chiến dịch",
      step3: "Ngân sách",
      step4: "Thảo luận & Báo cáo",
      footerNote: "Mô phỏng AI, tối đa 5 Persona × 5 vòng",
      sidebarNote: "MockAudience • Team P-167 • AIP-06",
    },
    landing: {
      badge: "Nền tảng AI Focus Group cho Doanh nghiệp & Marketer",
      heroTitlePrefix: "Kiểm thử sản phẩm, giá bán & thông điệp với ",
      heroTitleHighlight: "hội đồng khách hàng AI trước khi ra mắt",
      heroDesc:
        "Thay vì chờ nhiều tuần và tốn hàng chục triệu đồng tuyển đáp viên, MockAudience mô phỏng hội đồng khách hàng ảo phản biện đa vòng, xuất báo cáo trích dẫn thật và gợi ý chỉnh sửa trong vài chục giây.",
      ctaTryNow: "Dùng thử ngay",
      ctaExamples: "Xem Demo mẫu",
      stepsTitle: "3 bước từ Ý tưởng đến Quyết định sản phẩm",
      stepsSubtitle: "Quy trình khép kín, minh bạch chi phí token trước khi chạy.",
      step1Title: "Nhập sản phẩm & chọn gói Persona",
      step1Desc: "Điền tên sản phẩm, mức giá, thông điệp, ảnh mẫu và chọn 3–5 Persona mục tiêu.",
      step2Title: "AI tranh luận bàn tròn nhiều vòng",
      step2Desc: "Các Persona phản biện song song theo thu nhập & nỗi đau riêng, cho phép chen câu hỏi giữa phiên.",
      step3Title: "Nhận báo cáo, gợi ý sửa & So sánh A/B",
      step3Desc: "Xem biểu đồ Mua / Cân nhắc / Không mua, trích dẫn minh chứng, Actionable Fix-It và so sánh A/B.",
      metricsTitle: "Hiệu năng & Chất lượng kiểm chứng thực tế",
      metricsSubtitle: "Số liệu đo trực tiếp trên hệ thống MockAudience (Final Eval & Benchmark).",
      metricsLink: "Xem các gói Demo mẫu",
      metric1Label: "Thời gian trung bình / phiên",
      metric1Detail: "Chạy song song 5 Persona × 2 vòng (giảm ~59.1% so với ~29.3s tuần tự)",
      metric2Label: "Chi phí nhờ Model Routing",
      metric2Detail: "Ước tính $0.00449/phiên (so với $0.07487 khi dùng 100% gpt-4o)",
      metric3Label: "Citation Accuracy",
      metric3Detail: "Kiểm chứng 26/26 trích dẫn thật trên bộ đánh giá 50 cases DeepEval",
      metric4Label: "Insight Recall thực tế",
      metric4Detail: "Bắt trúng ý khen/chê chính trong benchmark F&B (95.8%) & Tech (70.8%)",
      trustBadge: "Enterprise Trust & Data Privacy",
      trustTitle: "Cam kết bảo mật ý tưởng sản phẩm mới chưa ra mắt",
      trust1Title: "Không dùng dữ liệu khách hàng để train model",
      trust1Desc: "Thông tin sản phẩm, hình ảnh, tài liệu PDF/TXT và thông điệp chỉ phục vụ suy luận qua API trong phiên làm việc.",
      trust2Title: "Tách biệt phiên làm việc & kiểm soát ngân sách",
      trust2Desc: "Mỗi chiến dịch và phiên thảo luận được cô lập theo tài khoản sở hữu, khóa hàng PostgreSQL để không vượt trần token.",
      trust3Title: "Ẩn tham số nhạy cảm & Guardrails 3 lớp",
      trust3Desc: "Structured JSON logger không ghi API key hay payload nhạy cảm; SQLAlchemy bật hide_parameters=True; chặn Prompt Injection trong 0.009 ms.",
    },
    examples: {
      publicBadge: "Không cần đăng nhập • Mở xem trực tiếp",
      title: "Kịch bản Focus Group mẫu chạy hoàn chỉnh",
      subtitle: "Xem trước cách các Persona phản biện sản phẩm, giá bán, đối thủ cạnh tranh và nhận Actionable Fix-It.",
      cta: "Dùng thử với sản phẩm của bạn",
      competitorLabel: "Đối thủ đối chiếu",
      scaleLabel: "Quy mô",
      timeTokenLabel: "Thời gian / Token",
      transcriptTitle: "Diễn biến thảo luận phản biện",
      reportTitle: "Báo cáo tổng hợp & Fix-It",
      intentRate: "Tỷ lệ muốn mua",
      prosTitle: "Điểm khen",
      consTitle: "Điểm chê",
      citationBtn: "Trích dẫn",
      fixItTitle: "Gợi ý từ AI — Actionable Fix-It",
      newPriceLabel: "Giá đề xuất",
      newMessageLabel: "Thông điệp mới",
    },
    campaignNew: {
      breadcrumb: "Tạo chiến dịch",
      title: "Thiết lập Chiến dịch & Nhóm thảo luận",
      subtitle: "Nhập thông tin sản phẩm, tải 1–3 ảnh mẫu, tùy chọn tài liệu .pdf/.txt và chọn 3–5 Persona để ước tính chi phí.",
      productSection: "Thông tin sản phẩm",
      productName: "Tên sản phẩm *",
      price: "Mức giá *",
      description: "Mô tả sản phẩm",
      message: "Thông điệp quảng cáo (Message) *",
      imagesLabel: "Hình ảnh sản phẩm (1–3 ảnh .jpg/.png, tối đa 5MB/ảnh) *",
      imagesDrop: "Nhấn để chọn ảnh hoặc kéo thả vào đây",
      imagesHint: "Hỗ trợ JPG, JPEG, PNG • Tối đa 5MB mỗi file",
      docLabel: "Tài liệu sản phẩm (.pdf hoặc .txt, tối đa 5MB — Tùy chọn)",
      docHintBadge: "AI trích xuất thông số",
      docEmpty: "Đính kèm file thông số / brochure (.pdf, .txt)",
      docEmptyHint: "Nhấn để chọn hoặc kéo thả tài liệu (tối đa 5MB)",
      configTitle: "Cấu hình nhóm thảo luận",
      configSubtitle: "Chọn số vòng thảo luận và thành viên tham gia.",
      roundsLabel: "Số vòng thảo luận (rounds)",
      roundUnit: "vòng",
      selectPersona: "Chọn Persona",
      selectedCount: "Đã chọn",
      submitBtn: "Ước tính chi phí & Tiếp tục",
      submittingBtn: "Đang tạo & ước tính...",
      presetsLabel: "Dùng thử nhanh với mẫu có sẵn:",
      preset1Label: "Mẫu 1 (F&B): Trà sữa Ô long Nhài",
      preset2Label: "Mẫu 2 (Công nghệ): Tai nghe Bluetooth ANC",
      clearFormBtn: "Xóa trắng form",
      competitorLabel: "Đối thủ cạnh tranh (tùy chọn — AI so sánh trực tiếp)",
      competitorPlaceholder: "VD: Phúc Long / Highlands (55.000đ)",
      industryPacksLabel: "Chọn nhanh theo Ngành (Industry Packs)",
      packClearBtn: "Bỏ chọn",
      packFnb: "F&B",
      packBeauty: "Mỹ phẩm",
      packTech: "Công nghệ",
      packMomBaby: "Mẹ & Bé",
      preset1Data: {
        productName: "Trà sữa Ô long Nhài Kem Cheese đóng chai 350ml",
        price: "45.000đ",
        description:
          "Trà ô long ủ lạnh kết hợp hương hoa nhài tự nhiên và lớp kem cheese béo nhẹ, ít đường. Tệp khách hàng mục tiêu: nhân viên văn phòng và Gen Z.",
        message: "Vị trà thanh mát, kem cheese béo nhẹ — Tiện lợi mang đi làm mỗi ngày",
        competitor: "Phúc Long / Highlands (55.000đ)",
      },
      fixPrefillPrefix: "Đã điền sẵn gợi ý từ Actionable Fix-It",
      validateMissingFields: "Vui lòng nhập đầy đủ Tên sản phẩm, Mức giá và Thông điệp quảng cáo.",
      validateImagesRange: "Vui lòng upload từ 1 đến 3 ảnh sản phẩm (.jpg hoặc .png).",
      validatePersonaRange: "Vui lòng chọn từ 3 đến 15 Persona tham gia thảo luận (3–5: 1 phiên, 6–15: Đa nhóm song song).",
      batchModeActiveHint: "Chế độ Đa nhóm song song (6–15 Persona → tự động chia nhóm 3–5 người & tổng hợp báo cáo)",
      batchModeDefaultHint: "3–5 Persona: 1 phiên đơn • 6–15 Persona: Tự động chạy Đa nhóm song song",
      preset2Data: {
        productName: "Tai nghe Bluetooth chống ồn chủ động (ANC)",
        price: "450.000đ",
        description:
          "Tai nghe không dây chống ồn chủ động ANC, pin 30 giờ, sạc nhanh USB-C, thiết kế gọn nhẹ cho sinh viên và dân văn phòng.",
        message: "Chống ồn tập trung tối đa — Pin 30h sạc nhanh USB-C giá dễ tiếp cận",
        competitor: "Tai nghe ANC phổ thông (600.000đ)",
      },
    },
    sessionDetail: {
      breadcrumb: "Phòng thảo luận",
      tabReport: "Báo cáo tổng hợp",
      tabAggregate: "Tổng hợp đa nhóm",
      tabLogs: "Chi tiết phiên & Token",
      overviewTitle: "Tổng quan kết quả",
      exportPdf: "Xuất báo cáo PDF",
      purchaseIntent: "Tỷ lệ muốn mua",
      distribution: "Phân bổ",
      sentiment: "Sentiment chung",
      decisionChart: "Biểu đồ quyết định mua",
      votesUnit: "phiếu",
      pros: "Lý do khen",
      cons: "Lý do chê",
      noPros: "Chưa ghi nhận điểm khen nổi bật.",
      noCons: "Chưa ghi nhận điểm chê nổi bật.",
      citationPrefix: "Trích dẫn #",
      noReportYet: "Chưa có báo cáo cho phiên này.",
      totalTokensUsed: "Tổng token tiêu thụ",
      groupsUnit: "nhóm",
      groupLabel: "Nhóm",
      aggregateLoadError: "Chưa tải được báo cáo tổng hợp đa nhóm (/aggregate-report).",
      fixItHeading: "Gợi ý từ AI — Actionable Fix-It",
      noFixIt: "Chưa có gợi ý điều chỉnh cho phiên này.",
      newPrice: "Giá mới",
      newMessage: "Thông điệp mới",
      retestBtn: "Test lại với gợi ý này",
      stopBtn: "Dừng phiên",
      resumeBtn: "Tiếp tục phiên",
      interjectLabel: "Chen câu hỏi giữa phiên (US-07)",
      interjectPlaceholder: "VD: Nếu giảm giá còn 350.000đ thì mọi người có mua ngay không?",
      sendBtn: "Gửi",
      statusRunning: "Đang chạy",
      statusCompleted: "Hoàn thành",
      statusStopped: "Đã dừng",
      statusStoppedBudget: "Dừng do ngân sách",
      statusFailed: "Thất bại",
      statusPending: "Chờ xác nhận",
      aggregateBadge: "Báo cáo tổng hợp đa nhóm",
      avgIntent: "% muốn mua trung bình",
      totalDist: "Phân bổ quyết định tổng",
      topPros: "Top ưu điểm nổi bật",
      topCons: "Top nhược điểm nổi bật",
      roundtableTitle: "Bàn tròn thảo luận 2D",
      roundtableLive: "Đang tranh luận trực tiếp",
      roundtableDone: "Đã chốt phiên thảo luận",
      stanceSupport: "Đang ủng hộ",
      stanceCritique: "Đang phản biện",
      stanceNeutral: "Trung lập",
      speakingNow: "Phát biểu gần nhất",
      roundShort: "Vòng",
      waitingTurn: "Đang lắng nghe và chuẩn bị ý kiến...",
    },
    compare: {
      breadcrumb: "So sánh A/B",
      title: "So sánh A/B giữa 2 phiên thảo luận",
      subtitle: "Chọn 2 Session ID (trước và sau khi chỉnh giá/thông điệp theo Actionable Fix-It) để đối chiếu hiệu quả.",
      sessionALabel: "Phiên A (Session ID)",
      sessionBLabel: "Phiên B (Session ID)",
      compareBtn: "So sánh ngay",
      conclusionHeading: "Kết luận so sánh A/B",
      deltaLabel: "Chênh lệch (B so với A)",
      winnerBadge: "Vượt trội hơn",
      diffBadge: "Khác biệt",
      prosHeading: "Điểm khen",
      consHeading: "Điểm chê",
      sessionA: "Phiên A",
      sessionB: "Phiên B",
    },
    personas: {
      breadcrumb: "Khách hàng ảo",
      title: "Xây dựng Khách hàng ảo (Personas)",
      subtitle: "Mô tả chân dung đối tượng mục tiêu để Meta-Agent sinh hồ sơ chi tiết, chỉnh sửa và lưu vào thư viện.",
      aiCardTitle: "Tạo nhanh bằng Meta-Agent",
      aiBtn: "Tạo Persona bằng AI",
      aiGenerating: "Đang tạo Persona...",
      detailCardTitle: "Hồ sơ Persona chi tiết",
      libraryTitle: "Thư viện Persona",
      nextCampaignBtn: "Tiếp tục: Tạo Chiến dịch",
      systemBadge: "Mẫu hệ thống",
      customBadge: "Tự tạo",
      ageUnit: "tuổi",
      loading: "Đang tải danh sách Persona...",
      empty: "Chưa có Persona nào. Hãy tạo Persona đầu tiên ở cột bên trái!",
      samplesLabel: "Gợi ý mô tả nhanh:",
      samples: [
        {
          label: "Văn phòng / F&B",
          prompt:
            "Nữ nhân viên văn phòng 27 tuổi ở Hà Nội, thu nhập trung bình khá, hay uống trà sữa ít đường nhưng ngại giá trên 50.000đ và quan tâm sức khỏe.",
        },
        {
          label: "Sinh viên IT / Tech",
          prompt:
            "Nam sinh viên IT 21 tuổi ở TP.HCM, ngân sách hạn hẹp, thích săn sale đồ công nghệ nhưng rất kỹ tính về độ bền pin và chính sách bảo hành.",
        },
        {
          label: "Gia đình / Mẹ & Bé",
          prompt:
            "Nữ nhân sự 32 tuổi có con nhỏ ở Đà Nẵng, ưu tiên sản phẩm an toàn cho gia đình, tiết kiệm thời gian và tin vào đánh giá thực tế.",
        },
      ],
    },
    sessionsPage: {
      breadcrumb: "Phòng thảo luận",
      title: "Phòng thảo luận Focus Group",
      demoReady: "Demo sẵn sàng",
      demoDesc: "Mở nhanh phiên mẫu đã hoàn thành 3 vòng (9 câu hội thoại + Báo cáo trích dẫn) hoặc nhập Session ID.",
      openDemoBtn: "Mở phiên /sessions/demo-1",
      openByIdTitle: "Mở phiên theo Session ID",
      openByIdBtn: "Mở phiên",
      createOwnPrompt: "Muốn tự chạy lại từ đầu với cấu hình riêng?",
      createOwnBtn: "Tạo chiến dịch mới",
      campaignsTitle: "Chiến dịch của bạn",
      noCampaigns: "Chưa có chiến dịch đang hoạt động.",
      multiGroupBadge: "Đa nhóm",
      showAggregate: "Xem báo cáo đa nhóm",
      hideAggregate: "Ẩn báo cáo đa nhóm",
      softDeleteBtn: "Xóa mềm (7 ngày)",
      restoreBtn: "Khôi phục Campaign",
      historyTitle: "Lịch sử các phiên thảo luận",
      historySubtitle: "Xem lại kết quả, chi phí token hoặc chọn 2 phiên để so sánh A/B trực tiếp.",
      searchPlaceholder: "Tìm theo tên sản phẩm...",
      filterAll: "Tất cả",
      statusCompleted: "Hoàn thành",
      statusRunning: "Đang chạy",
      statusStopped: "Đã dừng",
      statusFailed: "Lỗi",
      statusCreated: "Chờ chạy",
      viewResultBtn: "Xem kết quả",
      compareSelectedBtn: "So sánh A/B",
      compareHint: "Chọn tối đa 2 phiên để so sánh A/B",
      personaUnit: "Persona",
      intentLabel: "Tỷ lệ Mua",
      costLabel: "Chi phí",
      emptyTitle: "Chưa có phiên thảo luận nào",
      emptyDesc: "Hãy tạo chiến dịch đầu tiên để hội đồng Persona bắt đầu tranh luận và xuất báo cáo.",
      createFirstBtn: "Tạo phiên đầu tiên",
      clearSelectionBtn: "Bỏ chọn",
    },
    admin: {
      breadcrumb: "Quản trị Admin",
      title: "Admin Dashboard — Quản trị MockAudience",
      subtitle: "Duyệt Persona, theo dõi chi phí Token / Latency / Guardrails và điều chỉnh hạn mức người dùng.",
      refreshBtn: "Làm mới số liệu",
      tabPersonas: "Duyệt Persona",
      tabMetrics: "Giám sát Token Cost / Latency / Guardrails",
      tabQuotas: "Đặt token_quota",
      noPendingPersonas: "Không có Persona bản nháp nào đang chờ duyệt.",
    },
    guide: {
      badge: "Tài liệu hướng dẫn Pilot — MockAudience",
      title: "Hướng dẫn sử dụng & Kiểm thử tính năng",
      subtitle: "Tài liệu tóm tắt dành cho người dùng Pilot và thành viên nghiệm thu: tài khoản demo, quy trình 4 bước và các tính năng nâng cao.",
      openApp: "Mở ứng dụng",
      quickFlowTitle: "Quy trình thực hành nhanh",
    },
    login: {
      backHome: "← Trang giới thiệu",
      title: "Đăng nhập MockAudience",
      subtitle: "Nền tảng Focus Group khách hàng ảo AI cho Marketer & Product Team",
      passwordLabel: "Mật khẩu",
      submitBtn: "Đăng nhập",
      submittingBtn: "Đang đăng nhập...",
      quickTitle: "Đăng nhập nhanh 1-click (JWT thật)",
      quickMarketer: "Đăng nhập nhanh: Marketer",
      quickAdmin: "Đăng nhập nhanh: Admin",
      noAccount: "Chưa có tài khoản?",
      registerNow: "Đăng ký ngay",
    },
  },
  en: {
    common: {
      brandSubtitle: "AI Focus Group",
      signOut: "Sign out",
      signIn: "Sign in",
      getStarted: "Open app",
      loading: "Loading...",
      refresh: "Refresh",
      close: "Close",
      buy: "Buy",
      consider: "Consider",
      notBuy: "Won't Buy",
      positive: "Positive",
      neutral: "Neutral",
      negative: "Negative",
      lightMode: "Light",
      darkMode: "Dark",
    },
    nav: {
      personas: "1. AI Personas",
      newCampaign: "2. New Campaign",
      sessions: "3. Session History",
      home: "Overview",
      examples: "Live Examples",
      compare: "A/B Compare",
      guide: "Guide",
      admin: "Admin Console",
      step1: "AI Personas",
      step2: "New Campaign",
      step3: "Budget",
      step4: "Debate & Report",
      footerNote: "AI simulation, up to 5 Personas × 5 rounds",
      sidebarNote: "MockAudience • Team P-167 • AIP-06",
    },
    landing: {
      badge: "AI Focus Group Platform for Product & Marketing Teams",
      heroTitlePrefix: "Validate your product, pricing & messaging with ",
      heroTitleHighlight: "an AI customer panel before launch",
      heroDesc:
        "Skip weeks of recruiting and costly traditional panels. MockAudience simulates multi-round customer debates, generates citation-backed reports, and suggests actionable product fixes in seconds.",
      ctaTryNow: "Try it now",
      ctaExamples: "View Live Examples",
      stepsTitle: "3 steps from Idea to Product Decision",
      stepsSubtitle: "End-to-end workflow with transparent token cost estimation upfront.",
      step1Title: "Add product & pick Personas",
      step1Desc: "Enter product specs, pricing, messaging, images, and select 3–5 target Personas.",
      step2Title: "Multi-round AI roundtable debate",
      step2Desc: "Personas debate concurrently based on real income & pain points, with live question interjection.",
      step3Title: "Get insights, Fix-It & A/B Compare",
      step3Desc: "Review Buy / Consider / Won't Buy charts, verified citations, Actionable Fix-It, and A/B comparison.",
      metricsTitle: "Verified Performance & Quality Metrics",
      metricsSubtitle: "Measured directly on the MockAudience system (Final Eval & Benchmark).",
      metricsLink: "Explore sample sessions",
      metric1Label: "Avg. latency / session",
      metric1Detail: "Parallel 5 Personas × 2 rounds (~59.1% faster than ~29.3s sequential)",
      metric2Label: "Cost savings via Model Routing",
      metric2Detail: "Est. $0.00449/session vs. $0.07487 on 100% gpt-4o",
      metric3Label: "Citation Accuracy",
      metric3Detail: "26/26 verified real citations across 50 DeepEval test cases",
      metric4Label: "Real Insight Recall",
      metric4Detail: "Matched key human pros/cons in F&B (95.8%) & Tech (70.8%) benchmarks",
      trustBadge: "Enterprise Trust & Data Privacy",
      trustTitle: "Built to protect unreleased product ideas",
      trust1Title: "Zero training on customer data",
      trust1Desc: "Product specs, packaging images, PDF/TXT files, and ad copy are used strictly for inference within your session.",
      trust2Title: "Session isolation & server-side budget locks",
      trust2Desc: "Each campaign and session is scoped to its owner with PostgreSQL row-level budget locks.",
      trust3Title: "Redacted logs & 3-layer Guardrails",
      trust3Desc: "Structured JSON logs omit API keys and sensitive payloads; SQLAlchemy hides parameters; blocks prompt injection in 0.009 ms.",
    },
    examples: {
      publicBadge: "No login required • Instant public preview",
      title: "Complete Sample Focus Group Sessions",
      subtitle: "Preview how AI Personas debate product value, pricing, competitors, and generate Actionable Fix-It.",
      cta: "Test with your own product",
      competitorLabel: "Competitor benchmark",
      scaleLabel: "Panel size",
      timeTokenLabel: "Latency / Tokens",
      transcriptTitle: "Roundtable Debate Transcript",
      reportTitle: "Executive Report & Fix-It",
      intentRate: "Purchase Intent",
      prosTitle: "Strengths",
      consTitle: "Objections",
      citationBtn: "Citation",
      fixItTitle: "AI Recommendations — Actionable Fix-It",
      newPriceLabel: "Suggested price",
      newMessageLabel: "Suggested message",
    },
    campaignNew: {
      breadcrumb: "New Campaign",
      title: "Configure Campaign & Discussion Panel",
      subtitle: "Enter product details, upload 1–3 images, optional .pdf/.txt specs, and select 3–5 Personas.",
      productSection: "Product Details",
      productName: "Product Name *",
      price: "Price *",
      description: "Product Description",
      message: "Marketing Message *",
      imagesLabel: "Product Images (1–3 .jpg/.png files, max 5MB each) *",
      imagesDrop: "Click to select images or drag & drop",
      imagesHint: "Supports JPG, JPEG, PNG • Max 5MB per file",
      docLabel: "Product Document (.pdf or .txt, max 5MB — Optional)",
      docHintBadge: "AI spec extraction",
      docEmpty: "Attach spec sheet or brochure (.pdf, .txt)",
      docEmptyHint: "Click to select or drag & drop (max 5MB)",
      configTitle: "Panel Configuration",
      configSubtitle: "Choose discussion rounds and participating Personas.",
      roundsLabel: "Discussion Rounds",
      roundUnit: "rounds",
      selectPersona: "Select Personas",
      selectedCount: "Selected",
      submitBtn: "Estimate Cost & Continue",
      submittingBtn: "Creating & estimating...",
      presetsLabel: "Quick demo presets:",
      preset1Label: "Preset 1 (F&B): Jasmine Oolong Milk Tea",
      preset2Label: "Preset 2 (Tech): Bluetooth ANC Headphones",
      clearFormBtn: "Clear form",
      competitorLabel: "Competitor Info (optional — AI compares directly)",
      competitorPlaceholder: "e.g. Phuc Long / Highlands (55.000đ)",
      industryPacksLabel: "Industry Persona Packs",
      packClearBtn: "Clear",
      packFnb: "F&B",
      packBeauty: "Cosmetics",
      packTech: "Tech",
      packMomBaby: "Mom & Baby",
      preset1Data: {
        productName: "Jasmine Oolong Milk Tea with Cheese Foam 350ml",
        price: "45.000đ",
        description:
          "Cold-brewed oolong tea with natural jasmine aroma and light cheese foam, reduced sugar. Target audience: office workers & Gen Z.",
        message: "Crisp floral oolong with light cheese foam — Grab-and-go daily treat",
        competitor: "Phuc Long / Highlands (55.000đ)",
      },
      fixPrefillPrefix: "Prefilled from Actionable Fix-It",
      validateMissingFields: "Please enter Product Name, Price, and Core Message.",
      validateImagesRange: "Please upload 1 to 3 product images (.jpg or .png).",
      validatePersonaRange: "Please select 3 to 15 Personas (3–5: single session, 6–15: parallel multi-group).",
      batchModeActiveHint: "Parallel Multi-Group Mode (6–15 Personas → auto-split into groups of 3–5 & aggregate report)",
      batchModeDefaultHint: "3–5 Personas: 1 single session • 6–15 Personas: Auto parallel multi-group",
      preset2Data: {
        productName: "Active Noise-Cancelling Bluetooth Headphones",
        price: "450.000đ",
        description:
          "Wireless ANC headphones with 30-hour battery life and USB-C fast charging, lightweight design for students and office workers.",
        message: "Deep focus ANC — 30h battery & USB-C fast charge at student-friendly pricing",
        competitor: "Mainstream ANC headphones (600.000đ)",
      },
    },
    sessionDetail: {
      breadcrumb: "Focus Session",
      tabReport: "Summary Report",
      tabAggregate: "Multi-Group Aggregate",
      tabLogs: "Session Logs & Tokens",
      overviewTitle: "Executive Summary",
      exportPdf: "Export PDF Report",
      purchaseIntent: "Purchase Intent",
      distribution: "Breakdown",
      sentiment: "Overall Sentiment",
      decisionChart: "Purchase Decision Chart",
      votesUnit: "votes",
      pros: "Key Strengths",
      cons: "Key Objections",
      noPros: "No major strengths recorded.",
      noCons: "No major objections recorded.",
      citationPrefix: "Citation #",
      noReportYet: "No report available for this session yet.",
      totalTokensUsed: "Total tokens consumed",
      groupsUnit: "groups",
      groupLabel: "Group",
      aggregateLoadError: "Could not load multi-group aggregate report (/aggregate-report).",
      fixItHeading: "AI Recommendations — Actionable Fix-It",
      noFixIt: "No fix recommendations for this session.",
      newPrice: "New price",
      newMessage: "New message",
      retestBtn: "Re-test with this fix",
      stopBtn: "Stop session",
      resumeBtn: "Resume session",
      interjectLabel: "Interject a question (US-07)",
      interjectPlaceholder: "e.g. Would you buy immediately if the price dropped to 350.000đ?",
      sendBtn: "Send",
      statusRunning: "Running",
      statusCompleted: "Completed",
      statusStopped: "Stopped",
      statusStoppedBudget: "Budget limit reached",
      statusFailed: "Failed",
      statusPending: "Pending confirmation",
      aggregateBadge: "Multi-Group Aggregate Report",
      avgIntent: "Avg. Purchase Intent",
      totalDist: "Total Decision Breakdown",
      topPros: "Top Group Strengths",
      topCons: "Top Group Objections",
      roundtableTitle: "2D Roundtable Discussion",
      roundtableLive: "Live debate in progress",
      roundtableDone: "Session completed",
      stanceSupport: "Supporting",
      stanceCritique: "Critiquing",
      stanceNeutral: "Neutral",
      speakingNow: "Latest speaker",
      roundShort: "Round",
      waitingTurn: "Listening and preparing response...",
    },
    compare: {
      breadcrumb: "A/B Compare",
      title: "A/B Comparison Between Two Sessions",
      subtitle: "Select two Session IDs (e.g. before and after applying Actionable Fix-It) to compare performance.",
      sessionALabel: "Session A (ID)",
      sessionBLabel: "Session B (ID)",
      compareBtn: "Compare now",
      conclusionHeading: "A/B Comparison Verdict",
      deltaLabel: "Delta (B vs A)",
      winnerBadge: "Outperforming",
      diffBadge: "Unique",
      prosHeading: "Strengths",
      consHeading: "Objections",
      sessionA: "Session A",
      sessionB: "Session B",
    },
    personas: {
      breadcrumb: "AI Personas",
      title: "Build AI Personas",
      subtitle: "Describe your target customer profile so Meta-Agent generates detailed attributes to edit and save.",
      aiCardTitle: "Quick Generate with Meta-Agent",
      aiBtn: "Generate Persona with AI",
      aiGenerating: "Generating Persona...",
      detailCardTitle: "Persona Profile Details",
      libraryTitle: "Persona Library",
      nextCampaignBtn: "Next: Create Campaign",
      systemBadge: "System preset",
      customBadge: "Custom",
      ageUnit: "yrs",
      loading: "Loading Persona library...",
      empty: "No Personas yet. Create your first Persona on the left!",
      samplesLabel: "Quick prompt presets:",
      samples: [
        {
          label: "Office / F&B",
          prompt:
            "27-year-old female marketing executive in Hanoi, middle-upper income, enjoys low-sugar milk tea but hesitates above 50,000 VND.",
        },
        {
          label: "IT Student / Tech",
          prompt:
            "21-year-old male CS student in Ho Chi Minh City on a tight budget, hunts for tech deals and cares deeply about battery life and warranty.",
        },
        {
          label: "Family / Mom & Baby",
          prompt:
            "32-year-old HR specialist and young mom in Da Nang, prioritizes family safety, time-saving convenience, and verified peer reviews.",
        },
      ],
    },
    sessionsPage: {
      breadcrumb: "Focus Sessions",
      title: "Focus Group Sessions",
      demoReady: "Demo Ready",
      demoDesc: "Open the completed 3-round sample session (9 turns + cited report) or enter a Session ID.",
      openDemoBtn: "Open /sessions/demo-1",
      openByIdTitle: "Open Session by ID",
      openByIdBtn: "Open Session",
      createOwnPrompt: "Want to run a new session from scratch?",
      createOwnBtn: "Create New Campaign",
      campaignsTitle: "Your Campaigns",
      noCampaigns: "No active campaigns yet.",
      multiGroupBadge: "Multi-Group",
      showAggregate: "View Aggregate Report",
      hideAggregate: "Hide Aggregate Report",
      softDeleteBtn: "Soft Delete (7 days)",
      restoreBtn: "Restore Campaign",
      historyTitle: "Session History",
      historySubtitle: "Review past focus-group results, token costs, or select 2 sessions for A/B comparison.",
      searchPlaceholder: "Search by product name...",
      filterAll: "All",
      statusCompleted: "Completed",
      statusRunning: "Running",
      statusStopped: "Stopped",
      statusFailed: "Failed",
      statusCreated: "Pending",
      viewResultBtn: "View Results",
      compareSelectedBtn: "A/B Compare",
      compareHint: "Select up to 2 sessions for A/B comparison",
      personaUnit: "Personas",
      intentLabel: "Buy Intent",
      costLabel: "Cost",
      emptyTitle: "No focus-group sessions yet",
      emptyDesc: "Create your first campaign to run an AI focus group and generate a cited report.",
      createFirstBtn: "Create First Session",
      clearSelectionBtn: "Clear",
    },
    admin: {
      breadcrumb: "Admin Console",
      title: "Admin Dashboard — MockAudience Governance",
      subtitle: "Approve Personas, monitor Token Cost / Latency / Guardrails, and adjust user quotas.",
      refreshBtn: "Refresh metrics",
      tabPersonas: "Approve Personas",
      tabMetrics: "Token Cost / Latency / Guardrails",
      tabQuotas: "Manage token_quota",
      noPendingPersonas: "No draft Personas awaiting approval.",
    },
    guide: {
      badge: "Pilot User Guide — MockAudience",
      title: "Quick Start & Feature Walkthrough",
      subtitle: "Summary guide for Pilot testers and reviewers: demo accounts, 4-step workflow, and safety controls.",
      openApp: "Open App",
      quickFlowTitle: "Quick Walkthrough",
    },
    login: {
      backHome: "← Overview",
      title: "Sign in to MockAudience",
      subtitle: "AI Focus Group Platform for Marketers & Product Teams",
      passwordLabel: "Password",
      submitBtn: "Sign in",
      submittingBtn: "Signing in...",
      quickTitle: "1-Click Demo Login (Real JWT)",
      quickMarketer: "Quick Login: Marketer",
      quickAdmin: "Quick Login: Admin",
      noAccount: "Don't have an account?",
      registerNow: "Register now",
    },
  },
  ja: {
    common: {
      brandSubtitle: "AIフォーカスグループ",
      signOut: "ログアウト",
      signIn: "ログイン",
      getStarted: "アプリを開く",
      loading: "読み込み中...",
      refresh: "更新",
      close: "閉じる",
      buy: "購入",
      consider: "検討",
      notBuy: "見送り",
      positive: "ポジティブ",
      neutral: "中立",
      negative: "ネガティブ",
      lightMode: "ライト",
      darkMode: "ダーク",
    },
    nav: {
      personas: "1. AIペルソナ",
      newCampaign: "2. キャンペーン作成",
      sessions: "3. セッション履歴",
      home: "概要",
      examples: "デモ事例",
      compare: "A/B比較",
      guide: "ガイド",
      admin: "管理画面",
      step1: "AIペルソナ",
      step2: "キャンペーン",
      step3: "予算確認",
      step4: "議論とレポート",
      footerNote: "AIシミュレーション（最大5名 × 5ラウンド）",
      sidebarNote: "MockAudience • Team P-167 • AIP-06",
    },
    landing: {
      badge: "企業・マーケター向け AIフォーカスグループ基盤",
      heroTitlePrefix: "発売前にAI顧客パネルで",
      heroTitleHighlight: "商品・価格・訴求を高速検証",
      heroDesc:
        "数週間と高額な調査費をかけずに、多様なAIペルソナが多ラウンドで本音の議論を展開。根拠引用付きレポートと改善案を数十秒で生成します。",
      ctaTryNow: "今すぐ試す",
      ctaExamples: "デモ事例を見る",
      stepsTitle: "アイデアから意思決定までの3ステップ",
      stepsSubtitle: "実行前にトークンコストを明示する安心設計。",
      step1Title: "商品情報入力・ペルソナ選択",
      step1Desc: "商品名、価格、訴求メッセージ、画像を登録し、3〜5名のペルソナを選択します。",
      step2Title: "AIによる多ラウンド円卓議論",
      step2Desc: "収入や課題に基づき並列で議論。途中からの割り込み質問にも対応します。",
      step3Title: "レポート・改善提案・A/B比較",
      step3Desc: "購入/検討/見送りグラフ、引用元、Actionable Fix-It、A/B比較を確認できます。",
      metricsTitle: "実測パフォーマンスと品質指標",
      metricsSubtitle: "MockAudience本番環境での実測値（Final Eval・ベンチマーク）。",
      metricsLink: "デモ事例を見る",
      metric1Label: "平均実行時間 / セッション",
      metric1Detail: "5名×2ラウンド並列処理（逐次約29.3秒から約59.1%短縮）",
      metric2Label: "Model Routingによるコスト削減",
      metric2Detail: "1セッション約$0.00449（gpt-4o 100%時 $0.07487比）",
      metric3Label: "引用正確率 (Citation Accuracy)",
      metric3Detail: "DeepEval 50件評価にて実発言引用26/26件が100%一致",
      metric4Label: "実測インサイト再現率",
      metric4Detail: "F&B（95.8%）・Tech（70.8%）で人間の主要評価を捕捉",
      trustBadge: "Enterprise Trust & Data Privacy",
      trustTitle: "発売前の製品アイデアを守るセキュリティ設計",
      trust1Title: "顧客データをモデル学習に不使用",
      trust1Desc: "商品情報・画像・PDF/TXT資料・広告文はセッション内の推論API処理のみに使用されます。",
      trust2Title: "セッション分離とサーバー側予算ロック",
      trust2Desc: "キャンペーン・セッションは所有者単位で分離され、PostgreSQLの行ロックで予算超過を防止します。",
      trust3Title: "機密ログマスキングと3層ガードレール",
      trust3Desc: "構造化ログはAPIキーや機密値を記録せず、SQLAlchemyパラメータ非表示と0.009msのインジェクション防御を備えます。",
    },
    examples: {
      publicBadge: "ログイン不要 • すぐに閲覧可能",
      title: "完了済みフォーカスグループ デモ事例",
      subtitle: "AIペルソナによる価格・競合比較の議論とActionable Fix-Itの出力例をご確認いただけます。",
      cta: "自社商品で試してみる",
      competitorLabel: "比較対象",
      scaleLabel: "構成",
      timeTokenLabel: "時間 / トークン",
      transcriptTitle: "ディスカッションログ",
      reportTitle: "統合レポート & Fix-It",
      intentRate: "購入意向率",
      prosTitle: "評価ポイント",
      consTitle: "懸念・課題",
      citationBtn: "引用",
      fixItTitle: "AI改善提案 — Actionable Fix-It",
      newPriceLabel: "提案価格",
      newMessageLabel: "新メッセージ",
    },
    campaignNew: {
      breadcrumb: "キャンペーン作成",
      title: "キャンペーンと議論パネルの設定",
      subtitle: "商品情報、画像（1〜3枚）、任意資料（.pdf/.txt）を入力し、3〜5名のペルソナを選択してください。",
      productSection: "商品情報",
      productName: "商品名 *",
      price: "価格 *",
      description: "商品説明",
      message: "訴求メッセージ *",
      imagesLabel: "商品画像（.jpg/.png 1〜3枚、各5MBまで）*",
      imagesDrop: "クリックして画像を選択、またはドラッグ＆ドロップ",
      imagesHint: "JPG / JPEG / PNG対応 • 最大5MB",
      docLabel: "製品資料（.pdf / .txt、最大5MB — 任意）",
      docHintBadge: "AI仕様抽出",
      docEmpty: "仕様書・パンフレットを添付 (.pdf, .txt)",
      docEmptyHint: "クリックまたはドラッグ＆ドロップ（最大5MB）",
      configTitle: "パネル設定",
      configSubtitle: "議論ラウンド数と参加ペルソナを選択します。",
      roundsLabel: "ラウンド数",
      roundUnit: "回",
      selectPersona: "ペルソナ選択",
      selectedCount: "選択済み",
      submitBtn: "コスト見積もりへ進む",
      submittingBtn: "作成・見積もり中...",
      presetsLabel: "クイックデモテンプレート:",
      preset1Label: "サンプル1 (F&B): ジャスミン烏龍チーズティー",
      preset2Label: "サンプル2 (Tech): ANC搭載Bluetoothイヤホン",
      clearFormBtn: "フォームをクリア",
      competitorLabel: "競合情報（任意 — AIが直接比較）",
      competitorPlaceholder: "例: Phuc Long / Highlands (55.000đ)",
      industryPacksLabel: "業界別ペルソナパック",
      packClearBtn: "解除",
      packFnb: "F&B",
      packBeauty: "コスメ・美容",
      packTech: "テクノロジー",
      packMomBaby: "ママ・ベビー",
      preset1Data: {
        productName: "ジャスミン烏龍チーズフォームティー 350ml",
        price: "45.000đ",
        description:
          "水出し烏龍茶にジャスミンの香りと軽やかなチーズフォームを合わせた低糖ボトルティー。対象：オフィスワーカー・Z世代。",
        message: "香り高い烏龍と軽やかなチーズの余韻 — 毎日にちょうどいい一杯",
        competitor: "Phuc Long / Highlands (55.000đ)",
      },
      fixPrefillPrefix: "Actionable Fix-It の提案を自動入力しました",
      validateMissingFields: "商品名・価格・広告メッセージをすべて入力してください。",
      validateImagesRange: "商品画像を1〜3枚アップロードしてください（.jpg / .png）。",
      validatePersonaRange: "3〜15名のペルソナを選択してください（3〜5名：単一セッション、6〜15名：並列マルチグループ）。",
      batchModeActiveHint: "並列マルチグループモード（6〜15名 → 3〜5名ずつのグループに自動分割して統合レポート生成）",
      batchModeDefaultHint: "3〜5名：単一セッション • 6–15名：並列マルチグループを自動実行",
      preset2Data: {
        productName: "アクティブノイズキャンセリング Bluetoothイヤホン",
        price: "450.000đ",
        description:
          "ANC機能搭載、最大30時間再生・USB-C急速充電対応の軽量ワイヤレスイヤホン。学生・オフィスワーカー向け。",
        message: "雑音を遮断して集中 — 30時間バッテリー＆USB-C急速充電",
        competitor: "一般向けANCイヤホン (600.000đ)",
      },
    },
    sessionDetail: {
      breadcrumb: "ディスカッション",
      tabReport: "統合レポート",
      tabAggregate: "複数グループ集計",
      tabLogs: "実行ログ・トークン",
      overviewTitle: "結果サマリー",
      exportPdf: "PDF出力",
      purchaseIntent: "購入意向率",
      distribution: "内訳",
      sentiment: "全体感情",
      decisionChart: "購入判断グラフ",
      votesUnit: "件",
      pros: "評価ポイント",
      cons: "懸念・課題",
      noPros: "目立った評価ポイントはありません。",
      noCons: "目立った懸念点はありません。",
      citationPrefix: "引用 #",
      noReportYet: "このセッションのレポートはまだありません。",
      totalTokensUsed: "総消費トークン数",
      groupsUnit: "グループ",
      groupLabel: "グループ",
      aggregateLoadError: "マルチグループ統合レポート（/aggregate-report）を読み込めませんでした。",
      fixItHeading: "AIによる改善提案 — Actionable Fix-It",
      noFixIt: "このセッションの改善提案はありません。",
      newPrice: "新価格",
      newMessage: "新メッセージ",
      retestBtn: "この提案で再テスト",
      stopBtn: "停止",
      resumeBtn: "再開",
      interjectLabel: "途中質問を挿入 (US-07)",
      interjectPlaceholder: "例：350.000đに値下げしたら今すぐ購入しますか？",
      sendBtn: "送信",
      statusRunning: "実行中",
      statusCompleted: "完了",
      statusStopped: "停止済み",
      statusStoppedBudget: "予算上限到達",
      statusFailed: "失敗",
      statusPending: "確認待ち",
      aggregateBadge: "複数グループ集計レポート",
      avgIntent: "平均購入意向率",
      totalDist: "全体判断内訳",
      topPros: "主要メリット",
      topCons: "主要デメリット",
      roundtableTitle: "2D円卓ディスカッション",
      roundtableLive: "リアルタイム議論中",
      roundtableDone: "ディスカッション完了",
      stanceSupport: "賛成派",
      stanceCritique: "反論・懸念",
      stanceNeutral: "中立",
      speakingNow: "最新の発言",
      roundShort: "R",
      waitingTurn: "他の意見を聞いて発言を準備中...",
    },
    compare: {
      breadcrumb: "A/B比較",
      title: "2セッション間のA/B比較",
      subtitle: "2つのセッションID（改善前・改善後など）を指定して購入意向率と反応の差を比較します。",
      sessionALabel: "セッションA (ID)",
      sessionBLabel: "セッションB (ID)",
      compareBtn: "比較する",
      conclusionHeading: "A/B比較サマリー",
      deltaLabel: "差分 (B vs A)",
      winnerBadge: "優位",
      diffBadge: "固有",
      prosHeading: "評価ポイント",
      consHeading: "懸念・課題",
      sessionA: "セッションA",
      sessionB: "セッションB",
    },
    personas: {
      breadcrumb: "AIペルソナ",
      title: "AIペルソナ作成",
      subtitle: "ターゲット顧客像を入力すると、Meta-Agentが詳細プロフィールを生成しライブラリへ保存できます。",
      aiCardTitle: "Meta-Agentで自動生成",
      aiBtn: "AIでペルソナ生成",
      aiGenerating: "ペルソナ生成中...",
      detailCardTitle: "ペルソナ詳細プロフィール",
      libraryTitle: "ペルソナライブラリ",
      nextCampaignBtn: "次へ：キャンペーン作成",
      systemBadge: "公式プリセット",
      customBadge: "カスタム",
      ageUnit: "歳",
      loading: "ペルソナ一覧を読み込み中...",
      empty: "ペルソナがありません。左側のフォームから最初のペルソナを作成してください。",
      samplesLabel: "入力サンプル:",
      samples: [
        {
          label: "オフィス / F&B",
          prompt:
            "ハノイ在住の27歳女性マーケター。中上位所得層で低糖ミルクティーを好むが、50,000 VNDを超えると慎重になり健康面も気にする。",
        },
        {
          label: "IT学生 / Tech",
          prompt:
            "ホーチミン市在住の21歳情報系男子大学生。予算は限られており、ガジェットのセールを狙うがバッテリー持ちと保証を重視する。",
        },
        {
          label: "ファミリー / ママ",
          prompt:
            "ダナン在住の32歳人事担当・子育て中の母親。家族の安全性、時短効果、実際のユーザーレビューを重視して購入を決める。",
        },
      ],
    },
    sessionsPage: {
      breadcrumb: "ディスカッション",
      title: "フォーカスグループ一覧",
      demoReady: "デモ準備完了",
      demoDesc: "3ラウンド完了済みのサンプルセッション、またはSession IDを指定して開けます。",
      openDemoBtn: "/sessions/demo-1 を開く",
      openByIdTitle: "Session IDで開く",
      openByIdBtn: "開く",
      createOwnPrompt: "独自の設定で新しいセッションを実行しますか？",
      createOwnBtn: "新規キャンペーン作成",
      campaignsTitle: "キャンペーン一覧",
      noCampaigns: "有効なキャンペーンはありません。",
      multiGroupBadge: "複数グループ",
      showAggregate: "集計レポートを表示",
      hideAggregate: "集計レポートを隠す",
      softDeleteBtn: "一時削除 (7日間)",
      restoreBtn: "復元する",
      historyTitle: "セッション履歴",
      historySubtitle: "過去の議論結果やトークン費用を確認し、2つのセッションを選んでA/B比較できます。",
      searchPlaceholder: "商品名で検索...",
      filterAll: "すべて",
      statusCompleted: "完了",
      statusRunning: "実行中",
      statusStopped: "停止",
      statusFailed: "エラー",
      statusCreated: "待機中",
      viewResultBtn: "結果を見る",
      compareSelectedBtn: "A/B比較",
      compareHint: "A/B比較するセッションを最大2件選択",
      personaUnit: "名",
      intentLabel: "購入意向",
      costLabel: "費用",
      emptyTitle: "まだセッションがありません",
      emptyDesc: "最初のキャンペーンを作成してAIフォーカスグループを実行しましょう。",
      createFirstBtn: "最初のセッションを作成",
      clearSelectionBtn: "選択解除",
    },
    admin: {
      breadcrumb: "管理画面",
      title: "Adminダッシュボード — MockAudience管理",
      subtitle: "ペルソナ承認、Tokenコスト / レイテンシ / ガードレール監視、ユーザー上限設定を行います。",
      refreshBtn: "データを更新",
      tabPersonas: "ペルソナ承認",
      tabMetrics: "Tokenコスト・ガードレール監視",
      tabQuotas: "token_quota設定",
      noPendingPersonas: "承認待ちの下書きペルソナはありません。",
    },
    guide: {
      badge: "パイロット利用ガイド — MockAudience",
      title: "クイックスタート・機能ガイド",
      subtitle: "パイロットユーザーおよび評価担当者向けの利用手順、デモアカウント、安全機能の概要です。",
      openApp: "アプリを開く",
      quickFlowTitle: "4ステップ実行ガイド",
    },
    login: {
      backHome: "← 概要ページへ",
      title: "MockAudience ログイン",
      subtitle: "マーケター・プロダクトチーム向け AIフォーカスグループ基盤",
      passwordLabel: "パスワード",
      submitBtn: "ログイン",
      submittingBtn: "ログイン中...",
      quickTitle: "ワンクリックデモログイン (JWT)",
      quickMarketer: "クイックログイン: Marketer",
      quickAdmin: "クイックログイン: Admin",
      noAccount: "アカウントをお持ちでないですか？",
      registerNow: "新規登録",
    },
  },
};
