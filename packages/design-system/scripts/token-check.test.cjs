const assert = require('node:assert/strict');
const test = require('node:test');

const { scanSource } = require('./token-check.cjs');

const scanCssVariableClasses = (source) =>
  scanSource('src/Example.tsx', source).filter(
    (finding) => finding.ruleId === 'css-variable-arbitrary',
  );

test('detects CSS variables in quoted className values', () => {
  const findings = scanCssVariableClasses(
    '<div className="min-h-[var(--hero-height)]" />',
  );

  assert.equal(findings.length, 1);
});

test('detects CSS variables after Tailwind underscore-encoded spaces', () => {
  const findings = scanCssVariableClasses(
    '<div className="w-[calc(100%_-_var(--sidebar-width))]" />',
  );

  assert.equal(findings.length, 1);
});

test('detects arbitrary-property class values', () => {
  const findings = scanCssVariableClasses(
    '<div className="[height:var(--hero-height)]" />',
  );

  assert.equal(findings.length, 1);
});

test('detects nested className expressions and template literals', () => {
  const findings = scanCssVariableClasses(
    '<div className={`text-[var(--color-primary)] ${cn({ hidden: !show })}`} />',
  );

  assert.equal(findings.length, 1);
});

test('follows local variables that contain class lists', () => {
  const findings = scanCssVariableClasses(`
    const imageClass = cn("text-[var(--color-primary)]");
    <img className={imageClass} />
  `);

  assert.equal(findings.length, 1);
});

test('does not report matching text in unrelated attributes', () => {
  const findings = scanCssVariableClasses(
    '<div title="Use w-[var(--sidebar-width)]" aria-label="h-[var(--height)]" />',
  );

  assert.equal(findings.length, 0);
});

test('does not report a variable used only as display text', () => {
  const findings = scanCssVariableClasses(`
    const label = "w-[var(--sidebar-width)]";
    <div title={label} />
  `);

  assert.equal(findings.length, 0);
});

test('follows object properties used through member expressions', () => {
  const findings = scanCssVariableClasses(`
    const item = { className: 'w-[var(--sidebar-width)]' };
    <div className={item.className} />
  `);
  assert.equal(findings.length, 1);
});

test('parses original JSX when a URL precedes the class attribute', () => {
  const findings = scanCssVariableClasses(
    '<div>https://example.com/path</div><div className="w-[var(--sidebar-width)]" />',
  );
  assert.equal(findings.length, 1);
});

test('detects Tailwind parenthesized CSS-variable shorthand', () => {
  const findings = scanCssVariableClasses('<div className="bg-(--my-color)" />');
  assert.equal(findings.length, 1);
});


test('resolves same-named class variables in their own lexical scopes', () => {
  const findings = scanCssVariableClasses([
    'function First() {',
    "  const classes = 'text-[var(--color-primary)]';",
    '  return <div className={classes} />;',
    '}',
    'function Second() {',
    "  const classes = 'w-full';",
    '  return <div className={classes} />;',
    '}',
  ].join('\n'));
  assert.equal(findings.length, 1);
});

test('does not recurse forever through a self-referencing className property', () => {
  const findings = scanCssVariableClasses([
    'const styles = {',
    '  className: (compact: boolean) =>',
    "    compact ? 'w-full' : styles.className(true),",
    '};',
    '<div className={styles.className(false)} />;',
  ].join('\n'));
  assert.equal(findings.length, 0);
});

test('resolves the selected object direct className property, not a nested one', () => {
  const findings = scanCssVariableClasses([
    'const item = {',
    "  nested: { className: 'w-full' },",
    "  className: 'text-[var(--color-primary)]',",
    '};',
    '<div className={item.className} />;',
  ].join('\n'));
  assert.equal(findings.length, 1);
});

test('does not treat a conditional predicate as a class value', () => {
  const findings = scanCssVariableClasses([
    "const label = 'w-[var(--sidebar-width)]';",
    "<div className={label ? 'w-full' : 'w-auto'} />;",
  ].join('\n'));
  assert.equal(findings.length, 0);
});

test('reports the actual line for a class in a multiline template literal', () => {
  const tick = String.fromCharCode(96);
  const findings = scanCssVariableClasses([
    'const classes = ' + tick,
    '  w-[var(--sidebar-width)]',
    tick + ';',
    '<div className={classes} />;',
  ].join('\n'));
  assert.equal(findings.length, 1);
  assert.equal(findings[0].line, 2);
});


test('maps escaped template line continuations to their physical source line', () => {
  const tick = String.fromCharCode(96);
  const findings = scanCssVariableClasses([
    'const classes = ' + tick + 'prefix\\',
    '  w-[var(--sidebar-width)]',
    tick + ';',
    '<div className={classes} />;',
  ].join('\n'));
  assert.equal(findings.length, 1);
  assert.equal(findings[0].line, 2);
});


test('does not resolve an outer class variable through a shadowing function parameter', () => {
  const findings = scanCssVariableClasses([
    "const label = 'w-[var(--sidebar-width)]';",
    'function Card({ label }) {',
    '  return <div className={label} />;',
    '}',
  ].join('\\n'));
  assert.equal(findings.length, 0);
});

test('resolves module-level class constants declared after the component', () => {
  const findings = scanCssVariableClasses([
    'function Card() {',
    '  return <div className={classes} />;',
    '}',
    "const classes = 'w-[var(--sidebar-width)]';",
  ].join('\\n'));
  assert.equal(findings.length, 1);
});

test('resolves className values supplied through object spreads', () => {
  const findings = scanCssVariableClasses([
    "const base = { className: 'text-[var(--color-primary)]' };",
    'const item = { ...base };',
    '<div className={item.className} />;',
  ].join('\\n'));
  assert.equal(findings.length, 1);
});

test('respects a later explicit className override after an object spread', () => {
  const findings = scanCssVariableClasses([
    "const base = { className: 'text-[var(--color-primary)]' };",
    "const item = { ...base, className: 'w-full' };",
    '<div className={item.className} />;',
  ].join('\\n'));
  assert.equal(findings.length, 0);
});

test('respects a later spread override of an earlier className property', () => {
  const findings = scanCssVariableClasses([
    "const base = { className: 'w-full' };",
    "const item = { className: 'text-[var(--color-primary)]', ...base };",
    '<div className={item.className} />;',
  ].join('\\n'));
  assert.equal(findings.length, 0);
});
