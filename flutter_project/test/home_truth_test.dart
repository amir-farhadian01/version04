import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:neighborly_app/screens/home_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// FLUTTER-HOME-TRUTH-001 focused regression.
///
/// The default /home route must render server-delivered content only —
/// no fabricated greeting name, weather forecast, news or interaction
/// stats — and degrade honestly when the home APIs fail.
///
/// The ApiService singleton targets http://localhost:8080/api (its
/// configured default); these tests redirect that traffic through a
/// local proxy to an in-process fake API server via HttpOverrides, so no
/// real backend runtime and no api_service.dart change are required.
class _FakeHomeApi {
  HttpServer? _server;
  bool newsFail = false;
  bool utilityFail = false;
  final List<String> seenRequests = <String>[];

  int get port => _server!.port;

  Future<void> start() async {
    _server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    _server!.listen((request) {
      _handle(request);
    });
  }

  Future<void> _handle(HttpRequest request) async {
    final path = request.uri.path;
    seenRequests.add('${request.method} $path');
    var status = HttpStatus.ok;
    var body = '{}';
    if (path.endsWith('/home/news')) {
      if (newsFail) {
        status = HttpStatus.internalServerError;
        body = jsonEncode(<String, dynamic>{
          'code': 'INTERNAL_ERROR',
          'message': 'Failed to fetch home news',
        });
      } else {
        body = jsonEncode(<String, dynamic>{
          'data': <Map<String, dynamic>>[
            <String, dynamic>{
              'id': 'news-1',
              'title': _articleTitle,
              'summary': _articleSummary,
              'body': _articleBody,
              'category': 'city',
              'isFeatured': false,
              'publishedAt': '2026-11-03T09:00:00.000Z',
            },
          ],
          'total': 1,
          'page': 1,
          'pageSize': 10,
        });
      }
    } else if (path.endsWith('/home/weather')) {
      // Mirrors routes/homeContent.ts when no weather config is enabled:
      // temp stays null, condition is Unavailable, icon is served.
      body = jsonEncode(<String, dynamic>{
        'data': <String, dynamic>{
          'temp': null,
          'condition': 'Unavailable',
          'icon': '❓',
          'humidity': null,
          'windSpeed': null,
          'units': 'metric',
          'enabled': false,
        },
      });
    } else if (path.endsWith('/home/alerts')) {
      body = jsonEncode(<String, dynamic>{'data': <dynamic>[]});
    } else if (path.endsWith('/home/utility-links')) {
      if (utilityFail) {
        status = HttpStatus.internalServerError;
        body = jsonEncode(<String, dynamic>{'code': 'INTERNAL_ERROR'});
      } else {
        body = jsonEncode(<String, dynamic>{
          'data': <Map<String, dynamic>>[
            <String, dynamic>{
              'id': 'link-1',
              'title': 'Synthetic Flutter local information',
              'description': 'Local information source',
              'url': 'http://127.0.0.1:5173/about',
            },
            <String, dynamic>{
              'id': 'link-2',
              'title': 'Synthetic Flutter broken link',
              'url': 'not-a-valid-web-address',
            },
          ],
        });
      }
    } else {
      status = HttpStatus.notFound;
      body = jsonEncode(<String, dynamic>{'code': 'NOT_FOUND'});
    }
    request.response.statusCode = status;
    request.response.headers.contentType = ContentType.json;
    request.response.write(body);
    await request.response.close();
  }

  Future<void> stop() async {
    await _server?.close(force: true);
    _server = null;
  }
}

class _ProxyToFakeApi extends HttpOverrides {
  _ProxyToFakeApi(this.port);

  final int port;

  @override
  HttpClient createHttpClient(SecurityContext? context) {
    final client = super.createHttpClient(context);
    client.findProxy = (Uri uri) => 'PROXY 127.0.0.1:$port';
    return client;
  }
}

const String _articleTitle = 'Synthetic Flutter CMS bulletin';
const String _articleSummary = 'Synthetic Flutter CMS summary';
const String _articleBody = '<script>not executable</script>';

/// Widget tests run in fake async; real socket I/O only progresses inside
/// tester.runAsync windows. Pump instead of pumpAndSettle so a visible
/// loading spinner cannot time the helper out.
Future<void> _settleRealIo(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.runAsync(() async {
      await Future<void>.delayed(const Duration(milliseconds: 150));
    });
    await tester.pump();
  }
}

