import type {
  CampaignRead,
  MessageRead,
  PersonaCreate,
  PersonaRead,
  ReportRead,
  SessionRead,
} from "./api";

const STORAGE_KEYS = {
  personas: "mockaudience_personas_v1",
  campaigns: "mockaudience_campaigns_v1",
  sessions: "mockaudience_sessions_v1",
  revealCountPrefix: "mockaudience_reveal_v1_",
};

const SEED_PERSONAS: PersonaRead[] = [
  {
    id: 1,
    source_uuid: "89e85296-fd3c-5ced-8d9c-7c8fe8bdac54",
    name: "Đặng Quang Khánh",
    sex: "Nam",
    age: 43,
    occupation: "Nhân viên khách sạn",
    zone: "Đô Thị",
    region: "Đồng bằng sông Cửu Long",
    background: "Làm ca đêm tại khách sạn ở An Giang, chi tiêu tiết kiệm cho gia đình.",
    income_level: "Trung bình",
    pain_points: [
      "Chi phí sinh hoạt ngày càng cao, phải tính toán kỹ từng khoản chi tiêu.",
      "Làm ca đêm hay va quẹt, ngại đồ điện tử dễ hỏng khi rửa nước.",
    ],
    buying_triggers: ["Khuyến mãi giảm giá", "Độ bền cao, bảo hành rõ ràng"],
    speaking_style: "Giản dị, thực tế, thẳng thắn",
    system_prompt: "Bạn là Đặng Quang Khánh, 43 tuổi, nhân viên khách sạn tại An Giang.",
    status: "published",
  },
  {
    id: 2,
    source_uuid: "6cdf3803-a845-57e4-9aca-e1f9257a7e06",
    name: "Nguyễn Văn Thịnh",
    sex: "Nam",
    age: 46,
    occupation: "Chủ cửa hàng tạp hóa",
    zone: "Nông Thôn",
    region: "Đồng bằng sông Cửu Long",
    background: "Kinh doanh tạp hóa tại quê, quan tâm giá nhập và tính thực dụng.",
    income_level: "Trung bình",
    pain_points: [
      "Khách vùng quê nhạy cảm về giá, khó bán hàng giá cao.",
      "Thiếu chính sách bảo hành đổi trả rõ ràng từ nhà cung cấp.",
    ],
    buying_triggers: ["Giá hợp lý", "Chính sách bảo hành 1 đổi 1"],
    speaking_style: "Chân chất, hay cân nhắc bài toán chi phí",
    system_prompt: "Bạn là Nguyễn Văn Thịnh, 46 tuổi, chủ cửa hàng tạp hóa.",
    status: "published",
  },
  {
    id: 3,
    source_uuid: "2a7f9104-c31b-4d0e-9b11-94c8e12b7001",
    name: "Mai Lan",
    sex: "Nữ",
    age: 27,
    occupation: "Chuyên viên Marketing",
    zone: "Đô Thị",
    region: "Đồng bằng sông Hồng",
    background: "Làm văn phòng tại Hà Nội, thích sản phẩm tối giản, tiện lợi cho công việc.",
    income_level: "Khá",
    pain_points: [
      "Thường xuyên quên uống nước khi chạy deadline.",
      "Ngại các sản phẩm thiết kế cồng kềnh, kém thẩm mỹ trên bàn làm việc.",
    ],
    buying_triggers: ["Thiết kế đẹp, tối giản", "Tính năng nhắc nhở thông minh"],
    speaking_style: "Nhanh nhẹn, hiện đại, chú ý trải nghiệm",
    system_prompt: "Bạn là Mai Lan, 27 tuổi, chuyên viên Marketing tại Hà Nội.",
    status: "published",
  },
  {
    id: 4,
    source_uuid: "5e11a882-9b44-4a22-8f33-19d0f2a14c88",
    name: "Trần Minh Tuấn",
    sex: "Nam",
    age: 22,
    occupation: "Sinh viên năm cuối",
    zone: "Đô Thị",
    region: "Đông Nam Bộ",
    background: "Học tại TP.HCM, hay đi thư viện và quán cà phê học nhóm.",
    income_level: "Thấp - Trung bình",
    pain_points: [
      "Ngân sách sinh viên hạn hẹp, ưu tiên đồ bền giá mềm.",
      "Bình rẻ tiền hay bị rỉ nước vào balo đựng laptop.",
    ],
    buying_triggers: ["Review thật trên TikTok", "Chống rỉ nước tuyệt đối"],
    speaking_style: "Trẻ trung, thực tế, hay so sánh giá",
    system_prompt: "Bạn là Trần Minh Tuấn, 22 tuổi, sinh viên tại TP.HCM.",
    status: "published",
  },
];

