"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileText,
  ImagePlus,
  Loader2,
  MapPin,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageContext";
import {
  ApiError,
  createCampaign,
  estimateSession,
  listPersonas,
  runCampaignBatch,
  type PersonaRead,
} from "@/lib/api";

interface PreviewImage {
  file: File;
  previewUrl: string;
}

const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png"];
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"];
const ALLOWED_DOC_EXTENSIONS = [".pdf", ".txt"];

const BASE_INPUT_CLASS =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 dark:bg-[#141820] dark:text-slate-100 dark:placeholder:text-slate-500";
const NORMAL_INPUT_CLASS = `${BASE_INPUT_CLASS} border-[#E5E7EB] focus:border-[#0F5146] focus:ring-[#0F5146]/15 dark:border-slate-700 dark:focus:border-emerald-400`;
const ERROR_INPUT_CLASS = `${BASE_INPUT_CLASS} border-[#B91C1C] ring-2 ring-red-500/15 focus:border-[#B91C1C] dark:border-red-500`;

export default function NewCampaignPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [competitorInfo, setCompetitorInfo] = useState("");
  const [activePreset, setActivePreset] = useState<"fnb" | "tech" | null>(null);
  const [activePack, setActivePack] = useState<"fnb" | "beauty" | "tech" | "mom_baby" | null>(null);
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);

  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);

  const [rounds, setRounds] = useState<number>(3);
  const [personas, setPersonas] = useState<PersonaRead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Array<number | string>>([]);
  const [isLoadingPersonas, setIsLoadingPersonas] = useState(true);
  const [personaLoadError, setPersonaLoadError] = useState<string | null>(null);
  const [personaSearch, setPersonaSearch] = useState("");
  const [personaIndustryFilter, setPersonaIndustryFilter] = useState<string>("all");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"description" | "message" | "document" | "competitor_info" | null>(null);
  const [fixPrefillTitle, setFixPrefillTitle] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    try {
      const raw = sessionStorage.getItem("mockaudience_fix_prefill");
      if (raw) {
        const parsed = JSON.parse(raw) as {
          fixTitle?: string;
          product_name?: string;
          description?: string;
          price?: string;
          message?: string;
          competitor_info?: string;
          document_text?: string;
          image_urls?: string[];
          rounds?: number;
          persona_ids?: Array<number | string>;
        };
        if (parsed.product_name) setProductName(parsed.product_name);
        if (parsed.description) setDescription(parsed.description);
        if (parsed.price) setPrice(parsed.price);
        if (parsed.message) setMessage(parsed.message);
        if (parsed.competitor_info) setCompetitorInfo(parsed.competitor_info);
        if (parsed.document_text) {
          setDocumentFile(
            new File([parsed.document_text], "campaign_document.txt", { type: "text/plain" }),
          );
        }
        if (typeof parsed.rounds === "number" && parsed.rounds >= 1 && parsed.rounds <= 5) {
          setRounds(parsed.rounds);
        }
        if (Array.isArray(parsed.persona_ids) && parsed.persona_ids.length > 0) {
          setSelectedIds(parsed.persona_ids);
        }
        if (parsed.fixTitle) {
          setFixPrefillTitle(parsed.fixTitle);
        }
        if (parsed.product_name) {
          void createPresetSampleImage(parsed.product_name, "retest_product.png").then((file) => {
            if (active && file) {
              setImages((prev) => (prev.length === 0 ? [{ file, previewUrl: URL.createObjectURL(file) }] : prev));
            }
          });
        }
      }
    } catch {
      // Ignore invalid prefill storage
    }

    const search = new URLSearchParams(window.location.search);
    const fixPrice = search.get("fix_price");
    const fixMessage = search.get("fix_message");
    if (fixPrice) setPrice(fixPrice);
    if (fixMessage) setMessage(fixMessage);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    async function load() {
      setIsLoadingPersonas(true);
      setPersonaLoadError(null);
      try {
        const data = await listPersonas();
        setPersonas(data);
      } catch (err) {
        setPersonaLoadError(err instanceof Error ? err.message : "Không tải được danh sách Persona.");
      } finally {
        setIsLoadingPersonas(false);
      }
    }
    void load();
  }, []);

  useEffect(() => {
    return () => {
      images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [images]);

  function handleFileSelect(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setImageError(null);

    const incoming = Array.from(fileList);
    if (images.length + incoming.length > MAX_IMAGES) {
      setImageError(`Chỉ được upload tối đa ${MAX_IMAGES} ảnh sản phẩm.`);
      return;
    }

    const validItems: PreviewImage[] = [];
    for (const file of incoming) {
      const lowerName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      const hasValidMime = !file.type || ALLOWED_MIME_TYPES.includes(file.type);
      if (!hasValidExt || !hasValidMime) {
        setImageError(`File "${file.name}" không hợp lệ. Chỉ chấp nhận định dạng .jpg, .jpeg hoặc .png.`);
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setImageError(`File "${file.name}" vượt quá giới hạn 5 MB.`);
        return;
      }
      validItems.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    setImages((prev) => [...prev, ...validItems]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleDocumentSelect(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setDocumentError(null);
    if (errorField === "document") setErrorField(null);

    const file = fileList[0];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_DOC_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setDocumentError(`Tài liệu "${file.name}" không hợp lệ. Chỉ hỗ trợ .pdf hoặc .txt.`);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDocumentError(`Tài liệu "${file.name}" vượt quá giới hạn 5 MB.`);
      return;
    }
    setDocumentFile(file);
    if (docInputRef.current) {
      docInputRef.current.value = "";
    }
  }

  function removeImage(index: number) {
    setImageError(null);
    setImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function togglePersona(id: number | string) {
    setSubmitError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 15) {
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setErrorField(null);

    if (!productName.trim() || !price.trim() || !message.trim()) {
      setSubmitError(t.campaignNew.validateMissingFields);
      return;
    }
    if (images.length < 1 || images.length > 3) {
      setSubmitError(t.campaignNew.validateImagesRange);
      return;
    }
    if (selectedIds.length < 3 || selectedIds.length > 15) {
      setSubmitError(t.campaignNew.validatePersonaRange);
      return;
    }

    const isBatchMode = selectedIds.length >= 6;
    const campaignPersonaIds = isBatchMode ? selectedIds.slice(0, 5) : selectedIds;

    const formData = new FormData();
    formData.append("product_name", productName.trim());
    formData.append("price", price.trim());
    formData.append("message", message.trim());
    if (description.trim()) {
      formData.append("description", description.trim());
    }
    if (competitorInfo.trim()) {
      formData.append("competitor_info", competitorInfo.trim());
    }
    if (documentFile) {
      formData.append("document", documentFile);
    }
    campaignPersonaIds.forEach((id) => {
      formData.append("persona_ids", String(id));
    });
    images.forEach((item) => {
      formData.append("files", item.file);
    });

    setIsSubmitting(true);
    try {
      sessionStorage.removeItem("mockaudience_fix_prefill");
    } catch {
      // Ignore storage errors
    }
    try {
      const campaign = await createCampaign(formData);
      if (isBatchMode) {
        const batch = await runCampaignBatch(campaign.id, {
          persona_ids: selectedIds,
          rounds,
        });
        const firstSession = batch.sessions[0];
        if (!firstSession) {
          throw new Error("Không khởi tạo được phiên thảo luận đa nhóm.");
        }
        try {
          sessionStorage.setItem(
            `session_meta_${firstSession.id}`,
            JSON.stringify({
              product_name: productName.trim(),
              price: price.trim(),
              persona_count: selectedIds.length,
              rounds,
            }),
          );
        } catch {
          // Ignore storage errors
        }
        router.push(`/sessions/${firstSession.id}`);
      } else {
        const session = await estimateSession(campaign.id, rounds);
        try {
          sessionStorage.setItem(
            `session_meta_${session.id}`,
            JSON.stringify({
              product_name: productName.trim(),
              price: price.trim(),
              persona_count: selectedIds.length,
              rounds,
            }),
          );
        } catch {
          // Ignore storage errors
        }
        router.push(`/sessions/${session.id}`);
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.field &&
        (err.field === "description" ||
          err.field === "message" ||
          err.field === "document" ||
          err.field === "competitor_info")
      ) {
        setErrorField(err.field);
      }
      setSubmitError(err instanceof Error ? err.message : "Không thể tạo chiến dịch hoặc ước tính chi phí.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function createPresetSampleImage(title: string, filename: string): Promise<File | null> {
    return new Promise((resolve) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 240;
        canvas.height = 240;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#FAF9F6";
        ctx.fillRect(0, 0, 240, 240);
        ctx.fillStyle = "#0F5146";
        ctx.fillRect(24, 24, 192, 192);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(title.slice(0, 20), 120, 126);
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve(new File([blob], filename, { type: "image/png" }));
        }, "image/png");
      } catch {
        resolve(null);
      }
    });
  }

  function applyIndustryPack(pack: "fnb" | "beauty" | "tech" | "mom_baby") {
    setActivePack(pack);
    setSubmitError(null);
    if (personas.length === 0) return;

    const tagLabelMap: Record<"fnb" | "beauty" | "tech" | "mom_baby", string> = {
      fnb: "F&B",
      beauty: "Mỹ phẩm",
      tech: "Công nghệ",
      mom_baby: "Mẹ & Bé",
    };
    const targetTag = tagLabelMap[pack];

    const keywordMap: Record<"fnb" | "beauty" | "tech" | "mom_baby", string[]> = {
      fnb: ["văn phòng", "marketing", "sinh viên", "trà", "tạp hóa", "nữ"],
      beauty: ["nữ", "marketing", "sinh viên", "văn phòng", "làm đẹp", "chăm sóc"],
      tech: ["sinh viên", "it", "văn phòng", "kỹ thuật", "dev", "công nghệ"],
      mom_baby: ["mẹ", "bỉm", "gia đình", "nữ", "nội trợ", "giáo viên"],
    };
    const keywords = keywordMap[pack];

    const taggedPool = personas.filter((p) => (p.industry_tags || []).includes(targetTag));
    let pool = taggedPool;
    if (pool.length < 3) {
      const scored = personas
        .map((p) => {
          const hay = `${p.name} ${p.sex} ${p.occupation} ${p.background} ${(p.pain_points || []).join(" ")}`.toLowerCase();
          const score = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
          return { persona: p, score };
        })
        .sort((a, b) => b.score - a.score);
      const matched = scored.filter((item) => item.score > 0).map((item) => item.persona);
      pool = matched.length >= 3 ? matched : personas;
    }

    // Xáo trộn ngẫu nhiên (Fisher-Yates) để mỗi lần bấm gói ngành bốc ra nhóm đa dạng từ kho 100 Persona.
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const chosenCount = Math.min(4, Math.max(3, shuffled.length));
    const chosen = shuffled.slice(0, chosenCount).map((p) => p.id);
    if (chosen.length > 0) {
      setSelectedIds(chosen);
    }
  }

  async function applyDemoPreset(kind: "fnb" | "tech") {
    const preset = kind === "fnb" ? t.campaignNew.preset1Data : t.campaignNew.preset2Data;
    setProductName(preset.productName);
    setPrice(preset.price);
    setDescription(preset.description);
    setMessage(preset.message);
    setCompetitorInfo(preset.competitor);
    setActivePreset(kind);
    setSubmitError(null);
    setErrorField(null);

    applyIndustryPack(kind);

    if (images.length === 0) {
      const file = await createPresetSampleImage(
        kind === "fnb" ? "Oolong Tea 350ml" : "ANC Bluetooth",
        kind === "fnb" ? "preset_oolong_tea.png" : "preset_anc_headphones.png",
      );
      if (file) {
        setImageError(null);
        setImages([{ file, previewUrl: URL.createObjectURL(file) }]);
      }
    }
  }

  function clearForm() {
    try {
      sessionStorage.removeItem("mockaudience_fix_prefill");
    } catch {
      // Ignore storage errors
    }
    setProductName("");
    setPrice("");
    setDescription("");
    setMessage("");
    setCompetitorInfo("");
    setActivePreset(null);
    setActivePack(null);
    setFixPrefillTitle(null);
    setSubmitError(null);
    setErrorField(null);
    images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setImages([]);
    setDocumentFile(null);
    setSelectedIds([]);
  }

  const selectedCount = selectedIds.length;
  const isPersonaCountValid = selectedCount >= 3 && selectedCount <= 15;
  const isBatchModeSelected = selectedCount >= 6;
  const filteredPersonas = personas.filter((p) => {
    const matchesIndustry =
      personaIndustryFilter === "all" || (p.industry_tags || []).includes(personaIndustryFilter);
    if (!matchesIndustry) return false;
    const q = personaSearch.trim().toLowerCase();
    if (!q) return true;
    const hay = `${p.name} ${p.occupation} ${p.region} ${p.zone} ${(p.industry_tags || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <AppShell breadcrumb={t.campaignNew.breadcrumb} currentStep={2}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            {t.campaignNew.title}
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-slate-400">{t.campaignNew.subtitle}</p>
        </div>

        {fixPrefillTitle && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
            <span>
              {t.campaignNew.fixPrefillPrefix}: &ldquo;{fixPrefillTitle}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => setFixPrefillTitle(null)}
              className="rounded p-0.5 text-[#15803D] hover:bg-white/60 dark:hover:bg-emerald-900"
              aria-label={t.common.close}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* 1-Click Demo Presets */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#374151] dark:text-slate-300">
              {t.campaignNew.presetsLabel}
            </span>
            <button
              type="button"
              onClick={() => void applyDemoPreset("fnb")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activePreset === "fnb"
                  ? "bg-[#0F5146] text-white"
                  : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#111827] hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {t.campaignNew.preset1Label}
            </button>
            <button
              type="button"
              onClick={() => void applyDemoPreset("tech")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activePreset === "tech"
                  ? "bg-[#0F5146] text-white"
                  : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#111827] hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {t.campaignNew.preset2Label}
            </button>
          </div>
          <button
            type="button"
            onClick={clearForm}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#6B7280] transition hover:border-[#D1D5DB] hover:text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-3 w-3" strokeWidth={1.75} />
            <span>{t.campaignNew.clearFormBtn}</span>
          </button>
        </section>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[3fr_2fr]">
          {/* CỘT TRÁI (60%): Thông tin sản phẩm */}
          <section className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.campaignNew.productSection}</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                  {t.campaignNew.productName}
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Bình giữ nhiệt thông minh SmartFlask"
                  className={NORMAL_INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                  {t.campaignNew.price}
                </label>
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="450.000đ"
                  className={NORMAL_INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                {t.campaignNew.description}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errorField === "description") setErrorField(null);
                }}
                placeholder="Chất liệu inox 304, dung tích 500ml, màn hình LED hiển thị nhiệt độ..."
                className={errorField === "description" ? ERROR_INPUT_CLASS : NORMAL_INPUT_CLASS}
              />
              {errorField === "description" && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  Nội dung mô tả không hợp lệ (phát hiện Prompt Injection). Vui lòng chỉnh sửa lại.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                {t.campaignNew.message}
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errorField === "message") setErrorField(null);
                }}
                placeholder="Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày"
                className={errorField === "message" ? ERROR_INPUT_CLASS : NORMAL_INPUT_CLASS}
              />
              {errorField === "message" && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  Thông điệp quảng cáo không hợp lệ (phát hiện Prompt Injection). Vui lòng chỉnh sửa lại.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151] dark:text-slate-300">
                {t.campaignNew.competitorLabel}
              </label>
              <input
                type="text"
                value={competitorInfo}
                onChange={(e) => {
                  setCompetitorInfo(e.target.value);
                  if (errorField === "competitor_info") setErrorField(null);
                }}
                placeholder={t.campaignNew.competitorPlaceholder}
                className={errorField === "competitor_info" ? ERROR_INPUT_CLASS : NORMAL_INPUT_CLASS}
              />
              {errorField === "competitor_info" && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  Nội dung đối thủ cạnh tranh không vượt qua kiểm duyệt Guardrails.
                </p>
              )}
            </div>

            {/* Khung Upload 1-3 ảnh */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-[#374151] dark:text-slate-300">
                  {t.campaignNew.imagesLabel}
                </label>
                <span className="text-xs text-[#6B7280]">{images.length}/3</span>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileSelect(e.dataTransfer.files);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-[#FAF9F6] px-4 py-6 text-center transition hover:border-[#0F5146] dark:border-slate-700 dark:bg-[#141820] dark:hover:border-emerald-400"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400">
                  {images.length > 0 ? <ImagePlus className="h-5 w-5" strokeWidth={1.75} /> : <Upload className="h-5 w-5" strokeWidth={1.75} />}
                </div>
                <p className="mt-2 text-xs font-medium text-[#374151] dark:text-slate-200">
                  {t.campaignNew.imagesDrop}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">{t.campaignNew.imagesHint}</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  multiple
                  onChange={(e) => handleFileSelect(e.target.files)}
                  className="hidden"
                />
              </div>

              {imageError && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{imageError}</span>
                </div>
              )}

              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {images.map((item, idx) => (
                    <div
                      key={item.previewUrl}
                      className="group relative aspect-square overflow-hidden rounded-xl border border-[#E5E7EB] bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Xóa ảnh ${item.file.name}`}
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-slate-900"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="absolute inset-x-0 bottom-0 truncate bg-slate-900/60 px-2 py-1 text-[10px] text-white">
                        {item.file.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Khung Upload tài liệu .pdf / .txt (tùy chọn) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tài liệu sản phẩm (.pdf hoặc .txt, tối đa 5MB — Tùy chọn)
                </label>
                <span className="text-[11px] font-medium text-[#0F5146] dark:border-slate-700 dark:text-slate-300">
                  AI trích xuất thông số
                </span>
              </div>

              <div
                onClick={() => docInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDocumentSelect(e.dataTransfer.files);
                }}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3.5 transition ${
                  errorField === "document"
                    ? "border-red-500 bg-red-50/60 dark:bg-red-950/30"
                    : "border-[#E5E7EB] bg-[#FAF9F6] hover:border-[#0F5146] hover:bg-[#FAF9F6] dark:border-slate-700 dark:bg-slate-800/40 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#0F5146] dark:border-slate-700 dark:bg-[#141820] dark:border-slate-700 dark:text-slate-300">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {documentFile ? documentFile.name : "Đính kèm file thông số / brochure (.pdf, .txt)"}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {documentFile
                        ? `${(documentFile.size / 1024).toFixed(1)} KB • Sẵn sàng bóc tách văn bản`
                        : "Nhấn để chọn hoặc kéo thả tài liệu (tối đa 5MB)"}
                    </p>
                  </div>
                </div>
                {documentFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDocumentFile(null);
                      setDocumentError(null);
                    }}
                    aria-label="Xóa tài liệu"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-red-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain"
                  onChange={(e) => handleDocumentSelect(e.target.files)}
                  className="hidden"
                />
              </div>

              {(documentError || errorField === "document") && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>
                    {documentError ||
                      "Tài liệu chứa nội dung không hợp lệ (phát hiện Prompt Injection). Vui lòng kiểm tra lại."}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* CỘT PHẢI (40%): Cấu hình nhóm thảo luận */}
          <aside className="space-y-5">
            <section className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.campaignNew.configTitle}</h2>
                <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">{t.campaignNew.configSubtitle}</p>
              </div>

              {/* Segmented buttons for rounds */}
              <div>
                <label className="mb-2 block text-xs font-medium text-[#374151] dark:text-slate-300">
                  {t.campaignNew.roundsLabel}
                </label>
                <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-1 dark:border-slate-700 dark:bg-[#141820]">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = rounds === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRounds(value)}
                        className={`rounded-lg py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-[#0F5146] text-white"
                            : "text-[#374151] hover:bg-white hover:text-[#111827] dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {value} {t.campaignNew.roundUnit}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Industry Persona Packs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#374151] dark:text-slate-300">
                    {t.campaignNew.industryPacksLabel}
                  </span>
                  {(activePack || selectedIds.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePack(null);
                        setSelectedIds([]);
                      }}
                      className="text-[11px] font-medium text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white"
                    >
                      {t.campaignNew.packClearBtn}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "fnb", label: t.campaignNew.packFnb },
                      { key: "beauty", label: t.campaignNew.packBeauty },
                      { key: "tech", label: t.campaignNew.packTech },
                      { key: "mom_baby", label: t.campaignNew.packMomBaby },
                    ] as const
                  ).map((pack) => {
                    const active = activePack === pack.key;
                    return (
                      <button
                        key={pack.key}
                        type="button"
                        onClick={() => applyIndustryPack(pack.key)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-[#0F5146] text-white"
                            : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#0F5146] hover:text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {pack.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Persona selection list */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#374151] dark:text-slate-300">
                    <Users className="h-3.5 w-3.5 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                    <span>{t.campaignNew.selectPersona}</span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      isPersonaCountValid
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300"
                    }`}
                  >
                    {t.campaignNew.selectedCount}: {selectedCount} / 15
                  </span>
                </div>
                <p className="mb-2.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                  {isBatchModeSelected ? (
                    <span className="font-semibold text-[#0F5146] dark:text-emerald-400">
                      {t.campaignNew.batchModeActiveHint}
                    </span>
                  ) : (
                    <span>{t.campaignNew.batchModeDefaultHint}</span>
                  )}
                </p>

                {isLoadingPersonas && (
                  <div className="flex items-center justify-center rounded-lg border border-[#E5E7EB] p-6 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" /> Đang tải thư viện Persona...
                  </div>
                )}

                {personaLoadError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
                    {personaLoadError}
                  </div>
                )}

                {!isLoadingPersonas && !personaLoadError && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={personaSearch}
                      onChange={(e) => setPersonaSearch(e.target.value)}
                      placeholder="Tìm trong kho Persona (tên, nghề, vùng)..."
                      className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none transition focus:border-[#0F5146] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <div className="flex flex-wrap gap-1">
                      {["all", "F&B", "Mỹ phẩm", "Công nghệ", "Mẹ & Bé", "Tiêu dùng"].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setPersonaIndustryFilter(tag)}
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                            personaIndustryFilter === tag
                              ? "bg-[#0F5146] text-white"
                              : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#6B7280] hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {tag === "all" ? `Tất cả (${personas.length})` : tag}
                        </button>
                      ))}
                    </div>
                    <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                    {filteredPersonas.map((p) => {
                      const checked = selectedIds.includes(p.id);
                      const disabled = !checked && selectedCount >= 15;
                      const isSystem = p.status === "published" || Boolean(p.source_uuid);

                      return (
                        <label
                          key={String(p.id)}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            checked
                              ? "border-[#0F5146] bg-[#F0F7F5] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                              : disabled
                                ? "cursor-not-allowed border-slate-200/60 bg-slate-50/40 opacity-55 dark:border-slate-800 dark:bg-slate-800/30"
                                : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB] dark:border-slate-800 dark:bg-[#141820] dark:hover:border-[#0F5146]/50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => togglePersona(p.id)}
                            className="sr-only"
                          />
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-white transition ${
                              checked
                                ? "border-[#0F5146] bg-[#0F5146]"
                                : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {p.name}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  isSystem
                                    ? "bg-[#F0F7F5] dark:bg-slate-800 text-[#0F5146] dark:border-slate-700 dark:text-slate-300"
                                    : "bg-[#FAF9F6] dark:bg-slate-800 text-[#374151] dark:border-slate-700 dark:text-slate-300"
                                }`}
                              >
                                {isSystem ? "Mẫu hệ thống" : "Tự tạo"}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {p.age} tuổi • {p.occupation}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span>
                                {p.zone} • {p.region}
                              </span>
                            </p>
                          </div>
                        </label>
                      );
                    })}
                    </div>
                  </div>
                )}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    <span>{t.campaignNew.submittingBtn}</span>
                  </>
                ) : (
                  <>
                    <span>{t.campaignNew.submitBtn}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </section>
          </aside>
        </div>
      </form>
    </AppShell>
  );
}
