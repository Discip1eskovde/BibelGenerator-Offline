// Downloads the built-in Bibles from Beblia/Holy-Bible-XML-Format and converts them to compact JSON.
// Usage: node tools/fetch-bibles.mjs   (only needed to add or refresh a translation)
import { writeFileSync, mkdirSync } from 'node:fs';
import { xmlToBible } from '../src/xml.js';

const BASE = 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/';
const VERSIONS = [
  ['SFB15', 'sv', 'Folkbibeln 2015', 'SFB15', 'SwedishSFBBible'],
  ['B2000', 'sv', 'Bibel 2000', 'B2000', 'Swedish2000Bible'],
  ['SFB98', 'sv', 'Folkbibeln 1998', 'SFB98', 'SwedishFolkBible'],
  ['NUB', 'sv', 'nuBibeln', 'NUB', 'Swedish2015Bible'],
  ['SV1917', 'sv', '1917 års översättning', '1917', 'SwedishBible'],
  ['KXII', 'sv', 'Karl XII (1873)', 'K XII', 'Swedish1873Bible'],
  ['AVD', 'ar', 'فان دايك (AVD)', 'AVD', 'ArabicAVDBible'],
  ['KEH', 'ar', 'كتاب الحياة (KEH)', 'KEH', 'ArabicBible'],
  ['ERV-AR', 'ar', 'المبسطة (ERV)', 'ERV', 'ArabicERVBible'],
  ['GNA', 'ar', 'المشتركة (GNA)', 'GNA', 'ArabicGNABible'],
  ['JAB', 'ar', 'اليسوعية', 'JAB', 'Arabic2018Bible'],
  ['SAB', 'ar', 'الشريف (SAB)', 'SAB', 'ArabicSABBible'],
  ['NKJV', 'en', 'New King James Version', 'NKJV', 'EnglishNKJBible'],
  ['NIV', 'en', 'New International Version', 'NIV', 'EnglishNIVBible'],
  ['ESV', 'en', 'English Standard Version', 'ESV', 'EnglishESVBible'],
  ['KJV', 'en', 'King James Version', 'KJV', 'EnglishKJBible'],
  ['NLT', 'en', 'New Living Translation', 'NLT', 'EnglishNLTBible'],
];

mkdirSync('bibles', { recursive: true });
const index = [];
for (const [id, lang, name, short, file] of VERSIONS) {
  const res = await fetch(BASE + file + '.xml');
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const books = xmlToBible(await res.text());
  const nBooks = Object.keys(books).length;
  const nVerses = Object.values(books).flatMap(Object.values).reduce((n, c) => n + c.length, 0);
  writeFileSync(`bibles/${id}.json`, JSON.stringify(books));
  index.push({ id, lang, name, short });
  console.log(id.padEnd(7), nBooks, 'books', nVerses, 'verses');
}
writeFileSync('bibles/index.json', JSON.stringify(index, null, 1));
