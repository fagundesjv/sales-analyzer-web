import {cp,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Identical local assets for Next development and the precompiled production package.
export async function preparePdfAssets(publicRoot) {
  const source=fileURLToPath(new URL('../node_modules/pdfjs-dist/',import.meta.url));
  const target=join(publicRoot,'assets/pdf');
  await mkdir(target,{recursive:true});
  for(const name of ['cmaps','standard_fonts','wasm','iccs','LICENSE'])
    await cp(join(source,name),join(target,name),{recursive:true});
}
