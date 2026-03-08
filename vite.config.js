import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vitejs.dev/config/
export default defineConfig({
  // Ruta base indispensable para GitHub Pages
  base: '/sharkk/', 
  
  plugins: [
    react(),
    tailwindcss(),
  ],
  
  // Opcional: Configuración para desarrollo local
  server: {
    port: 3000,
    open: true,
  }
})