// Words, helper questions and dares, read once from plain text files so anyone can edit them.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATS } from '../public/js/shared.js';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const lines = p => readFileSync(here(p), 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));

export function loadBank() {
  const words = {};
  for (const c of CATS) words[c.id] = [...new Set(lines(`./words/${c.id}.txt`))];

  const questions = {};
  for (const f of readdirSync(here('./questions'))) {
    const all = lines(`./questions/${f}`);
    questions[f.replace('.txt', '')] = {
      useful: all.filter(s => !s.startsWith('*')),
      silly: all.filter(s => s.startsWith('*')).map(s => s.slice(1).trim()),
    };
  }
  return { words, questions, dares: lines('./dares.txt') };
}
