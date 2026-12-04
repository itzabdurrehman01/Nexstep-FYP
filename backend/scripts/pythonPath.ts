/**
 * Python interpreter for test scripts that call the ML code in ml/src.
 * The ML code needs numpy, which lives in the workspace virtualenv rather than
 * the system Python, so prefer $PYTHON, then that virtualenv, then `python`.
 */
import { existsSync } from 'fs';
import path from 'path';

// The virtualenv may sit in the repo root or one level above it (D:\FYP\.venv-py312).
const VENV_PYTHONS = ['.venv-py312', '.venv'].flatMap((dir) => ['..', '../..'].flatMap((up) => [
  path.resolve(process.cwd(), up, dir, 'Scripts', 'python.exe'),
  path.resolve(process.cwd(), up, dir, 'bin', 'python'),
]));

export const PYTHON = process.env.PYTHON || VENV_PYTHONS.find((p) => existsSync(p)) || 'python';

/** The website package, next to the backend in the repo. */
export const FRONTEND_DIR = path.resolve(process.cwd(), '..', 'frontend');
