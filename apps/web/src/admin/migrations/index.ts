import * as migration_20261225_134044_initial from './20261225_134044_initial';

export const migrations = [
  {
    up: migration_20261225_134044_initial.up,
    down: migration_20261225_134044_initial.down,
    name: '20261225_134044_initial',
  },
];
