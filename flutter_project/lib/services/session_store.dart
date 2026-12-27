import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Keeps the long-lived part of the session in the keychain or keystore of the
/// phone. In a browser the server's own cookie does this, so nothing is stored.
class SessionStore {
  const SessionStore();

  static const String _key = 'auth_refresh_token';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  Future<String?> read() async {
    if (kIsWeb) return null;
    try {
      return await _storage.read(key: _key);
    } catch (error) {
      _report(error);
      return null;
    }
  }

  /// Null removes it.
  Future<void> write(String? token) async {
    if (kIsWeb) return;
    try {
      if (token == null) {
        await _storage.delete(key: _key);
      } else {
        await _storage.write(key: _key, value: token);
      }
    } catch (error) {
      // The person stays signed in for this run of the app.
      _report(error);
    }
  }

  void _report(Object error) =>
      debugPrint('Secure storage is not available: ${error.runtimeType}');
}
