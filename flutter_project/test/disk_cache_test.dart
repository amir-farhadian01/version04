import 'dart:ffi';
import 'dart:io';

import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/cache/disk_cache.dart';
import 'package:neighborly_app/cache/drift_database.dart';
import 'package:neighborly_app/models/cache_entry.dart';
import 'package:sqlite3/open.dart' as sqlite_open;

const _linuxSqliteRuntimeCandidates = <String>[
  '/lib/x86_64-linux-gnu/libsqlite3.so.0',
  '/usr/lib/x86_64-linux-gnu/libsqlite3.so.0',
  '/lib/aarch64-linux-gnu/libsqlite3.so.0',
  '/usr/lib/aarch64-linux-gnu/libsqlite3.so.0',
];

DynamicLibrary _openInstalledLinuxSqlite() {
  for (final path in _linuxSqliteRuntimeCandidates) {
    if (File(path).existsSync()) return DynamicLibrary.open(path);
  }
  return DynamicLibrary.open('libsqlite3.so');
}

void main() {
  setUpAll(() {
    if (Platform.isLinux &&
        _linuxSqliteRuntimeCandidates.any((path) => File(path).existsSync()) &&
        !File('/usr/lib/x86_64-linux-gnu/libsqlite3.so').existsSync() &&
        !File('/usr/lib/aarch64-linux-gnu/libsqlite3.so').existsSync()) {
      // Minimal Linux images can provide the runtime .so.0 without the
      // development-name symlink expected by package:sqlite3. This still opens
      // the installed native SQLite library and exercises the same persistence
      // path; it does not replace the database with an in-memory fake.
      sqlite_open.open.overrideFor(
        sqlite_open.OperatingSystem.linux,
        _openInstalledLinuxSqlite,
      );
    }
  });

  tearDownAll(sqlite_open.open.reset);

  test('disk cache survives reopening a native SQLite database', () async {
    final directory = await Directory.systemTemp.createTemp(
      'neighborly-cache-',
    );
    final databaseFile = File('${directory.path}/cache.sqlite');

    try {
      final firstDatabase = AppDatabase.forTesting(
        NativeDatabase(databaseFile),
      );
      final firstCache = DiskCache(db: firstDatabase);
      final now = DateTime.now().toUtc();
      await firstCache.put(
        CacheEntry(
          key: 'orders:1',
          jsonData: '{"id":"order-1"}',
          cachedAt: now,
          expiresAt: now.add(const Duration(hours: 1)),
          group: 'orders',
        ),
      );
      await firstDatabase.close();

      final secondDatabase = AppDatabase.forTesting(
        NativeDatabase(databaseFile),
      );
      final secondCache = DiskCache(db: secondDatabase);
      final restored = await secondCache.get('orders:1');

      expect(restored?.jsonData, '{"id":"order-1"}');
      await secondDatabase.close();
    } finally {
      await directory.delete(recursive: true);
    }
  });
}
