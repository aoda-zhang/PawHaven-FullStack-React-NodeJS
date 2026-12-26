#!/usr/bin/env node
// Design-token gate for the CSS token sources and the component sources.
//
// The class-name rules live in the ESLint plugin
// (@pawhaven/eslint-plugin-design-colors), which reads the same CSS files.
// What is left here is what ESLint cannot see: the CSS itself, inline styles,
// JSX presentation attributes, and arbitrary-value escapes.
//
// Checks:
//   Colour       raw-hex, raw-color-function, raw-color-declaration, raw-token-definition,
//                named/hex/function arbitrary values, palette names (including no-shade
//                and axis variants), direct CSS-variable arbitrary values, JSX inline colour
//   Typography   arbitrary font size/weight/line-height/letter-spacing/family and raw
//                CSS typography declarations
//   Radius       raw radius utilities, arbitrary radius, raw border-radius declarations
//   Shadow       arbitrary shadows, raw box-shadow declarations
//   Sizing       px/rem/em arbitrary values, arbitrary calc lengths, raw spacing/sizing
//   Bypasses     theme(), @apply palette classes, raw token definitions
//   Drift        a trailing comment that states a colour the token no longer has
//
// Exit 0 = clean, 1 = violation, 2 = input error.
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative, resolve, sep } = require('node:path');
const ts = require('typescript');

const defaultRepoRoot = resolve(__dirname, '..', '..', '..');
const repoRoot = process.env.TOKEN_CHECK_ROOT
  ? resolve(process.env.TOKEN_CHECK_ROOT)
  : defaultRepoRoot;

// The token sources. Every path must exist: a token source that moved is a
// gate that no longer guards anything.
const TOKEN_DIRS = [
  'packages/design-system/src/tokens',
  'packages/design-system/src/theme.css',
  'apps/frontend/portal/src/shared/utils/rescue-status/rescueStatusColors.css',
];

// The file the comment/value drift check reads.
const THEME_SOURCE = 'packages/design-system/src/theme.css';

// CSS files covered by the design-token gate. The PDF stylesheet is included
// explicitly because its generated runtime tokens are synced from this package
// during document-service prebuild; source CSS must not hard-code palette values.
const CSS_DIRS = [
  'packages/design-system',
  'packages/ui',
  'packages/frontend-core',
  'apps/frontend',
  'apps/backend/document-service/src/modules/pdf/engine/index.css',
];

// The primitive palette is the one place a colour may be written down: it is
// the definition every other file reads from.
const PRIMITIVE_DIRS = ['packages/design-system/src/tokens'];

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
]);

// ── Colour vocabulary ────────────────────────────────────────

const CSS_NAMED_COLORS =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'.split(
    ' ',
  );

// `transparent` is flagged in arbitrary values because it is still a raw colour
// choice there; as a CSS value or a utility it is a keyword and is allowed.
const ARBITRARY_NAMED_COLORS = [...CSS_NAMED_COLORS, 'transparent'];

// Colour keywords that are not raw choices.
const COLOR_KEYWORDS = new Set([
  'transparent',
  'currentcolor',
  'inherit',
  'initial',
  'unset',
  'revert',
  'revert-layer',
  'none',
  'normal',
  'auto',
]);

const COLOR_FUNCTION =
  '(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)';

const COLOR_UTILITY =
  '(?:text|bg|border(?:-[xytrblse])?|divide(?:-[xy])?|ring-offset|inset-ring|ring|outline|shadow|fill|stroke|from|via|to|decoration|placeholder|accent|caret)';

const PALETTE_NAME =
  '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|brown|black|white)';

const COLOR_PROPERTY =
  '^(?:color|background(?:-color)?|border|border(?:-(?!radius\\b)[a-z]+)*|outline(?:-color)?|text-decoration-color|column-rule-color|caret-color|accent-color|fill|stroke|stop-color|flood-color|lighting-color)$';

const TYPOGRAPHY_PROPERTY =
  '^(?:font|font-family|font-size|font-weight|line-height|letter-spacing)$';

const RADIUS_PROPERTY = '^(?:border-radius|border(?:-[a-z]+)*-radius)$';

const SHADOW_PROPERTY = '^(?:box-shadow|text-shadow)$';

const SPACING_PROPERTY =
  '^(?:(?:min-|max-)?(?:width|height)|(?:padding|margin)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|(?:row-|column-)?gap|top|right|bottom|left|inset(?:-[a-z]+)?)$';

// Raw lengths that belong on a design scale. `0`, `auto`, percentages and
// viewport units are layout primitives, not spacing-token values. The sign is
// part of the length so `-8px` is judged like `8px`.
const RAW_LENGTH = /(?:^|[^\w-])[+-]?(?:[0-9]*\.?[0-9]+)(?:px|rem|em)\b/;

const LITERAL_COLOR = new RegExp(
  `(?:#(?:[0-9a-fA-F]{3,8})\\b|${COLOR_FUNCTION}\\(|\\b(?:${CSS_NAMED_COLORS.join('|')})\\b)`,
  'i',
);

const NAMED_COLOR_VALUE = new RegExp(
  `\\b(?:${CSS_NAMED_COLORS.join('|')})\\b`,
  'i',
);

