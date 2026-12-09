import { readdir, readFile } from 'node:fs/promises';

/** Runs a file operation; when the file or folder does not exist the result is `undefined`. */
async function unlessMissing(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

/** The content of a text file, or `undefined` when there is no such file. */
export function readIfPresent(file) {
  return unlessMissing(() => readFile(file, 'utf8'));
}

/** The names of the files in a folder, or `undefined` when there is no such folder. */
export function listIfPresent(dir) {
  return unlessMissing(() => readdir(dir));
}
