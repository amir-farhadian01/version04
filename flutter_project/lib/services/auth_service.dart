import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';
import 'social_sign_in.dart';

/// Handles authentication via the backend API.
/// Supports email+password login/register with optional phone.
class AuthService {
  static final AuthService _instance = AuthService._();
  factory AuthService() => _instance;
  AuthService._();

  final ApiService _api = ApiService();

  static const String _tokenKey = 'auth_access_token';
  static const String _userKey = 'auth_user_data';

  /// Login with username/email/phone + password.
  /// The [login] field can be: email, username (normalizedDisplayName), or phone.
  Future<Map<String, dynamic>> login(String login, String password) async {
    final response = await _api.post(
      '/auth/login',
      body: {'login': login, 'password': password},
    );

    if (response.containsKey('accessToken')) {
      final token = response['accessToken'] as String;
      _api.setToken(token);
      await _persistAuth(token, response['user'] as Map<String, dynamic>?);
    }

    return response;
  }

  /// Register a new user with email, password, displayName, and optional phone.
  /// Phone must be unique if provided.
  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    required String displayName,
    String? phone,
  }) async {
    final body = <String, dynamic>{
      'email': email,
      'password': password,
      'displayName': displayName,
    };
    if (phone != null && phone.isNotEmpty) {
      body['phone'] = phone;
    }

    final response = await _api.post('/auth/register', body: body);

    if (response.containsKey('accessToken')) {
      final token = response['accessToken'] as String;
      _api.setToken(token);
      await _persistAuth(token, response['user'] as Map<String, dynamic>?);
    }

    return response;
  }

  /// Login with Google. Sends the ID token when the platform provides one
  /// (Android/iOS), otherwise the OAuth access token (web). The server checks
  /// either against its own Google client IDs.
  Future<Map<String, dynamic>> loginWithGoogle(
    String? idToken, {
    String? accessToken,
  }) async {
    final body = <String, dynamic>{
      if ((idToken ?? '').isNotEmpty) 'idToken': idToken,
      if ((idToken ?? '').isEmpty && (accessToken ?? '').isNotEmpty)
        'accessToken': accessToken,
    };
    final response = await _api.post('/auth/google', body: body);

    if (response.containsKey('accessToken')) {
      final token = response['accessToken'] as String;
      _api.setToken(token);
      await _persistAuth(token, response['user'] as Map<String, dynamic>?);
    }

    return response;
  }

  /// Login with Apple identity token.
  /// Calls POST /auth/apple with the identityToken.
  /// [fullName] is optional — provided by Apple only on first sign-in.
  Future<Map<String, dynamic>> loginWithApple(
    String identityToken, {
    Map<String, String>? fullName,
  }) async {
    final body = <String, dynamic>{'identityToken': identityToken};
    if (fullName != null) {
      body['fullName'] = fullName;
    }

    final response = await _api.post('/auth/apple', body: body);

    if (response.containsKey('accessToken')) {
      final token = response['accessToken'] as String;
      _api.setToken(token);
      await _persistAuth(token, response['user'] as Map<String, dynamic>?);
    }

    return response;
  }

  /// Complete onboarding wizard.
  /// Calls POST /auth/onboarding with interests, location, and optional avatar.
  Future<Map<String, dynamic>> completeOnboarding({
    required List<String> interests,
    double? latitude,
    double? longitude,
    String? address,
    String? avatarUrl,
  }) async {
    final body = <String, dynamic>{'interests': interests};
    if (latitude != null) body['latitude'] = latitude;
    if (longitude != null) body['longitude'] = longitude;
    if (address != null) body['address'] = address;
    if (avatarUrl != null) body['avatarUrl'] = avatarUrl;

    final response = await _api.post('/auth/onboarding', body: body);
    return response;
  }

  /// Asks for an email with a link to choose a new password.
  Future<void> forgotPassword(String email) =>
      _api.post('/auth/forgot-password', body: {'email': email});

  /// Every other device is signed out; this one goes on with a new session.
  Future<void> changePassword(String current, String next) async {
    final response = await _api.put(
      '/auth/me/password',
      body: {'currentPassword': current, 'newPassword': next},
    );
    final token = response['accessToken'];
    if (token is String) {
      _api.setToken(token);
      await _persistAuth(token, null);
    }
  }

  /// This device stays signed in.
  Future<void> logoutOthers() => _api.post('/auth/logout-others');

  /// Try to restore a saved session.
  Future<bool> tryRestoreSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_tokenKey);
      if (token == null) return false;
      _api.setToken(token);
      final profile = await _api
          .get('/auth/me')
          .timeout(const Duration(seconds: 10));
      // Keep the same small cached identity shape; validation stays on the server.
      // The first call may have brought a new token.
      await _persistAuth(_api.getToken() ?? token, <String, dynamic>{
        for (final key in <String>[
          'id',
          'email',
          'displayName',
          'username',
          'role',
          'companyId',
          'avatarUrl',
          'onboardingCompletedAt',
        ])
          key: profile[key],
        'onboardingCompleted': profile['onboardingCompletedAt'] != null,
      });
      return true;
    } catch (error) {
      // Only an answer of the server ends the session. Without a connection the
      // person stays signed in with what this device knows.
      final refused =
          error is ApiException &&
          (error.statusCode == 401 ||
              error.statusCode == 403 ||
              error.statusCode == 404);
      try {
        if (!refused && await getUserData() != null) return true;
      } catch (_) {
        // Unavailable local storage: go to the sign-in screen.
      }
      _api.setToken(null);
      try {
        await _clearAuth();
      } catch (_) {
        // Unavailable local storage must not block the sign-in screen.
      }
      return false;
    }
  }

  /// Check if user has a saved session (fast, no network call).
  Future<bool> hasSavedSession() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey) != null;
  }

  /// Get parsed user data Map.
  Future<Map<String, dynamic>?> getUserData() async {
    final prefs = await SharedPreferences.getInstance();
    final rawUser = prefs.getString(_userKey);
    if (rawUser == null) return null;
    try {
      return jsonDecode(rawUser) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  /// Get user role.
  Future<String?> getUserRole() async {
    final user = await getUserData();
    return user?['role'] as String?;
  }

  Future<void> _persistAuth(String token, Map<String, dynamic>? user) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
    if (user != null) {
      await prefs.setString(_userKey, jsonEncode(user));
    }
  }

  Future<void> _clearAuth() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
    await _api.clearSession();
  }

  Future<void> logout() async {
    try {
      await _api.endSession();
    } catch (_) {
      // Best-effort server-side logout
    }
    await SocialSignIn.instance.signOut();
    await _clearAuth();
  }
}