// ── Rule definitions ─────────────────────────────────────────

const arbitraryNamedColor = (flags = '') =>
  new RegExp(
    `\\b${COLOR_UTILITY}-\\[(?:color:)?(?:${ARBITRARY_NAMED_COLORS.join('|')})\\]`,
    flags,
  );

const FONT_WEIGHT_VALUE =
  '(?:number:)?(?:[1-9]00|thin|extralight|light|normal|medium|semibold|bold|extrabold|black)';

const cssRule = (id, pattern, message) => ({ id, pattern, message });
const sourceRule = (id, pattern, message) => ({
  id,
  pattern: new RegExp(pattern, 'g'),
  message,
});

const CLASS_PATTERNS = {
  'px-arbitrary': {
    pattern: '-\\[[0-9]*\\.?[0-9]+px\\]',
    message: 'px in an arbitrary value — use a design token or rem',
  },
  'arbitrary-rem': {
    pattern: '-\\[[0-9]*\\.?[0-9]+(?:rem|em)\\]',
    message: 'rem/em in an arbitrary value — use a design token',
  },
  'arbitrary-calc-length': {
    pattern: '-\\[(?:calc|min|max|clamp)\\([^\\]]*(?:px|rem|em)[^\\]]*\\]',
    message: 'px/rem/em inside an arbitrary calculation — use a design token',
  },
  'arbitrary-named-color': {
    pattern: arbitraryNamedColor().source,
    message:
      'named CSS colour in an arbitrary value — use a semantic design token',
  },
  'arbitrary-hex-color': {
    pattern: `\\b${COLOR_UTILITY}-\\[(?:color:)?#[0-9a-fA-F]{3,8}\\]`,
    message: 'arbitrary hex colour — use a semantic design token',
  },
  'arbitrary-color-function': {
    pattern: `\\b${COLOR_UTILITY}-\\[(?:color:)?${COLOR_FUNCTION}\\(`,
    message:
      'colour function in an arbitrary value — use a semantic design token',
  },
  'css-variable-arbitrary': {
    pattern: '(?:\\b[\\w-]+-)?\\[[^\\]]*var\\(\\s*--[\\w-]+',
    message:
      'direct CSS variable in a Tailwind arbitrary value — expose the value through a semantic @theme token or @utility',
  },
  'palette-name': {
    pattern: `\\b${COLOR_UTILITY}-${PALETTE_NAME}(?:-\\d{1,3})?(?![\\w-])`,
    message: 'raw Tailwind palette name — use a semantic token',
  },
  'arbitrary-shadow': {
    pattern: '\\bshadow-\\[[^\\]]+\\]',
    message: 'arbitrary shadow — use the approved shadow token',
  },
  'arbitrary-font-size': {
    pattern:
      '\\btext-\\[(?:length:)?(?:[0-9]*\\.?[0-9]+(?:px|rem|em|pt|vw|vh)|(?:clamp|calc|min|max)\\()[^\\]]*\\]',
    message: 'arbitrary font size — use a typography token',
  },
  'arbitrary-font-weight': {
    pattern: `\\bfont-\\[${FONT_WEIGHT_VALUE}\\]`,
    message: 'arbitrary font weight — use a typography token',
  },
  'arbitrary-line-height': {
    pattern: '\\bleading-\\[[^\\]]+\\]',
    message: 'arbitrary line height — use a typography token',
  },
  'arbitrary-letter-spacing': {
    pattern: '\\btracking-\\[[^\\]]+\\]',
    message: 'arbitrary letter spacing — use a typography token',
  },
  'arbitrary-font-family': {
    pattern: `\\bfont-\\[(?!(?:[1-9]00|thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\\])(?:family-name:)?[^\\]]+\\]`,
    message: 'arbitrary font family — use a typography token',
  },
  'raw-radius': {
    pattern:
      '\\brounded(?:-(?:t|r|b|l|s|e|tl|tr|br|bl|ss|se|es|ee))?-(?:xs|sm|md|lg|xl|2xl|3xl)(?:\\/\\d+)?\\b',
    message: 'raw radius utility — use the approved radius token',
  },
  'arbitrary-radius': {
    pattern:
      '\\brounded(?:-(?:t|r|b|l|s|e|tl|tr|br|bl|ss|se|es|ee))?-\\[[^\\]]+\\]',
    message: 'arbitrary radius — use the approved radius token',
  },
  'theme-function': {
    pattern: '\\btheme\\(',
    message: 'theme() bypass — read the design token instead',
  },
  'apply-palette': {
    pattern: `@apply\\b[^;{}]*\\b${COLOR_UTILITY}-${PALETTE_NAME}(?:-\\d{1,3})?(?![\\w-])`,
    message: '@apply with a raw palette class — apply a semantic token utility',
  },
};

