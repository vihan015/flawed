// AST-based security scanner.
//
// Unlike the old regex scanner this understands JavaScript: words inside strings
// and comments are ignored, identifiers are resolved through scopes (a local
// variable called `process` is fine), and indirect access is caught
// (aliases, destructuring, computed keys that fold to a forbidden name).
//
// IMPORTANT: static analysis is a *first line of defence and a UX feature*. It is
// not a sandbox — api/_runtime provides the real isolation boundary.

import {
  walk, isShadowed, isNonReference, collectDeclarationIdentifiers, constString, literalString,
} from "./ast.js";
import { diag } from "./diagnostics.js";
import { FORBIDDEN_PROPERTIES, RESTRICTED_GLOBALS } from "./rules.js";

export function scanSecurity(ast, { skipNodes = new Set() } = {}) {
  const diagnostics = [];
  const declared = collectDeclarationIdentifiers(ast);
  const seen = new Set();

  const report = (node, code, rule, message) => {
    const key = `${code}:${node.start}`;
    if (seen.has(key)) return;
    seen.add(key);
    diagnostics.push(diag({ category: "security", code, node, message, suggestion: rule.suggestion }));
  };
  const forbiddenProp = (name) => name !== null && name !== undefined && Object.hasOwn(FORBIDDEN_PROPERTIES, name);

  walk(ast, (node, ancestors) => {
    const parent = ancestors[ancestors.length - 1];

    switch (node.type) {
      case "ImportExpression":
        report(node, "DYNAMIC_IMPORT", RESTRICTED_GLOBALS.require, "Dynamic import() is not allowed.");
        break;

      case "Identifier": {
        if (skipNodes.has(node) || declared.has(node) || isNonReference(node, parent)) break;
        if (!Object.hasOwn(RESTRICTED_GLOBALS, node.name)) break;
        if (isShadowed(node.name, ancestors)) break; // the script declared its own variable
        const rule = RESTRICTED_GLOBALS[node.name];
        report(node, "RESTRICTED_GLOBAL", rule, `Access to "${node.name}" is not allowed — ${rule.reason}.`);
        break;
      }

      case "MemberExpression": {
        if (node.property.type === "PrivateIdentifier") break;
        const name = node.computed ? constString(node.property) : node.property.name;
        if (forbiddenProp(name)) {
          report(node.property, "FORBIDDEN_PROPERTY", FORBIDDEN_PROPERTIES[name],
            `Access to the "${name}" property is not allowed — ${FORBIDDEN_PROPERTIES[name].reason}.`);
        }
        break;
      }

      case "Property": {
        // Destructuring: const { constructor } = x  /  const { ["constructor"]: c } = x
        if (parent?.type !== "ObjectPattern") break;
        const name = node.computed ? constString(node.key) : node.key.type === "Identifier" ? node.key.name : literalString(node.key);
        if (forbiddenProp(name)) {
          report(node.key, "FORBIDDEN_PROPERTY", FORBIDDEN_PROPERTIES[name],
            `Destructuring the "${name}" property is not allowed — ${FORBIDDEN_PROPERTIES[name].reason}.`);
        }
        break;
      }
    }
  });
  return diagnostics;
}
