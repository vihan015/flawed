// Parsing + small AST utilities (traversal, scope lookup, constant folding).
// Built on Acorn so the browser and the server share ONE JavaScript parser.

import * as acorn from "acorn";

export const PARSE_OPTIONS = {
  ecmaVersion: "latest",
  allowAwaitOutsideFunction: true, // scripts run inside an async wrapper → top-level await is fine
  allowReturnOutsideFunction: true,
  allowHashBang: true,
  locations: true,
};

export function parse(code, sourceType = "script") {
  return acorn.parse(code, { ...PARSE_OPTIONS, sourceType });
}

const isNode = (v) => v !== null && typeof v === "object" && typeof v.type === "string";

/** Depth-first walk. `enter(node, ancestors)`; return false to skip a subtree. */
export function walk(root, enter) {
  const ancestors = [];
  (function visit(node) {
    if (enter(node, ancestors) === false) return;
    ancestors.push(node);
    for (const key in node) {
      if (key === "loc") continue;
      const v = node[key];
      if (Array.isArray(v)) {
        for (const c of v) if (isNode(c)) visit(c);
      } else if (isNode(v)) {
        visit(v);
      }
    }
    ancestors.pop();
  })(root);
}

// ── Binding patterns ────────────────────────────────────────────────────────
export function patternIdentifiers(p, out = []) {
  if (!p) return out;
  switch (p.type) {
    case "Identifier": out.push(p); break;
    case "ObjectPattern":
      for (const pr of p.properties) patternIdentifiers(pr.type === "RestElement" ? pr.argument : pr.value, out);
      break;
    case "ArrayPattern": for (const e of p.elements) patternIdentifiers(e, out); break;
    case "RestElement": patternIdentifiers(p.argument, out); break;
    case "AssignmentPattern": patternIdentifiers(p.left, out); break;
  }
  return out;
}

/** Every Identifier node that is a *declaration site* (not a reference). */
export function collectDeclarationIdentifiers(ast) {
  const decl = new Set();
  const add = (p) => patternIdentifiers(p).forEach((i) => decl.add(i));
  walk(ast, (n) => {
    switch (n.type) {
      case "VariableDeclarator": add(n.id); break;
      case "FunctionDeclaration": case "FunctionExpression": case "ArrowFunctionExpression":
        if (n.id) decl.add(n.id);
        n.params.forEach(add);
        break;
      case "ClassDeclaration": case "ClassExpression": if (n.id) decl.add(n.id); break;
      case "CatchClause": if (n.param) add(n.param); break;
    }
  });
  return decl;
}

// ── Scope resolution ────────────────────────────────────────────────────────
const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const SCOPES = new Set([
  "Program", "BlockStatement", "ForStatement", "ForInStatement", "ForOfStatement",
  "CatchClause", "SwitchStatement", ...FUNCTIONS,
]);
const cache = new WeakMap();

function lexicalNames(statements, out) {
  for (const s of statements) {
    if (s.type === "VariableDeclaration" && s.kind !== "var") {
      for (const d of s.declarations) patternIdentifiers(d.id).forEach((i) => out.add(i.name));
    } else if ((s.type === "ClassDeclaration" || s.type === "FunctionDeclaration") && s.id) {
      out.add(s.id.name);
    }
  }
}

function hoistedVarNames(root, out) {
  walk(root, (n) => {
    if (n !== root && FUNCTIONS.has(n.type)) return false;
    if (n.type === "VariableDeclaration" && n.kind === "var") {
      for (const d of n.declarations) patternIdentifiers(d.id).forEach((i) => out.add(i.name));
    }
  });
}

function declaredIn(scope) {
  let set = cache.get(scope);
  if (set) return set;
  set = new Set();
  switch (scope.type) {
    case "Program": lexicalNames(scope.body, set); hoistedVarNames(scope, set); break;
    case "BlockStatement": lexicalNames(scope.body, set); break;
    case "SwitchStatement": for (const c of scope.cases) lexicalNames(c.consequent, set); break;
    case "ForStatement": if (scope.init?.type === "VariableDeclaration") lexicalNames([scope.init], set); break;
    case "ForInStatement": case "ForOfStatement":
      if (scope.left?.type === "VariableDeclaration") lexicalNames([scope.left], set);
      break;
    case "CatchClause": if (scope.param) patternIdentifiers(scope.param).forEach((i) => set.add(i.name)); break;
    default: // functions
      scope.params.forEach((p) => patternIdentifiers(p).forEach((i) => set.add(i.name)));
      if (scope.type === "FunctionExpression" && scope.id) set.add(scope.id.name);
      if (scope.body?.type === "BlockStatement") hoistedVarNames(scope.body, set);
  }
  cache.set(scope, set);
  return set;
}

/** Is `name` declared by the script itself in any enclosing scope? */
export function isShadowed(name, ancestors) {
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const a = ancestors[i];
    if (SCOPES.has(a.type) && declaredIn(a).has(name)) return true;
  }
  return false;
}

/** Identifier positions that are NOT variable references (property keys, labels…). */
export function isNonReference(node, parent) {
  if (!parent) return false;
  switch (parent.type) {
    case "MemberExpression": return parent.property === node && !parent.computed;
    case "Property": return parent.key === node && !parent.computed && parent.value !== node;
    case "MethodDefinition": case "PropertyDefinition": return parent.key === node && !parent.computed;
    case "LabeledStatement": case "BreakStatement": case "ContinueStatement": return parent.label === node;
    case "MetaProperty": return true;
    default: return false;
  }
}

// ── Constant folding (string keys) ──────────────────────────────────────────
export function constString(node) {
  if (!node) return null;
  switch (node.type) {
    case "Literal": return typeof node.value === "string" || typeof node.value === "number" ? String(node.value) : null;
    case "TemplateLiteral":
      if (node.expressions.length === 0) return node.quasis.map((q) => q.value.cooked).join("");
      return null;
    case "BinaryExpression": {
      if (node.operator !== "+") return null;
      const l = constString(node.left), r = constString(node.right);
      return l !== null && r !== null ? l + r : null;
    }
    case "SequenceExpression": return constString(node.expressions[node.expressions.length - 1]);
    default: return null;
  }
}

/** The string value of a `"literal"` node only (no folding). */
export const literalString = (n) => (n && n.type === "Literal" && typeof n.value === "string" ? n.value : null);
