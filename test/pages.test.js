import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const pages = ['index.html', 'solutions.html', 'process.html', 'estimate.html'];
const read = file => readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8');

test('every local link, image, script and video on every page exists', () => {
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/(?:href|src|poster)="(\.\/[^"]*)"/g)) {
      const [path, hash] = target.split('#');
      const file = path === './' ? 'index.html' : path.slice(2);
      assert.ok(existsSync(new URL(`../dist/${file}`, import.meta.url)), `${page} points to missing ${target}`);
      if (hash) assert.ok(read(file).includes(`id="${hash}"`), `${page} points to missing section ${target}`);
    }
    for (const [, hash] of read(page).matchAll(/href="#([\w-]+)"/g)) {
      assert.ok(read(page).includes(`id="${hash}"`), `${page} points to missing section #${hash}`);
    }
  }
});

test('the homepage leaves solutions and the estimator to their own pages', () => {
  const home = read('index.html');
  assert.ok(!/solutions\.html#|id="chambers"|estimate-band/.test(home));
  assert.ok(home.includes('href="./solutions.html"') && home.includes('href="./estimate.html"'));
});

test('products in the homepage 3D room match the solutions page', () => {
  const solutions = read('solutions.html');
  const scene = readFileSync(new URL('../src/cold-burst.js', import.meta.url), 'utf8');
  const products = [...scene.matchAll(/\{ id: '([\w-]+)',.*? name: '(.*?)', temp: '(.*?)'/g)];
  assert.equal(products.length, 4);
  for (const [, id, name, range] of products) {
    const card = solutions.slice(solutions.indexOf(`id="${id}"`)).split('</button>')[0];
    assert.ok(card.includes(name), `${id}: name differs`);
    assert.ok(card.includes(`<i></i>${range}</span>`), `${id}: temperature differs`);
  }
});
