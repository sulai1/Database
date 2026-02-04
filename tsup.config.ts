import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['cjs', 'esm'],
    dts: true,
    outDir: 'dist',
    outExtension({ format }) {
        return {
            js: format === 'esm' ? '.js' : '.js',
            dts: '.d.ts',
        };
    },
});
