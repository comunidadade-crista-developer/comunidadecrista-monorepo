import base from '@comunidade/config/eslint';

export default [
  ...base,
  {
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
];