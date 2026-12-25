// vite.config.ts
import { defineConfig } from "file:///D:/Projetos/pdv%20yeshua/node_modules/vite/dist/node/index.js";
import react from "file:///D:/Projetos/pdv%20yeshua/node_modules/@vitejs/plugin-react/dist/index.mjs";
import { VitePWA } from "file:///D:/Projetos/pdv%20yeshua/node_modules/vite-plugin-pwa/dist/index.js";
var vite_config_default = defineConfig({
  plugins: [
    react(),
    VitePWA({
      // ESTRATÉGIA DE ATUALIZAÇÃO:
      // 'autoUpdate' força o navegador a baixar a nova versão assim que detectada.
      // Isso é crucial para que todos vejam as mudanças de cardápio/preço rapidamente.
      registerType: "autoUpdate",
      // ARQUIVOS ESTÁTICOS:
      // Lista de arquivos que devem ser baixados para funcionar offline
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "masked-icon.svg"],
      // CONFIGURAÇÃO DO MANIFESTO (Como o app parece no celular):
      manifest: {
        name: "Restaurante NYPH",
        // Nome completo que aparece na instalação
        short_name: "NYPH PDV",
        // Nome curto que fica embaixo do ícone
        description: "Sistema de gest\xE3o de pedidos e cozinha",
        theme_color: "#7C3AED",
        // Cor da barra de status (Roxo do seu tema)
        background_color: "#ffffff",
        display: "standalone",
        // Remove a barra de URL do navegador (parece app nativo)
        orientation: "portrait",
        // Opcional: força o celular a ficar em pé (bom para garçons)
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable"
            // Importante: permite que o ícone se adapte (redondo/quadrado)
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable"
          }
        ]
      },
      // CONFIGURAÇÃO DE CACHE (Limpeza):
      workbox: {
        // Define quais tipos de arquivo serão salvos no celular
        globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
        // Remove caches de versões antigas para não ocupar espaço no celular do garçom
        cleanupOutdatedCaches: true
      }
    })
  ],
  optimizeDeps: {
    exclude: ["lucide-react"]
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJEOlxcXFxQcm9qZXRvc1xcXFxwZHYgeWVzaHVhXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJEOlxcXFxQcm9qZXRvc1xcXFxwZHYgeWVzaHVhXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9EOi9Qcm9qZXRvcy9wZHYlMjB5ZXNodWEvdml0ZS5jb25maWcudHNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICd2aXRlJztcclxuaW1wb3J0IHJlYWN0IGZyb20gJ0B2aXRlanMvcGx1Z2luLXJlYWN0JztcclxuaW1wb3J0IHsgVml0ZVBXQSB9IGZyb20gJ3ZpdGUtcGx1Z2luLXB3YSc7XHJcblxyXG4vLyBodHRwczovL3ZpdGVqcy5kZXYvY29uZmlnL1xyXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb25maWcoe1xyXG4gIHBsdWdpbnM6IFtcclxuICAgIHJlYWN0KCksXHJcbiAgICBWaXRlUFdBKHtcclxuICAgICAgLy8gRVNUUkFUXHUwMEM5R0lBIERFIEFUVUFMSVpBXHUwMEM3XHUwMEMzTzpcclxuICAgICAgLy8gJ2F1dG9VcGRhdGUnIGZvclx1MDBFN2EgbyBuYXZlZ2Fkb3IgYSBiYWl4YXIgYSBub3ZhIHZlcnNcdTAwRTNvIGFzc2ltIHF1ZSBkZXRlY3RhZGEuXHJcbiAgICAgIC8vIElzc28gXHUwMEU5IGNydWNpYWwgcGFyYSBxdWUgdG9kb3MgdmVqYW0gYXMgbXVkYW5cdTAwRTdhcyBkZSBjYXJkXHUwMEUxcGlvL3ByZVx1MDBFN28gcmFwaWRhbWVudGUuXHJcbiAgICAgIHJlZ2lzdGVyVHlwZTogJ2F1dG9VcGRhdGUnLFxyXG5cclxuICAgICAgLy8gQVJRVUlWT1MgRVNUXHUwMEMxVElDT1M6XHJcbiAgICAgIC8vIExpc3RhIGRlIGFycXVpdm9zIHF1ZSBkZXZlbSBzZXIgYmFpeGFkb3MgcGFyYSBmdW5jaW9uYXIgb2ZmbGluZVxyXG4gICAgICBpbmNsdWRlQXNzZXRzOiBbJ2Zhdmljb24uaWNvJywgJ2FwcGxlLXRvdWNoLWljb24ucG5nJywgJ21hc2tlZC1pY29uLnN2ZyddLFxyXG5cclxuICAgICAgLy8gQ09ORklHVVJBXHUwMEM3XHUwMEMzTyBETyBNQU5JRkVTVE8gKENvbW8gbyBhcHAgcGFyZWNlIG5vIGNlbHVsYXIpOlxyXG4gICAgICBtYW5pZmVzdDoge1xyXG4gICAgICAgIG5hbWU6ICdSZXN0YXVyYW50ZSBOWVBIJywgLy8gTm9tZSBjb21wbGV0byBxdWUgYXBhcmVjZSBuYSBpbnN0YWxhXHUwMEU3XHUwMEUzb1xyXG4gICAgICAgIHNob3J0X25hbWU6ICdOWVBIIFBEVicsICAgLy8gTm9tZSBjdXJ0byBxdWUgZmljYSBlbWJhaXhvIGRvIFx1MDBFRGNvbmVcclxuICAgICAgICBkZXNjcmlwdGlvbjogJ1Npc3RlbWEgZGUgZ2VzdFx1MDBFM28gZGUgcGVkaWRvcyBlIGNvemluaGEnLFxyXG4gICAgICAgIHRoZW1lX2NvbG9yOiAnIzdDM0FFRCcsICAgLy8gQ29yIGRhIGJhcnJhIGRlIHN0YXR1cyAoUm94byBkbyBzZXUgdGVtYSlcclxuICAgICAgICBiYWNrZ3JvdW5kX2NvbG9yOiAnI2ZmZmZmZicsXHJcbiAgICAgICAgZGlzcGxheTogJ3N0YW5kYWxvbmUnLCAgICAvLyBSZW1vdmUgYSBiYXJyYSBkZSBVUkwgZG8gbmF2ZWdhZG9yIChwYXJlY2UgYXBwIG5hdGl2bylcclxuICAgICAgICBvcmllbnRhdGlvbjogJ3BvcnRyYWl0JywgIC8vIE9wY2lvbmFsOiBmb3JcdTAwRTdhIG8gY2VsdWxhciBhIGZpY2FyIGVtIHBcdTAwRTkgKGJvbSBwYXJhIGdhclx1MDBFN29ucylcclxuICAgICAgICBzY29wZTogJy8nLFxyXG4gICAgICAgIHN0YXJ0X3VybDogJy8nLFxyXG4gICAgICAgIGljb25zOiBbXHJcbiAgICAgICAgICB7XHJcbiAgICAgICAgICAgIHNyYzogJy9wd2EtMTkyeDE5Mi5wbmcnLFxyXG4gICAgICAgICAgICBzaXplczogJzE5MngxOTInLFxyXG4gICAgICAgICAgICB0eXBlOiAnaW1hZ2UvcG5nJyxcclxuICAgICAgICAgICAgcHVycG9zZTogJ2FueSBtYXNrYWJsZScsIC8vIEltcG9ydGFudGU6IHBlcm1pdGUgcXVlIG8gXHUwMEVEY29uZSBzZSBhZGFwdGUgKHJlZG9uZG8vcXVhZHJhZG8pXHJcbiAgICAgICAgICB9LFxyXG4gICAgICAgICAge1xyXG4gICAgICAgICAgICBzcmM6ICcvcHdhLTUxMng1MTIucG5nJyxcclxuICAgICAgICAgICAgc2l6ZXM6ICc1MTJ4NTEyJyxcclxuICAgICAgICAgICAgdHlwZTogJ2ltYWdlL3BuZycsXHJcbiAgICAgICAgICAgIHB1cnBvc2U6ICdhbnkgbWFza2FibGUnLFxyXG4gICAgICAgICAgfSxcclxuICAgICAgICBdLFxyXG4gICAgICB9LFxyXG5cclxuICAgICAgLy8gQ09ORklHVVJBXHUwMEM3XHUwMEMzTyBERSBDQUNIRSAoTGltcGV6YSk6XHJcbiAgICAgIHdvcmtib3g6IHtcclxuICAgICAgICAvLyBEZWZpbmUgcXVhaXMgdGlwb3MgZGUgYXJxdWl2byBzZXJcdTAwRTNvIHNhbHZvcyBubyBjZWx1bGFyXHJcbiAgICAgICAgZ2xvYlBhdHRlcm5zOiBbJyoqLyoue2pzLGNzcyxodG1sLGljbyxwbmcsc3ZnfSddLFxyXG4gICAgICAgIC8vIFJlbW92ZSBjYWNoZXMgZGUgdmVyc1x1MDBGNWVzIGFudGlnYXMgcGFyYSBuXHUwMEUzbyBvY3VwYXIgZXNwYVx1MDBFN28gbm8gY2VsdWxhciBkbyBnYXJcdTAwRTdvbVxyXG4gICAgICAgIGNsZWFudXBPdXRkYXRlZENhY2hlczogdHJ1ZSxcclxuICAgICAgfSxcclxuICAgIH0pLFxyXG4gIF0sXHJcbiAgb3B0aW1pemVEZXBzOiB7XHJcbiAgICBleGNsdWRlOiBbJ2x1Y2lkZS1yZWFjdCddLFxyXG4gIH0sXHJcbn0pOyJdLAogICJtYXBwaW5ncyI6ICI7QUFBNFAsU0FBUyxvQkFBb0I7QUFDelIsT0FBTyxXQUFXO0FBQ2xCLFNBQVMsZUFBZTtBQUd4QixJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixTQUFTO0FBQUEsSUFDUCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUE7QUFBQTtBQUFBO0FBQUEsTUFJTixjQUFjO0FBQUE7QUFBQTtBQUFBLE1BSWQsZUFBZSxDQUFDLGVBQWUsd0JBQXdCLGlCQUFpQjtBQUFBO0FBQUEsTUFHeEUsVUFBVTtBQUFBLFFBQ1IsTUFBTTtBQUFBO0FBQUEsUUFDTixZQUFZO0FBQUE7QUFBQSxRQUNaLGFBQWE7QUFBQSxRQUNiLGFBQWE7QUFBQTtBQUFBLFFBQ2Isa0JBQWtCO0FBQUEsUUFDbEIsU0FBUztBQUFBO0FBQUEsUUFDVCxhQUFhO0FBQUE7QUFBQSxRQUNiLE9BQU87QUFBQSxRQUNQLFdBQVc7QUFBQSxRQUNYLE9BQU87QUFBQSxVQUNMO0FBQUEsWUFDRSxLQUFLO0FBQUEsWUFDTCxPQUFPO0FBQUEsWUFDUCxNQUFNO0FBQUEsWUFDTixTQUFTO0FBQUE7QUFBQSxVQUNYO0FBQUEsVUFDQTtBQUFBLFlBQ0UsS0FBSztBQUFBLFlBQ0wsT0FBTztBQUFBLFlBQ1AsTUFBTTtBQUFBLFlBQ04sU0FBUztBQUFBLFVBQ1g7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBO0FBQUEsTUFHQSxTQUFTO0FBQUE7QUFBQSxRQUVQLGNBQWMsQ0FBQyxnQ0FBZ0M7QUFBQTtBQUFBLFFBRS9DLHVCQUF1QjtBQUFBLE1BQ3pCO0FBQUEsSUFDRixDQUFDO0FBQUEsRUFDSDtBQUFBLEVBQ0EsY0FBYztBQUFBLElBQ1osU0FBUyxDQUFDLGNBQWM7QUFBQSxFQUMxQjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==
