// Standalone jest config for this package's CI (.github/workflows/tests.yml).
// Babel config is inline so consumers bundling this package are not affected.
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src/tests/react'],
  // Only self-contained suites: router/store tests need app aliases (@env,
  // @store) and keep running inside app-community.
  testMatch: ['**/utils/**/*.test.js'],
  transform: {
    '^.+\\.[cm]?jsx?$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: [['@babel/preset-env', {targets: {node: 'current'}}]],
      },
    ],
  },
}
