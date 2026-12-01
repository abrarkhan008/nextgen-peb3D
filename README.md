# NextGen-Prefab — PEB, Multi-Storey & Decking Estimation Studio

A professional, **PC & Mobile-friendly** structural steel estimation, 3D client presentation, 2D CAD drawing, and automated **Excel + PDF + AutoCAD DXF** quotation software built for **NextGen-Prefab**.

---

## 1. How to Add Your `NextGen-Prefab` Company Logo

1. **Inside `src/assets/` (Recommended — Permanent for Hosting):**
   - Put your logo file inside `src/assets/` and name it **`logo.png`** (or `logo.jpg`, `logo.webp`, `logo.svg`).
   - Example: `C:\Users\Rayyan\.gemini\antigravity\scratch\peb-steel-estimator\src\assets\logo.png`
   - The software automatically picks up `logo.png` and places it in:
     - Top header of the software & Quotation screen
     - Page 1 of every downloaded **PDF Quotation**
     - Top header of **Excel (`.xlsx`)** sheets (`Cost Estimate` & `Bill of Materials`)
2. **Or Upload Inside the Software:**
   - Open Section **7. NextGen-Prefab Logo & Client Info** and click **Upload Logo**.

---

## 2. How This Software Works (Simple Explanation)

1. **Step 1 — Enter Building Dimensions & Optional 3m Masonry Wall:**
   - Choose **PEB Shed**, **Multi-Storey (G+N)**, or **Decking Sheet**.
   - Enter **Width (m)**, **Length (m)**, **Bays**, **Eave/Floor Height (m)**, and **Roof Slope**.
   - *(Optional)* Turn on **Lower Brick / Block Wall (Dado)** (for example `3.0 m` masonry wall at the bottom + PEB steel sheets above it). It automatically updates girts, net wall sheet m², 3D brick wall, CAD drawings, and civil masonry BOQ.
2. **Step 2 — Add Bolts, Paint, Sheets, Left/Right Gutters & Rolling Shutters:**
   - **Bolts & Base Plates:** Choose `4-Bolt (M20×600)` or `6-Bolt Heavy (M24×600)` and base plate thickness (`12–25 mm`).
   - **Paint:** Select `Red Oxide + Enamel`, `Epoxy + PU`, or `Hot-Dip Galvanized` and pick your steel frame paint color.
   - **Left & Right Gutters:** Independently turn **Left Gutter (A)** and/or **Right Gutter (B)** ON or OFF, edit gutter Width/Depth (mm) and down-take pipe spacing (m).
   - **Rolling Shutters:** Click **Add Shutter**, pick Wall (`Left`, `Right`, `Front Gable`, `Rear Gable`) and Bay `#`, enter Width × Height (m), and select Motorized / Manual / Sectional / Personnel door.
3. **Step 3 — 3D Client View & 2D CAD Drawings:**
   - **3D Structural Model:** Use the 3-mode toggle at the top of the 3D window:
     - **Steel + Bolts** (bare steel I-girders, base plates, anchor bolts, knee bolts, bracing)
     - **+ Roof Sheet** (open-sided shed with painted corrugated roof sheet, skylights, turbo vents, gutters & down-take pipes)
     - **Complete PEB** (full building with corrugated roof & wall sheets, 3m masonry wall, gutters & rolling shutters)
   - **2D CAD & Bolt Details:** View Roof Framing Plan, Cross Section, Side Elevation, **Bolts & Base Plates Detail**, and Decking Detail.
4. **Step 4 — Download Files Automatically:**
   - **Excel (`.xlsx`)**, **PDF Quote (`.pdf`)**, and **AutoCAD (`.dxf`)**.

---

## 3. How to Open & Run in VS Code

1. Open **VS Code** → **File → Open Folder...** → select:
   `C:\Users\Rayyan\.gemini\antigravity\scratch\peb-steel-estimator`
2. Open the Terminal in VS Code (`Ctrl + ~`).
3. Run:
   ```bash
   npm run dev
   ```
4. Hold `Ctrl` and click `http://localhost:5173`.

---

## 4. How to Push & Host on Vercel or Netlify (Step-by-Step, 100% Free)

Both **Vercel** and **Netlify** host Vite + React apps **100% free** with HTTPS. Config files (`vercel.json` and `netlify.toml`) are already included!

### Method A: Netlify Drop (Fastest — No GitHub Account Needed!)
1. In VS Code Terminal (`Ctrl + ~`), build the production folder:
   ```bash
   npm run build
   ```
   Wait ~20 seconds. You will see a new **`dist`** folder inside your project.
2. Open **[app.netlify.com/drop](https://app.netlify.com/drop)** in Chrome/Edge (sign in free with Google/Email).
3. Drag and drop the **`dist`** folder onto the browser page.
4. Done! Netlify gives you a live `https://...netlify.app` URL immediately for PC & mobile.

### Method B: Push to GitHub → Auto-Host on Vercel (Recommended for Updates)
1. Create a free account at **[github.com](https://github.com)** and click **New Repository** (name it `nextgen-prefab-studio`, leave README unchecked, click **Create repository**).
2. In VS Code Terminal, run these commands one by one (replace `YOUR_USERNAME` with your GitHub username):
   ```bash
   git init
   git add .
   git commit -m "Initial NextGen-Prefab PEB Studio"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/nextgen-prefab-studio.git
   git push -u origin main
   ```
3. Go to **[vercel.com](https://vercel.com)** → **Sign Up / Log In with GitHub**.
4. Click **Add New... → Project** → select **`nextgen-prefab-studio`** → click **Deploy** (Vercel auto-detects Vite: Build Command `npm run build`, Output Directory `dist`).
5. Whenever you make changes in VS Code later (for example adding your `logo.png`), just run:
   ```bash
   git add .
   git commit -m "Added company logo"
   git push
   ```
   Vercel automatically rebuilds and updates your live website in 30 seconds!

### Method C: Direct Deploy via Vercel CLI (No GitHub Needed)
1. In VS Code Terminal:
   ```bash
   npx vercel --prod
   ```
2. Follow the browser login prompt and press `Enter` on the default questions — Vercel uploads and gives you your live `.vercel.app` link right away.
