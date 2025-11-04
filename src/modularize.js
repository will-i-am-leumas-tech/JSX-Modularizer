import fs from 'fs';
import path from 'path';
import * as parser from '@babel/parser';
import * as t from '@babel/types';
import prettier from 'prettier';

// CJS interop for traverse + generator
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;

import {
  containsHookCall,
  countAstNodes,
  hashJsx,
  deriveComponentName,
} from './utils.js';

async function formatCode(code) {
  // Prettier v3 is async; always await
  return await prettier.format(code, { parser: 'babel' });
}

function parseCode(code, filename) {
  return parser.parse(code, {
    sourceType: 'module',
    plugins: [
      'jsx',
      'classProperties',
      'classPrivateProperties',
      'classPrivateMethods',
      'typescript',
      'decorators-legacy',
      'dynamicImport',
    ],
  });
}

function findDefaultComponent(ast, explicitName = null) {
  let comp = null;
  traverse(ast, {
    ExportDefaultDeclaration(path) {
      const d = path.node.declaration;
      if (t.isFunctionDeclaration(d) || t.isArrowFunctionExpression(d) || t.isFunctionExpression(d)) {
        comp = { path, node: d, name: (t.isFunctionDeclaration(d) && d.id && d.id.name) || explicitName || 'DefaultComponent' };
      } else if (t.isIdentifier(d)) {
        comp = { path, node: d, name: d.name || explicitName || 'DefaultComponent' };
      }
    },
  });
  return comp;
}

function findReturnJsx(fnNode) {
  let jsx = null;
  const body = t.isFunction(fnNode) ? fnNode.body : null;
  if (!body) return null;
  t.traverseFast(body, (n) => {
    if (!jsx && t.isReturnStatement(n)) {
      const arg = n.argument;
      if (t.isJSXElement(arg) || t.isJSXFragment(arg)) jsx = arg;
    }
  });
  return jsx;
}

const GLOBAL_DENY = new Set([
  'undefined','NaN','Infinity',
  'Math','Date','JSON','Number','String','Boolean','Array','Object','Map','Set','WeakMap','WeakSet','Promise',
  'map','filter','reduce','forEach','find','findIndex','slice','splice','includes','toFixed','toString','push','pop','shift','unshift','sort'
]);

function inferPropsFromPath(jsxPath) {
  const props = new Set();
  jsxPath.traverse({
    Identifier(p) {
      if (p.isJSXIdentifier()) return;
      if (!p.isReferencedIdentifier()) return;
      const name = p.node.name;

      // member prop (obj.name) as the property — ignore
      if (p.parentPath.isMemberExpression({ property: p.node }) && !p.parentPath.node.computed) return;
      // object key
      if (p.parentPath.isObjectProperty({ key: p.node }) && !p.parent.computed) return;
      // function name / params
      if (p.parentPath.isFunction() && p.key === 'id') return;
      if (p.listKey === 'params') return;

      if (GLOBAL_DENY.has(name)) return;
      if (jsxPath.scope.hasBinding(name)) return;
      if (jsxPath.scope.hasGlobal(name)) return;

      // climb for any upstream binding
      let scope = jsxPath.scope;
      let boundUpstream = false;
      while (scope && !boundUpstream) {
        if (scope.parent && scope.parent.hasOwnBinding && scope.parent.hasOwnBinding(name)) boundUpstream = true;
        scope = scope.parent;
      }
      if (!boundUpstream) return;

      // filter event fragments commonly floating
      if (name === 'target' || name === 'currentTarget' || name === 'value' || name === 'key' || name === 'which') return;

      props.add(name);
    }
  });
  return Array.from(props);
}

