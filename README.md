# 高中英文 6000 單字練習題庫（GitHub Pages 版）

收錄 Level 1 至 Level 6 共 148 個單元、5,417 個核心單字，支援英翻中、中翻英、例句克漏字、拼字填空、真人發音與錯題本複習。

## 檔案結構
- `index.html`：全級別總覽首頁
- `level1.html` ～ `level6.html`：各級別獨立練習頁面
- `data/level1.js` ～ `data/level6.js`：各級別單字資料
- `quiz-engine.js`、`styles.css`：測驗引擎與樣式
- `.nojekyll`：確保 GitHub Pages 直接提供靜態資源

## 部署到 GitHub Pages
1. 在 GitHub 建立新 Repository（或使用現有儲存庫），將本資料夾內所有檔案上傳至 `main` 分支根目錄。
2. 進入 Repository 的 **Settings → Pages**。
3. 在 **Source** 選擇 `Deploy from a branch`，Branch 選 `main`、資料夾選 `/ (root)` 後儲存。
4. 數十秒後即可透過 `https://<你的帳號>.github.io/<儲存庫名稱>/` 使用，亦可直接分享 `level1.html` ～ `level6.html`。
