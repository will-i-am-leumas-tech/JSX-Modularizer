import * as t from '@babel/types';

// ---------- Naming heuristics ----------
export function deriveComponentName(node) {
  // Look for cues inside the JSX subtree
  const flags = {
    hasImg: false,
    hasTable: false,
    hasTr: false,
    hasButton: false,
    hasInput: false,
    hasSelect: false,
    hasH: false,
    classHints: new Set(),
    tags: new Set(),
  };

  t.traverseFast(node, (n) => {
    if (t.isJSXElement(n)) {
      const name = n.openingElement.name;
      if (t.isJSXIdentifier(name)) {
        const tag = name.name;
        flags.tags.add(tag);
        if (tag === 'img') flags.hasImg = true;
        if (tag === 'table') flags.hasTable = true;
        if (tag === 'tr') flags.hasTr = true;
        if (tag === 'button') flags.hasButton = true;
        if (tag === 'input') flags.hasInput = true;
        if (tag === 'select') flags.hasSelect = true;
        if (/^h[1-6]$/.test(tag)) flags.hasH = true;

        // pick up className hints
        const attr = n.openingElement.attributes.find(a =>
          t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'className' })
        );
        if (attr && t.isJSXAttribute(attr) && attr.value) {
          let txt = '';
          if (t.isStringLiteral(attr.value)) txt = attr.value.value;
          if (t.isJSXExpressionContainer(attr.value) && t.isStringLiteral(attr.value.expression)) {
            txt = attr.value.expression.value;
          }
          txt.split(/\s+/).forEach(c => c && flags.classHints.add(c));
        }
      }
    }
  });

  const classes = [...flags.classHints].join(' ');

  // Very rough but useful buckets:
  if (flags.hasTable || flags.hasTr) return 'SalesRow';
  if (flags.tags.has('tbody') || flags.tags.has('thead')) return 'TableSection';
  if (flags.hasImg && flags.hasButton) return 'UserCard';
  if (classes.match(/\b(card|tile|panel)\b/)) return 'Card';
  if (classes.match(/\b(grid|gallery)\b/)) return 'GridItem';
  if (classes.match(/\b(stat|kpi|metric)\b/)) return 'StatTile';
  if (flags.hasH && flags.hasButton) return 'PromoCard';
  if (flags.hasH) return 'HeadingBlock';
  if (flags.hasInput || flags.hasSelect) return 'ControlBar';

  // Fall back to first tag name
  let rootTag = 'Block';
  if (t.isJSXElement(node) && t.isJSXIdentifier(node.openingElement.name)) {
    rootTag = capitalize(node.openingElement.name.name);
  }
  return rootTag;
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ---------- Fast node counting ----------
export function countAstNodes(node) {
  let count = 0;
  t.traverseFast(node, () => { count++; });
  return count;
}

// ---------- Hook detection (to avoid extracting stateful subtrees) ----------
export function isHookName(name) {
  return /^use[A-Z0-9].*/.test(name);
}
export function containsHookCall(node) {
  let found = false;
  t.traverseFast(node, (n) => {
    if (t.isCallExpression(n) && t.isIdentifier(n.callee) && isHookName(n.callee.name)) {
      found = true;
    }
  });
  return found;
}

// Not used directly anymore (we infer props from Path scopes), but kept for completeness
export function collectDeclBindings(node) {
  const bindings = new Set();
  t.traverseFast(node, (n) => {
    if (t.isVariableDeclarator(n) && t.isIdentifier(n.id)) bindings.add(n.id.name);
    else if (t.isFunctionDeclaration(n) && t.isIdentifier(n.id)) bindings.add(n.id.name);
    else if (t.isFunction(n)) {
      for (const p of n.params) if (t.isIdentifier(p)) bindings.add(p.name);
    } else if (t.isClassDeclaration(n) && t.isIdentifier(n.id)) bindings.add(n.id.name);
  });
  return bindings;
}

// Simple shape hash for duplicate detection
export function hashJsx(node, { keepLocals = false }) {
  function serialize(n) {
    if (t.isJSXElement(n)) {
      const tag = t.isJSXIdentifier(n.openingElement.name)
        ? n.openingElement.name.name
        : 'ComplexTag';
      const attrs = n.openingElement.attributes.map(a => {
        if (t.isJSXSpreadAttribute(a)) return '{...}';
        if (t.isJSXAttribute(a)) {
          const k = t.isJSXIdentifier(a.name) ? a.name.name : 'k';
          if (!a.value) return k;
          if (t.isStringLiteral(a.value)) return k + '="S"';
          if (t.isJSXExpressionContainer(a.value)) return k + (keepLocals ? '={E}' : '={e}');
          return k + '=V';
        }
        return 'attr';
      }).join(',');
      return `<${tag}[${attrs}]>${n.children.map(serialize).join('')}</${tag}>`;
    }
    if (t.isJSXText(n)) return 'T';
    if (t.isJSXExpressionContainer(n)) return keepLocals ? '{E}' : '{e}';
    if (t.isJSXFragment(n)) return `<>${n.children.map(serialize).join('')}</>`;
    return 'x';
  }
  return serialize(node);
}
