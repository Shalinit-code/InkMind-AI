# InkMind AI — Smart Handwriting Recognition System

**Tagline:** Every Stroke Has a Story. Let AI Read It.

InkMind AI is an open-access handwriting recognition platform featuring real OCR, image enhancement, bounding-box character search, editable transcripts, current-session recognition history, and multi-format export (TXT, PDF, JSON, PNG). No account is required.

## Project Structure

- `src/` — React 19 + TypeScript + Tailwind CSS multi-page frontend:
   - `src/pages/` — Independent routed pages: Home (`/`), Studio (`/studio`), Character Search (`/search`), Dashboard (`/dashboard`), History (`/history`), How to Use (`/how-to-use`), About (`/about`), and Settings (`/settings`).
  - `src/components/` — Top navigation bar, responsive dark-navy sidebar, interactive OCR bounding-box viewer, and toast notifications.
  - `src/utils/imageEnhance.ts` — Real-time Canvas DSP image enhancement (Laplacian blur detection, grayscale, median denoising, contrast stretching, sharpening, adaptive thresholding, auto skew correction).
  - `src/utils/ocrAnalysis.ts` — Pure OCR statistics, validation, and bounding-box search logic (`src/utils/ocrAnalysis.test.ts` unit tests).
  - `src/utils/exporters.ts` — TXT, PDF, JSON, and enhanced PNG export helpers.
  - `src/assets/images/` — Local sample handwritten notes and editorial imagery.
   - `src/db/` — Drizzle ORM PostgreSQL schema and recognition queries.
  - `src/services/ocrProvider.ts` — Modular server-side OCR provider (`@google/genai`).
- `server.ts` — Full-stack Express + Vite server exposing `/api/health`, `/api/recognition/*`, and `/api/export/source-zip`.
- `backend/` — Separately deployable **Python FastAPI + OpenCV + EasyOCR / TrOCR** backend:
  - `backend/app/main.py` — FastAPI app with CORS and `/api/health`.
  - `backend/app/services/enhancer.py` — OpenCV image enhancement pipeline (`cv2.Laplacian`, `cv2.fastNlMeansDenoising`, `cv2.createCLAHE`, `cv2.filter2D`, `cv2.adaptiveThreshold`, `cv2.minAreaRect` skew correction).
  - `backend/app/services/ocr_base.py`, `ocr_easyocr.py`, `ocr_trocr.py` — Pluggable handwriting OCR providers.
  - `backend/app/services/search.py` — Bounding-box character/word/number/symbol search.
  - `backend/app/db/schema.sql` — PostgreSQL / Supabase schema.
  - `backend/requirements.txt` & `backend/.env.example`.

## Running the Project Locally in VS Code

1. **Extract the ZIP** and open the folder in VS Code (`File > Open Folder...`).
2. **Create the environment file**:
   - Copy `.env.example` to `.env` and fill in your own values (never commit `.env`):
     - `GEMINI_API_KEY` — required for built-in server OCR.
     - `VITE_FASTAPI_API_URL` — optional URL if you run the separate Python FastAPI backend.
3. **Install dependencies** in the VS Code terminal:
   ```bash
   npm install
   ```
4. **Verify types and run unit tests**:
   ```bash
   npm run lint
   npm run test
   ```
5. **Start the full-stack app** (runs on `http://localhost:3000`):
   ```bash
   npm run dev
   ```
6. **Build for production**:
   ```bash
   npm run build
   npm run start
   ```

## Running the Optional Python FastAPI + OpenCV Backend in VS Code

Open a second VS Code terminal:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # macOS/Linux
# .venv\Scripts\activate         # Windows PowerShell
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

In the InkMind AI web app, open **Settings**, choose **External FastAPI Backend**, enter `http://localhost:8000`, and click **Test Connection**.

To switch OCR engines in `backend/.env`:
- `OCR_PROVIDER=easyocr` (default): Open-source EasyOCR with word-level bounding boxes and confidence scores.
- `OCR_PROVIDER=trocr`: Hugging Face `microsoft/trocr-base-handwritten` with line segmentation.

## Security Note

Never commit real `.env` files, API keys, or database passwords. This ZIP archive intentionally excludes `.env`, live secrets, `node_modules/`, `__pycache__/`, and `.venv/`.

Recognition history is kept in memory for the current visit and clears when you refresh or leave. Preferences remain local to the browser.
