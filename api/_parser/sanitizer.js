// Patterns that are never allowed, regardless of context.
// We reject at this stage before even entering the sandbox.

const FORBIDDEN_PATTERNS = [
  // Node.js internals
  /\brequire\s*\(/,
  /\bimport\s*\(/,
  /\bprocess\b/,
  /\bglobal\b/,
  /\b__dirname\b/,
  /\b__filename\b/,

  // File system
  /\bfs\b/,
  /\bpath\b/,
  /\bchild_process\b/,

  // Network
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bnet\b/,
  /\bhttp\b/,

  // Code execution escape hatches
  /\beval\s*\(/,
  /\bFunction\s*\(/,
  /\bAsyncFunction\b/,
  /\bsetTimeout\s*\(/,
  /\bsetInterval\s*\(/,
  /\bsetImmediate\s*\(/,
  /\bnew\s+Function\b/,

  // Prototype pollution
  /__proto__/,
  /constructor\s*\[/,
  /prototype\s*\[/,

  // Shell / OS
  /\bexec\s*\(/,
  /\bspawn\s*\(/,
  /\bshell\b/,
];

export function sanitize(code) {
  const errors = [];

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(code)) {
      // Extract the matched token for a helpful error message
      const match = code.match(pattern);
      errors.push(`Forbidden token detected: \`${match?.[0]?.trim()}\``);
    }
  }

  if (errors.length > 0) {
    return {
      safe: false,
      errors,
    };
  }

  return { safe: true, errors: [] };
}
