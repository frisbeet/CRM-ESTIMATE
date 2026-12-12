import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  build: {
    // AG Grid сам по себе весит ~1.1 МБ в минифицированном виде,
    // поэтому поднимаем лимит предупреждения до 1200 кБ после его изоляции
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "ag-grid",
              test: /node_modules[\\/]ag-grid/,
              priority: 20
            },
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom)/,
              priority: 15
            },
            {
              name: "vendor",
              test: /node_modules/,
              priority: 10
            }
          ]
        }
      }
    }
  }
})
