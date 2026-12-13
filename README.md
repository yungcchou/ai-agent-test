# AI 學程島（政策島 × 逢甲大學 AI 學位學程）

六角形小島拼成的黏土風 3D 互動校園。大一到大四、研究生與 14 位老師在島上上課、做專題、比賽與休閒；老師頭上有名牌，點一下會自我介紹專業。

- 網站本體：`index.html`（單一 HTML、原生 ES Modules、Three.js 0.160.0 由 jsDelivr 載入，不用建置工具）
- 參訪紀錄 API：`api/track.js`、`api/stats.js`（Vercel Serverless Functions，透過 REST 呼叫 Upstash Redis，不需安裝套件）
- 預覽圖與圖示：`og.png`、`favicon.svg`、`favicon-32.png`、`apple-touch-icon.png`

## 資料來源

所有內容取自 https://aita.fcu.edu.tw/ 的公開頁面（師資、新聞、招生、研修）。網站上的課程配當表放在 SharePoint，無法直接讀取，所以各年級的課堂活動標註「示意」，實際科目以課程配當表為準。修改內容只要改 `index.html` 最上方的 `DATA` 物件。

## 部署到 Vercel（nfucsie 專案）

1. 在 Vercel 的 nfucsie 專案連結這個 GitHub 儲存庫，Framework Preset 選 **Other**，Root Directory 用 `./`，不需要 Build Command。
2. 在 Vercel 專案的 **Storage** 頁加入 Upstash for Redis（Marketplace），或到 upstash.com 自建資料庫。
3. 設定環境變數（擇一組）：
   - `UPSTASH_REDIS_REST_URL`、`UPSTASH_REDIS_REST_TOKEN`（Upstash 主控台 → REST API）
   - 或 `KV_REST_API_URL`、`KV_REST_API_TOKEN`（用 Vercel Marketplace 整合時會自動注入）
4. 重新部署。開網站 → 右上「說明」→「參訪紀錄」即可看到統計。

`og.png` 的網址寫成 `https://nfucsie.vercel.app/og.png`；如果正式網域不同，請改 `index.html` 裡 `og:image` 與 `twitter:image` 兩行。

## 參訪紀錄怎麼算

| 指標 | 計算方式 |
|---|---|
| 累計參訪次數 | 每次開啟頁面 +1 |
| 不重複訪客 | 瀏覽器 localStorage 裡的隨機 ID（同一瀏覽器算同一人） |
| 平均停留時間 | 頁面在前景的秒數合計 ÷ 有回報停留時間的參訪次數 |
| 各日紀錄 | 以台北時間分日，保留約 400 天，介面顯示最近 30 天 |

Redis key 都以 `aita:` 開頭。不收集 IP、名字或其他個資。

## 本機預覽

```bash
python3 -m http.server 8000   # 開 http://localhost:8000 ，參訪紀錄 API 只有部署到 Vercel 才會動
```

英文版：網址加 `?lang=en`。
