import angular from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vite';

const PORT = 5345;

export default defineConfig(({ mode }) => ({
  plugins: mode === 'test' ? [] : [angular({ tsconfig: 'tsconfig.app.json', liveReload: false })],
  resolve: { mainFields: ['module'] },
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'angular', test: /node_modules[\\/](@angular|rxjs|angular-three|ngxtension)[\\/]/ },
            { name: 'gsap', test: /node_modules[\\/]gsap[\\/]/ },
          ],
        },
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
}) as never);
