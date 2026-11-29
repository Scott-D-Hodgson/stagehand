import { open, unlink } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';

/*
Creates a result file without overwriting an existing path.
---
Inputs: The requested path and validated result document.
---
Output: The path actually written, with a counter when necessary.
*/
export async function writeResultFile(requestedPath: string, result: unknown): Promise<string> {
  const extension = extname(requestedPath);
  const name = basename(requestedPath, extension);
  const directory = dirname(requestedPath);
  const content = `${JSON.stringify(result, null, 2)}\n`;
  for (let counter = 0; counter < 10000; counter += 1) {
    const path = counter === 0 ? requestedPath : join(directory, `${name} (${counter})${extension}`);
    let file;
    try {
      file = await open(path, 'wx', 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        continue;
      }
      throw error;
    }
    try {
      await file.writeFile(content, 'utf8');
      await file.close();
      return path;
    } catch (error) {
      try {
        await file.close();
      } finally {
        await unlink(path);
      }
      throw error;
    }
  }
  throw new Error('No available result filename.');
}
