import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

/// Thrown when the person closes the Google/Apple sheet. Callers stay quiet.
class SocialSignInCancelled implements Exception {
  const SocialSignInCancelled();
}

/// Thrown when a provider has no client ID configured for this build.
class SocialSignInNotConfigured implements Exception {
  const SocialSignInNotConfigured(this.provider);
  final String provider;
  String get message =>
      '$provider sign-in isn’t set up for this build yet. Please use email for now.';
}

/// Token material to send to POST /auth/google.
class GoogleTokens {
  const GoogleTokens({this.idToken, this.accessToken});
  final String? idToken;
  final String? accessToken;
}

/// Token material to send to POST /auth/apple.
class AppleTokens {
  const AppleTokens({
    required this.identityToken,
    this.givenName,
    this.familyName,
  });
  final String identityToken;
  final String? givenName;
  final String? familyName;
}

/// Native Google and Apple sign-in. Client IDs come from build-time defines:
///
///   flutter run \
///     --dart-define=GOOGLE_SERVER_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com \
///     --dart-define=GOOGLE_CLIENT_ID=YOUR_IOS_OR_WEB_CLIENT_ID.apps.googleusercontent.com
///
/// The backend verifies every token against its own list of client IDs.
class SocialSignIn {
  SocialSignIn._();
  static final SocialSignIn instance = SocialSignIn._();

  static const _serverClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
  );
  static const _clientId = String.fromEnvironment('GOOGLE_CLIENT_ID');

  GoogleSignIn? _google;

  /// iOS also needs its own client ID; without it the native SDK throws.
  bool get googleConfigured {
    if (kIsWeb) return _clientId.isNotEmpty;
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return _serverClientId.isNotEmpty && _clientId.isNotEmpty;
    }
    return _serverClientId.isNotEmpty;
  }

  /// Apple's native sheet exists on iOS and macOS only.
  bool get appleAvailable =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.iOS ||
          defaultTargetPlatform == TargetPlatform.macOS);

  GoogleSignIn _googleClient() => _google ??= GoogleSignIn(
    scopes: const ['email', 'profile'],
    // Web and iOS need their own client ID; Android reads it from
    // google-services / the package signature.
    clientId:
        (kIsWeb || defaultTargetPlatform == TargetPlatform.iOS) &&
            _clientId.isNotEmpty
        ? _clientId
        : null,
    // Makes the ID token's audience our server (web) client ID.
    serverClientId: kIsWeb || _serverClientId.isEmpty ? null : _serverClientId,
  );

  Future<GoogleTokens> google() async {
    if (!googleConfigured) throw const SocialSignInNotConfigured('Google');
    final client = _googleClient();
    final account = await client.signIn();
    if (account == null) throw const SocialSignInCancelled();
    final auth = await account.authentication;
    if ((auth.idToken ?? '').isEmpty && (auth.accessToken ?? '').isEmpty) {
      throw Exception('Google did not return a sign-in token.');
    }
    return GoogleTokens(idToken: auth.idToken, accessToken: auth.accessToken);
  }

  Future<AppleTokens> apple() async {
    if (!appleAvailable) throw const SocialSignInNotConfigured('Apple');
    try {
      final credential = await SignInWithApple.getAppleIDCredential(
        scopes: const [
          AppleIDAuthorizationScopes.email,
          AppleIDAuthorizationScopes.fullName,
        ],
      );
      final token = credential.identityToken;
      if (token == null || token.isEmpty) {
        throw Exception('Apple did not return a sign-in token.');
      }
      return AppleTokens(
        identityToken: token,
        givenName: credential.givenName,
        familyName: credential.familyName,
      );
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) {
        throw const SocialSignInCancelled();
      }
      rethrow;
    }
  }

  /// Also clears the Google account picker so the next sign-in can switch accounts.
  Future<void> signOut() async {
    try {
      // After an app restart _google is null but the SDK still remembers the account.
      if (googleConfigured) await _googleClient().signOut();
    } catch (_) {
      // Best effort only.
    }
  }
}