// Tailwind's parenthesized CSS-variable shorthand is valid in class names,
// but the same syntax is also ordinary CSS var(--token) in stylesheet values.
// Keep it out of CSS_RULES and apply it only to JSX className values.
const CLASS_NAME_CSS_VARIABLE_PATTERN =
  /(?:\b[\w-]+-)?(?:\[[^\]]*var\(\s*--[\w-]+|\(--[\w-]+\))/g;

const CSS_RULES = Object.entries(CLASS_PATTERNS).map(([id, rule]) =>
  cssRule(id, new RegExp(rule.pattern), rule.message),
);

const SOURCE_RULES = [
  sourceRule(
    'raw-hex',
    '#[0-9a-fA-F]{3,8}\\b',
    'raw hex colour — read the colour from a design token',
  ),
  ...Object.entries(CLASS_PATTERNS)
    .filter(([id]) => id !== 'apply-palette' && id !== 'css-variable-arbitrary')
    .map(([id, rule]) => sourceRule(id, rule.pattern, rule.message)),
  sourceRule(
    'inline-attribute-color',
    `\\b(?:fill|stroke|stopColor|floodColor|lightingColor)\\s*=\\s*['"]\\s*(?:#[0-9a-fA-F]{3,8}\\b|${COLOR_FUNCTION}\\(|(?:${ARBITRARY_NAMED_COLORS.join('|')})\\b)`,
    'raw colour in an SVG presentation attribute — use currentColor or a token',
  ),
];

// Inline styles are only the `style={{ ... }}` attribute: an object field that
// happens to be called `color` elsewhere is data, not a style.
const STYLE_ATTRIBUTE = /style\s*=\s*\{\s*\{([\s\S]*?)\}\s*\}/g;

// Resolve string literals used by JSX className expressions, including
// nested helper calls and local class-list variables. Parsing JSX avoids the
// brace/quote limitations of a regular-expression attribute matcher.
function collectClassNameValues(file, original) {
  const extension = file.slice(file.lastIndexOf('.')).toLowerCase();
  const scriptKind =
    extension === '.tsx'
      ? ts.ScriptKind.TSX
      : extension === '.jsx' || extension === '.js'
        ? ts.ScriptKind.JSX
        : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    file,
    original,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );

  const isScope = (node) =>
    ts.isSourceFile(node) ||
    ts.isBlock(node) ||
    ts.isModuleBlock(node) ||
    ts.isCaseBlock(node);

  const declarationsByScope = new Map();
  const enclosingScope = (node) => {
    for (let current = node.parent; current; current = current.parent) {
      if (isScope(current) || ts.isFunctionLike(current)) return current;
    }
    return sourceFile;
  };

  const collectDeclarations = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      const scope = enclosingScope(node);
      let declarations = declarationsByScope.get(scope);
      if (!declarations) {
        declarations = new Map();
        declarationsByScope.set(scope, declarations);
      }
      const existing = declarations.get(node.name.text) ?? [];
      existing.push(node);
      declarations.set(node.name.text, existing);
    }
    ts.forEachChild(node, collectDeclarations);
  };
  collectDeclarations(sourceFile);

  const bindingPatternIncludes = (name, identifier) => {
    if (ts.isIdentifier(name)) return name.text === identifier;
    if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      return name.elements.some(
        (element) =>
          !ts.isOmittedExpression(element) &&
          bindingPatternIncludes(element.name, identifier),
      );
    }
    return false;
  };

  const isInsideFunction = (node) => {
    for (let current = node.parent; current; current = current.parent) {
      if (ts.isFunctionLike(current)) return true;
    }
    return false;
  };

  const resolveBinding = (identifier) => {
    for (
      let current = identifier.parent;
      current;
      current = current.parent
    ) {
      if (!isScope(current) && !ts.isFunctionLike(current)) continue;

      // A parameter shadows declarations in every outer scope, including
      // module-level constants with the same name.
      if (
        ts.isFunctionLike(current) &&
        current.parameters.some((parameter) =>
          bindingPatternIncludes(parameter.name, identifier.text),
        )
      ) {
        return null;
      }

      const declarations = declarationsByScope
        .get(current)
        ?.get(identifier.text);
      if (declarations?.length) {
        const allowDeferredModuleBinding =
          current === sourceFile && isInsideFunction(identifier);
        const visible = declarations
          .filter(
            (declaration) =>
              allowDeferredModuleBinding ||
              declaration.getStart(sourceFile) <= identifier.getStart(sourceFile),
          )
          .at(-1);
        if (visible) return visible;
      }
    }
    return null;
  };

  const attributes = [];
  const collectAttributes = (node) => {
    if (
      ts.isJsxAttribute(node) &&
      (node.name.text === 'className' || node.name.text === 'class')
    ) {
      attributes.push(node.initializer);
    }
    ts.forEachChild(node, collectAttributes);
  };
  collectAttributes(sourceFile);

  const sourceOffsetForLiteral = (node, valueIndex) => {
    const nodeStart = node.getStart(sourceFile);
    let rawStart = nodeStart + 1;
    let rawEnd = node.getEnd();

    if (
      ts.isStringLiteral(node) ||
      node.kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral ||
      node.kind === ts.SyntaxKind.TemplateTail
    ) {
      rawEnd -= 1;
    } else if (
      node.kind === ts.SyntaxKind.TemplateHead ||
      node.kind === ts.SyntaxKind.TemplateMiddle
    ) {
      rawEnd -= 2;
    }

    let cookedIndex = 0;
    for (let rawIndex = rawStart; rawIndex < rawEnd;) {
      const sourceIndex = rawIndex;
      let outputLength = 1;

      if (original[rawIndex] === '\\') {
        rawIndex += 1;
        const escaped = original[rawIndex];

        if (escaped === '\n' || escaped === '\r') {
          if (escaped === '\r' && original[rawIndex + 1] === '\n') {
            rawIndex += 2;
          } else {
            rawIndex += 1;
          }
          outputLength = 0;
        } else if (escaped === 'x') {
          rawIndex += 3;
        } else if (escaped === 'u') {
          if (original[rawIndex + 1] === '{') {
            const close = original.indexOf('}', rawIndex + 2);
            const codePoint = Number.parseInt(
              original.slice(rawIndex + 2, close),
              16,
            );
            outputLength = codePoint > 0xffff ? 2 : 1;
            rawIndex = close + 1;
          } else {
            rawIndex += 5;
          }
        } else {
          rawIndex += 1;
        }
      } else {
        rawIndex += 1;
      }

      if (cookedIndex + outputLength > valueIndex) return sourceIndex;
      cookedIndex += outputLength;
    }

    return rawEnd;
  };

  const values = [];
  for (const initializer of attributes) {
    if (!initializer) continue;
    const expression = ts.isJsxExpression(initializer)
      ? initializer.expression
      : initializer;
    if (!expression) continue;

    const visitedBindings = new Set();
    const visitedProperties = new Set();
    const collectValues = (node) => {
      if (ts.isConditionalExpression(node)) {
        collectValues(node.whenTrue);
        collectValues(node.whenFalse);
        return;
      }

      if (
        ts.isPropertyAccessExpression(node) &&
        node.name.text === 'className' &&
        ts.isIdentifier(node.expression)
      ) {
        const binding = resolveBinding(node.expression);
        const objectInitializer = binding?.initializer &&
          ts.isObjectLiteralExpression(ts.skipParentheses(binding.initializer))
          ? ts.skipParentheses(binding.initializer)
          : null;

        if (objectInitializer) {
          const isClassNameProperty = (property) => {
            if (
              ts.isPropertyAssignment(property) ||
              ts.isMethodDeclaration(property) ||
              ts.isGetAccessorDeclaration(property)
            ) {
              const name = property.name;
              return (
                (ts.isIdentifier(name) ||
                  ts.isStringLiteral(name) ||
                  ts.isNumericLiteral(name)) &&
                name.text === 'className'
              );
            }
            return (
              ts.isShorthandPropertyAssignment(property) &&
              property.name.text === 'className'
            );
          };

          // Object spread follows JavaScript's last-write-wins semantics.
          // Walk backwards so a later explicit property or spread wins.
          const findClassNameProperty = (object, visitedObjects = new Set()) => {
            if (visitedObjects.has(object)) return null;
            visitedObjects.add(object);

            for (let index = object.properties.length - 1; index >= 0; index--) {
              const candidate = object.properties[index];
              if (isClassNameProperty(candidate)) {
                return { property: candidate, owner: object };
              }

              if (ts.isSpreadAssignment(candidate)) {
                const spreadExpression = ts.skipParentheses(candidate.expression);
                let spreadObject = ts.isObjectLiteralExpression(spreadExpression)
                  ? spreadExpression
                  : null;

                if (!spreadObject && ts.isIdentifier(spreadExpression)) {
                  const spreadBinding = resolveBinding(spreadExpression);
                  const spreadInitializer = spreadBinding?.initializer
                    ? ts.skipParentheses(spreadBinding.initializer)
                    : null;
                  if (spreadInitializer && ts.isObjectLiteralExpression(spreadInitializer)) {
                    spreadObject = spreadInitializer;
                  }
                }

                // An unresolved later spread may override className. Do not
                // report an earlier value that may not be the effective one.
                if (!spreadObject) return { unknown: true };

                const spreadProperty = findClassNameProperty(
                  spreadObject,
                  visitedObjects,
                );
                if (spreadProperty) return spreadProperty;
              }
            }
            return null;
          };

          const resolvedProperty = findClassNameProperty(objectInitializer);
          const property = resolvedProperty?.property;
          if (
            property &&
            !resolvedProperty.unknown &&
            !visitedProperties.has(property)
          ) {
            visitedProperties.add(property);
            if (ts.isPropertyAssignment(property)) {
              collectValues(property.initializer);
            } else if (ts.isShorthandPropertyAssignment(property)) {
              collectValues(property.name);
            } else {
              collectValues(property);
            }
          }
          return;
        }
      }

      if (ts.isIdentifier(node)) {
        const binding = resolveBinding(node);
        if (binding && !visitedBindings.has(binding)) {
          visitedBindings.add(binding);
          collectValues(binding.initializer);
          return;
        }
      }

      if (
        ts.isStringLiteral(node) ||
        node.kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral ||
        node.kind === ts.SyntaxKind.TemplateHead ||
        node.kind === ts.SyntaxKind.TemplateMiddle ||
        node.kind === ts.SyntaxKind.TemplateTail
      ) {
        values.push({
          value: node.text,
          sourceOffset: (index) => sourceOffsetForLiteral(node, index),
        });
        return;
      }

      ts.forEachChild(node, collectValues);
    };
    collectValues(expression);
  }

  return values;
}
const STYLE_COLOR_PROPERTY = new RegExp(
  `\\b(?:color|background|backgroundColor|borderColor|borderTopColor|borderRightColor|borderBottomColor|borderLeftColor|outlineColor|textDecorationColor|caretColor|accentColor|fill|stroke|stopColor|floodColor|lightingColor|boxShadow|textShadow)\\s*:\\s*['"\`]\\s*(?:#[0-9a-fA-F]{3,8}\\b|${COLOR_FUNCTION}\\(|(?:${ARBITRARY_NAMED_COLORS.join('|')})\\b)`,
  'g',
);

