import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:neighborly_app/screens/auth_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:neighborly_app/services/auth_service.dart';
import 'package:neighborly_app/widgets/account_dialogs.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _json = <String, String>{'content-type': 'application/json'};
const _storage = FlutterSecureStorage();
const _refreshKey = 'auth_refresh_token';

/// A server with one session: `live` is the access token it takes now.
class _Server {
  String live = 'access-1';
  String refresh = 'refresh-1';
  int refreshes = 0;
  int refreshStatus = 200;
  final List<http.Request> requests = <http.Request>[];
  http.Response Function(http.Request request)? answer;

  Future<http.Response> call(http.Request request) async {
    requests.add(request);
    final path = request.url.path.replaceFirst('/api', '');
    if (path == '/auth/login') {
      return http.Response(
        jsonEncode({
          'accessToken': live,
          'user': {'id': 'u1', 'role': 'customer'},
        }),
        200,
        headers: {
          ..._json,
          'set-cookie':
              'refreshToken=$refresh; Max-Age=2592000; Path=/; Expires=Tue, 26 Jan 2027 10:00:00 GMT; HttpOnly',
        },
      );
    }
    if (path == '/auth/refresh') {
      refreshes++;
      // Give calls that failed at the same moment time to come in.
      await Future<void>.delayed(const Duration(milliseconds: 20));
      if (refreshStatus != 200) {
        return http.Response('{}', refreshStatus, headers: _json);
      }
      if (request.headers['Cookie'] != 'refreshToken=$refresh') {
        return http.Response('{}', 401, headers: _json);
      }
      live = 'access-${refreshes + 1}';
      refresh = 'refresh-${refreshes + 1}';
      return http.Response(
        jsonEncode({'accessToken': live}),
        200,
        headers: {..._json, 'set-cookie': 'refreshToken=$refresh; Path=/'},
      );
    }
    if (path == '/auth/logout') {
      return http.Response(
        '{"success":true}',
        200,
        headers: {
          ..._json,
          'set-cookie':
              'refreshToken=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
        },
      );
    }
    if (request.headers['Authorization'] != 'Bearer $live') {
      return http.Response(
        '{"error":"Invalid or expired token"}',
        401,
        headers: _json,
      );
    }
    return answer?.call(request) ??
        http.Response(
          jsonEncode({'id': 'u1', 'role': 'customer', 'path': path}),
          200,
          headers: _json,
        );
  }

