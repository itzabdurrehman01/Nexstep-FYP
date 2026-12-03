/**
 * Python interpreter for test scripts that call the ML code in ml/src.
 * The ML code needs numpy, which lives in the workspace virtualenv rather than
 * the system Python, so prefer $PYTHON, then that virtualenv, then `python`.
 */
import { existsSync } from 'fs';
import path from 'path';

const VENV_PYTHONS = ['.venv-py312', '.venv'].flatMap((dir) => [
  path.resolve(process.cwd(), '..', '..', dir, 'Scripts', 'python.exe'),
  path.resolve(process.cwd(), '..', '..', dir, 'bin', 'python'),
]);

export const PYTHON = process.env.PYTHON || VENV_PYTHONS.find((p) => existsSync(p)) || 'python';

/** The website package: the workspace folder name, or the older `../frontend` layout. */
export const FRONTEND_DIR = [
  path.resolve(process.cwd(), '..', '..', 'nexstep-frontend-main'),
  path.resolve(process.cwd(), '..', 'frontend'),
].find((p) => existsSync(p)) ?? path.resolve(process.cwd(), '..', 'frontend');
