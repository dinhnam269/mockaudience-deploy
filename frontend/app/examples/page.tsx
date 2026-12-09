"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  FileBarChart2,
  MessageSquareText,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageContext";
import { EmotionBadge, PersonaAvatar } from "@/components/PersonaAvatar";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import type { DecisionType, EmotionType, RecommendedFix, ReportPoint, SentimentType } from "@/lib/api";

interface ExampleMessage {
  id: number;
  round_number: number;
  persona_name: string;
  persona_role: string;
  emotion: EmotionType;
  decision: DecisionType | null;
  content: string;
}

interface ExampleScenario {
  id: string;
  tabLabel: string;
  category: string;
  product_name: string;
  price: string;
  message: string;
  description: string;
  competitor?: string;
  rounds: number;
  persona_count: number;
  elapsed_label: string;
  token_used: number;
  overall_sentiment: SentimentType;
  purchase_intent_rate: number;
  decision_breakdown: { buy: number; consider: number; not_buy: number };
  pros: ReportPoint[];
  cons: ReportPoint[];
  recommended_fixes: RecommendedFix[];
  messages: ExampleMessage[];
}

const EXAMPLES: ExampleScenario[] = [
  {
    id: "smartflask",
    tabLabel: "Kịch bản 1: SmartFlask (Công nghệ)",
    category: "Gia dụng thông minh",
    product_name: "Bình giữ nhiệt thông minh SmartFlask 500ml",
    price: "450.000đ",
    message: "Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày",
    description:
      "Bình giữ nhiệt inox 304 dung tích 500ml, màn hình LED hiển thị nhiệt độ nước trên nắp, nhắc uống nước định kỳ.",
    competitor: "Lock&Lock LHC3249 (320.000đ — giữ nhiệt 12h, không có LED)",
    rounds: 3,
    persona_count: 3,
    elapsed_label: "12.24s",
    token_used: 10929,
    overall_sentiment: "neutral",
    purchase_intent_rate: 33.3,
    decision_breakdown: { buy: 1, consider: 1, not_buy: 1 },
    pros: [
      { point: "Thiết kế inox 304 hiện đại, màn hình LED hiển thị nhiệt độ trực quan.", citations: [101, 103] },
      { point: "Tính năng nhắc uống nước hữu ích cho dân văn phòng bận rộn.", citations: [103, 106] },
    ],
    cons: [
      { point: "Giá 450.000đ cao hơn 40% so với đối thủ Lock&Lock (320.000đ).", citations: [101, 107] },
      { point: "Lo ngại độ bền nắp LED khi rửa nước hoặc va chạm khi làm việc nặng.", citations: [104, 105] },
    ],
    recommended_fixes: [
      {
        title: "Điều chỉnh mức giá trải nghiệm cạnh tranh trực tiếp Lock&Lock",
        new_price: "369.000đ",
        new_message: null,
        reason: "Thu hẹp khoảng cách giá từ 130.000đ xuống còn 49.000đ so với bình thường để thuyết phục nhóm cân nhắc.",
      },
      {
        title: "Nhấn mạnh bảo hành 1 đổi 1 cho nắp điện tử trong thông điệp",
        new_price: null,
        new_message: "Inox 304 chuẩn từng độ — Chống nước IPX7, bảo hành nắp LED 1 đổi 1 trong 12 tháng",
        reason: "Giải tỏa trực tiếp nỗi lo hỏng mạch LED khi rửa bình hàng ngày.",
      },
    ],
    messages: [
      {
        id: 101,
        round_number: 1,
        persona_name: "Đặng Quang Khánh",
        persona_role: "Công nhân kỹ thuật • 29 tuổi",
        emotion: "neutral",
        decision: null,
        content:
          "Bình nhìn sáng sủa, nắp LED báo nhiệt độ lạ mắt thật, nhưng 450.000đ hơi chát so với bình Lock&Lock 320.000đ ngoài siêu thị.",
      },
      {
        id: 102,
        round_number: 1,
        persona_name: "Nguyễn Văn Thịnh",
        persona_role: "Chủ tạp hóa • 46 tuổi",
        emotion: "neutral",
        decision: null,
        content:
          "Inox 304 cầm chắc tay, trưng bày đẹp nhưng khách phổ thông hay so giá với bình 300k không màn hình.",
      },
      {
        id: 103,
        round_number: 1,
        persona_name: "Mai Lan",
        persona_role: "Nhân viên Marketing • 27 tuổi",
        emotion: "positive",
        decision: null,
        content:
          "Mình rất thích kiểu tối giản này để bàn làm việc. Tính năng nhắc uống nước đúng thứ dân văn phòng hay quên.",
      },
      {
        id: 104,
        round_number: 2,
        persona_name: "Đặng Quang Khánh",
        persona_role: "Công nhân kỹ thuật • 29 tuổi",
        emotion: "negative",
        decision: null,
        content:
          "Nghe Lan nói cũng hợp lý, nhưng mình làm ca đêm hay va quẹt, sợ phần nắp điện tử dính nước vài tháng là hỏng.",
      },
      {
        id: 105,
        round_number: 2,
        persona_name: "Nguyễn Văn Thịnh",
        persona_role: "Chủ tạp hóa • 46 tuổi",
        emotion: "neutral",
        decision: null,
        content:
          "Đúng như anh Khánh lo, đồ điện tử gắn nắp rửa nhiều dễ chai pin. Giá mà có cam kết bảo hành 1 đổi 1 thì dễ bán hơn.",
      },
      {
        id: 106,
        round_number: 2,
        persona_name: "Mai Lan",
        persona_role: "Nhân viên Marketing • 27 tuổi",
        emotion: "positive",
        decision: null,
        content:
          "Nếu hãng ghi rõ chuẩn chống nước và bảo hành nắp LED thì mức giá 450k cho inox 304 vẫn đáng cân nhắc.",
      },
      {
        id: 107,
        round_number: 3,
        persona_name: "Đặng Quang Khánh",
        persona_role: "Công nhân kỹ thuật • 29 tuổi",
        emotion: "negative",
        decision: "not_buy",
        content: "Mình chọn không mua ở giá 450.000đ, vẫn ưu tiên bình cơ bền bỉ tầm 320.000đ.",
      },
      {
        id: 108,
        round_number: 3,
        persona_name: "Nguyễn Văn Thịnh",
        persona_role: "Chủ tạp hóa • 46 tuổi",
        emotion: "neutral",
        decision: "consider",
        content: "Mình cân nhắc nhập thử nếu có chính sách bảo hành nắp LED rõ ràng hoặc giá sỉ mềm hơn.",
      },
      {
        id: 109,
        round_number: 3,
        persona_name: "Mai Lan",
        persona_role: "Nhân viên Marketing • 27 tuổi",
        emotion: "positive",
        decision: "buy",
        content: "Mình chốt mua một chiếc dùng ở văn phòng vì thiết kế đẹp và có nhắc uống nước tiện lợi.",
      },
    ],
  },
  {
    id: "fruit-tea",
    tabLabel: "Kịch bản 2: Trà trái cây 500ml (F&B)",
    category: "F&B / Tiêu dùng nhanh",
    product_name: "Trà trái cây đóng chai 500ml (Vị Đào Cam Sả)",
    price: "28.000đ",
    message: "Trà ô long ủ lạnh ít đường — Giữ trọn vị tươi mỗi ngày",
    description:
      "Trà ô long ủ lạnh kết hợp đào miếng và sả, giảm 30% đường, bảo quản lạnh 2–6°C (hạn sử dụng 10 ngày).",
    competitor: "Trà đóng chai siêu thị (12.000đ–15.000đ) & Trà pha tại quán (35.000đ)",
    rounds: 2,
    persona_count: 3,
    elapsed_label: "11.23s",
    token_used: 11566,
    overall_sentiment: "positive",
    purchase_intent_rate: 33.3,
    decision_breakdown: { buy: 1, consider: 2, not_buy: 0 },
    pros: [
      { point: "Vị đào cam sả ủ lạnh ít ngọt hợp khẩu vị văn phòng ăn kiêng.", citations: [201, 203] },
      { point: "Rẻ hơn trà pha tại quán (35.000đ) nhưng vẫn có cảm giác tươi mới.", citations: [203, 206] },
    ],
    cons: [
      { point: "Hạn sử dụng 10 ngày và bắt buộc giữ lạnh gây bất tiện khi mua trữ.", citations: [202, 205] },
      { point: "Giá 28.000đ vẫn cao gần gấp đôi trà đóng chai phổ thông.", citations: [202, 204] },
    ],
    recommended_fixes: [
      {
        title: "Ra mắt combo 3 chai dùng thử cho nhóm văn phòng",
        new_price: "72.000đ / combo 3 chai (24.000đ/chai)",
        new_message: null,
        reason: "Giải quyết rào cản giá 28.000đ/chai và phù hợp hạn sử dụng ngắn 10 ngày.",
      },
      {
        title: "Làm rõ thông điệp không chất bảo quản — tươi như pha tại quán",
        new_price: null,
        new_message: "Ủ lạnh 12h từ lá trà thật, không chất bảo quản — Tiết kiệm hơn ly quán, tươi hơn chai công nghiệp",
        reason: "Biến điểm yếu hạn dùng 10 ngày thành lợi thế sản phẩm tươi sạch.",
      },
    ],
    messages: [
      {
        id: 201,
        round_number: 1,
        persona_name: "Mai Lan",
        persona_role: "Nhân viên Marketing • 27 tuổi",
        emotion: "positive",
        decision: null,
        content:
          "Chai 500ml giảm 30% đường rất hợp uống buổi trưa ở văn phòng, vị đào cam sả nghe dễ uống hơn nước ngọt.",
      },
      {
        id: 202,
        round_number: 1,
        persona_name: "Lê Minh Tuấn",
        persona_role: "Sinh viên IT • 21 tuổi",
        emotion: "neutral",
        decision: null,
        content:
          "28.000đ thì cao hơn chai trà ngoài tiệm tạp hóa (12–15k), lại phải bỏ tủ lạnh liên tục nên khó mua nhiều để phòng trọ.",
      },
      {
        id: 203,
        round_number: 1,
        persona_name: "Trần Thanh Thảo",
        persona_role: "Nhân sự • 32 tuổi",
        emotion: "positive",
        decision: null,
        content: "So với ly trà đào ở quán 35–45k thì 28k khá ổn nếu đúng là trà ủ lạnh có topping đào thật.",
      },
      {
        id: 204,
        round_number: 2,
        persona_name: "Lê Minh Tuấn",
        persona_role: "Sinh viên IT • 21 tuổi",
        emotion: "neutral",
        decision: "consider",
        content: "Nếu có combo giảm xuống tầm 22–24k/chai thì mình sẽ cân nhắc mua uống thay trà sữa.",
      },
      {
        id: 205,
        round_number: 2,
        persona_name: "Trần Thanh Thảo",
        persona_role: "Nhân sự • 32 tuổi",
        emotion: "neutral",
        decision: "consider",
        content: "Mình sẽ cân nhắc mua dùng thử ở cửa hàng tiện lợi, chỉ hơi ngại hạn 10 ngày khó mua trữ cả tuần.",
      },
      {
        id: 206,
        round_number: 2,
        persona_name: "Mai Lan",
        persona_role: "Nhân viên Marketing • 27 tuổi",
        emotion: "positive",
        decision: "buy",
        content: "Mình chốt mua ngay vì ít đường, chai gọn mang vào phòng họp tiện mà rẻ hơn đặt app giao đồ uống.",
      },
    ],
  },
];

