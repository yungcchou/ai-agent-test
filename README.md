# 逢甲 AI 島｜人工智慧技術與應用學位學程 3D 互動微縮城市

以單一 HTML 檔（原生 ES Modules + Three.js `0.160.0`）打造的溫暖黏土微縮模型風格 3D 互動校園城市，所有資料來源自 [逢甲大學人工智慧技術與應用學士學位學程 (aita.fcu.edu.tw)](https://aita.fcu.edu.tw/) 與人工智慧科技與管理碩士學位學程。

## 功能特色

- **12 座六角形主題島 × 50 項課程與實戰特色**：創能核心、基礎數理、深度學習、智慧醫療、智慧城市、資安聯網、工業 AI、金融商務、專題競賽、碩士治理、國際移動、校園生活，所有幾何與貼圖皆為程式即時生成。
- **15 位專任師資頭頂常駐名牌與互動自介**：收錄學程完整 15 位專任教授（特聘教授、教授、副教授、助理教授、講師），點擊老師或名牌即可飛近並查看老師以第一人稱介紹研究專長與學歷。
- **大一至研究生島民日常與協作線**：涵蓋大一新生、大二社團與運動、大三醫療專題、全國競賽獲獎隊、大四半導體實習、國際雙聯深造、碩士研究生與校園夜市休閒共 8 條路網協作線與即時「城市日誌」。
- **真實日夜循環與遠景層次**：支援清晨／白天／黃昏／夜晚切換、太陽方位追蹤、夜晚窗燈／串燈／路燈光池、盆地梯田山脈、上千棵實例化背景樹、飄雲、燈塔與帆船。
- **手機專屬手勢優化**：手機觸控支援 **單指平移（Pan）** 與 **雙指旋轉及縮放（Rotate & Pinch Zoom）**，並具備可拖曳 Bottom Sheet 卡片與收合式時間工具列。
- **Vercel × Upstash Redis 參訪紀錄統計**：自動追蹤累積來訪人次、不重複訪客數、平均停留時間與近 14 日每日人數紀錄；點選左上角 **「說明 (?)」→「📊 參訪紀錄」** 即可即時檢視。
- **完整預覽圖與 Favicon**：內附 `og-preview.png`、`favicon.svg` 與 `favicon.png`，分享至 LINE / Facebook / Discord 即顯示專屬預覽圖。

## 檔案結構

```text
.
├── index.html          # 單一完整 3D 互動網頁（原生 ES Modules，無建置工具）
├── api/
│   └── analytics.js    # Vercel Serverless Function（串接 Upstash Redis REST API）
├── vercel.json         # Vercel 路由與靜態快取設定
├── favicon.svg         # 向量版網站圖示
├── favicon.png         # PNG 版網站圖示
├── og-preview.png      # 1200×630 社群分享預覽圖
└── README.md
```

## 部署到 Vercel (`nfucsie`) 並串接 Upstash Redis

1. 在 Vercel Dashboard 開啟你的 **`nfucsie`** 專案，連結此 GitHub repository（`yungcchou/ai-agent-test`），Framework Preset 選擇 **Other**（不需 Build Command，Output Directory 留空）。
2. 在 Vercel 專案頁面點選 **Storage → Create Database → Upstash → Upstash for Redis**，建立資料庫並連結至 `nfucsie` 專案。
   - Vercel 會自動注入 `UPSTASH_REDIS_REST_URL` 與 `UPSTASH_REDIS_REST_TOKEN`（或 `KV_REST_API_URL` / `KV_REST_API_TOKEN`，`api/analytics.js` 兩組皆自動相容）。
3. 重新部署（Redeploy）後開啟網站，點選左上角 **「❓ 說明」→「📊 參訪紀錄」**，看到 **🟢 Upstash Redis 雲端即時同步中** 即完成串接！
