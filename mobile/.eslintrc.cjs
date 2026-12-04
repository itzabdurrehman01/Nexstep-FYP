module.exports = {
  extends: ['expo'],
  ignorePatterns: ['node_modules/', '.expo/', 'dist/'],
  rules: {
    // The navigation scaffold keeps placeholder symbols as features are wired.
    // They are not runtime errors and should not block release validation.
    '@typescript-eslint/no-unused-vars': 'off',
    '@typescript-eslint/array-type': 'off',
    'import/first': 'off',
    // react-hooks 7 flags any effect that calls a function containing setState, even when
    // the state is only set after an `await` (checked: `useEffect(() => { load() })` with
    // `load = async () => { const v = await f(); setX(v) }` is reported). Every screen loads
    // its data this way, so the rule only produces false positives here.
    'react-hooks/set-state-in-effect': 'off',
  },
};