const DECISION_LABEL: Record<DecisionType, { label: string; cls: string }> = {
  buy: {
    label: "Mua",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  consider: {
    label: "Cân nhắc",
    cls: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300",
  },
  not_buy: {
    label: "Không mua",
    cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
  },
};

export default function ExamplesPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string>(EXAMPLES[0].id);
  const [highlightedMsgId, setHighlightedMsgId] = useState<number | null>(null);

  const DECISION_LABEL_I18N: Record<DecisionType, { label: string; cls: string }> = {
    buy: {
      label: t.common.buy,
      cls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300",
    },
    consider: {
      label: t.common.consider,
      cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300",
    },
    not_buy: {
      label: t.common.notBuy,
      cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300",
    },
  };

  const scenario = EXAMPLES.find((e) => e.id === selectedId) ?? EXAMPLES[0];
  const { buy, consider, not_buy: notBuy } = scenario.decision_breakdown;
  const total = buy + consider + notBuy || 1;
  const buyPct = Math.round((buy / total) * 1000) / 10;
  const considerPct = Math.round((consider / total) * 1000) / 10;
  const notBuyPct = Math.round((notBuy / total) * 1000) / 10;

  function jumpToCitation(msgId: number) {
    setHighlightedMsgId(msgId);
    const el = document.getElementById(`example-msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setTimeout(() => setHighlightedMsgId(null), 2200);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#111827] dark:bg-[#0E1116] dark:text-slate-100">
      {/* Public Navbar */}
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#141820]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F5146] text-white">
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">MockAudience</div>
              <div className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">{t.nav.examples}</div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/guide"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#374151] transition hover:bg-[#FAF9F6] hover:text-[#111827] sm:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.nav.guide}</span>
            </Link>
            <LanguageSwitcher />
            <ThemeToggleButton />
            <Link
              href={user ? "/campaigns/new" : "/login"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
            >
              <span>{t.examples.cta}</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {/* Intro + Scenario Switcher */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} /> {t.examples.publicBadge}
            </span>
            <h1 className="font-editorial mt-2.5 text-xl font-semibold text-[#111827] sm:text-2xl dark:text-white">
              {t.examples.title}
            </h1>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-slate-400">{t.examples.subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => {
              const active = ex.id === scenario.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ex.id);
                    setHighlightedMsgId(null);
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0F5146] text-white"
                      : "border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#D1D5DB] hover:bg-[#FAF9F6] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  {ex.tabLabel}
                </button>
              );
            })}
          </div>
        </section>

        {/* Product Overview Bar */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#374151] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {scenario.category}
                </span>
                <span className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-xs font-bold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {scenario.price}
                </span>
              </div>
              <h2 className="text-base font-bold text-[#111827] dark:text-white">{scenario.product_name}</h2>
              <p className="text-xs text-[#374151] dark:text-slate-300">{scenario.description}</p>
              <p className="text-xs font-medium text-[#0F5146] dark:text-emerald-400">
                &ldquo;{scenario.message}&rdquo;
              </p>
              {scenario.competitor && (
                <p className="inline-flex items-center gap-1.5 text-xs text-[#B45309] dark:text-amber-300">
                  <Swords className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {t.examples.competitorLabel}: {scenario.competitor}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-1 text-[11px] text-[#6B7280] dark:text-slate-400">
                  <Users className="h-3.5 w-3.5" strokeWidth={1.75} /> {t.examples.scaleLabel}
                </div>
                <div className="mt-0.5 font-bold text-[#111827] dark:text-white">
                  {scenario.persona_count} Persona × {scenario.rounds} {t.campaignNew.roundUnit}
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-1 text-[11px] text-[#6B7280] dark:text-slate-400">
                  <Coins className="h-3.5 w-3.5" strokeWidth={1.75} /> {t.examples.timeTokenLabel}
                </div>
                <div className="mt-0.5 font-bold text-[#111827] dark:text-white">
                  {scenario.elapsed_label} • {scenario.token_used.toLocaleString("vi-VN")}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main 2 Columns: Transcript + Report */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Debate Transcript */}
          <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                {t.examples.transcriptTitle} ({scenario.messages.length})
              </h3>
            </div>

            <div className="space-y-3">
              {scenario.messages.map((msg) => {
                const isHighlighted = highlightedMsgId === msg.id;
                const badge = msg.decision ? DECISION_LABEL_I18N[msg.decision] : null;
                return (
                  <div
                    key={msg.id}
                    id={`example-msg-${msg.id}`}
                    className={`rounded-xl p-4 transition-all duration-300 ${
                      isHighlighted
                        ? "border-2 border-[#0F5146] bg-[#F0F7F5] dark:bg-emerald-950/30"
                        : "border border-[#E5E7EB] bg-[#FAF9F6] dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <PersonaAvatar name={msg.persona_name} emotion={msg.emotion} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#111827] dark:text-white">
                              #{msg.id} • R{msg.round_number} • {msg.persona_name}
                            </span>
                            <EmotionBadge emotion={msg.emotion} />
                          </div>
                          {badge && (
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400">{msg.persona_role}</div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#374151] dark:text-slate-200">
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Report + Chart + Citations + Actionable Fix-It */}
          <aside className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="h-4 w-4 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">{t.examples.reportTitle}</h3>
            </div>

            {/* KPI & Bar Chart */}
            <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#6B7280] dark:text-slate-400">{t.examples.intentRate}</span>
                <span className="text-xl font-extrabold text-[#0F5146] dark:text-emerald-400">
                  {scenario.purchase_intent_rate}%
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-slate-700">
                {buyPct > 0 && <div className="h-full bg-[#15803D]" style={{ width: `${buyPct}%` }} />}
                {considerPct > 0 && <div className="h-full bg-[#D97706]" style={{ width: `${considerPct}%` }} />}
                {notBuyPct > 0 && <div className="h-full bg-[#B91C1C]" style={{ width: `${notBuyPct}%` }} />}
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold">
                <span className="text-[#15803D] dark:text-emerald-300">
                  {t.common.buy}: {buy} ({buyPct}%)
                </span>
                <span className="text-[#B45309] dark:text-amber-300">
                  {t.common.consider}: {consider} ({considerPct}%)
                </span>
                <span className="text-[#B91C1C] dark:text-red-300">
                  {t.common.notBuy}: {notBuy} ({notBuyPct}%)
                </span>
              </div>
            </div>

            {/* Pros & Cons with clickable Citations */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                {t.examples.prosTitle} ({scenario.pros.length})
              </h4>
              {scenario.pros.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-2 text-[#374151] dark:text-slate-200">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" strokeWidth={1.75} />
                    <span>{item.point}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pl-5">
                    {item.citations.map((cid) => (
                      <button
                        key={String(cid)}
                        type="button"
                        onClick={() => jumpToCitation(Number(cid))}
                        className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0F5146] transition hover:border-[#0F5146] hover:bg-[#0F5146] hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-emerald-300"
                      >
                        {t.examples.citationBtn} #{cid}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                {t.examples.consTitle} ({scenario.cons.length})
              </h4>
              {scenario.cons.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-2 text-[#374151] dark:text-slate-200">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B91C1C]" strokeWidth={1.75} />
                    <span>{item.point}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pl-5">
                    {item.citations.map((cid) => (
                      <button
                        key={String(cid)}
                        type="button"
                        onClick={() => jumpToCitation(Number(cid))}
                        className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0F5146] transition hover:border-[#0F5146] hover:bg-[#0F5146] hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-emerald-300"
                      >
                        {t.examples.citationBtn} #{cid}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Actionable Fix-It */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  {t.examples.fixItTitle} ({scenario.recommended_fixes.length})
                </h4>
              </div>
              {scenario.recommended_fixes.map((fix, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="font-bold text-[#111827] dark:text-white">{fix.title}</div>
                  {fix.new_price && (
                    <span className="inline-block rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                      {t.examples.newPriceLabel}: {fix.new_price}
                    </span>
                  )}
                  {fix.new_message && (
                    <div className="rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {t.examples.newMessageLabel}: &ldquo;{fix.new_message}&rdquo;
                    </div>
                  )}
                  <p className="text-[#374151] dark:text-slate-300">{fix.reason}</p>
                </div>
              ))}
            </div>

            {/* Bottom CTA */}
            <Link
              href={user ? "/campaigns/new" : "/login"}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#0B3D35]"
            >
              <span>{t.examples.cta}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