/// Records the pushed named routes so navigation tests probe real
/// Navigator.pushNamed calls, not just labels.
class _RouteProbeObserver extends NavigatorObserver {
  final List<String?> pushedNames = <String?>[];

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    pushedNames.add(route.settings.name);
  }
}

Widget _probeScreen(String label) => Scaffold(body: Center(child: Text(label)));

Future<void> _pumpHomeScreen(
  WidgetTester tester, {
  GlobalKey<NavigatorState>? navigatorKey,
  NavigatorObserver? navObserver,
  Map<String, WidgetBuilder>? routes,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      home: HomeScreen(),
      navigatorKey: navigatorKey,
      routes: routes ?? const <String, WidgetBuilder>{},
      navigatorObservers: <NavigatorObserver>[?navObserver],
    ),
  );
  await _settleRealIo(tester);
}

void main() {
  setUpAll(() {
    // The role-aware wrapper reads SharedPreferences via AuthService.
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  tearDown(() {
    HttpOverrides.global = null;
  });

  test('proxy mechanics reach the fake API through HttpOverrides', () async {
    final api = _FakeHomeApi();
    await api.start();
    HttpOverrides.global = _ProxyToFakeApi(api.port);
    try {
      final response = await http.get(
        Uri.parse('http://localhost:8080/api/home/news'),
      );
      expect(response.statusCode, HttpStatus.ok);
      expect(jsonDecode(response.body), containsPair('total', 1));
      expect(api.seenRequests, contains('GET /api/home/news'));
    } finally {
      HttpOverrides.global = null;
      await api.stop();
    }
  });

  testWidgets('default home renders API content with no fabricated values', (
    tester,
  ) async {
    final api = _FakeHomeApi();
    await tester.runAsync(api.start);
    HttpOverrides.global = _ProxyToFakeApi(api.port);

    await _pumpHomeScreen(tester);

    // Server-delivered article is shown.
    expect(find.text(_articleTitle), findsOneWidget);
    // Honest weather: server temp is null and condition is Unavailable.
    expect(find.text('--°'), findsOneWidget);
    expect(find.text('Unavailable'), findsOneWidget);
    // Nothing invented: no hourly forecast strip, no default 25°, and no
    // legacy fabricated greeting name / interaction score.
    expect(find.text('+1h'), findsNothing);
    expect(find.text('25°'), findsNothing);
    expect(find.text('Amir'), findsNothing);
    expect(find.text('2840'), findsNothing);

    expect(api.seenRequests, contains('GET /api/home/news'));
    expect(api.seenRequests, contains('GET /api/home/weather'));

    await tester.runAsync(api.stop);
  });

  testWidgets('news tap opens a read-only viewer of the delivered article', (
    tester,
  ) async {
    final api = _FakeHomeApi();
    await tester.runAsync(api.start);
    HttpOverrides.global = _ProxyToFakeApi(api.port);

    await _pumpHomeScreen(tester);

    await tester.ensureVisible(find.text(_articleTitle));
    await tester.tap(find.text(_articleTitle));
    await tester.pumpAndSettle();

    // The dialog shows delivered content; the literal body renders as
    // plain text (never executed) and body is preferred over summary.
    expect(find.text(_articleTitle), findsWidgets);
    expect(find.text(_articleBody), findsOneWidget);
    expect(find.text('CITY'), findsOneWidget);
    expect(find.text('Close'), findsOneWidget);

    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();

    // Dialog closed: the uppercase category chip and body only exist in
    // the dialog; the list card keeps the summary line.
    expect(find.text('CITY'), findsNothing);
    expect(find.text(_articleBody), findsNothing);
    expect(find.text(_articleSummary), findsOneWidget);
    expect(find.text(_articleTitle), findsOneWidget);

    await tester.runAsync(api.stop);
  });

  testWidgets(
    'home news failure shows an honest error state and recovers on retry',
    (tester) async {
      final api = _FakeHomeApi()..newsFail = true;
      await tester.runAsync(api.start);
      HttpOverrides.global = _ProxyToFakeApi(api.port);

      await _pumpHomeScreen(tester);

      expect(
        find.text("Couldn't load your neighbourhood feed"),
        findsOneWidget,
      );
      expect(find.text('Retry'), findsOneWidget);

      api.newsFail = false;
      await tester.tap(find.text('Retry'));
      await _settleRealIo(tester);

      expect(find.text(_articleTitle), findsOneWidget);
      expect(find.text("Couldn't load your neighbourhood feed"), findsNothing);
      // After recovery the whole tab (banner included) renders again with
      // server-truth weather.
      expect(find.text('--°'), findsOneWidget);

      await tester.runAsync(api.stop);
    },
  );

  testWidgets('utility links load, report failures and recover on retry', (
    tester,
  ) async {
    final api = _FakeHomeApi()..utilityFail = true;
    await tester.runAsync(api.start);
    HttpOverrides.global = _ProxyToFakeApi(api.port);

    await _pumpHomeScreen(tester);

    await tester.tap(find.text('Banks'));
    await _settleRealIo(tester);
    expect(find.text("Couldn't load links. Please try again."), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);

    api.utilityFail = false;
    await tester.ensureVisible(find.text('Retry'));
    await tester.tap(find.text('Retry'));
    await _settleRealIo(tester);
    expect(find.text('Synthetic Flutter local information'), findsOneWidget);
    expect(find.text("Couldn't load links. Please try again."), findsNothing);

    await tester.runAsync(api.stop);
  });

  testWidgets(
    'utility link tap opens a read-only detail with validated URL and copy',
    (tester) async {
      final api = _FakeHomeApi();
      await tester.runAsync(api.start);
      HttpOverrides.global = _ProxyToFakeApi(api.port);

      await _pumpHomeScreen(tester);

      await tester.tap(find.text('Banks'));
      await _settleRealIo(tester);

      await tester.ensureVisible(
        find.text('Synthetic Flutter local information'),
      );
      await tester.tap(find.text('Synthetic Flutter local information'));
      await tester.pumpAndSettle();

      // Read-only detail: selectable validated URL, explicit copy action,
      // and an honest note that external open is unavailable in this build.
      final semantics = tester.ensureSemantics();
      await tester.pump();
      try {
        expect(
          find.bySemanticsLabel('Web address: http://127.0.0.1:5173/about'),
          findsOneWidget,
        );
      } finally {
        semantics.dispose();
      }
      expect(find.text('Synthetic Flutter local information'), findsWidgets);
      expect(find.text('http://127.0.0.1:5173/about'), findsOneWidget);
      expect(find.text('Copy link'), findsOneWidget);
      expect(find.textContaining('Opening external sites'), findsOneWidget);

      String? copied;
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            copied =
                (call.arguments as Map<Object?, Object?>)['text'] as String?;
          }
          return null;
        },
      );
      await tester.tap(find.text('Copy link'));
      await tester.pumpAndSettle();
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      );

      expect(copied, 'http://127.0.0.1:5173/about');
      expect(find.text('Link copied'), findsOneWidget);
      expect(find.text('Copy link'), findsNothing);

      await tester.runAsync(api.stop);
    },
  );

  testWidgets(
    'utility link without a valid web address stays honestly non-openable',
    (tester) async {
      final api = _FakeHomeApi();
      await tester.runAsync(api.start);
      HttpOverrides.global = _ProxyToFakeApi(api.port);

      await _pumpHomeScreen(tester);

      await tester.tap(find.text('Banks'));
      await _settleRealIo(tester);

      await tester.ensureVisible(find.text('Synthetic Flutter broken link'));
      await tester.tap(find.text('Synthetic Flutter broken link'));
      await tester.pumpAndSettle();

      expect(find.text('Synthetic Flutter broken link'), findsWidgets);
      expect(find.textContaining('no usable web address'), findsOneWidget);
      // No pretend-open and no copy affordance for an unusable address.
      expect(find.text('Copy link'), findsNothing);
      expect(find.textContaining('Opening external sites'), findsNothing);
      // The expanded Banks panel also shows a panel 'Close' label, so the
      // dialog Close must be scoped to the AlertDialog.
      final dialogClose = find.descendant(
        of: find.byType(AlertDialog),
        matching: find.text('Close'),
      );
      expect(dialogClose, findsOneWidget);

      await tester.tap(dialogClose);
      await tester.pumpAndSettle();
      expect(find.textContaining('no usable web address'), findsNothing);

      await tester.runAsync(api.stop);
    },
  );

  testWidgets(
    'copy link failure is visible and keeps the dialog without false copy',
    (tester) async {
      final api = _FakeHomeApi();
      await tester.runAsync(api.start);
      HttpOverrides.global = _ProxyToFakeApi(api.port);

      await _pumpHomeScreen(tester);

      await tester.tap(find.text('Banks'));
      await _settleRealIo(tester);
      await tester.ensureVisible(
        find.text('Synthetic Flutter local information'),
      );
      await tester.tap(find.text('Synthetic Flutter local information'));
      await tester.pumpAndSettle();

      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            throw PlatformException(code: 'clipboard_unavailable');
          }
          return null;
        },
      );
      await tester.tap(find.text('Copy link'));
      await tester.pumpAndSettle();
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      );

      // Visible failure; the dialog is retained with the selectable
      // address; there is never a false 'Link copied'.
      expect(find.textContaining("Couldn't copy the link"), findsOneWidget);
      expect(find.text('Link copied'), findsNothing);
      expect(find.text('http://127.0.0.1:5173/about'), findsOneWidget);
      expect(find.text('Copy link'), findsOneWidget);

      await tester.runAsync(api.stop);
    },
  );

  testWidgets(
    'bottom nav taps push the named destinations and profile entry is back',
    (tester) async {
      final api = _FakeHomeApi();
      final observer = _RouteProbeObserver();
      final navKey = GlobalKey<NavigatorState>();
      await tester.runAsync(api.start);
      HttpOverrides.global = _ProxyToFakeApi(api.port);

      await _pumpHomeScreen(
        tester,
        navigatorKey: navKey,
        navObserver: observer,
        routes: <String, WidgetBuilder>{
          '/feed': (_) => _probeScreen('FEED-PROBE'),
          '/activity': (_) => _probeScreen('ACTIVITY-PROBE'),
          '/profile': (_) => _probeScreen('PROFILE-PROBE'),
          '/dashboard': (_) => _probeScreen('DASHBOARD-PROBE'),
        },
      );

      // Restored profile entry; provider-only Business stays hidden for
      // anonymous users (role filtering unchanged).
      expect(find.text('Profile'), findsOneWidget);
      expect(find.text('Business'), findsNothing);

      await tester.tap(find.text('Explorer'));
      await tester.pumpAndSettle();
      expect(find.text('FEED-PROBE'), findsOneWidget);
      expect(observer.pushedNames, contains('/feed'));

      navKey.currentState!.pop();
      await tester.pumpAndSettle();

      await tester.tap(find.text('Activity'));
      await tester.pumpAndSettle();
      expect(find.text('ACTIVITY-PROBE'), findsOneWidget);
      expect(observer.pushedNames, contains('/activity'));

      navKey.currentState!.pop();
      await tester.pumpAndSettle();

      await tester.tap(find.text('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('PROFILE-PROBE'), findsOneWidget);
      expect(observer.pushedNames, contains('/profile'));

      navKey.currentState!.pop();
      await tester.pumpAndSettle();

      // Tapping the active Home tab is a no-op: no duplicate push and the
      // '/home' route is never pushed on top of home.
      final pushesBefore = observer.pushedNames.length;
      await tester.tap(find.text('Home'));
      await tester.pumpAndSettle();
      expect(observer.pushedNames.length, pushesBefore);
      expect(observer.pushedNames, isNot(contains('/home')));
      expect(find.text(_articleTitle), findsOneWidget);

      await tester.runAsync(api.stop);
    },
  );

  testWidgets('provider role sees the Business tab wired to /dashboard', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      'auth_user_data': jsonEncode(<String, dynamic>{'role': 'provider'}),
    });
    final api = _FakeHomeApi();
    final observer = _RouteProbeObserver();
    await tester.runAsync(api.start);
    HttpOverrides.global = _ProxyToFakeApi(api.port);

    await _pumpHomeScreen(
      tester,
      navObserver: observer,
      routes: <String, WidgetBuilder>{
        '/dashboard': (_) => _probeScreen('DASHBOARD-PROBE'),
      },
    );

    // Role filtering unchanged: provider gets the Business item.
    expect(find.text('Business'), findsOneWidget);

    await tester.tap(find.text('Business'));
    await tester.pumpAndSettle();
    expect(find.text('DASHBOARD-PROBE'), findsOneWidget);
    expect(observer.pushedNames, contains('/dashboard'));

    await tester.runAsync(api.stop);
  });
}
