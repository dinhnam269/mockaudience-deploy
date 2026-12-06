# MockAudience — AI Focus Group Platform (Team P-167 · AIP-06)

**MockAudience** là nền tảng mô phỏng thảo luận nhóm tập trung (**Multi-Agent Focus Group**) dành cho Marketer, cho phép kiểm thử nhanh ý tưởng sản phẩm, thông điệp quảng cáo, hình ảnh bao bì và mức giá trước khi chạy chiến dịch thực tế.

Thay vì mất nhiều ngày tuyển đáp viên, hệ thống sử dụng bộ **Khách hàng ảo Việt Nam** (dựa trên dataset `nvidia/Nemotron-Personas-Vietnam`) tham gia thảo luận đa vòng, tự phản biện theo bối cảnh sống & túi tiền riêng (chống sycophancy), và tổng hợp báo cáo có **trích dẫn minh chứng thật (anti-hallucination)**.

---

## MVP Demo (Video End-to-End)

[![MockAudience MVP Demo](https://img.youtube.com/vi/lD2J2Oogy1I/maxresdefault.jpg)](https://youtu.be/lD2J2Oogy1I)

> Xem video demo trực tiếp trên YouTube: <https://youtu.be/lD2J2Oogy1I>

---

## Deployed Production URLs

- **Backend API (Render):** <https://mockaudience-deploy.onrender.com>
  - Swagger UI: <https://mockaudience-deploy.onrender.com/docs>
  - Health check: <https://mockaudience-deploy.onrender.com/health>
- **Frontend Web (Vercel):** `<https://<your-vercel-app>.vercel.app>` *(cập nhật link Vercel Frontend chính thức sau khi hoàn tất deploy)*

---

## Tài liệu & Báo cáo Gate 3

- [Evaluation Metrics](docs/EVALUATION_METRICS.md)
- [Guardrails & Safety](docs/GUARDRAILS_SAFETY.md)
- [Reliability](docs/RELIABILITY.md)
- [Cost & Performance Report](docs/COST_PERFORMANCE_REPORT.md)
- [Pilot Report (Real-User Validation)](docs/PILOT_REPORT.md)

---

## 1. Kiến trúc giải pháp & Tech Stack

### Luồng xử lý Multi-Agent
1. **Meta-Agent (`src/agents/meta_agent.py`)**: Sinh nhanh hồ sơ `PersonaCreate` chuẩn Việt Nam từ mô tả ngắn của Marketer (few-shot từ `data/nemotron_samples.json`).
2. **Guardrails 2 lớp (`src/agents/focus_group_guardrails.py`)**:
   - **Input Safety**: Lớp 1 rule-based + Lớp 2 `gpt-4o-mini` chặn Prompt Injection trên `description` và `message`.
   - **Output Guardrails**: Kiểm tra độ dài, chặn giọng điệu trợ lý AI, chống lặp ý (Jaccard similarity `> 0.65`), tự động retry tối đa 3 lần khi lệch vai.
3. **Focus Group Graph (`src/agents/focus_group_graph.py`)**: LangGraph điều phối 3–5 Persona thảo luận 1–5 vòng (hỗ trợ OpenAI Vision đọc ảnh sản phẩm), `moderator_node` dẫn dắt theo vòng không tốn token LLM, kiểm soát ngân sách theo `max_tokens`.
4. **Insight Extractor & Citation Validator (`src/agents/insight_extractor.py`)**: Tóm tắt `overall_sentiment`, `pros`, `cons` kèm `citations` trỏ đúng `id` tin nhắn thật; Python thuần tính `purchase_intent_rate` và `decision_breakdown` (`buy` / `consider` / `not_buy`).

### Tech Stack thực tế
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 (`frontend/`)
- **Backend API**: FastAPI, Pydantic v2, Uvicorn (`src/main.py`, `src/api/`)
- **AI Orchestration**: LangGraph, LangChain OpenAI (`gpt-4o-mini` + Vision), LangSmith Tracing
- **Database**: PostgreSQL (SQLAlchemy + Alembic `migrations/`), hỗ trợ SQLite khi dev
- **Quality & Eval**: Ruff, Pytest, `scripts/run_eval_evidences.py`

---

## 2. Architecture Diagram

```mermaid
flowchart LR
    UI["Marketer (Next.js Frontend)"] <-->|REST JSON / Multipart| API["FastAPI Backend + Budget Gate"]
    API <--> DB[("Database (PostgreSQL / SQLite)")]
    API --> IN["input_safety (Rule-based + LLM)"]

    IN -->|Safe| META["Meta-Agent (Sinh Persona)"]
    IN -->|Safe| MOD["Moderator Node (Hardcode theo vòng)"]

    subgraph LG["LangGraph Pipeline"]
        MOD --> PA["Persona Agents (Vision + Roleplay)"]
        PA <-->|Retry tối đa 3 lần| GR["Guardrails 2 lớp (Rule-based + Judge)"]
        PA -->|Hoàn tất / Chạm max_tokens| IE["Insight Extractor + Citation Validator"]
    end

    META <--> OAI["OpenAI API (gpt-4o-mini)"]
    PA <--> OAI
    IE <--> OAI
    NEMO[("nvidia/Nemotron-Personas-Vietnam")] --> META
    NEMO --> DB
    IE --> API
```

---

## 3. Cấu trúc thư mục chính

```text
├── frontend/                  # Next.js 15 App Router (UI /personas, /campaigns/new, /sessions/[id])
│   ├── app/                   # Các trang App Router
│   ├── components/            # AppShell (Sidebar, Top Header, 4-step Stepper)
│   └── lib/                   # api.ts (Real API + Mock switch) & mockData.ts
├── src/
│   ├── main.py                # FastAPI entrypoint (/api/v1, /health)
│   ├── config.py              # Pydantic Settings đọc từ .env
│   ├── models/schemas.py      # Pydantic v2 schemas (Persona, Campaign, Session, Message, Report)
│   ├── api/                   # routes.py, session_budget.py, session_control.py
│   ├── agents/                # meta_agent.py, focus_group_graph.py, focus_group_guardrails.py, insight_extractor.py
│   └── services/              # database.py, persona_store.py, campaign_store.py, session_store.py, session_runner.py
├── migrations/                # Alembic migrations cho PostgreSQL
├── scripts/                   # seed.py, run_eval_evidences.py & các CLI test
├── data/                      # seed_personas.json, nemotron_samples.json
└── docs/                      # brief.md, prd.md, ui-flow.md, EVAL_EVIDENCES.md
```

---

## 4. Hướng dẫn cài đặt & chạy (Setup Instructions)

### A. Backend (FastAPI + LangGraph)

1. **Tạo virtual environment & cài dependencies:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. **Cấu hình biến môi trường:**
   ```bash
   cp .env.example .env
   # Mở .env và điền OPENAI_API_KEY, DATABASE_URL thực tế của bạn
   ```
3. **Chạy migration & seed dữ liệu mẫu (Users + Personas):**
   ```bash
   alembic upgrade head
   PYTHONPATH=. python scripts/seed.py
   ```
4. **Khởi động Backend server:**
   ```bash
   uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
   ```
   Kiểm tra healthcheck tại `http://localhost:8000/health` hoặc Swagger UI tại `http://localhost:8000/docs`.

### B. Frontend (Next.js)

1. **Di chuyển vào thư mục `frontend/` & cài packages:**
   ```bash
   cd frontend
   npm install
   ```
2. **Tạo file `frontend/.env.local` kết nối Backend thật:**
   ```env
   NEXT_PUBLIC_USE_MOCK=false
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
   *(Đặt `NEXT_PUBLIC_USE_MOCK=true` nếu muốn xem trước giao diện bằng dữ liệu giả lập trên trình duyệt mà không cần bật Backend.)*
3. **Chạy Frontend development server:**
   ```bash
   npm run dev
   ```
   Truy cập `http://localhost:3000` (tự động điều hướng về `/personas`).

---

## 5. Bảng biến môi trường (Environment Variables)

| Biến | Vị trí | Giá trị mẫu | Mô tả |
| :--- | :--- | :--- | :--- |
| `OPENAI_API_KEY` | `.env` | `sk-...` | API key OpenAI dùng cho Meta-Agent, Persona Vision, Guardrails và Insight Extractor |
| `MODEL_CLASSIFY` | `.env` | `gpt-4o-mini` | Model chính dùng cho toàn bộ pipeline MockAudience để tối ưu chi phí |
| `DATABASE_URL` | `.env` | `postgresql://user:pass@localhost:5432/mockaudience` | Chuỗi kết nối PostgreSQL (hoặc `sqlite:///./data/app.db` khi dev local) |
| `LANGCHAIN_TRACING_V2` | `.env` | `true` | Bật/tắt tracing luồng LangGraph lên LangSmith |
| `NEXT_PUBLIC_API_URL` | `frontend/.env.local` | `http://localhost:8000` | URL gốc của FastAPI Backend |
| `NEXT_PUBLIC_USE_MOCK` | `frontend/.env.local` | `false` | Công tắc bật (`true`) / tắt (`false`) chế độ Mock Data trên Frontend |

---

## 6. Sample Queries & Testing

### A. Chạy các script CLI kiểm tra từng module AI

```bash
# 1. Test Meta-Agent sinh Persona từ mô tả ngắn
PYTHONPATH=. python src/agents/meta_agent.py

# 2. Test Guardrails 2 lớp (chặn Prompt Injection & retry khi AI thoát vai)
PYTHONPATH=. python scripts/test_guardrails_cli.py

# 3. Test Focus Group Graph (3 Personas x 3 vòng, có OpenAI Vision)
PYTHONPATH=. python scripts/test_focus_group_cli.py

# 4. Test Insight Extractor & Citation Validator (9 messages mẫu)
PYTHONPATH=. python scripts/test_insight_cli.py

# 5. Chạy bộ Eval tổng hợp 5 test case thực tế
PYTHONPATH=. python scripts/run_eval_evidences.py
```

Kết quả chạy thực tế (không mock) của 5 test case được ghi nhận đầy đủ tại: **[docs/EVAL_EVIDENCES.md](docs/EVAL_EVIDENCES.md)** (`5/5 PASS`).

### B. Ví dụ `curl` gọi API Backend

**1. Sinh Persona nháp bằng AI (`POST /api/v1/personas/generate`):**
```bash
curl -X POST http://localhost:8000/api/v1/personas/generate \
  -H "Content-Type: application/json" \
  -d '{"description": "Nam sinh viên IT 21 tuổi ở TP.HCM, hay săn sale, ngại đồ đắt"}'
```

**2. Ước tính ngân sách phiên thảo luận (`POST /api/v1/sessions/estimate`):**
```bash
curl -X POST http://localhost:8000/api/v1/sessions/estimate \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 1" \
  -H "X-User-Role: marketer" \
  -d '{"campaign_id": 1, "rounds": 3}'
```

**3. Bắt đầu chạy phiên thảo luận (`POST /api/v1/sessions/{id}/start`):**
```bash
curl -X POST http://localhost:8000/api/v1/sessions/1/start \
  -H "X-User-Id: 1" \
  -H "X-User-Role: marketer"
```
*(Lưu ý: cần gọi `POST /api/v1/sessions/1/confirm-budget` trước khi gọi `/start`.)*
