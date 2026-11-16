<div align="center">

# 🖨️ SmartPrint — Smart Automated Print Station

### **Scan. Upload. Pay. Print.**

A self-service printing system for the college stationery at
**Galgotia College of Technology and Engineering**.
Students scan a QR code, upload a PDF, choose print options, pay, and the document
prints automatically in strict first-come-first-served order — no WhatsApp, no email, no waiting at the counter.

**Live app:** https://smart-stationery-print.lovable.app

*made by **ARYAN SINGH CHAUHAN***

</div>

---

## 📑 Table of contents

1. [What SmartPrint does](#-what-smartprint-does)
2. [Features](#-features)
3. [How it works (architecture)](#-how-it-works-architecture)
4. [Tech stack](#-tech-stack)
5. [Project structure](#-project-structure)
6. [Student guide — how to print](#-student-guide--how-to-print)
7. [Admin guide — login & dashboard](#-admin-guide--login--dashboard)
8. [Connecting a real printer from a laptop / counter PC](#-connecting-a-real-printer-from-a-laptop--counter-pc)
9. [Pricing rules](#-pricing-rules)
10. [Order & queue lifecycle](#-order--queue-lifecycle)
11. [Print agent API reference](#-print-agent-api-reference)
12. [Database overview](#-database-overview)
13. [Security & privacy](#-security--privacy)
14. [Running the web app locally (developers)](#-running-the-web-app-locally-developers)
15. [Troubleshooting](#-troubleshooting)
16. [Roadmap / known limitations](#-roadmap--known-limitations)
17. [Credits](#-credits)

---

## 🎯 What SmartPrint does

**Old way**

```text
Student → WhatsApp/Email → Staff finds file → Changes settings → Prints → Student collects
```

**SmartPrint way**

```text
Student → Scan QR → Upload PDF → Choose options → Pay → FIFO queue → Auto-print → Collect
```

The stationery staff only refill paper and hand over prints. Everything else is automatic.

---

## ✨ Features

### For students (mobile-first, no sign-up needed)
- 📱 Open by scanning the counter QR code — works on any phone browser
- 📄 PDF upload with instant checks: PDF only, size limit, page limit, empty/corrupted file detection
- 🔢 Automatic page count
- ⚙️ Print options: Portrait/Landscape, Black & White/Colour, Single/Double-sided, Copies, Page range (e.g. `1-5, 8, 10-12`)
- 💰 Live price that updates as options change (calculated on the server, never trusted from the phone)
- 💳 Payment step (test payment in development, Razorpay-ready structure for production)
- 🎫 Order number, queue position and estimated wait time after payment
- 🔄 Live tracking page (`/t/<token>`) — Queued → Printing → Completed

### For admin / stationery staff
- 🔐 Secure email + password login with roles (admin / operator)
- 📊 Overview: today's orders, revenue, pending / completed / failed jobs, printer status
- 📋 Live FIFO queue with **Pause / Resume**, **Retry** failed jobs, **Cancel** jobs
- 🧾 Order history with full details for each order
- 💲 Editable pricing (B&W / Colour × Single / Double)
- 🖨️ Printer page: online/offline, last seen, last error, **Mock ↔ Real** mode switch
- 🔳 Downloadable counter QR code
- ⚙️ Settings: store name, currency, max file size, max pages, max copies, average print time, file retention hours, payment mode
- 📜 Activity logs (every payment, print, retry, cancel, file deletion)

### Automation & reliability
- 🧮 Strict FIFO — the database hands out the oldest paid job with a row lock, so two printers/agents can never grab the same job
- 🔁 Automatic retries on print failure, then marked FAILED for staff to retry
- 📴 Printer offline? Jobs wait safely in the queue and resume when the agent reconnects
- 🧹 Uploaded PDFs are deleted automatically after the retention window (privacy + storage cost)
- 🧪 Mock printer mode to test the whole flow without paper

### Design
- 🌌 Animated, realistic 3D printer on the home page (auto-disabled for users who prefer reduced motion)
- 🏫 Galgotia logo at the top-right of every page, with the college name beneath it

---

## 🏗️ How it works (architecture)

A normal website **cannot** send a print command to a USB printer from a student's phone.
So SmartPrint is split into two parts: the **web app in the cloud** and a small **print agent** on the PC that is physically connected to the printer.

```text
 ┌──────────────────┐        ┌─────────────────────────────┐
 │ Student's phone  │  HTTPS │  SmartPrint web app (cloud) │
 │ scan QR, upload, ├───────►│  • validation & pricing     │
 │ pay, track       │        │  • orders, payments         │
 └──────────────────┘        │  • FIFO print queue         │
                             │  • private PDF storage      │
 ┌──────────────────┐        │  • admin dashboard          │
 │ Admin (any       ├───────►│                             │
 │ browser)         │        └──────────────┬──────────────┘
 └──────────────────┘                       │  every 4 s:
                                            │  heartbeat → claim job →
                                            │  download PDF → report status
                             ┌──────────────▼──────────────┐
                             │ Counter PC / laptop         │
                             │ print-agent (Node.js)       │
                             │ + SumatraPDF (Windows)      │
                             │   or CUPS (Linux/macOS)     │
                             └──────────────┬──────────────┘
                                             │ USB / Wi-Fi / LAN
                                     ┌──────▼──────┐
                                     │   Printer   │
                                     └─────────────┘
```

The agent only makes **outgoing** HTTPS requests, so it works behind any college Wi-Fi/router — no port forwarding, no static IP.

---

## 🧰 Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, TanStack Start / Router, Tailwind CSS v4, shadcn/ui |
| 3D | three.js, @react-three/fiber, @react-three/drei |
| Data fetching | TanStack Query |
| Backend | TanStack Start server functions + server routes (runs on edge workers) |
| Database / Auth / Storage | Lovable Cloud (managed PostgreSQL, Auth, private file Storage) |
| PDF processing | pdf-lib (page counting, corruption checks) |
| Validation | zod |
| Print agent | Node.js 20+, SumatraPDF (Windows) / `lp` CUPS (Linux & macOS) |
| Build tool | Vite 7 |

---

## 📁 Project structure

```text
.
├── src/
│   ├── routes/
│   │   ├── index.tsx                  # Home page (3D hero, pricing, Start Printing)
│   │   ├── print.tsx                  # Student flow: upload → options → price → pay
│   │   ├── t.$token.tsx               # Student order tracking page
│   │   ├── auth.tsx                   # Admin sign in / sign up
│   │   ├── __root.tsx                 # App shell, branding (logo + credits)
│   │   ├── _authenticated/            # Login-protected admin area
│   │   │   ├── admin.tsx              # Admin layout + sidebar
│   │   │   ├── admin.index.tsx        # Overview
│   │   │   ├── admin.queue.tsx        # Live FIFO queue
│   │   │   ├── admin.orders.*.tsx     # Orders list & detail
│   │   │   ├── admin.pricing.tsx      # Pricing editor
│   │   │   ├── admin.printer.tsx      # Printer status & Mock/Real switch
│   │   │   ├── admin.qr.tsx           # Counter QR code
│   │   │   ├── admin.settings.tsx     # Station settings
│   │   │   └── admin.logs.tsx         # Activity logs
│   │   └── api/public/agent/          # Print-agent HTTP endpoints
│   │       ├── heartbeat.ts
│   │       ├── claim.ts
│   │       └── status.ts
│   ├── lib/
│   │   ├── printing.ts                # Shared pricing + page-range rules
│   │   ├── print.functions.ts         # Student server functions
│   │   ├── admin.functions.ts         # Admin server functions
│   │   ├── agent.server.ts            # Agent token check
│   │   └── settings.server.ts         # Settings loader + activity logging
│   └── components/three/              # 3D printer scene
├── print-agent/                       # Runs on the PC connected to the printer
│   ├── index.js                       # Main loop
│   ├── adapters.js                    # Mock / Windows SumatraPDF / CUPS printing
│   ├── config.js                      # Environment variables
│   ├── logger.js                      # Writes print-agent.log
│   └── .env.example
└── supabase/migrations/               # Database schema, FIFO & payment functions
```

---

## 👩‍🎓 Student guide — how to print

1. **Scan** the SmartPrint QR code at the stationery counter (or open the website).
2. Tap **Start Printing**.
3. **Upload your PDF.** You'll see the file name and page count. Use *Remove* to pick another file.
4. **Choose options**
   - Orientation: Portrait / Landscape
   - Colour: Black & White / Colour
   - Sides: Single / Double-sided
   - Copies: 1 up to the shop's limit
   - Pages: All, or a custom range like `1-5, 8, 10-12`
5. Check the **live price** and order summary.
6. Tap **Proceed to Payment** and pay.
7. You get an **order number**, **queue position** and **estimated wait**. Keep the tracking page open (or bookmark it).
8. When it says **"Printing completed. Please collect your document."**, collect your pages at the counter.

> If something goes wrong (e.g. paper jam), the order shows **Failed** and staff can re-print it — you don't pay again.

---

## 🛠️ Admin guide — login & dashboard

### 1. Create the admin account
1. Open **`/auth`** (or click **Admin login** on the home page).
2. Choose **Sign up**, enter email + password.
3. Open the **confirmation email** and click the link. *(Login is blocked with "Email not confirmed" until you do this.)*
4. Sign in at `/auth`.

### 2. First-time setup (only once per station)
- If no admin exists yet, the first signed-in user sees **"Set up this print station"** → click **Claim admin role**.
- After an admin exists, new accounts see **"No access"** until an admin role is granted to them in the database (`user_roles` table, role `admin` or `operator`).

### 3. Daily use

| Page | What you do there |
| --- | --- |
| **Overview** | Today's orders, revenue, pending / completed / failed counts, printer status |
| **Queue** | Watch jobs print in FIFO order. **Pause** (e.g. refilling paper) / **Resume**. **Retry** failed jobs. **Cancel** a job |
| **Orders** | Search past orders and open full details + payment + logs |
| **Pricing** | Change per-page price for B&W/Colour × Single/Double |
| **Printer** | See Online/Offline, last seen, last error. Switch **Mock printer (testing)** ↔ **Real printer** |
| **QR code** | Download and print the QR poster for the counter |
| **Settings** | Store name, currency, max PDF size, max pages, max copies, average job time, delete-files-after hours, payment mode |
| **Logs** | Audit trail of everything that happened |

> FIFO order cannot be rearranged by staff — that keeps the queue fair.

---

## 🔌 Connecting a real printer from a laptop / counter PC

Any Windows laptop/PC (or a Linux/macOS machine) that can print to the printer can act as the **print station**.
It just needs internet and the `print-agent` folder from this repository.

### What you need
- A laptop/PC that stays **on** during shop hours
- The printer installed on that laptop (test page prints fine from Windows)
- Internet connection
- **Node.js 20 or newer** → https://nodejs.org (LTS)
- **SumatraPDF** (Windows only, free) → https://www.sumatrapdfreader.org
- The **`PRINT_AGENT_TOKEN`** value (get it from the project owner — it is stored as a secret in the app's backend; never commit it to GitHub)

### Step 1 — Install the printer on the laptop
1. Connect the printer (USB, Wi-Fi or LAN).
2. Windows → **Settings → Bluetooth & devices → Printers & scanners** → make sure it is listed.
3. Print a **test page**.
4. Note the **exact printer name** shown there (e.g. `HP LaserJet M1136 MFP`), or set it as the **default printer**.

### Step 2 — Install Node.js and SumatraPDF
1. Install Node.js LTS (tick "Add to PATH").
2. Open **Command Prompt** and check:
   ```bat
   node -v
   ```
   It should print `v20.x` or higher.
3. Install SumatraPDF using the default location: `C:\Program Files\SumatraPDF\SumatraPDF.exe`.

### Step 3 — Get the print agent
**Option A (Git):**
```bat
git clone <your-github-repo-url> C:\smartprint
cd C:\smartprint\print-agent
```
**Option B (ZIP):** On GitHub click **Code → Download ZIP**, extract it, and copy only the `print-agent` folder to `C:\smartprint\print-agent`.

> The agent has **no npm dependencies** — no `npm install` needed.

### Step 4 — Create the `.env` file
Inside `C:\smartprint\print-agent`, copy `.env.example` to `.env` and fill it in:

```env
SMARTPRINT_URL=https://smart-stationery-print.lovable.app
PRINT_AGENT_TOKEN=paste-the-secret-token-here
POLL_INTERVAL_MS=4000
PRINTER_NAME=
SUMATRA_PATH=C:/Program Files/SumatraPDF/SumatraPDF.exe
MOCK_PRINT_SECONDS=6
MAX_ATTEMPTS=2
```

| Variable | Meaning |
| --- | --- |
| `SMARTPRINT_URL` | Website address, **no trailing slash**. Use the live URL above |
| `PRINT_AGENT_TOKEN` | Secret shared with the backend. Must match exactly |
| `POLL_INTERVAL_MS` | How often the agent checks for jobs (ms) |
| `PRINTER_NAME` | Exact Windows printer name. **Leave empty** to use the default printer |
| `SUMATRA_PATH` | Path to SumatraPDF.exe (use forward slashes) |
| `MOCK_PRINT_SECONDS` | Fake print time in Mock mode |
| `MAX_ATTEMPTS` | Print attempts per job before it is marked FAILED |
| `AGENT_LOG_FILE` | *(optional)* Log file path, default `print-agent.log` |

### Step 5 — Start the agent
```bat
cd C:\smartprint\print-agent
node --env-file=.env index.js
```
You should see:
```text
[2026-…] SmartPrint agent started against https://smart-stationery-print.lovable.app
```
> `--env-file` needs Node 20.6+. On older Node, set the variables in the terminal first
> (PowerShell: `$env:PRINT_AGENT_TOKEN="..."; $env:SMARTPRINT_URL="..."; node index.js`).

### Step 6 — Test in Mock mode first
1. Log in as admin → **Printer** page → it should show **Online** within a few seconds.
2. Keep **Mock printer (testing)** selected.
3. On your phone, place a test order and pay with the test payment.
4. The agent log shows `Claimed SP-…` then `Completed SP-…`; the student page turns **Completed**. No paper is used.

### Step 7 — Switch to real printing
1. Admin → **Printer** → click **Real printer**.
2. Place another test order → the PDF prints on the real printer with the chosen orientation, colour, sides, copies and page range.

### Step 8 — Auto-start when the laptop boots (recommended)
Use **NSSM** (https://nssm.cc) to run the agent as a Windows service:
```bat
nssm install SmartPrintAgent "C:\Program Files\nodejs\node.exe" "--env-file=C:\smartprint\print-agent\.env" "C:\smartprint\print-agent\index.js"
nssm set SmartPrintAgent AppDirectory C:\smartprint\print-agent
nssm start SmartPrintAgent
```
Also set Windows **Power & sleep → Never sleep** while plugged in.

### Linux / macOS
Install the printer in CUPS (`lpstat -p` should list it), then:
```bash
cd print-agent
node --env-file=.env index.js
```
The agent automatically uses the `lp` command instead of SumatraPDF.

### Stopping
Press **Ctrl + C**. The agent tells the server the printer is **Offline** before exiting. Queued jobs wait and continue next time it starts.

---

## 💲 Pricing rules

Prices live in the database and are editable from **Admin → Pricing**. Default prices:

| | Single-sided (per page) | Double-sided (per sheet) |
| --- | --- | --- |
| **Black & White** | ₹2 | ₹3 |
| **Colour** | ₹10 | ₹15 |

**Formula**
```text
pages      = number of pages selected (All or custom range)
units      = pages                (single-sided)
           = ceil(pages / 2)      (double-sided, billed per sheet)
total      = units × copies × price for (colour, sides)
```
Example: 10 pages, B&W, single-sided, 2 copies → 10 × 2 × ₹2 = **₹40**.

The phone shows a preview, but the **server recalculates** the price before creating the order and before payment.

### Default limits (Admin → Settings)
| Setting | Default |
| --- | --- |
| Max PDF size | 20 MB |
| Max pages per document | 200 |
| Max copies | 20 |
| Average time per job (for ETA) | 60 s |
| Delete files after | 6 hours |
| Printer mode | MOCK |
| Payment mode | DEV (test payment) |

---

## 🔄 Order & queue lifecycle

```text
DRAFT → PAYMENT_PENDING → PAID → QUEUED → PROCESSING → PRINTING → COMPLETED
                │                                          │
                └→ PAYMENT_FAILED / PAYMENT_EXPIRED        └→ FAILED → (admin Retry) → QUEUED
                                         any unprinted job → CANCELLED (admin)
```

- **Queue number** is assigned by the database at the moment payment is confirmed — never from the phone's clock.
- **Estimated wait** = jobs ahead × average job time.
- **Duplicate payment protection:** an order can be confirmed paid only once; a repeated payment confirmation is ignored.

---

## 📡 Print agent API reference

All endpoints are `POST`, JSON, and require the header:
```text
Authorization: Bearer <PRINT_AGENT_TOKEN>
```
Wrong or missing token → `401 Unauthorized`.

| Endpoint | Request body | Response |
| --- | --- | --- |
| `/api/public/agent/heartbeat` | `{ "printerName"?: string, "status"?: "ONLINE"\|"OFFLINE"\|"ERROR"\|"PAUSED", "error"?: string }` | `{ printerId, mode: "MOCK"\|"REAL", queuePaused, retentionHours }` |
| `/api/public/agent/claim` | `{ "printerId"?: string }` | `{ job: null }` or `{ job: { queueId, orderId, orderNumber, downloadUrl, settings: { orientation, colorMode, duplex, copies, pageRange } } }` |
| `/api/public/agent/status` | `{ "queueId": string, "status": "PRINTING"\|"COMPLETED"\|"FAILED", "error"?: string }` | `{ ok: true }` |

- `downloadUrl` is a **signed link valid for 5 minutes** — download it with a normal `GET`.
- The printer counts as **Online** while heartbeats keep arriving.
- After a `COMPLETED` report, the server also deletes PDFs older than the retention window.

Quick test from any terminal:
```bash
curl -X POST https://smart-stationery-print.lovable.app/api/public/agent/heartbeat \
  -H "Authorization: Bearer YOUR_TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"ONLINE"}'
```

---

## 🗄️ Database overview

| Table | Purpose |
| --- | --- |
| `user_roles` | Staff roles (`admin`, `operator`) |
| `system_settings` | Key/value station settings |
| `pricing_config` | Price per page/sheet for each colour × sides combination |
| `printers` | Printer name, location, status, mode, last seen, last error |
| `print_orders` | Order number, status, amount, timestamps, retry count, tracking token |
| `print_settings` | Orientation, colour, duplex, copies, page range, page count per order |
| `print_files` | Private storage path, size, deletion time |
| `payments` | Provider, provider payment ID, amount, status, payload |
| `print_queue` | Queue number, status, processing timestamps |
| `activity_logs` | Audit trail |

Key database functions:
- `confirm_payment_and_enqueue` — marks paid once and assigns the next queue number atomically
- `claim_next_job` — gives the oldest queued job to the agent with a row lock (strict FIFO, no double printing)
- `report_job_status` — moves jobs to PRINTING / COMPLETED / FAILED
- `queue_position` — position used for the student's ETA
- `is_staff` / `has_role` — role checks for security policies

PDFs are stored in a **private** storage bucket `print-documents` (no public URLs, no listing).

---

## 🔒 Security & privacy

- Price, payment status, queue position and order status are **always decided on the server**
- PDF type, size, page count and corruption are checked on the server, not just in the browser
- PDFs are private; only short-lived signed links are ever created
- Row-level security on every table; privileged database functions cannot be called by the public
- Admin pages require login **and** a staff role
- Print agent endpoints require a secret token, compared in constant time
- Files are auto-deleted after the retention window
- Secrets (agent token, payment keys) are never in the frontend or in this repository

---

## 💻 Running the web app locally (developers)

```bash
git clone <your-github-repo-url>
cd <repo>
bun install        # or npm install
bun run dev        # http://localhost:8080
```

The app needs these variables in `.env` (they are filled automatically on Lovable):
```env
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
VITE_SUPABASE_PROJECT_ID=...
```
Server-only secrets (set in the backend, never in Git): `PRINT_AGENT_TOKEN`.

Other scripts:
```bash
bun run build      # production build
bun run lint       # ESLint
bun run format     # Prettier
```

To point a print agent at your local server, use `SMARTPRINT_URL=http://localhost:8080` with the same token.

---

## 🧯 Troubleshooting

| Problem | Fix |
| --- | --- |
| **"Email not confirmed"** at admin login | Click the link in the confirmation email (check spam). An existing admin can also confirm the account from the backend |
| Signed in but see **"No access"** | Your account has no staff role. Ask an admin to add you to `user_roles` |
| Agent says `PRINT_AGENT_TOKEN is not set` | `.env` wasn't loaded — run `node --env-file=.env index.js` from inside the `print-agent` folder |
| `heartbeat failed: 401` | Token is wrong / has extra spaces. Copy it again exactly |
| `heartbeat failed: 404 No active printer configured` | No active printer row in the database — add one in `printers` with `is_active = true` |
| `fetch failed` / network errors | Check internet, and that `SMARTPRINT_URL` has `https://` and **no trailing slash** |
| Printer shows **Offline** in admin | The agent isn't running, the laptop is asleep, or it lost internet |
| Job goes **Failed** in Real mode | Check `SUMATRA_PATH`, the exact `PRINTER_NAME`, paper/toner, and `print-agent.log` |
| Prints colour when B&W chosen (or vice-versa) | Some printer drivers ignore the colour flag — set the driver's default to Grayscale in Windows printer preferences |
| Jobs don't move at all | Queue may be **Paused** — Admin → Queue → Resume |
| Want to test without paper | Admin → Printer → **Mock printer (testing)** |

---

## 🗺️ Roadmap / known limitations

- [ ] **Live Razorpay payments** — payment mode, payments table and verification flow are ready; Razorpay keys and webhook verification still need to be connected. Until then use **DEV** test payments.
- [ ] Scheduled clean-up for abandoned uploads and cancelled orders (currently clean-up runs after each completed job)
- [ ] Multiple printers / load balancing (schema supports printers; the agent currently uses the first active printer)
- [ ] SMS / WhatsApp notification when the print is ready

---

## 🙏 Credits

- **Made by:** ARYAN SINGH CHAUHAN
- **Institution:** Galgotia College of Technology and Engineering
- Built with [Lovable](https://lovable.dev)

> ⚠️ Never commit `.env` files or the `PRINT_AGENT_TOKEN` to GitHub.
