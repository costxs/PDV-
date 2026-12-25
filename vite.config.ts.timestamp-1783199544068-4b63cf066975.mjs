// vite.config.ts
import { defineConfig } from "file:///D:/Projetos/pdv%20yeshua/node_modules/vite/dist/node/index.js";
import react from "file:///D:/Projetos/pdv%20yeshua/node_modules/@vitejs/plugin-react/dist/index.mjs";
import { VitePWA } from "file:///D:/Projetos/pdv%20yeshua/node_modules/vite-plugin-pwa/dist/index.js";
var vite_config_default = defineConfig({
  base: "./",
  server: {
    port: 5199,
    strictPort: true,
    host: true
  },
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJEOlxcXFxQcm9qZXRvc1xcXFxwZHYgeWVzaHVhXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJEOlxcXFxQcm9qZXRvc1xcXFxwZHYgeWVzaHVhXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9EOi9Qcm9qZXRvcy9wZHYlMjB5ZXNodWEvdml0ZS5jb25maWcudHNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICd2aXRlJztcclxuaW1wb3J0IHJlYWN0IGZyb20gJ0B2aXRlanMvcGx1Z2luLXJlYWN0JztcclxuaW1wb3J0IHsgVml0ZVBXQSB9IGZyb20gJ3ZpdGUtcGx1Z2luLXB3YSc7XHJcblxyXG4vLyBodHRwczovL3ZpdGVqcy5kZXYvY29uZmlnL1xyXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb25maWcoe1xyXG4gIGJhc2U6ICcuLycsXHJcbiAgc2VydmVyOiB7XHJcbiAgICBwb3J0OiA1MTk5LFxyXG4gICAgc3RyaWN0UG9ydDogdHJ1ZSxcclxuICAgIGhvc3Q6IHRydWUsXHJcbiAgfSxcclxuICBwbHVnaW5zOiBbXHJcbiAgICByZWFjdCgpLFxyXG4gICAgVml0ZVBXQSh7XHJcbiAgICAgIC8vIEVTVFJBVFx1MDBDOUdJQSBERSBBVFVBTElaQVx1MDBDN1x1MDBDM086XHJcbiAgICAgIC8vICdhdXRvVXBkYXRlJyBmb3JcdTAwRTdhIG8gbmF2ZWdhZG9yIGEgYmFpeGFyIGEgbm92YSB2ZXJzXHUwMEUzbyBhc3NpbSBxdWUgZGV0ZWN0YWRhLlxyXG4gICAgICAvLyBJc3NvIFx1MDBFOSBjcnVjaWFsIHBhcmEgcXVlIHRvZG9zIHZlamFtIGFzIG11ZGFuXHUwMEU3YXMgZGUgY2FyZFx1MDBFMXBpby9wcmVcdTAwRTdvIHJhcGlkYW1lbnRlLlxyXG4gICAgICByZWdpc3RlclR5cGU6ICdhdXRvVXBkYXRlJyxcclxuXHJcbiAgICAgIC8vIEFSUVVJVk9TIEVTVFx1MDBDMVRJQ09TOlxyXG4gICAgICAvLyBMaXN0YSBkZSBhcnF1aXZvcyBxdWUgZGV2ZW0gc2VyIGJhaXhhZG9zIHBhcmEgZnVuY2lvbmFyIG9mZmxpbmVcclxuICAgICAgaW5jbHVkZUFzc2V0czogWydmYXZpY29uLmljbycsICdhcHBsZS10b3VjaC1pY29uLnBuZycsICdtYXNrZWQtaWNvbi5zdmcnXSxcclxuXHJcbiAgICAgIC8vIENPTkZJR1VSQVx1MDBDN1x1MDBDM08gRE8gTUFOSUZFU1RPIChDb21vIG8gYXBwIHBhcmVjZSBubyBjZWx1bGFyKTpcclxuICAgICAgbWFuaWZlc3Q6IHtcclxuICAgICAgICBuYW1lOiAnUmVzdGF1cmFudGUgTllQSCcsIC8vIE5vbWUgY29tcGxldG8gcXVlIGFwYXJlY2UgbmEgaW5zdGFsYVx1MDBFN1x1MDBFM29cclxuICAgICAgICBzaG9ydF9uYW1lOiAnTllQSCBQRFYnLCAgIC8vIE5vbWUgY3VydG8gcXVlIGZpY2EgZW1iYWl4byBkbyBcdTAwRURjb25lXHJcbiAgICAgICAgZGVzY3JpcHRpb246ICdTaXN0ZW1hIGRlIGdlc3RcdTAwRTNvIGRlIHBlZGlkb3MgZSBjb3ppbmhhJyxcclxuICAgICAgICB0aGVtZV9jb2xvcjogJyM3QzNBRUQnLCAgIC8vIENvciBkYSBiYXJyYSBkZSBzdGF0dXMgKFJveG8gZG8gc2V1IHRlbWEpXHJcbiAgICAgICAgYmFja2dyb3VuZF9jb2xvcjogJyNmZmZmZmYnLFxyXG4gICAgICAgIGRpc3BsYXk6ICdzdGFuZGFsb25lJywgICAgLy8gUmVtb3ZlIGEgYmFycmEgZGUgVVJMIGRvIG5hdmVnYWRvciAocGFyZWNlIGFwcCBuYXRpdm8pXHJcbiAgICAgICAgb3JpZW50YXRpb246ICdwb3J0cmFpdCcsICAvLyBPcGNpb25hbDogZm9yXHUwMEU3YSBvIGNlbHVsYXIgYSBmaWNhciBlbSBwXHUwMEU5IChib20gcGFyYSBnYXJcdTAwRTdvbnMpXHJcbiAgICAgICAgc2NvcGU6ICcvJyxcclxuICAgICAgICBzdGFydF91cmw6ICcvJyxcclxuICAgICAgICBpY29uczogW1xyXG4gICAgICAgICAge1xyXG4gICAgICAgICAgICBzcmM6ICcvcHdhLTE5MngxOTIucG5nJyxcclxuICAgICAgICAgICAgc2l6ZXM6ICcxOTJ4MTkyJyxcclxuICAgICAgICAgICAgdHlwZTogJ2ltYWdlL3BuZycsXHJcbiAgICAgICAgICAgIHB1cnBvc2U6ICdhbnkgbWFza2FibGUnLCAvLyBJbXBvcnRhbnRlOiBwZXJtaXRlIHF1ZSBvIFx1MDBFRGNvbmUgc2UgYWRhcHRlIChyZWRvbmRvL3F1YWRyYWRvKVxyXG4gICAgICAgICAgfSxcclxuICAgICAgICAgIHtcclxuICAgICAgICAgICAgc3JjOiAnL3B3YS01MTJ4NTEyLnBuZycsXHJcbiAgICAgICAgICAgIHNpemVzOiAnNTEyeDUxMicsXHJcbiAgICAgICAgICAgIHR5cGU6ICdpbWFnZS9wbmcnLFxyXG4gICAgICAgICAgICBwdXJwb3NlOiAnYW55IG1hc2thYmxlJyxcclxuICAgICAgICAgIH0sXHJcbiAgICAgICAgXSxcclxuICAgICAgfSxcclxuXHJcbiAgICAgIC8vIENPTkZJR1VSQVx1MDBDN1x1MDBDM08gREUgQ0FDSEUgKExpbXBlemEpOlxyXG4gICAgICB3b3JrYm94OiB7XHJcbiAgICAgICAgLy8gRGVmaW5lIHF1YWlzIHRpcG9zIGRlIGFycXVpdm8gc2VyXHUwMEUzbyBzYWx2b3Mgbm8gY2VsdWxhclxyXG4gICAgICAgIGdsb2JQYXR0ZXJuczogWycqKi8qLntqcyxjc3MsaHRtbCxpY28scG5nLHN2Z30nXSxcclxuICAgICAgICAvLyBSZW1vdmUgY2FjaGVzIGRlIHZlcnNcdTAwRjVlcyBhbnRpZ2FzIHBhcmEgblx1MDBFM28gb2N1cGFyIGVzcGFcdTAwRTdvIG5vIGNlbHVsYXIgZG8gZ2FyXHUwMEU3b21cclxuICAgICAgICBjbGVhbnVwT3V0ZGF0ZWRDYWNoZXM6IHRydWUsXHJcbiAgICAgIH0sXHJcbiAgICB9KSxcclxuICBdLFxyXG4gIG9wdGltaXplRGVwczoge1xyXG4gICAgZXhjbHVkZTogWydsdWNpZGUtcmVhY3QnXSxcclxuICB9LFxyXG59KTsiXSwKICAibWFwcGluZ3MiOiAiO0FBQTRQLFNBQVMsb0JBQW9CO0FBQ3pSLE9BQU8sV0FBVztBQUNsQixTQUFTLGVBQWU7QUFHeEIsSUFBTyxzQkFBUSxhQUFhO0FBQUEsRUFDMUIsTUFBTTtBQUFBLEVBQ04sUUFBUTtBQUFBLElBQ04sTUFBTTtBQUFBLElBQ04sWUFBWTtBQUFBLElBQ1osTUFBTTtBQUFBLEVBQ1I7QUFBQSxFQUNBLFNBQVM7QUFBQSxJQUNQLE1BQU07QUFBQSxJQUNOLFFBQVE7QUFBQTtBQUFBO0FBQUE7QUFBQSxNQUlOLGNBQWM7QUFBQTtBQUFBO0FBQUEsTUFJZCxlQUFlLENBQUMsZUFBZSx3QkFBd0IsaUJBQWlCO0FBQUE7QUFBQSxNQUd4RSxVQUFVO0FBQUEsUUFDUixNQUFNO0FBQUE7QUFBQSxRQUNOLFlBQVk7QUFBQTtBQUFBLFFBQ1osYUFBYTtBQUFBLFFBQ2IsYUFBYTtBQUFBO0FBQUEsUUFDYixrQkFBa0I7QUFBQSxRQUNsQixTQUFTO0FBQUE7QUFBQSxRQUNULGFBQWE7QUFBQTtBQUFBLFFBQ2IsT0FBTztBQUFBLFFBQ1AsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFVBQ0w7QUFBQSxZQUNFLEtBQUs7QUFBQSxZQUNMLE9BQU87QUFBQSxZQUNQLE1BQU07QUFBQSxZQUNOLFNBQVM7QUFBQTtBQUFBLFVBQ1g7QUFBQSxVQUNBO0FBQUEsWUFDRSxLQUFLO0FBQUEsWUFDTCxPQUFPO0FBQUEsWUFDUCxNQUFNO0FBQUEsWUFDTixTQUFTO0FBQUEsVUFDWDtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUE7QUFBQSxNQUdBLFNBQVM7QUFBQTtBQUFBLFFBRVAsY0FBYyxDQUFDLGdDQUFnQztBQUFBO0FBQUEsUUFFL0MsdUJBQXVCO0FBQUEsTUFDekI7QUFBQSxJQUNGLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFDQSxjQUFjO0FBQUEsSUFDWixTQUFTLENBQUMsY0FBYztBQUFBLEVBQzFCO0FBQ0YsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K