// Style-object values, quoted or numeric. The first defined group is the text.
const STYLE_TYPOGRAPHY_PROPERTY =
  /\b(?:fontSize|fontWeight|lineHeight|letterSpacing|fontFamily)\s*:\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`|([0-9]*\.?[0-9]+))/g;
const STYLE_RADIUS_PROPERTY =
  /\bborderRadius\s*:\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`|([0-9]*\.?[0-9]+))/g;
const STYLE_SHADOW_PROPERTY =
  /\bboxShadow\s*:\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g;

const styleValue = (match) => match[1] ?? match[2] ?? match[3] ?? match[4];

const isTokenValue = (value) =>
  /^\s*(?:var\(|inherit|initial|unset|revert|normal)/.test(value);

// The text after the first top-level comma in every balanced `var(--token, …)`.
// A fallback is a real value when the token is missing, so it is judged too.
function varFallbacks(value) {
  const fallbacks = [];
  for (let index = 0; index < value.length; index++) {
    if (!value.startsWith('var(', index)) continue;
    let depth = 0;
    let comma = -1;
    for (let cursor = index + 4; cursor < value.length; cursor++) {
      const char = value[cursor];
      if (char === '(') {
        depth += 1;
      } else if (char === ')') {
        if (depth === 0) {
          if (comma !== -1) fallbacks.push(value.slice(comma + 1, cursor));
          break;
        }
        depth -= 1;
      } else if (char === ',' && depth === 0 && comma === -1) {
        comma = cursor;
      }
    }
  }
  return fallbacks.join(' ');
}

// The value with every balanced `var(...)` call removed, so a colour written
// beside a token reference is still visible.
function withoutVarCalls(value) {
  let output = '';
  for (let index = 0; index < value.length;) {
    if (!value.startsWith('var(', index)) {
      output += value[index];
      index += 1;
      continue;
    }
    let depth = 0;
    let cursor = index + 4;
    for (; cursor < value.length; cursor++) {
      if (value[cursor] === '(') {
        depth += 1;
      } else if (value[cursor] === ')') {
        if (depth === 0) break;
        depth -= 1;
      }
    }
    index = cursor + 1;
  }
  return output;
}

const isPrimitivePath = (path) => {
  const normalized = path.split(sep).join('/');
  return PRIMITIVE_DIRS.some((dir) => normalized.startsWith(`${dir}/`));
};

// ── Findings ─────────────────────────────────────────────────

const toFinding = (file, line, ruleId, message) => ({
  file,
  line,
  ruleId,
  message,
});

// ── Sources ──────────────────────────────────────────────────

// Every CSS file behind one configured path, or null when the path is gone.
function collectCssFiles(target) {
  const absolute = join(repoRoot, target);
  if (!existsSync(absolute)) return null;
  if (statSync(absolute).isFile()) {
    return absolute.endsWith('.css') ? [absolute] : [];
  }
  const found = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = join(absolute, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectCssFiles(relative(repoRoot, child)));
    } else if (entry.name.endsWith('.css')) {
      found.push(child);
    }
  }
  return found;
}

