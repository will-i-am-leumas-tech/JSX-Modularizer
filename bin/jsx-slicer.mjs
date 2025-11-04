#!/usr/bin/env node
import { Command } from 'commander';
import { modularizeFile } from '../src/modularize.js';
import fs from 'fs';
import path from 'path';
import url from 'url';

const program = new Command();
program
  .name('modularize-jsx')
  .description('Split a large JSX component into modular components safely (no AI).')
  .option('-i, --in <file>', 'Input JSX/TSX file path')
  .option('--dry-run <file>', 'Parse and print analysis without writing changes')
  .option('-o, --out <dir>', 'Output directory (will be created if not exists)', './out')
  .option('--min-size <n>', 'Minimum AST size (nodes) to extract', '40')
  .option('--min-dupes <n>', 'Minimum duplicate occurrences to extract', '2')
  .option('--component-prefix <name>', 'Generated component name prefix', 'AutoPart')
  .option('--allow-singletons', 'Also extract big unique blocks (>= min-size), not just duplicates', false)
  .option('--keep-locals', 'Keep literals/identifiers as-is when hashing (less aggressive merging)', false)
  .option('--jsx-root <name>', 'Name of the default-exported component to process (optional)')
  .option('--print-plan', 'Print extraction plan to stdout', false)
  .option('--write', 'Write changes to disk (default true if --in is provided)', true)
  .version('0.1.0');

program.parse(process.argv);
const opts = program.opts();

async function run() {
  const input = opts.in || opts.dryRun;
  if (!input) {
    program.help();
    return;
  }
  const absIn = path.resolve(process.cwd(), input);
  if (!fs.existsSync(absIn)) {
    console.error('Input file not found:', absIn);
    process.exit(1);
  }
  const outDir = path.resolve(process.cwd(), opts.out);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const result = await modularizeFile({
    inputPath: absIn,
    outDir,
    minSize: Number(opts.minSize),
    minDupes: Number(opts.minDupes),
    componentPrefix: opts.componentPrefix,
    allowSingletons: Boolean(opts.allowSingletons),
    keepLocals: Boolean(opts.keepLocals),
    jsxRootName: opts.jsxRoot || null,
    printPlan: Boolean(opts.printPlan),
    write: Boolean(opts.in && opts.write !== false && !opts.dryRun)
  });

  if (opts.printPlan) {
    console.log(JSON.stringify(result.plan, null, 2));
  }
  if (result.warnings.length) {
    console.warn('\nWarnings:');
    for (const w of result.warnings) console.warn(' -', w);
  }
  console.log(`\nDone. Components: ${result.createdComponents.length}, Replacements: ${result.replacements}`);
  console.log(`Output written to: ${outDir}`);
}

run().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});
