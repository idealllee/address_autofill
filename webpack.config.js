const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  entry: {
    'background/index': './src/background/index.ts',
    'content/index': ['./src/content/index.ts', './src/content/styles.css'],
    'popup/index': './src/popup/index.ts'
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    clean: true
  },
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/
      },
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader']
      }
    ]
  },
  plugins: [
    new MiniCssExtractPlugin({
      filename: ({ chunk }) => {
        return chunk.name === 'content/index' ? 'content/styles.css' : '[name].css';
      }
    }),
    new CopyPlugin({
      patterns: [
        {
          from: 'src/popup/index.html',
          to: 'popup/index.html'
        },
        {
          from: 'icons',
          to: 'icons',
          noErrorOnMissing: true
        }
      ]
    })
  ],
  optimization: {
    splitChunks: false
  }
};