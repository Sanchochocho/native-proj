// Static checks over the source tree: catch problems that the Metro bundle does not report.
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

function listJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listJs(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

const FILES = [path.join(ROOT, 'App.js'), ...listJs(SRC)];
const GLOBALS = new Set([
  'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Promise', 'Math', 'Date', 'Number', 'String',
  'Object', 'Array', 'Set', 'Map', 'JSON', 'Error', 'Boolean', 'require', 'process', 'fetch', 'AbortController', 'module',
  'exports', 'undefined', 'NaN', 'Infinity', 'parseInt', 'parseFloat', 'encodeURIComponent', 'globalThis', '__DEV__', 'isNaN',
]);

const rel = (file) => path.relative(ROOT, file).replace(/\\/g, '/');

describe('static source checks', () => {
  test.each(FILES.map((file) => [rel(file), file]))('%s has no undefined identifiers', (_name, file) => {
    const code = fs.readFileSync(file, 'utf8');
    const ast = parse(code, { sourceType: 'module', plugins: ['jsx'] });
    const missing = new Set();
    traverse(ast, {
      ReferencedIdentifier(p) {
        const { name } = p.node;
        if (p.isJSXIdentifier() && /^[a-z]/.test(name)) return;
        if (!p.scope.hasBinding(name, true) && !GLOBALS.has(name)) missing.add(`${name} (line ${p.node.loc.start.line})`);
      },
    });
    expect([...missing]).toEqual([]);
  });

  test('every required asset exists on disk', () => {
    const missing = [];
    for (const file of FILES) {
      const code = fs.readFileSync(file, 'utf8');
      for (const match of code.matchAll(/require\('(\.{1,2}\/[^']+\.(?:png|wav|gif|jpg))'\)/g)) {
        if (!fs.existsSync(path.resolve(path.dirname(file), match[1]))) missing.push(`${rel(file)} -> ${match[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  test('every icon has a picture and every icon name exists', () => {
    const registry = fs.readFileSync(path.join(SRC, 'utils/icons.js'), 'utf8');
    const names = new Set([...registry.matchAll(/^ {2}(\w+): require/gm)].map((match) => match[1]));
    const files = fs.readdirSync(path.join(ROOT, 'assets/icons/ui')).map((file) => path.basename(file, '.png'));
    expect([...names].sort()).toEqual(files.sort());
    const unknown = [];
    for (const file of FILES) {
      const code = fs.readFileSync(file, 'utf8');
      const used = [
        ...code.matchAll(/\b(?:icon|symbol)(?:=|: )['"](\w+)['"]/g),
        ...code.matchAll(/<(?:Icon|FloatingMark)\b[^>]*? name="(\w+)"/g),
        ...code.matchAll(/['"](fx_\w+)['"]/g),
      ];
      for (const match of used) if (!names.has(match[1])) unknown.push(`${rel(file)} -> ${match[1]}`);
    }
    expect(unknown).toEqual([]);
  });

  test('no emoji is left in the interface', () => {
    // The title of a system notification is plain text, a picture cannot go there.
    const allowed = { 'src/services/ReminderService.js': 1 };
    const found = [];
    for (const file of FILES) {
      const marks = fs.readFileSync(file, 'utf8').match(/[\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u3030]|\p{Emoji_Presentation}/gu) || [];
      if (marks.length > (allowed[rel(file)] || 0)) found.push(`${rel(file)}: ${marks.join(' ')}`);
    }
    expect(found).toEqual([]);
  });

  test('every navigate() target is a registered route', () => {
    const navSource = ['navigation/RootNavigator.js', 'navigation/MainTabs.js']
      .map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
    const routes = new Set([...navSource.matchAll(/\.Screen name="(\w+)"/g)].map((m) => m[1]));
    const unknown = [];
    for (const file of FILES) {
      const code = fs.readFileSync(file, 'utf8');
      for (const match of code.matchAll(/navigate\('(\w+)'/g)) if (!routes.has(match[1])) unknown.push(`${rel(file)} -> ${match[1]}`);
    }
    expect(unknown).toEqual([]);
  });

  test('app.json icons and splash exist', () => {
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;
    for (const asset of [app.icon, app.splash.image, app.android.adaptiveIcon.foregroundImage]) {
      expect(fs.existsSync(path.join(ROOT, asset))).toBe(true);
    }
  });
});
