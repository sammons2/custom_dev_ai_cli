import { defineConfig } from 'tsup';

export default defineConfig({
  // Multiple entry points for CLI and library
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
  },

  // Dual format for maximum compatibility
  format: ['esm', 'cjs'],

  // Explicit file extensions for clarity
  outExtension({ format }) {
    return {
      js: format === 'esm' ? '.mjs' : '.cjs',
    };
  },

  // Generate TypeScript declarations
  dts: true,

  // Source maps for debugging
  sourcemap: true,

  // Clean dist before build
  clean: true,

  // Output directory
  outDir: 'dist',

  // Target Node 24+ as specified
  target: 'node24',

  // Disable code splitting for predictable output
  splitting: false,

  // Enable tree-shaking for library consumers
  treeshake: true,

  // Add shebang only to CLI file
  esbuildOptions(options, context) {
    // Only add shebang to CLI entry point in ESM format
    // Check if any entry point path contains 'cli'
    const entryPoints = options.entryPoints;
    const isCli = typeof entryPoints === 'object' && entryPoints !== null &&
                  Object.keys(entryPoints).some(key => key.includes('cli'));

    if (context.format === 'esm' && isCli) {
      options.banner = {
        js: '#!/usr/bin/env node',
      };
    }
  },
});
