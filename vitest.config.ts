import { defineConfig } from 'vitest/config';

// الاختبارات بتاعتنا بس. المكتبة بتتجيب من GitHub جوه .kit-cache ومعاها اختباراتها،
// ومش دورنا نشغّلها هنا.
export default defineConfig({
  test: {
    include: ['test/**/*.test.mjs'],
    environment: 'node',
  },
});
