import neostandard from 'neostandard';

export default [
  ...neostandard({ semi: true, env: ['mocha'], ignores: ['coverage'] }),
  {
    rules: {
      'no-restricted-globals': ['error', {
        name: 'Buffer',
        message: 'Use `require("node:buffer").Buffer` instead of the global Buffer.'
      }]
    }
  }
];
