# 🌴 魔法單字記憶島（Magic Vocab Island）

專為兒童設計的 **350 單字・進階遺忘曲線（SRS）英文背誦 PWA App**。支援 **iPad / iPhone / Android 加入主畫面離線使用**，並可透過 **GitHub Pages** 免費部署上線。

---

## ✨ 功能特色

- **5 階記憶箱闖關設計（SRS 遺忘曲線）**
  - **Lv.0–Lv.1 翻卡認讀**：支援「看英文想圖片 / 看圖片想英文」雙模式、音節切分、標準與慢速語音發音、例句朗讀，以及「防暴點 1.2 秒鎖定」。
  - **Lv.2 → Lv.3 聽音選圖**：3 選 1 客觀聽力辨識挑戰。
  - **Lv.3 → Lv.4 自然發音挖空**：訓練常見字母組合拼讀（如 `ir / ur / er`、`sh / ch / th` 等）。
  - **Lv.4 → Lv.5 終極拼字積木 & 黃金複試**：點選字母積木完成拼字，通過後進入 14 天黃金複試與 30 天永久精通。
- **兒童友善學習保護機制**
  - **軟降級（Soft Lapse）**：高階單字忘記時不會歸零重來，減輕挫折感。
  - **同輪防誤判與暖身插播卡**：本輪忘過的單字隔幾題再練，並於本輪鎖定最高升級至 Lv.1。
  - **魔王字追蹤（Leech）**：累積錯 3 次以上自動標記為 `🔥 魔王字`，可獨立切換專攻複習。
- **家長專區（乘法鎖保護）**
  - 查看各等級與魔王字統計、調整每輪題數上限與防暴點時間、搜尋字庫、手動新增單字、指定單字快速跳級測試。
  - 支援 **一鍵存檔**（匯出 `.json` 備份檔 + 複製 `MISLAND2:...` 存檔碼）與 **還原進度**。
- **PWA 離線支援**
  - 內建 `manifest.json`、`sw.js`（Service Worker）與專屬 App 圖示，加入手機／平板主畫面後可像原生 App 一樣全螢幕開啟與離線複習。

---

## 📁 專案結構

```text
magic-vocab-island/
├── index.html                  # App 主頁面結構與 PWA Meta 設定
├── manifest.json               # PWA 安裝設定檔（名稱、圖示、全螢幕顯示）
├── sw.js                       # Service Worker（本機與 CDN 資源離線快取）
├── css/
│   └── styles.css              # 自訂果凍按鈕、繪本圖卡與動畫樣式
├── js/
│   ├── words.js                # 週次分類 (CATEGORIES) 與 350 單字庫 (RAW_WORDS)
│   └── app.js                  # SRS 演算法、語音、圖卡引擎、家長專區與 PWA 註冊
├── icons/
│   ├── icon.svg                # 向量主圖示
│   ├── icon-192.png            # PWA / iOS 主畫面圖示 (192x192)
│   └── icon-512.png            # PWA 高解析度圖示 (512x512)
└── .github/
    └── workflows/
        └── deploy.yml          # GitHub Actions 自動部署至 GitHub Pages
```

---

## 📝 如何擴充單字庫

所有單字都集中整理在 [`js/words.js`](js/words.js)：

1. 若要新增週次分頁，請在 `CATEGORIES` 陣列中加入：
   ```js
   { id: "7/5", label: "7/5", icon: "📅" }
   ```
2. 若要新增單字，請在 `RAW_WORDS` 陣列中加入一列：
   ```js
   ["7/5", "panda", "熊貓", "pan-da", "The cute panda eats bamboo.", "可愛的熊貓在吃竹子。", "1f43c"]
   ```

---

## 💻 本機預覽測試

因為瀏覽器的 Service Worker（PWA 離線功能）需要在 `http://localhost` 或 `https://` 環境下才會啟用，建議使用本機網頁伺服器預覽：

```powershell
# 使用 Python 啟動本機伺服器（擇一即可）
python -m http.server 8080
```

啟動後在瀏覽器開啟 `http://localhost:8080` 即可完整測試 PWA 與所有功能。

---

## 🚀 上傳到 GitHub 並開啟 GitHub Pages

### 步驟 1：安裝 Git 與 GitHub CLI（若電腦尚未安裝）

1. 下載並安裝 **Git for Windows**：<https://git-scm.com/download/win>（安裝過程維持預設選項即可）。
2. 下載並安裝 **GitHub CLI (`gh`)**：<https://cli.github.com/>。
3. 安裝完成後，**重新開啟終端機（PowerShell）**並執行以下指令確認：
   ```powershell
   git --version
   gh --version
   ```

### 步驟 2：設定 Git 與登入 GitHub

```powershell
git config --global user.name "你的名字"
git config --global user.email "你的GitHub信箱@example.com"
gh auth login
```
（執行 `gh auth login` 後依提示選擇 `GitHub.com` → `HTTPS` → `Login with a web browser` 完成授權。）

### 步驟 3：建立儲存庫並推送程式碼

在專案資料夾內執行：

```powershell
cd magic-vocab-island
git init -b main
git add .
git commit -m "feat: 初始化魔法單字記憶島 PWA 專案"
gh repo create magic-vocab-island --public --source=. --remote=origin --push
```

### 步驟 4：啟用 GitHub Pages

1. 前往您剛建立的 GitHub Repository 頁面。
2. 點選上方 **Settings** → 左側 **Pages**。
3. 在 **Build and deployment** 的 **Source** 選擇 **GitHub Actions**。
4. 稍待約 1 分鐘（`.github/workflows/deploy.yml` 執行完成後），即可透過：
   `https://<你的GitHub帳號>.github.io/magic-vocab-island/`
   在電腦、iPad 或手機上打開！

---

## 📱 如何安裝到手機 / 平板主畫面

- **iPad / iPhone（Safari）**：開啟部署後的網址 → 點擊工具列「分享」圖示 → 選擇「**加入主畫面**」。
- **Android / 電腦（Chrome / Edge）**：開啟網址後，點擊網址列右側「**安裝應用程式**」圖示，或瀏覽器選單中的「加到主畫面 / 安裝」。
