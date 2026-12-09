import {
  createRollupESConfig,
  createRollupES9Config,
  createRollupUMDConfig,
} from '../../createRollupConfig.mjs';
import { babel } from '@rollup/plugin-babel';

let esConfig = createRollupESConfig(1);
let es9Config = createRollupES9Config(1);
let umdConfig = createRollupUMDConfig(1);

for (const config of [esConfig, es9Config, umdConfig]) {
  config.plugins.unshift(
    babel({
      extensions: ['.js', '.jsx', '.ts', '.tsx'],
      babelHelpers: 'bundled',
      exclude: 'node_modules/**',
      babelrc: false,
      configFile: false,
      presets: [
        [
          '@babel/preset-react',
          {
            pragma: 'h',
            pragmaFrag: 'Fragment',
            runtime: 'classic',
          },
        ],
      ],
    }),
  );
}

export default [esConfig, es9Config, umdConfig];