export async function modularizeFile(opts) {
  const {
    inputPath,
    outDir,
    minSize = 40,
    minDupes = 2,
    componentPrefix = 'AutoPart',
    allowSingletons = false,
    keepLocals = false, // still used by hashJsx
    jsxRootName = null,
    printPlan = false,
    write = true,
  } = opts;

  const code = fs.readFileSync(inputPath, 'utf8');
  const ast = parseCode(code, inputPath);

  const def = findDefaultComponent(ast, jsxRootName);
  if (!def) {
    return { warnings: ['No default exported component function found.'], plan: {}, createdComponents: [], replacements: 0 };
  }

  let rootJsx = null;
  if (t.isIdentifier(def.node)) {
    const targetName = def.node.name;
    traverse(ast, {
      VariableDeclarator(p) {
        if (t.isIdentifier(p.node.id, { name: targetName })) {
          const init = p.node.init;
          if (t.isArrowFunctionExpression(init) || t.isFunctionExpression(init)) {
            rootJsx = findReturnJsx(init);
          }
        }
      },
      FunctionDeclaration(p) {
        if (t.isIdentifier(p.node.id, { name: targetName })) {
          rootJsx = findReturnJsx(p.node);
        }
      },
    });
  } else {
    rootJsx = findReturnJsx(def.node);
  }

  if (!rootJsx) {
    return { warnings: ['No JSX return found in default component.'], plan: {}, createdComponents: [], replacements: 0 };
  }

  // Collect subtrees
  const elements = [];
  t.traverseFast(rootJsx, (n) => {
    if (t.isJSXElement(n)) {
      if (containsHookCall(n)) return;
      const size = countAstNodes(n);
      const h = hashJsx(n, { keepLocals });
      elements.push({ node: n, size, hash: h });
    }
  });

  // Group by hash
  const groups = new Map();
  for (const el of elements) {
    const arr = groups.get(el.hash) || [];
    arr.push(el);
    groups.set(el.hash, arr);
  }

  // Candidates
  const candidates = [];
  for (const [hash, arr] of groups.entries()) {
    if (arr.length >= minDupes) {
      const template = arr.slice().sort((a, b) => b.size - a.size)[0];
      candidates.push({ hash, occurrences: arr, template, reason: 'duplicate' });
    } else if (allowSingletons) {
      const el = arr[0];
      if (el.size >= minSize) candidates.push({ hash, occurrences: [el], template: el, reason: 'singleton' });
    }
  }
  candidates.sort((a, b) => b.template.size - a.template.size);

  // Name planning
  const nameCounts = new Map();
  const compRecords = new Map(); // hash -> { name, props: [], written: false, reason }
  for (const cand of candidates) {
    let base = deriveComponentName(cand.template.node);
    base = base.charAt(0).toUpperCase() + base.slice(1);
    const c = (nameCounts.get(base) || 0) + 1;
    nameCounts.set(base, c);
    const finalName = c === 1 ? base : `${base}${String(c).padStart(2, '0')}`;
    compRecords.set(cand.hash, { name: finalName, props: null, written: false, reason: cand.reason });
  }

  // Build node->hash lookup
  const nodeToHash = new Map();
  for (const cand of candidates) for (const occ of cand.occurrences) nodeToHash.set(occ.node, cand.hash);

  const createdComponents = [];
  let replacements = 0;

  const componentsDir = path.join(outDir, 'components');
  if (!fs.existsSync(componentsDir)) fs.mkdirSync(componentsDir, { recursive: true });

  // Queue async writes here (because Prettier is async)
  const pendingWrites = [];

  // Replace + collect props + queue writes
  traverse(ast, {
    JSXElement(p) {
      const hash = nodeToHash.get(p.node);
      if (!hash) return;

      const rec = compRecords.get(hash);
      if (!rec) return;

      if (!rec.props) {
        rec.props = inferPropsFromPath(p);
      }

      // Replace with <Comp ... />
      const attrs = (rec.props || []).map((n) =>
        t.jsxAttribute(t.jsxIdentifier(n), t.jsxExpressionContainer(t.identifier(n)))
      );
      const opening = t.jsxOpeningElement(t.jsxIdentifier(rec.name), attrs, true);
      const replacement = t.jsxElement(opening, null, [], true);
      p.replaceWith(replacement);
      replacements++;

      if (!rec.written) {
        // Generate component source (async formatted later)
        const template = candidates.find((c) => c.hash === hash).template.node;
        const param = t.objectPattern((rec.props || []).map((n) =>
          t.objectProperty(t.identifier(n), t.identifier(n), false, true)
        ));
        const fnDecl = t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier(rec.name),
            t.arrowFunctionExpression([param], t.blockStatement([
              t.returnStatement(t.cloneNode(template, true)),
            ]))
          ),
        ]);
        const fileAst = t.file(
          t.program([fnDecl, t.exportDefaultDeclaration(t.identifier(rec.name))])
        );
        const rawCode = generate(fileAst, { jsescOption: { minimal: true } }).code;

        const compPath = path.join(componentsDir, `${rec.name}.jsx`);
        pendingWrites.push(
          (async () => {
            const pretty = await formatCode(rawCode);
            fs.writeFileSync(compPath, pretty, 'utf8');
          })()
        );
        createdComponents.push(compPath);

        // Insert import at top (sync, AST-only)
        let injected = false;
        traverse(ast, {
          Program(pp) {
            if (injected) return;
            const rel = `./components/${rec.name}.jsx`;
            const decl = t.importDeclaration(
              [t.importDefaultSpecifier(t.identifier(rec.name))],
              t.stringLiteral(rel)
            );
            pp.node.body.unshift(decl);
            injected = true;
          },
        });

        rec.written = true;
      }
    },
  });

  // Wait for all component writes
  await Promise.all(pendingWrites);

  // Write transformed main file + barrel (also with Prettier)
  const transformed = generate(ast, { jsescOption: { minimal: true } }).code;
  const prettyMain = await formatCode(transformed);
  const outMain = path.join(outDir, path.basename(inputPath));
  if (write) fs.writeFileSync(outMain, prettyMain, 'utf8');

  const barrel = createdComponents
    .map((p) => {
      const name = path.basename(p, '.jsx');
      return `export { default as ${name} } from './components/${name}.jsx';`;
    })
    .join('\n');
  const prettyBarrel = await formatCode(barrel + '\n');
  if (write) fs.writeFileSync(path.join(outDir, 'index.js'), prettyBarrel, 'utf8');

  const plan = {
    candidates: [...compRecords.entries()].map(([hash, rec]) => ({
      name: rec.name,
      reason: rec.reason,
      occurrences: candidates.find((c) => c.hash === hash)?.occurrences.length || 0,
    })),
    createdComponents: createdComponents.map((p) => path.basename(p)),
    replacements,
  };

  return { warnings: [], plan, createdComponents, replacements };
}