// The comments are replaced by spaces, so the line numbers of the code that
// follows them stay the same.
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  );
}

function lineOf(text, offset) {
  let line = 1;
  for (let i = 0; i < offset; i++) {
    if (text[i] === '\n') line++;
  }
  return line;
}

// ── Token values ─────────────────────────────────────────────

const tokenValues = new Map();

// The colour a token resolves to, or null when it does not resolve to one.
function resolveHex(name, seen = new Set()) {
  if (seen.has(name)) return null;
  seen.add(name);
  const value = tokenValues.get(name);
  if (value === undefined) return null;
  const reference = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value);
  if (reference) return resolveHex(reference[1], seen);
  const hex = /^#([0-9a-fA-F]{3,8})$/.exec(value);
  return hex ? `#${hex[1].toLowerCase()}` : null;
}

// ── CSS scanning ─────────────────────────────────────────────

// Declarations, including the ones whose value spans several lines.
function findDeclarations(code) {
  const declarations = [];
  const pattern = /(?<=^|[;{}])\s*([-a-zA-Z][\w*-]*)\s*:\s*([^;{}]*)(?=[;}])/gm;
  for (const match of code.matchAll(pattern)) {
    const property = match[1];
    const value = match[2].replace(/\s+/g, ' ').trim();
    const offset = match.index + match[0].indexOf(property);
    declarations.push({ property, value, line: lineOf(code, offset) });
  }
  return declarations;
}

// A match per offending token, so two bypasses on one line are two findings.
function matchesOf(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => match[0]);
}

