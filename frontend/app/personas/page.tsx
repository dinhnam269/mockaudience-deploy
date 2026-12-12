"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageContext";
import {
  ApiError,
  createPersona,
  generatePersona,
  listPersonas,
  type PersonaCreate,
  type PersonaRead,
  type SexType,
  type ZoneType,
} from "@/lib/api";

const EMPTY_PERSONA: PersonaCreate = {
  source_uuid: null,
  name: "",
  sex: "Nữ",
  age: 28,
  occupation: "",
  zone: "Đô Thị",
  region: "Đồng bằng sông Hồng",
  background: "",
  income_level: "Trung bình khá",
  pain_points: ["", ""],
  buying_triggers: [""],
  speaking_style: "",
  system_prompt: "",
  status: "draft",
};

const INPUT_CLASS =
  "w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5146] focus:outline-none focus:ring-2 focus:ring-[#0F5146]/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500";
const FIELD_CLASS = `${INPUT_CLASS} h-10`;

export default function PersonasPage() {
  const { t } = useLanguage();
  const [description, setDescription] = useState("");
  const [selectedSampleIdx, setSelectedSampleIdx] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [form, setForm] = useState<PersonaCreate>(EMPTY_PERSONA);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [personas, setPersonas] = useState<PersonaRead[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [industryFilter, setIndustryFilter] = useState<string>("all");

  async function fetchPersonas() {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await listPersonas();
      setPersonas(data);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Không tải được danh sách Persona.");
    } finally {
      setIsLoadingList(false);
    }
  }

  useEffect(() => {
    void fetchPersonas();
  }, []);

  async function handleGenerate() {
    setGenerateError(null);
    setSaveSuccess(null);

    if (description.trim().length < 5) {
      setGenerateError("Vui lòng nhập mô tả tối thiểu 5 ký tự.");
      return;
    }

    setIsGenerating(true);
    try {
      const draft = await generatePersona(description.trim());
      setForm({
        ...draft,
        pain_points: draft.pain_points.length >= 2 ? draft.pain_points : [...draft.pain_points, "", ""].slice(0, 2),
        buying_triggers: draft.buying_triggers.length > 0 ? draft.buying_triggers : [""],
        status: "draft",
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 422)) {
        setGenerateError(err.message);
      } else {
        setGenerateError(err instanceof Error ? err.message : "Không thể tạo Persona bằng AI.");
      }
    } finally {
      setIsGenerating(false);
    }
  }

  function updateListField(field: "pain_points" | "buying_triggers", index: number, value: string) {
    setForm((prev) => {
      const next = [...prev[field]];
      next[index] = value;
      return { ...prev, [field]: next };
    });
  }

  function addListItem(field: "pain_points" | "buying_triggers") {
    setForm((prev) => ({
      ...prev,
      [field]: [...prev[field], ""],
    }));
  }

  function removeListItem(field: "pain_points" | "buying_triggers", index: number) {
    setForm((prev) => {
      const minItems = field === "pain_points" ? 2 : 1;
      if (prev[field].length <= minItems) return prev;
      return {
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index),
      };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const cleanedPainPoints = form.pain_points.map((p) => p.trim()).filter(Boolean);
    const cleanedTriggers = form.buying_triggers.map((t) => t.trim()).filter(Boolean);

    if (!form.name.trim() || !form.occupation.trim() || !form.region.trim()) {
      setSaveError("Vui lòng điền đầy đủ Tên, Nghề nghiệp và Vùng miền.");
      return;
    }
    if (form.age < 10 || form.age > 100) {
      setSaveError("Tuổi phải nằm trong khoảng 10 đến 100.");
      return;
    }
    if (cleanedPainPoints.length < 2) {
      setSaveError("Cần ít nhất 2 điểm đau (pain_points) cụ thể.");
      return;
    }
    if (!form.system_prompt.trim()) {
      setSaveError("Vui lòng nhập System Prompt cho nhân vật.");
      return;
    }

    setIsSaving(true);
    try {
      const created = await createPersona({
        ...form,
        name: form.name.trim(),
        occupation: form.occupation.trim(),
        region: form.region.trim(),
        income_level: form.income_level.trim(),
        background: form.background.trim(),
        speaking_style: form.speaking_style.trim(),
        system_prompt: form.system_prompt.trim(),
        pain_points: cleanedPainPoints,
        buying_triggers: cleanedTriggers,
        status: "draft",
      });
      setSaveSuccess(`Đã lưu Persona "${created.name}" thành công.`);
      setForm(EMPTY_PERSONA);
      setDescription("");
      await fetchPersonas();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Không thể lưu Persona.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AppShell breadcrumb={t.personas.breadcrumb} currentStep={1}>
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            {t.personas.title}
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-slate-400">{t.personas.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[11fr_9fr]">
          {/* CỘT TRÁI (55%) */}
          <div className="space-y-5">
            {/* Card Tạo nhanh bằng Meta-Agent */}
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white">{t.personas.aiCardTitle}</h2>
                <span className="rounded-md border border-[#E5E7EB] bg-[#F0F7F5] px-2 py-0.5 text-[11px] font-medium text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  gpt-4o-mini
                </span>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                  {t.personas.samplesLabel}
                </span>
                {t.personas.samples.map((sample, idx) => {
                  const active = selectedSampleIdx === idx;
                  return (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setDescription(sample.prompt);
                        setSelectedSampleIdx(idx);
                        setGenerateError(null);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? "bg-[#0F5146] text-white"
                          : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#0F5146] hover:text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setSelectedSampleIdx(null);
                }}
                placeholder="Ví dụ: Nữ nhân viên văn phòng 28 tuổi ở Hà Nội, thích uống trà sữa nhưng sợ béo và ngại đồ quá ngọt..."
                className={INPUT_CLASS}
              />

              {generateError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{generateError}</span>
                </div>
              )}

              <div className="mt-3.5 flex justify-end">
                  <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{isGenerating ? t.personas.aiGenerating : t.personas.aiBtn}</span>
                </button>
              </div>
            </section>

            {/* Card Form chi tiết */}
            <form
              onSubmit={handleSave}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]"
            >
              <h2 className="mb-4 text-sm font-semibold text-[#111827] dark:text-white">{t.personas.detailCardTitle}</h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Họ và tên *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Nguyễn Minh Anh"
                    className={FIELD_CLASS}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Tuổi (10-100) *</label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: Number(e.target.value) || 10 })}
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Giới tính *</label>
                    <select
                      value={form.sex}
                      onChange={(e) => setForm({ ...form, sex: e.target.value as SexType })}
                      className={FIELD_CLASS}
                    >
                      <option value="Nữ">Nữ</option>
                      <option value="Nam">Nam</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Nghề nghiệp *</label>
                  <input
                    type="text"
                    value={form.occupation}
                    onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                    placeholder="Nhân viên văn phòng"
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Mức thu nhập *</label>
                  <input
                    type="text"
                    value={form.income_level}
                    onChange={(e) => setForm({ ...form, income_level: e.target.value })}
                    placeholder="Trung bình khá"
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Khu vực *</label>
                  <select
                    value={form.zone}
                    onChange={(e) => setForm({ ...form, zone: e.target.value as ZoneType })}
                    className={FIELD_CLASS}
                  >
                    <option value="Đô Thị">Đô Thị</option>
                    <option value="Nông Thôn">Nông Thôn</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Vùng miền *</label>
                  <input
                    type="text"
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                    placeholder="Đồng bằng sông Hồng"
                    className={FIELD_CLASS}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Hoàn cảnh & Bối cảnh sống</label>
                  <textarea
                    rows={2}
                    value={form.background}
                    onChange={(e) => setForm({ ...form, background: e.target.value })}
                    placeholder="Mô tả thói quen sinh hoạt, gia đình, công việc..."
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Pain points */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600">
                      Nỗi đau / Rào cản mua hàng (tối thiểu 2) *
                    </label>
                    <button
                      type="button"
                      onClick={() => addListItem("pain_points")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                    >
                      <Plus className="h-3.5 w-3.5" /> Thêm ý
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.pain_points.map((point, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={point}
                          onChange={(e) => updateListField("pain_points", idx, e.target.value)}
                          placeholder={`Rào cản ${idx + 1}...`}
                          className={INPUT_CLASS}
                        />
                        {form.pain_points.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeListItem("pain_points", idx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Buying triggers */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600">Động lực mua hàng</label>
                    <button
                      type="button"
                      onClick={() => addListItem("buying_triggers")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                    >
                      <Plus className="h-3.5 w-3.5" /> Thêm ý
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.buying_triggers.map((trigger, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={trigger}
                          onChange={(e) => updateListField("buying_triggers", idx, e.target.value)}
                          placeholder={`Động lực ${idx + 1}...`}
                          className={INPUT_CLASS}
                        />
                        {form.buying_triggers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeListItem("buying_triggers", idx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Phong cách nói chuyện</label>
                  <input
                    type="text"
                    value={form.speaking_style}
                    onChange={(e) => setForm({ ...form, speaking_style: e.target.value })}
                    placeholder="Thẳng thắn, hay so sánh giá..."
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Collapsible System Prompt */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <button
                    type="button"
                    onClick={() => setIsPromptOpen((v) => !v)}
                    className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700"
                  >
                    <span>System Prompt (vai diễn AI) *</span>
                    {isPromptOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {isPromptOpen && (
                    <textarea
                      rows={4}
                      value={form.system_prompt}
                      onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                      placeholder="Bạn là..."
                      className={`mt-2.5 ${INPUT_CLASS}`}
                    />
                  )}
                </div>
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{saveError}</span>
                </div>
              )}

              {saveSuccess && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F5146] px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>{isSaving ? "Đang lưu..." : "Lưu Persona"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* CỘT PHẢI (45%) */}
          <aside className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#0F5146] dark:text-emerald-400" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
                  {t.personas.libraryTitle} ({personas.length})
                </h2>
              </div>
              <Link
                href="/campaigns/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5146] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-[#0B3D35]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t.personas.nextCampaignBtn}</span>
              </Link>
            </div>

            {isLoadingList && (
              <div className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white p-10 text-sm text-[#6B7280] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820] dark:text-slate-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F5146]" strokeWidth={1.75} /> {t.personas.loading}
              </div>
            )}

            {listError && (
              <div className="rounded-xl border border-red-200/80 bg-red-50/90 p-4 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
                {listError}
              </div>
            )}

            {!isLoadingList && !listError && personas.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280] dark:border-slate-700 dark:bg-[#141820] dark:text-slate-400">
                {t.personas.empty}
              </div>
            )}

            {!isLoadingList && !listError && personas.length > 0 && (
              <div className="space-y-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-[#141820]">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm theo tên, nghề nghiệp, vùng miền..."
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none transition focus:border-[#0F5146] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <div className="flex flex-wrap gap-1.5">
                  {["all", "F&B", "Mỹ phẩm", "Công nghệ", "Mẹ & Bé", "Tiêu dùng"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setIndustryFilter(tag)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        industryFilter === tag
                          ? "bg-[#0F5146] text-white"
                          : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] hover:border-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {tag === "all" ? `Tất cả (${personas.length})` : tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-[720px] space-y-3 overflow-y-auto pr-1">
              {personas
                .filter((p) => {
                  const matchesTag = industryFilter === "all" || (p.industry_tags || []).includes(industryFilter);
                  if (!matchesTag) return false;
                  const q = searchQuery.trim().toLowerCase();
                  if (!q) return true;
                  const hay = `${p.name} ${p.occupation} ${p.region} ${p.zone} ${(p.industry_tags || []).join(" ")}`.toLowerCase();
                  return hay.includes(q);
                })
                .map((p) => {
                const isSystemSample = p.status === "published" || Boolean(p.source_uuid);
                return (
                  <article
                    key={String(p.id)}
                    className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-[#D1D5DB] dark:border-slate-800 dark:bg-[#141820] dark:hover:border-slate-600"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#111827] dark:text-white">{p.name}</h3>
                        <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">
                          {p.age} {t.personas.ageUnit} • {p.sex} •{" "}
                          <span className="font-medium text-[#374151] dark:text-slate-200">{p.occupation}</span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isSystemSample
                            ? "border border-[#E5E7EB] bg-[#F0F7F5] text-[#0F5146] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300"
                            : "border border-[#E5E7EB] bg-[#FAF9F6] text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {isSystemSample ? t.personas.systemBadge : t.personas.customBadge}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                      <span className="truncate">
                        {p.zone} • {p.region}
                      </span>
                      {(p.industry_tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#E5E7EB] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-medium text-[#374151] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {p.pain_points && p.pain_points.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-2.5 dark:border-slate-800">
                        {p.pain_points.slice(0, 2).map((pt, idx) => (
                          <span
                            key={idx}
                            className="inline-block rounded-md border border-[#E5E7EB] bg-[#FAF9F6] px-2 py-0.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {pt}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
