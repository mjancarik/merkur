import typescript from '@rollup/plugin-typescript';
import { createRollupTypescriptConfig } from '../../createRollupConfig.mjs';

function createBuildConfig(input, dir) {
  const config = createRollupTypescriptConfig({ input, dir });
  const typescriptPlugin = config.plugins.findIndex(
    (plugin) => plugin?.name === 'typescript',
  );

  if (typescriptPlugin === -1) {
    throw new Error('Could not configure the package TypeScript build.');
  }

  config.plugins[typescriptPlugin] = typescript({
    tsconfig: './tsconfig.build.json',
    target: 'ES2020',
    outDir: dir,
    sourceMap: false,
  });

  return config;
}

export default [
  createBuildConfig('./src/client.ts', './lib/client'),
  createBuildConfig('./src/server.ts', './lib/server'),
];