function scanCss(file, css) {
  const findings = [];
  const code = stripComments(css);
  const primitive = isPrimitivePath(file);
  const push = (line, ruleId, message) =>
    findings.push(toFinding(file, line, ruleId, message));

  for (const rule of CSS_RULES) {
    code.split('\n').forEach((text, index) => {
      const matches = matchesOf(text, new RegExp(rule.pattern.source, 'g'));
      for (const match of matches) {
        push(index + 1, rule.id, `${rule.message} (${match})`);
      }
    });
  }

  for (const { property, value, line } of findDeclarations(code)) {
    if (primitive) continue;

    const customProperty = property.startsWith('--');

    if (customProperty) {
      // A plain alias is a token reference, but a fallback inside
      // `var(--token, <fallback>)` is a literal colour when the token is
      // missing. Only the fallbacks are inspected so a `color-mix(...)` built
      // from tokens in `theme.css` stays valid.
      const referencesToken = /\bvar\(/.test(value);
      const outside = referencesToken ? withoutVarCalls(value) : value;
      const rawOutside =
        /#[0-9a-fA-F]{3,8}\b/.test(outside) || NAMED_COLOR_VALUE.test(outside);
      if (LITERAL_COLOR.test(varFallbacks(value)) || rawOutside) {
        push(
          line,
          'raw-token-definition',
          'raw token definition — define the token in the design-system token sources',
        );
      }
      continue;
    }

    for (const match of matchesOf(value, /#(?:[0-9a-fA-F]{3,8})\b/g)) {
      push(
        line,
        'raw-hex',
        `raw hex colour — read the colour from a design token (${match})`,
      );
    }

    // `var(--color-white)` is a token reference; `white` inside the custom
    // property name is not a raw colour. A fallback or a literal beside the
    // token still is.
    const namedColourText = /\bvar\(/.test(value)
      ? `${varFallbacks(value)} ${withoutVarCalls(value)}`
      : value;
    if (
      new RegExp(COLOR_PROPERTY).test(property) &&
      NAMED_COLOR_VALUE.test(namedColourText)
    ) {
      push(
        line,
        'raw-color-declaration',
        `named CSS colour in a ${property} declaration — use a design token`,
      );
    }

    for (const match of matchesOf(
      value,
      new RegExp(`${COLOR_FUNCTION}\\(`, 'g'),
    )) {
      push(
        line,
        'raw-color-function',
        `raw colour function — use a design token (${match})`,
      );
    }

    if (
      new RegExp(TYPOGRAPHY_PROPERTY).test(property) &&
      !/\bvar\(/.test(value) &&
      value !== '0' &&
      !COLOR_KEYWORDS.has(value.toLowerCase())
    ) {
      push(
        line,
        'raw-typography-declaration',
        `raw ${property} value in CSS — use a typography token`,
      );
    }

    if (new RegExp(RADIUS_PROPERTY).test(property) && RAW_LENGTH.test(value)) {
      push(
        line,
        'raw-radius-declaration',
        'raw border-radius value — use the approved radius token',
      );
    }

    if (
      new RegExp(SHADOW_PROPERTY).test(property) &&
      (RAW_LENGTH.test(value) || LITERAL_COLOR.test(value))
    ) {
      push(
        line,
        'raw-shadow-declaration',
        'raw box-shadow value — use the approved shadow token',
      );
    }

    if (new RegExp(SPACING_PROPERTY).test(property) && RAW_LENGTH.test(value)) {
      push(
        line,
        'raw-spacing-declaration',
        `raw ${property} value — use a spacing or sizing token`,
      );
    }
  }

  return findings;
}

// ── Source scanning ──────────────────────────────────────────

function stripSourceComments(source) {
  const output = source.split('');
  let state = 'code';

  for (let index = 0; index < source.length; index++) {
    const current = source[index];
    const next = source[index + 1];

    if (state === 'code') {
      if (current === "'" || current === '"' || current.charCodeAt(0) === 96) {
        state = current;
      } else if (current === '/' && next === '/') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'line-comment';
      } else if (current === '/' && next === '*') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'block-comment';
      }
      continue;
    }

    if (state === 'line-comment') {
      if (current === '\n') {
        state = 'code';
      } else {
        output[index] = ' ';
      }
      continue;
    }

    if (state === 'block-comment') {
      if (current === '*' && next === '/') {
        output[index] = ' ';
        output[index + 1] = ' ';
        index++;
        state = 'code';
      } else if (current !== '\n') {
        output[index] = ' ';
      }
      continue;
    }

    if (current === '\\') {
      index++;
      continue;
    }
    if (current === state) state = 'code';
  }

  return output.join('');
}

function scanSource(file, original) {
  const findings = [];
  const primitive = isPrimitivePath(file);
  const code = stripSourceComments(original);

  code.split('\n').forEach((line, index) => {
    for (const rule of SOURCE_RULES) {
      if (rule.id === 'raw-hex' && primitive) continue;
      rule.pattern.lastIndex = 0;
      for (const match of line.matchAll(rule.pattern)) {
        findings.push(
          toFinding(file, index + 1, rule.id, `${rule.message} (${match[0]})`),
        );
      }
    }
  });

  for (const { value, sourceOffset } of collectClassNameValues(file, original)) {
    for (const match of value.matchAll(CLASS_NAME_CSS_VARIABLE_PATTERN)) {
      findings.push(
        toFinding(
          file,
          lineOf(original, sourceOffset(match.index)),
          'css-variable-arbitrary',
          `direct CSS variable in a Tailwind arbitrary value — expose the value through a semantic @theme token or @utility (${match[0]})`,
        ),
      );
    }
  }

  for (const block of code.matchAll(STYLE_ATTRIBUTE)) {
    const body = block[1];
    const bodyStart = block.index + block[0].indexOf(body);
    const report = (match, ruleId, message) =>
      findings.push(
        toFinding(
          file,
          lineOf(code, bodyStart + match.index),
          ruleId,
          `${message} (${match[0].trim()})`,
        ),
      );

    for (const match of body.matchAll(STYLE_COLOR_PROPERTY)) {
      report(
        match,
        'inline-style-color',
        'raw colour in an inline style — use a semantic token class',
      );
    }

    for (const match of body.matchAll(STYLE_TYPOGRAPHY_PROPERTY)) {
      const value = styleValue(match);
      if (value === '0' || isTokenValue(value)) continue;
      report(
        match,
        'inline-style-typography',
        'raw typography value in an inline style — use a typography token class',
      );
    }

    for (const match of body.matchAll(STYLE_RADIUS_PROPERTY)) {
      const value = styleValue(match);
      if (value === '0' || isTokenValue(value) || /^[0-9.]+%$/.test(value)) {
        continue;
      }
      report(
        match,
        'inline-style-radius',
        'raw border radius in an inline style — use the approved radius token',
      );
    }

    for (const match of body.matchAll(STYLE_SHADOW_PROPERTY)) {
      const value = styleValue(match);
      if (value === '' || value === 'none' || isTokenValue(value)) {
        continue;
      }
      // A `var()` reference must not exempt the raw lengths or colours around
      // it: `0 1px 2px var(--color-primary)` is still a hand-written shadow.
      const withoutTokens = value.replace(/var\(\s*--[\w-]+/g, '');
      if (
        !RAW_LENGTH.test(withoutTokens) &&
        !LITERAL_COLOR.test(withoutTokens)
      ) {
        continue;
      }
      report(
        match,
        'inline-style-shadow',
        'raw box shadow in an inline style — use the approved shadow token',
      );
    }
  }

  return findings;
}

function collectSourceFiles(target) {
  const absolute = join(repoRoot, target);
  if (!existsSync(absolute)) return null;
  if (statSync(absolute).isFile()) {
    const extension = absolute.slice(absolute.lastIndexOf('.'));
    return SOURCE_EXTENSIONS.has(extension) ? [absolute] : [];
  }
  const found = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = join(absolute, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectSourceFiles(relative(repoRoot, child)));
    } else {
      const extension = entry.name.slice(entry.name.lastIndexOf('.'));
      if (SOURCE_EXTENSIONS.has(extension)) found.push(child);
    }
  }
  return found;
}

// ── Drift ────────────────────────────────────────────────────

// A trailing comment that states a hex must state the hex the token has.
function checkCommentDrift(file, css) {
  const findings = [];
  const declarations = /(--[\w-]+)\s*:\s*([^;]*);[ \t]*\/\*([\s\S]*?)\*\//g;
  for (const match of css.matchAll(declarations)) {
    const [, name, , comment] = match;
    const stated = comment.match(/#[0-9a-fA-F]{3,8}\b/);
    if (!stated) continue;
    const resolved = resolveHex(name);
    const line = lineOf(css, match.index);
    if (resolved === null) {
      findings.push(
        toFinding(
          file,
          line,
          'comment-drift',
          `comment states ${stated[0]} but ${name} does not resolve to a colour`,
        ),
      );
      continue;
    }
    if (resolved !== stated[0].toLowerCase()) {
      findings.push(
        toFinding(
          file,
          line,
          'comment-drift',
          `comment states ${stated[0]} but ${name} is ${resolved}`,
        ),
      );
    }
  }
  return findings;
}

// ── Allowlist ────────────────────────────────────────────────

// A temporary baseline for findings already tracked by an issue. Matching is
// exact — file, line and rule id — so a finding that moves or changes rule is
// reported again instead of being silently forgiven.
const ALLOWLIST_PATH = join(__dirname, 'token-check.allowlist.json');

const findingKey = (file, line, rule) => `${file}:${line}:${rule}`;

function allowlistEntryProblem(entry) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    return 'is not an object';
  }
  if (typeof entry.file !== 'string' || entry.file === '') {
    return 'needs a repository-relative file path';
  }
  if (!Number.isInteger(entry.line) || entry.line < 1) {
    return 'needs a positive line number';
  }
  if (typeof entry.rule !== 'string' || entry.rule === '') {
    return 'needs a rule id';
  }
  if (
    entry.count !== undefined &&
    (!Number.isInteger(entry.count) || entry.count < 1)
  ) {
    return 'needs a positive integer count';
  }
  if (!Number.isInteger(entry.issue) || entry.issue < 1) {
    return 'needs an issue number';
  }
  if (typeof entry.reason !== 'string' || entry.reason.trim() === '') {
    return 'needs a reason';
  }
  return null;
}

