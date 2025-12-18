import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import copy from 'rollup-plugin-copy'
import { fileURLToPath, URL } from 'node:url'
import minimist from 'minimist';
import terser from "@rollup/plugin-terser"; // 新增：引入terser插件

const argv = minimist(process.argv.slice(2));
console.log({[argv["_"][1]]:argv["_"][2]})

// https://vitejs.dev/config/
export default defineConfig({
    root: 'src/',
    plugins: [
      vue(),
      // 新增：terser压缩配置（解决变量混淆）
      terser({
        // 禁止混淆Chrome扩展API相关变量，避免port参数被错误映射
        mangle: {
          reserved: [
            "chrome",
            "runtime",
            "connectNative",
            "postMessage",
            "onMessage",
            "onDisconnect",
            "lastError",
            "STORAGE_KEY_STARTUP_URL", "proxyHost", "proxyPort", "proxyEnabled"
          ],
          toplevel: false
        },
        // 保留控制台日志（调试阶段可查错，上线后可改为true）
        compress: {
          drop_console: false,
          unused: false
        }
      }),
      copy({
        targets: [
          { src: 'manifest.json', dest: 'dist' },
          { src: "src/icons/**", dest: 'dist/icons' },
          { src: '../native/**', dest: 'dist/native' },
        ],
      })
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      minify: "terser", // 新增：指定使用terser压缩
      rollupOptions: {
        input: {[argv["_"][1]]:argv["_"][2]},
        output: {
          inlineDynamicImports: true,//禁用自动分割文件，只用单入口文件
          assetFileNames: 'assets/[name]-[hash].[ext]', // 静态资源
          chunkFileNames: 'js/[name]-[hash].js', // 代码分割中产生的 chunk
          entryFileNames: (chunkInfo) => { 
            const baseName = path.basename(chunkInfo.facadeModuleId, path.extname(chunkInfo.facadeModuleId))
            const saveArr = ['content', 'service-worker']
            return `[name]/${saveArr.includes(baseName) ? baseName : chunkInfo.name}.js`;
          }
        }
      },
    },
  })