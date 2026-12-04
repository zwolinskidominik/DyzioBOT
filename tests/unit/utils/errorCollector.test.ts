import { fingerprintOf } from '../../../src/utils/errorCollector';

describe('errorCollector fingerprint', () => {
  it('groups the same error with different IDs and numbers', () => {
    const a = fingerprintOf('Nie udało się wysłać na kanał 1563365697784913933 (próba 2)');
    const b = fingerprintOf('Nie udało się wysłać na kanał 881293681783623680 (próba 3)');
    expect(a).toBe(b);
  });

  it('groups Mongo ObjectIds', () => {
    expect(fingerprintOf('Brak dokumentu 64b7f0c2a1e4d3b2c1a09f87')).toBe(fingerprintOf('Brak dokumentu 5f1d7e3c9a8b7c6d5e4f3a21'));
  });

  it('keeps different errors apart', () => {
    expect(fingerprintOf('Timeout')).not.toBe(fingerprintOf('Missing Access'));
  });
});
