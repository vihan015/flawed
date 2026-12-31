// A named export for the AsyncFunction constructor.
// Using this instead of `async function` + `new Function` to make the intent explicit.
// eslint-disable-next-line no-new-func
export const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
