import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// الـ base لازم يطابق اسم المستودع عشان GitHub Pages يخدم الموقع من تحت مسار فرعي.
// والبناء كله بيطلع ٣ ملفات على قد بعض في docs/ عشان الصفحة تتحمل مرة واحدة.
export default defineConfig({
  base: '/supplier-order-invoice/',
  plugins: [react()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: 'app[extname]',
      },
    },
  },
});
