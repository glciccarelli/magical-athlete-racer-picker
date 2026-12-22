// Genera data/racers.js, data/interactions.js y assets/racers/ desde el repo de
// terceros (solo lectura). Uso: node tools/import-racers.mjs [carpeta]
// Necesita cwebp (brew install webp). Solo hace falta si cambian los datos.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = process.argv[2] || join(ROOT, 'Magical-Athlete-Racers');
const MAX_WIDTH = 600;

const script = readFileSync(join(SOURCE, 'script.js'), 'utf8');
const dataOnly = script.slice(0, script.indexOf('const allAthletes'));
if (!dataOnly) throw new Error('No encontré los datos en script.js');
const source = vm.runInNewContext(
  `${dataOnly.replace(/\/\*[^*]*$/, '')}
  ;({base: athletes, 'second-wind': expansionAthletes, 'extra-mile': extraMileAthletes, interactions: interactionData})`);

const slug = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const pngWidth = file => readFileSync(file).readUInt32BE(16);

const racers = [];
for (const set of ['base', 'second-wind', 'extra-mile']) {
  mkdirSync(join(ROOT, 'assets/racers', set), {recursive: true});
  for (const a of source[set]) {
    const id = slug(a.name);
    const image = `assets/racers/${set}/${id}.webp`;
    const input = join(SOURCE, a.image);
    const resize = pngWidth(input) > MAX_WIDTH ? ['-resize', String(MAX_WIDTH), '0'] : [];
    execFileSync('cwebp', ['-quiet', '-q', '82', ...resize, input, '-o', join(ROOT, image)]);
    racers.push({id, name: a.name, set, power: a.power, rule: a.ability, image});
  }
}

const idByName = new Map(racers.map(r => [r.name, r.id]));
const seen = new Map();
const interactions = source.interactions.map(({racers: names, category, text}) => {
  // "Lead Racer" no es un corredor: esa nota queda como regla general de Copycat.
  const ids = [...names].filter(n => n !== 'Lead Racer').map(n => {
    if (!idByName.has(n)) throw new Error(`Interacción con un corredor desconocido: ${n}`);
    return idByName.get(n);
  });
  const key = ids.join('+');
  const count = (seen.get(key) || 0) + 1;
  seen.set(key, count);
  return {id: count > 1 ? `${key}#${count}` : key, racers: ids, general: category === 'General' || ids.length === 1, text};
});

const write = (file, name, rows) => writeFileSync(join(ROOT, file),
  `// Generado por tools/import-racers.mjs. No editar a mano.\nexport const ${name} = [\n${rows.map(r => '  ' + JSON.stringify(r)).join(',\n')}\n];\n`);
write('data/racers.js', 'RACERS', racers);
write('data/interactions.js', 'INTERACTIONS', interactions);
console.log(`${racers.length} corredores, ${interactions.length} interacciones`);
