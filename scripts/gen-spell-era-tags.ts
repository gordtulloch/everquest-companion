/**
 * Which era banner each spell page carries → src/main/data/spellEraTags.json.
 * Reads the committed wikitext cache of `scrape:spells`; sends no requests.
 *
 *   npm run gen:spell-era-tags
 */
import { readdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { parsePageEraTag } from '../src/main/itemLookupParse'
import { pageEraKey } from '../src/main/pageEraDb'

const here = dirname(fileURLToPath(import.meta.url))
const cacheDir = resolve(here, 'sources/cache/spells')
const tags = new Map<string, string>()
for (const file of readdirSync(cacheDir).filter((f) => f.endsWith('.wikitext'))) {
  const wikitext = readFileSync(resolve(cacheDir, file), 'utf8')
  const name = /\|[ \t]*spellname[ \t]*=[ \t]*([^\n|}]+)/.exec(wikitext)?.[1].trim()
  const tag = parsePageEraTag(wikitext)
  if (name && tag && tag.toLowerCase() !== 'classic') tags.set(pageEraKey(name), tag)
}
const sorted = Object.fromEntries([...tags].sort((a, b) => a[0].localeCompare(b[0])))
writeFileSync(resolve(here, '../src/main/data/spellEraTags.json'), `${JSON.stringify(sorted, null, 2)}\n`)
console.log(`Wrote ${String(tags.size)} spell era tags`)
