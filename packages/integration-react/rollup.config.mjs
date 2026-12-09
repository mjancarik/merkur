import {
  createRollupESConfig,
  createRollupES9Config,
} from '../../createRollupConfig.mjs';
import resolve from '@rollup/plugin-node-resolve';
import babel from '@rollup/plugin-babel';
import replace from '@rollup/plugin-replace';
import commonjs from '@rollup/plugin-commonjs';

let esConfig = createRollupESConfig();
let es9Config = createRollupES9Config();

let extendedPlugins = [
  commonjs({
    include: /node_modules/,
    requireReturnsDefault: 'auto', // <---- this solves default issue
  }),
  replace({
    preventAssignment: false,
    values: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
  }),
  resolve({
    extensions: ['.mjs', '.js', '.jsx', '.json'],
  }),
  babel({
    configFile: false,
    babelHelpers: 'inline',
    extensions: ['.js', '.jsx'],
    presets: ['@babel/preset-react'],
  }),
];

esConfig.plugins.unshift(...extendedPlugins);
es9Config.plugins.unshift(...extendedPlugins);

export default [esConfig, es9Config];