  Future<T> run<T>(Future<T> Function() body) =>
      http.runWithClient(body, () => MockClient(call));
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final api = ApiService();
  final auth = AuthService();
  late _Server server;

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    FlutterSecureStorage.setMockInitialValues(<String, String>{});
    api.setToken(null);
    server = _Server();
  });

  test('stays signed in after the access token has expired', () async {
    await server.run(() async {
      await auth.login('sam', 'password-1');
      server.live = 'expired-before';
      final answers = await Future.wait([
        api.get('/orders/1'),
        api.get('/user-addresses'),
        api.post('/orders', body: {'a': 1}),
      ]);
      expect(answers.map((a) => a['id']), everyElement('u1'));
    });
    // The server takes each refresh token once, so three calls share one renewal.
    expect(server.refreshes, 1);
    expect(api.getToken(), 'access-2');
    expect(await _storage.read(key: _refreshKey), 'refresh-2');
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getKeys().map(prefs.get).join(), isNot(contains('refresh-')));
  });

  test('sends a file again after renewing', () async {
    server.answer = (_) =>
        http.Response('{"url":"/uploads/a.png"}', 200, headers: _json);
    await server.run(() async {
      await auth.login('sam', 'password-1');
      server.live = 'expired-before';
      expect(await api.uploadImageBytes('a.png', [1, 2]), '/uploads/a.png');
    });
    expect(
      ApiService.mediaUrl('/uploads/a.png'),
      'http://localhost:8080/uploads/a.png',
    );
  });

  test('an ended session is reported once and its key forgotten', () async {
    await server.run(() async {
      await auth.login('sam', 'password-1');
      server
        ..live = 'expired-before'
        ..refreshStatus = 401;
      await expectLater(
        api.get('/orders/1'),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 401)),
      );
    });
    expect(await _storage.read(key: _refreshKey), isNull);
  });

  test('a busy server does not cost the session', () async {
    await server.run(() async {
      await auth.login('sam', 'password-1');
      server
        ..live = 'expired-before'
        ..refreshStatus = 429;
      await expectLater(
        api.get('/orders/1'),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 503)),
      );
      expect(await auth.tryRestoreSession(), isTrue);
      expect(await _storage.read(key: _refreshKey), 'refresh-1');
      server.refreshStatus = 200;
      expect(await api.get('/orders/1'), containsPair('id', 'u1'));
    });
  });

  test('starting without a connection keeps the person signed in', () async {
    await server.run(() => auth.login('sam', 'password-1'));
    final restored = await http.runWithClient(
      auth.tryRestoreSession,
      () => MockClient((_) async => throw const SocketException('offline')),
    );
    expect(restored, isTrue);
    expect((await auth.getUserData())?['id'], 'u1');
  });

  test('starting with an ended session goes to sign-in', () async {
    await server.run(() async {
      await auth.login('sam', 'password-1');
      server
        ..live = 'expired-before'
        ..refreshStatus = 401;
      expect(await auth.tryRestoreSession(), isFalse);
    });
    expect(await auth.hasSavedSession(), isFalse);
  });

  test('signing out ends the session on the server too', () async {
    await server.run(() async {
      await auth.login('sam', 'password-1');
      await api.endSession();
    });
    expect(server.requests.last.headers['Cookie'], 'refreshToken=refresh-1');
    expect(await _storage.read(key: _refreshKey), isNull);
  });

  Future<void> open(WidgetTester tester, Widget dialog) => tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => TextButton(
          onPressed: () =>
              showDialog<bool>(context: context, builder: (_) => dialog),
          child: const Text('open'),
        ),
      ),
    ),
  );

  testWidgets('editing sends only the change and shows why it was refused', (
    tester,
  ) async {
    api.setToken(server.live);
    server.answer = (request) => request.url.path.endsWith('/email')
        ? http.Response('{"error":"Email already in use"}', 409, headers: _json)
        : http.Response('{}', 200, headers: _json);
    await server.run(() async {
      await open(
        tester,
        const EditProfileDialog(
          user: {'email': 'sam@example.test', 'username': 'sam'},
          displayName: 'Sam Lee',
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.widgetWithText(TextField, 'Email'),
        'taken@example.test',
      );
      await tester.pump();
      await tester.enterText(
        find.widgetWithText(TextField, 'Your password'),
        'my-pass-1',
      );
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(find.text('Email already in use'), findsOneWidget);
      expect(server.requests.map((r) => r.url.path), ['/api/auth/me/email']);

      await tester.enterText(
        find.widgetWithText(TextField, 'Email'),
        'sam@example.test',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Phone (optional)'),
        '416 555 0100',
      );
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
    });
    expect(server.requests.last.url.path, '/api/auth/me/phone');
    expect(find.byType(EditProfileDialog), findsNothing);
  });

  testWidgets('a wrong current password is named at its field', (tester) async {
    api.setToken(server.live);
    server.answer = (_) => http.Response(
      '{"error":"Current password is incorrect","code":"WRONG_PASSWORD"}',
      400,
      headers: _json,
    );
    await server.run(() async {
      await open(tester, const ChangePasswordDialog());
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      for (final entry in {
        'Current password': 'wrong-one',
        'New password': 'long-enough-1',
        'Confirm new password': 'long-enough-1',
      }.entries) {
        await tester.enterText(
          find.widgetWithText(TextField, entry.key),
          entry.value,
        );
      }
      await tester.tap(find.widgetWithText(ElevatedButton, 'Change password'));
      await tester.pumpAndSettle();
    });
    expect(find.text('This is not your current password.'), findsOneWidget);
  });

  testWidgets('signs out the other devices, and says so when that failed', (
    tester,
  ) async {
    api.setToken(server.live);
    final paths = <String>[];
    server.answer = (request) {
      paths.add('${request.method} ${request.url.path}');
      return paths.length == 1
          ? http.Response('{"error":"Please try again."}', 500, headers: _json)
          : http.Response('{"success":true}', 200, headers: _json);
    };
    await server.run(() async {
      await open(tester, const SignOutOthersDialog());
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      final button = find.widgetWithText(ElevatedButton, 'Sign out');
      await tester.tap(button);
      await tester.pumpAndSettle();
      expect(find.text('Please try again.'), findsOneWidget);
      await tester.tap(button);
      await tester.pumpAndSettle();
    });
    expect(paths.toSet(), {'POST /api/auth/logout-others'});
    expect(find.byType(SignOutOthersDialog), findsNothing);
  });

  testWidgets('sign-in offers a way back for a forgotten password', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: AuthScreen())),
    );
    expect(find.textContaining('Neighborly'), findsWidgets);
    expect(find.textContaining('NeighborHub'), findsNothing);
    final link = find.text('Forgot password?');
    await tester.ensureVisible(link);
    await tester.tap(link);
    await tester.pumpAndSettle();
    expect(find.text('Send reset link'), findsOneWidget);
  });
}
