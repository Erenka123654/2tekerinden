// Testler için bellekte çalışan D1: Node'un SQLite'ı üzerinde D1'in kullanılan kısmı (prepare/bind/first/all/run/batch).
import { DatabaseSync } from 'node:sqlite';

export function fakeD1() {
  const sqlite = new DatabaseSync(':memory:');
  const statement = (sql, params = []) => {
    const rows = () => sqlite.prepare(sql).all(...params);
    return {
      bind: (...values) => {
        if (values.includes(undefined)) throw new TypeError(`D1 undefined kabul etmez: ${sql}`);
        return statement(sql, values);
      },
      all: async () => ({ results: rows() }),
      run: async () => ({ results: rows() }),
      first: async () => rows()[0] ?? null,
      rows
    };
  };
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      sqlite.exec('BEGIN');
      try {
        const out = list.map((s) => ({ results: s.rows() }));
        sqlite.exec('COMMIT');
        return out;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    // Tüm satırlar düz metin olarak (şifreleme denetimi için)
    dump: () => ['listings', 'sellers', 'reservations', 'fits', 'payments', 'limits'].map((t) => {
      try { return JSON.stringify(sqlite.prepare(`SELECT * FROM ${t}`).all()); } catch { return ''; }
    }).join('\n')
  };
}
