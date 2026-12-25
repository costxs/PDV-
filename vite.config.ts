import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  server: {
    port: 5199,
    strictPort: true,
    host: true,
  },
  plugins: [
    react(),
    VitePWA({
      // ESTRATÉGIA DE ATUALIZAÇÃO:
      // 'autoUpdate' força o navegador a baixar a nova versão assim que detectada.
      // Isso é crucial para que todos vejam as mudanças de cardápio/preço rapidamente.
      registerType: 'autoUpdate',

      // ARQUIVOS ESTÁTICOS:
      // Lista de arquivos que devem ser baixados para funcionar offline
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],

      // CONFIGURAÇÃO DO MANIFESTO (Como o app parece no celular):
      manifest: {
        name: 'Restaurante NYPH', // Nome completo que aparece na instalação
        short_name: 'NYPH PDV',   // Nome curto que fica embaixo do ícone
        description: 'Sistema de gestão de pedidos e cozinha',
        theme_color: '#7C3AED',   // Cor da barra de status (Roxo do seu tema)
        background_color: '#ffffff',
        display: 'standalone',    // Remove a barra de URL do navegador (parece app nativo)
        orientation: 'portrait',  // Opcional: força o celular a ficar em pé (bom para garçons)
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable', // Importante: permite que o ícone se adapte (redondo/quadrado)
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },

      // CONFIGURAÇÃO DE CACHE (Limpeza):
      workbox: {
        // Define quais tipos de arquivo serão salvos no celular
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        // Remove caches de versões antigas para não ocupar espaço no celular do garçom
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});