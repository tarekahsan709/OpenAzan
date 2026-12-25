import * as migration_20261225_150822_initial from './20261225_150822_initial';

export const migrations = [
  {
    up: migration_20261225_150822_initial.up,
    down: migration_20261225_150822_initial.down,
    name: '20261225_150822_initial'
  },
];