// Returns one allowance slot per baseline entry, keyed by file:line:rule. A
// malformed or missing allowlist is an input error: suppressing nothing
// silently would make the baseline look applied when it is not.
function loadAllowlist() {
  const path = process.env.TOKEN_CHECK_ALLOWLIST
    ? resolve(process.env.TOKEN_CHECK_ALLOWLIST)
    : ALLOWLIST_PATH;

  if (!existsSync(path)) {
    console.error(`token-check: allowlist not found: ${path}`);
    process.exit(2);
  }

  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    console.error(
      `token-check: allowlist is not valid JSON: ${path} (${error.message})`,
    );
    process.exit(2);
  }

  if (!Array.isArray(parsed)) {
    console.error(
      `token-check: allowlist must be a JSON array of entries: ${path}`,
    );
    process.exit(2);
  }

  // One slot per occurrence: a baseline entry forgives `count` findings (one
  // by default) with the same file:line:rule, so an extra utility added to an
  // already-baselined line is reported instead of riding along.
  const entries = new Map();
  parsed.forEach((entry, index) => {
    const problem = allowlistEntryProblem(entry);
    if (problem) {
      console.error(
        `token-check: allowlist entry ${index + 1} ${problem}: ${path}`,
      );
      process.exit(2);
    }
    const key = findingKey(entry.file, entry.line, entry.rule);
    const amount = entry.count ?? 1;
    const existing = entries.get(key);
    if (existing) existing.remaining += amount;
    else entries.set(key, { entry, remaining: amount });
  });
  return entries;
}