const DEMO_CAMPAIGN: CampaignRead = {
  id: "demo-campaign-1",
  user_id: 1,
  product_name: "Bình giữ nhiệt thông minh SmartFlask",
  description: "Bình giữ nhiệt inox 304 dung tích 500ml, có màn hình LED hiển thị nhiệt độ và nhắc uống nước.",
  image_urls: [],
  price: "450.000đ",
  message: "Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày",
  persona_ids: [1, 2, 3],
};

const DEMO_SESSION: SessionRead = {
  id: "demo-1",
  campaign_id: "demo-campaign-1",
  rounds: 3,
  estimated_tokens: 13200,
  estimated_cost_usd: 0.004,
  budget_confirmed: true,
  token_used: 9850,
  status: "completed",
};

function buildSessionMessages(sessionId: string): MessageRead[] {
  const prefix = sessionId === "demo-1" ? "" : `${sessionId}-`;
  const now = Date.now();
  const ts = (offsetSec: number) => new Date(now - (120 - offsetSec) * 1000).toISOString();

  return [
    {
      id: `${prefix}101`,
      session_id: sessionId,
      persona_id: 1,
      persona_name: "Đặng Quang Khánh",
      round_number: 1,
      content:
        "Nhìn ảnh bình sáng sủa, nắp có màn hình LED báo nhiệt độ cũng lạ mắt đó, nhưng 450.000đ với mình hơi cao.",
      decision: null,
      retry_count: 0,
      is_blocked: false,
      created_at: ts(10),
    },
    {
      id: `${prefix}102`,
      session_id: sessionId,
      persona_id: 2,
      persona_name: "Nguyễn Văn Thịnh",
      round_number: 1,
      content:
        "Inox 304 dày dặn, cầm chắc tay. Mình bán tạp hóa nên thấy mẫu này dễ trưng bày, chỉ ngại khách vùng quê chê đắt.",
      decision: null,
      retry_count: 0,
      is_blocked: false,
      created_at: ts(20),
    },
    {
      id: `${prefix}103`,
      session_id: sessionId,
      persona_id: 3,
      persona_name: "Mai Lan",
      round_number: 1,
      content:
        "Mình thích kiểu tối giản này, mang lên văn phòng rất gọn. Tính năng nhắc uống nước đúng thứ mình hay quên.",
      decision: null,
      retry_count: 0,
      is_blocked: false,
      created_at: ts(30),
    },
    {
      id: `${prefix}104`,
      session_id: sessionId,
      persona_id: 1,
      persona_name: "Đặng Quang Khánh",
      round_number: 2,
      content:
        "Nghe Mai Lan nói cũng hợp lý với dân văn phòng, nhưng mình làm ca đêm hay va quẹt, sợ nắp LED dính nước mau hư.",
      decision: null,
      retry_count: 1,
      is_blocked: false,
      created_at: ts(45),
    },
    {
      id: `${prefix}105`,
      session_id: sessionId,
      persona_id: 2,
      persona_name: "Nguyễn Văn Thịnh",
      round_number: 2,
      content:
        "Đúng như anh Khánh lo, đồ điện tử gắn trên nắp bình rửa nhiều dễ hỏng pin. Giá mà có bảo hành 1 đổi 1 thì yên tâm hơn.",
      decision: null,
      retry_count: 0,
      is_blocked: false,
      created_at: ts(60),
    },
    {
      id: `${prefix}106`,
      session_id: sessionId,
      persona_id: 3,
      persona_name: "Mai Lan",
      round_number: 2,
      content:
        "Nếu rửa cẩn thận phần nắp thì chắc ổn thôi. Với lại 450k cho bình inox 304 giữ nhiệt 24h là ngang tầm bình ngoại rồi.",
      decision: null,
      retry_count: 0,
      is_blocked: false,
      created_at: ts(75),
    },
    {
      id: `${prefix}107`,
      session_id: sessionId,
      persona_id: 1,
      persona_name: "Đặng Quang Khánh",
      round_number: 3,
      content:
        "Thôi mình không mua đâu, 450.000đ hơi quá sức mà mình hay làm việc nặng, sợ rơi vỡ hỏng màn hình LED.",
      decision: "not_buy",
      retry_count: 0,
      is_blocked: false,
      created_at: ts(90),
    },
    {
      id: `${prefix}108`,
      session_id: sessionId,
      persona_id: 2,
      persona_name: "Nguyễn Văn Thịnh",
      round_number: 3,
      content:
        "Mình sẽ cân nhắc thêm, đợi xem chính sách bảo hành nắp LED và có chương trình giảm giá dịp lễ không rồi mới lấy.",
      decision: "consider",
      retry_count: 0,
      is_blocked: false,
      created_at: ts(105),
    },
    {
      id: `${prefix}109`,
      session_id: sessionId,
      persona_id: 3,
      persona_name: "Mai Lan",
      round_number: 3,
      content:
        "Mình chốt mua một chiếc để bàn làm việc vì thiết kế đẹp, chất liệu inox 304 an toàn và có nhắc uống nước rất tiện.",
      decision: "buy",
      retry_count: 0,
      is_blocked: false,
      created_at: ts(120),
    },
  ];
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function mockListPersonas(): PersonaRead[] {
  const existing = readStorage<PersonaRead[] | null>(STORAGE_KEYS.personas, null);
  if (!existing) {
    writeStorage(STORAGE_KEYS.personas, SEED_PERSONAS);
    return SEED_PERSONAS;
  }
  return existing;
}

export function mockCreatePersona(payload: PersonaCreate): PersonaRead {
  const list = mockListPersonas();
  const nextId = list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
  const created: PersonaRead = {
    ...payload,
    id: nextId,
    status: "draft",
  };
  writeStorage(STORAGE_KEYS.personas, [created, ...list]);
  return created;
}

export function mockGeneratePersonaDraft(description: string): PersonaCreate {
  const shortDesc = description.trim();
  return {
    source_uuid: null,
    name: "Lê Thảo Vy",
    sex: "Nữ",
    age: 29,
    occupation: "Nhân viên văn phòng",
    zone: "Đô Thị",
    region: "Đồng bằng sông Hồng",
    background: `Sinh sống tại Hà Nội, làm việc giờ hành chính. Hồ sơ được tổng hợp từ mô tả: "${shortDesc}".`,
    income_level: "Trung bình khá",
    pain_points: [
      "Ngại sản phẩm giá cao nếu chưa thấy rõ sự khác biệt về chất lượng.",
      "Lo ngại độ bền thực tế và chính sách đổi trả khi mua online.",
    ],
    buying_triggers: [
      "Thiết kế tinh gọn, phù hợp môi trường công sở",
      "Có đánh giá tốt và bảo hành rõ ràng",
    ],
    speaking_style: "Nhẹ nhàng, thực tế, hay cân nhắc giá trị sử dụng lâu dài",
    system_prompt:
      "Bạn là Lê Thảo Vy, 29 tuổi, nhân viên văn phòng tại Hà Nội. Luôn trả lời ngắn gọn 2-4 câu tự nhiên, đúng vai, không nói giọng trợ lý AI.",
    status: "draft",
  };
}

export function mockCreateCampaign(formData: FormData): CampaignRead {
  const campaigns = readStorage<Record<string, CampaignRead>>(STORAGE_KEYS.campaigns, {
    [String(DEMO_CAMPAIGN.id)]: DEMO_CAMPAIGN,
  });
  const id = `camp-${Date.now()}`;
  const personaIds = formData.getAll("persona_ids").map((v) => Number(v) || String(v));
  const campaign: CampaignRead = {
    id,
    user_id: 1,
    product_name: String(formData.get("product_name") || "Sản phẩm mới"),
    description: String(formData.get("description") || "") || null,
    image_urls: [],
    price: String(formData.get("price") || "0đ"),
    message: String(formData.get("message") || ""),
    persona_ids: personaIds,
  };
  campaigns[id] = campaign;
  writeStorage(STORAGE_KEYS.campaigns, campaigns);
  return campaign;
}

export function mockGetCampaign(campaignId: number | string): CampaignRead {
  const campaigns = readStorage<Record<string, CampaignRead>>(STORAGE_KEYS.campaigns, {
    [String(DEMO_CAMPAIGN.id)]: DEMO_CAMPAIGN,
  });
  return campaigns[String(campaignId)] || DEMO_CAMPAIGN;
}

export function mockEstimateSession(campaignId: number | string, rounds: number): SessionRead {
  const sessions = readStorage<Record<string, SessionRead>>(STORAGE_KEYS.sessions, {
    [String(DEMO_SESSION.id)]: DEMO_SESSION,
  });
  const id = `sess-${Date.now()}`;
  const session: SessionRead = {
    id,
    campaign_id: campaignId,
    rounds,
    estimated_tokens: 13200,
    estimated_cost_usd: 0.004,
    budget_confirmed: false,
    token_used: 0,
    status: "created",
  };
  sessions[id] = session;
  writeStorage(STORAGE_KEYS.sessions, sessions);
  writeStorage(`${STORAGE_KEYS.revealCountPrefix}${id}`, 0);
  return session;
}

export function mockGetSession(sessionId: number | string): SessionRead {
  const key = String(sessionId);
  const sessions = readStorage<Record<string, SessionRead>>(STORAGE_KEYS.sessions, {
    [String(DEMO_SESSION.id)]: DEMO_SESSION,
  });
  if (sessions[key]) return sessions[key];
  return DEMO_SESSION;
}

export function mockUpdateSession(sessionId: number | string, patch: Partial<SessionRead>): SessionRead {
  const key = String(sessionId);
  const sessions = readStorage<Record<string, SessionRead>>(STORAGE_KEYS.sessions, {
    [String(DEMO_SESSION.id)]: DEMO_SESSION,
  });
  const current = sessions[key] || { ...DEMO_SESSION, id: key };
  const updated = { ...current, ...patch };
  sessions[key] = updated;
  writeStorage(STORAGE_KEYS.sessions, sessions);
  return updated;
}

export function mockStartSession(sessionId: number | string): SessionRead {
  const key = String(sessionId);
  writeStorage(`${STORAGE_KEYS.revealCountPrefix}${key}`, 1);
  return mockUpdateSession(key, {
    budget_confirmed: true,
    status: "running",
    token_used: 1100,
  });
}

export function mockGetSessionMessages(sessionId: number | string): MessageRead[] {
  const key = String(sessionId);
  const session = mockGetSession(key);
  const allMessages = buildSessionMessages(key);

  if (session.status === "completed") {
    return allMessages;
  }

  const currentCount = readStorage<number>(`${STORAGE_KEYS.revealCountPrefix}${key}`, 1);
  if (session.status === "running") {
    const nextCount = Math.min(allMessages.length, currentCount + 1);
    writeStorage(`${STORAGE_KEYS.revealCountPrefix}${key}`, nextCount);
    const nextTokens = Math.round((nextCount / allMessages.length) * 9850);

    if (nextCount >= allMessages.length) {
      mockUpdateSession(key, { status: "completed", token_used: 9850 });
    } else {
      mockUpdateSession(key, { token_used: nextTokens });
    }
    return allMessages.slice(0, currentCount);
  }

  return allMessages.slice(0, currentCount);
}

export function mockGetSessionReport(sessionId: number | string): ReportRead {
  const key = String(sessionId);
  const msgs = buildSessionMessages(key);
  return {
    id: `rep-${key}`,
    session_id: key,
    purchase_intent_rate: 33.3,
    decision_breakdown: {
      buy: 1,
      consider: 1,
      not_buy: 1,
    },
    overall_sentiment: "neutral",
    pros: [
      {
        point: "Thiết kế tối giản, sáng sủa, phù hợp mang lên văn phòng và trưng bày.",
        citations: [msgs[0].id, msgs[2].id, msgs[8].id],
      },
      {
        point: "Chất liệu inox 304 chắc chắn kèm tính năng nhắc uống nước hữu ích.",
        citations: [msgs[1].id, msgs[2].id, msgs[5].id],
      },
    ],
    cons: [
      {
        point: "Mức giá 450.000đ bị đánh giá là hơi cao với người dùng phổ thông và khách vùng quê.",
        citations: [msgs[0].id, msgs[1].id, msgs[6].id],
      },
      {
        point: "Lo ngại màn hình LED trên nắp dễ hư khi dính nước hoặc va đập, cần bảo hành 1 đổi 1.",
        citations: [msgs[3].id, msgs[4].id, msgs[7].id],
      },
    ],
  };
}
