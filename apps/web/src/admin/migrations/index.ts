import * as migration_20261225_160139_initial from './20261225_160139_initial';

export const migrations = [
  {
    up: migration_20261225_160139_initial.up,
    down: migration_20261225_160139_initial.down,
    name: '20261225_160139_initial'
  },
];