// ── Run ──────────────────────────────────────────────────────

const SOURCE_SCOPES = [
  'packages/design-system/src',
  'packages/ui/src',
  'packages/frontend-core/src',
  'apps/frontend/portal/src',
  'apps/backend/document-service/src/modules/pdf',
];
const SOURCE_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
]);

function main() {
  const failures = [];
  const isAnnotated = Boolean(process.env.GITHUB_ACTIONS);
  const allowlist = loadAllowlist();

  const tokenFiles = [];
  for (const dir of TOKEN_DIRS) {
    const files = collectCssFiles(dir);
    if (files === null) {
      console.error(`token-check: token source not found: ${dir}`);
      process.exit(2);
    }
    tokenFiles.push(...files);
  }

  for (const file of tokenFiles) {
    const css = readFileSync(file, 'utf8');
    for (const match of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      tokenValues.set(match[1], match[2].replace(/\s+/g, ' ').trim());
    }
  }

  let filesScanned = 0;
  for (const dir of CSS_DIRS) {
    const files = collectCssFiles(dir);
    if (files === null) {
      console.error(`token-check: CSS directory not found: ${dir}`);
      process.exit(2);
    }
    for (const file of files) {
      filesScanned++;
      const rel = relative(repoRoot, file).split(sep).join('/');
      failures.push(...scanCss(rel, readFileSync(file, 'utf8')));
    }
  }

  // Source-code counterpart of the CSS token gate. This replaces the former
  // check-design-token-usage.mjs so all design-token enforcement has one entry point.
  let sourceFilesScanned = 0;
  for (const scope of SOURCE_SCOPES) {
    const files = collectSourceFiles(scope);
    if (files === null) {
      console.error('token-check: source scope not found: ' + scope);
      process.exit(2);
    }
    for (const file of files) {
      sourceFilesScanned++;
      const rel = relative(repoRoot, file).split(sep).join('/');
      failures.push(...scanSource(rel, readFileSync(file, 'utf8')));
    }
  }

  const themeFile = join(repoRoot, THEME_SOURCE);
  failures.push(
    ...checkCommentDrift(
      relative(repoRoot, themeFile).split(sep).join('/'),
      readFileSync(themeFile, 'utf8'),
    ),
  );

  console.log(
    `token-check: ${filesScanned} CSS files and ${sourceFilesScanned} source files scanned, ${tokenValues.size} tokens loaded`,
  );

  const allowlisted = [];
  const unsuppressed = [];
  for (const failure of failures) {
    const slot = allowlist.get(
      findingKey(failure.file, failure.line, failure.ruleId),
    );
    if (slot && slot.remaining > 0) {
      slot.remaining -= 1;
      allowlisted.push(slot.entry);
    } else {
      unsuppressed.push(failure);
    }
  }

  if (allowlisted.length > 0) {
    const issues = [...new Set(allowlisted.map((entry) => entry.issue))];
    console.log(
      `token-check: ${allowlisted.length} allowlisted finding(s) (${issues
        .map((issue) => `#${issue}`)
        .join(', ')})`,
    );
  }

  if (unsuppressed.length > 0) {
    for (const failure of unsuppressed) {
      console.error(
        `fail  ${failure.file}:${failure.line}  ${failure.ruleId}: ${failure.message}`,
      );
      if (isAnnotated) {
        console.log(
          `::error file=${failure.file},line=${failure.line},title=Design token ${failure.ruleId}::${failure.message}`,
        );
      }
    }
    process.exit(1);
  }

  console.log('token-check: OK');
}

if (require.main === module) main();

module.exports = {
  CSS_NAMED_COLORS,
  CSS_RULES,
  SOURCE_RULES,
  isPrimitivePath,
  scanCss,
  scanSource,
};
