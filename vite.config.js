import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/bakery-shop/', // ⚠️ 這裡一定要跟您的 GitHub 專案名稱一樣，前後要有斜線
})