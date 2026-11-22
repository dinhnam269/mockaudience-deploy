"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  ApiError,
  createCampaign,
  estimateSession,
  listPersonas,
  type PersonaRead,
} from "@/lib/api";

interface PreviewImage {
  file: File;
  previewUrl: string;
}

const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png"];
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"];

const BASE_INPUT_CLASS =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2";
const NORMAL_INPUT_CLASS = `${BASE_INPUT_CLASS} border-slate-200 focus:border-slate-900 focus:ring-slate-900/10`;
const ERROR_INPUT_CLASS = `${BASE_INPUT_CLASS} border-red-500 ring-2 ring-red-500/15 focus:border-red-600 focus:ring-red-500/20`;

export default function NewCampaignPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);

  const [rounds, setRounds] = useState<number>(3);
  const [personas, setPersonas] = useState<PersonaRead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Array<number | string>>([]);
  const [isLoadingPersonas, setIsLoadingPersonas] = useState(true);
  const [personaLoadError, setPersonaLoadError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"description" | "message" | null>(null);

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
      if (prev.length >= 5) {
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
      setSubmitError("Vui lòng nhập đầy đủ Tên sản phẩm, Mức giá và Thông điệp quảng cáo.");
      return;
    }
    if (images.length < 1 || images.length > 3) {
      setSubmitError("Vui lòng upload từ 1 đến 3 ảnh sản phẩm (.jpg hoặc .png).");
      return;
    }
    if (selectedIds.length < 3 || selectedIds.length > 5) {
      setSubmitError("Vui lòng chọn từ 3 đến 5 Persona tham gia thảo luận.");
      return;
    }

    const formData = new FormData();
    formData.append("product_name", productName.trim());
    formData.append("price", price.trim());
    formData.append("message", message.trim());
    if (description.trim()) {
      formData.append("description", description.trim());
    }
    selectedIds.forEach((id) => {
      formData.append("persona_ids", String(id));
    });
    images.forEach((item) => {
      formData.append("files", item.file);
    });

    setIsSubmitting(true);
    try {
      const campaign = await createCampaign(formData);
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
    } catch (err) {
      if (err instanceof ApiError && err.field && (err.field === "description" || err.field === "message")) {
        setErrorField(err.field);
      }
      setSubmitError(err instanceof Error ? err.message : "Không thể tạo chiến dịch hoặc ước tính chi phí.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedCount = selectedIds.length;
  const isPersonaCountValid = selectedCount >= 3 && selectedCount <= 5;

  return (
    <AppShell breadcrumb="Tạo chiến dịch" currentStep={2}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Thiết lập Chiến dịch & Nhóm thảo luận</h1>
          <p className="text-sm text-slate-500">
            Nhập thông tin sản phẩm, tải 1–3 ảnh mẫu và chọn 3–5 Persona để ước tính chi phí trước khi chạy phiên.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[3fr_2fr]">
          {/* CỘT TRÁI (60%): Thông tin sản phẩm */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Thông tin sản phẩm</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tên sản phẩm *</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Bình giữ nhiệt thông minh SmartFlask"
                  className={NORMAL_INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Mức giá *</label>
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
              <label className="mb-1 block text-xs font-medium text-slate-600">Mô tả sản phẩm</label>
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
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  Nội dung mô tả không hợp lệ (phát hiện Prompt Injection). Vui lòng chỉnh sửa lại.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Thông điệp quảng cáo (Message) *</label>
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
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  Thông điệp quảng cáo không hợp lệ (phát hiện Prompt Injection). Vui lòng chỉnh sửa lại.
                </p>
              )}
            </div>

            {/* Khung Upload 1-3 ảnh */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">
                  Hình ảnh sản phẩm (1–3 ảnh .jpg/.png, tối đa 5MB/ảnh) *
                </label>
                <span className="text-xs text-slate-400">{images.length}/3 ảnh</span>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileSelect(e.dataTransfer.files);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-slate-400 hover:bg-slate-100/60"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs">
                  {images.length > 0 ? <ImagePlus className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
                </div>
                <p className="mt-2 text-xs font-medium text-slate-700">
                  Nhấn để chọn ảnh hoặc kéo thả vào đây
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">Hỗ trợ JPG, JPEG, PNG • Tối đa 5MB mỗi file</p>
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
                  className="mt-2.5 flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700"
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
                      className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Xóa ảnh ${item.file.name}`}
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-xs transition hover:bg-slate-900"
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
          </section>

          {/* CỘT PHẢI (40%): Cấu hình nhóm thảo luận */}
          <aside className="space-y-5">
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Cấu hình nhóm thảo luận</h2>
                <p className="mt-0.5 text-xs text-slate-500">Chọn số vòng thảo luận và thành viên tham gia.</p>
              </div>

              {/* Segmented buttons for rounds */}
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600">Số vòng thảo luận (rounds)</label>
                <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = rounds === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRounds(value)}
                        className={`rounded-lg py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-slate-900 text-white shadow-xs"
                            : "text-slate-600 hover:bg-white hover:text-slate-900"
                        }`}
                      >
                        {value} vòng
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Persona selection list */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <Users className="h-3.5 w-3.5" />
                    <span>Chọn Persona</span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      isPersonaCountValid
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    Đã chọn: {selectedCount} / 5 (Cần 3–5 người)
                  </span>
                </div>

                {isLoadingPersonas && (
                  <div className="flex items-center justify-center rounded-lg border border-slate-200 p-6 text-xs text-slate-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải thư viện Persona...
                  </div>
                )}

                {personaLoadError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {personaLoadError}
                  </div>
                )}

                {!isLoadingPersonas && !personaLoadError && (
                  <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                    {personas.map((p) => {
                      const checked = selectedIds.includes(p.id);
                      const disabled = !checked && selectedCount >= 5;
                      const isSystem = p.status === "published" || Boolean(p.source_uuid);

                      return (
                        <label
                          key={String(p.id)}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            checked
                              ? "border-slate-900 bg-slate-50/90"
                              : disabled
                                ? "cursor-not-allowed border-slate-200/60 bg-slate-50/40 opacity-55"
                                : "border-slate-200 bg-white hover:border-slate-300"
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
                              checked ? "border-slate-900 bg-slate-900" : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold text-slate-900">{p.name}</span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  isSystem
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-purple-50 text-purple-700"
                                }`}
                              >
                                {isSystem ? "Mẫu hệ thống" : "Tự tạo"}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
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
                )}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang tạo & ước tính...</span>
                  </>
                ) : (
                  <>
                    <span>Ước tính chi phí & Tiếp tục</span>
                    <ArrowRight className="h-4 w-4" />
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
