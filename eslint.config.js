export default [
  { ignores: ["dist/**"] },
  {
    files: ["**/*.js"],
    rules: {
      eqeqeq: "error",
      "no-debugger": "error",
      "no-undef": "error",
      "no-unreachable": "error",
      "no-unused-vars": "error",
    },
  },
];
