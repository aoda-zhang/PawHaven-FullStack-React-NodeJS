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

test('intentional gate probe fails', () => {
  assert.fail('Intentional failure to verify that specialized checks are blocked after Unit Tests fail.');
});
