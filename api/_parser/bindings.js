// Tracks which local names come from which library, so aliases and
// destructuring (`const { Document: Doc } = require("docx")`) are understood.

import { walk, literalString, isShadowed } from "./ast.js";
import { GLOBAL_REFS, normalizeModuleName } from "./rules.js";

/** If `node` is a literal `require("x")` call → the normalized module name. */
export function requireModuleOf(node) {
  if (node?.type !== "CallExpression") return null;
  if (node.callee.type !== "Identifier" || node.callee.name !== "require") return null;
  if (node.arguments.length !== 1) return null;
  const arg = node.arguments[0];
  const name = literalString(arg) ?? (arg.type === "TemplateLiteral" && arg.expressions.length === 0 ? arg.quasis[0].value.cooked : null);
  return name === null ? null : normalizeModuleName(name);
}

/** `require("x")`, `require("x").a.b` → { module, path } */
function requireSource(expr) {
  const direct = requireModuleOf(expr);
  if (direct) return { module: direct, path: [] };
  if (expr?.type === "MemberExpression" && !expr.computed && expr.property.type === "Identifier") {
    const base = requireSource(expr.object);
    if (base) return { module: base.module, path: [...base.path, expr.property.name] };
  }
  return null;
}

const keyName = (p) => (!p.computed && p.key.type === "Identifier" ? p.key.name : literalString(p.key));
const localOf = (v) => (v.type === "AssignmentPattern" ? v.left : v);

export function collectBindings(ast) {
  /** local name → { module, imported }   (imported "*" = the whole module) */
  const imports = new Map();
  /** variable name → NewExpression node it was initialised with */
  const constructed = new Map();

  walk(ast, (node) => {
    if (node.type !== "VariableDeclarator" || !node.init) return;
    let src = requireSource(node.init);
    if (!src && node.init.type === "Identifier" && imports.get(node.init.name)?.imported === "*") {
      src = { module: imports.get(node.init.name).module, path: [] }; // const { A } = docx;
    }
    if (src) {
      if (node.id.type === "Identifier") {
        imports.set(node.id.name, { module: src.module, imported: src.path.length ? src.path.join(".") : "*" });
      } else if (node.id.type === "ObjectPattern" && src.path.length === 0) {
        for (const p of node.id.properties) {
          if (p.type !== "Property") continue;
          const k = keyName(p), local = localOf(p.value);
          if (k && local.type === "Identifier") imports.set(local.name, { module: src.module, imported: k });
        }
      }
    } else if (node.init.type === "NewExpression" && node.id.type === "Identifier") {
      constructed.set(node.id.name, node.init);
    }
  });
  return { imports, constructed };
}

/** Resolve an expression to { module, imported } when it refers to a known library export. */
export function resolveRef(node, imports) {
  if (!node) return null;
  if (node.type === "Identifier") return imports.get(node.name) ?? (Object.hasOwn(GLOBAL_REFS, node.name) ? GLOBAL_REFS[node.name] : null);
  if (node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier") {
    const base = resolveRef(node.object, imports);
    if (base && base.imported === "*") return { module: base.module, imported: node.property.name };
  }
  return null;
}

export { isShadowed };
