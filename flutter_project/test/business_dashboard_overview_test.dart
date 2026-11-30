import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/dashboard_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Focused business-overview coverage for the API-backed DashboardScreen.
/// Screen-boundary DI (injected loaders) — no HTTP overrides, no live server.
void main() {
  setUp(() {
    // AuthService cache reads must be deterministic in the test environment.
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  Map<String, dynamic> overviewFixture() => <String, dynamic>{
    'activeOrders': 2,
    'pendingQuotes': 1,
    'todayAppointments': 3,
    'revenueThisMonth': 124050,
    'upcomingAppointments': <Map<String, dynamic>>[
      <String, dynamic>{
        'id': 'apt1',
        'title': 'Full Vehicle Service',
        'customerName': 'Priya S.',
        'scheduledAt': '2026-11-04T15:30:00.000Z',
        'status': 'contracted',
      },
    ],
    'recentOrders': <Map<String, dynamic>>[
      <String, dynamic>{
        'id': 'ord1',
        'title': 'Oil Change',
        'description': 'Synthetic package',
        'total': 8900,
        'status': 'completed',
        'createdAt': '2026-11-01T10:00:00.000Z',
      },
    ],
    'staff': <Map<String, dynamic>>[
      <String, dynamic>{
        'id': 'u1',
        'displayName': 'Dana Owner',
        'firstName': 'Dana',
        'lastName': 'Owner',
        'avatarUrl': null,
        'role': 'owner',
        'active': true,
      },
      <String, dynamic>{
        'id': 'u2',
        'displayName': null,
        'firstName': 'Alex',
        'lastName': 'Tech',
        'avatarUrl': null,
        'role': 'service_writer',
        'active': true,
      },
    ],
  };

  Widget host({
    required Future<List<Map<String, dynamic>>> Function()? loadWorkspaces,
    required Future<Map<String, dynamic>> Function(String)? loadOverview,
    Map<String, WidgetBuilder> extraRoutes = const <String, WidgetBuilder>{},
  }) {
    return MaterialApp(
      routes: extraRoutes,
      home: Scaffold(
        body: DashboardScreen(
          loadWorkspaces: loadWorkspaces,
          loadOverview: loadOverview,
        ),
      ),
    );
  }

  testWidgets(
    'renders only server data: CAD revenue from minor units, no demo fakes',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(430, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final overviewIds = <String>[];
      await tester.pumpWidget(
        host(
          loadWorkspaces: () async => <Map<String, dynamic>>[
            <String, dynamic>{'id': 'ws_1', 'name': 'Northside Auto'},
          ],
          loadOverview: (id) async {
            overviewIds.add(id);
            return overviewFixture();
          },
        ),
      );
      await tester.pumpAndSettle();

      expect(overviewIds, <String>['ws_1']);
      expect(find.text('Northside Auto'), findsOneWidget);
      // 124050 CAD minor units → '$1240.50' (React formatCurrency parity).
      expect(find.text('\$1240.50'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);
      expect(find.text("Today's Appointments"), findsOneWidget);
      expect(find.text('Priya S.'), findsOneWidget);
      expect(find.text('Full Vehicle Service'), findsOneWidget);
      expect(find.text('Dana Owner'), findsOneWidget);
      expect(find.text('service writer'), findsOneWidget);
      // The old demo content must be gone.
      expect(find.text('AutoFix Vaughan'), findsNothing);
      expect(find.text('@autofix_vaughan'), findsNothing);
      expect(find.textContaining('Avg Rating'), findsNothing);
      expect(find.textContaining('↑'), findsNothing);
      // recentOrders totals carry no per-row currency → amounts omitted.
      expect(find.text('\$89.00'), findsNothing);
      expect(find.text('\$89'), findsNothing);
    },
  );

  testWidgets(
    'zero authorized workspaces shows the honest no-workspace state',
    (tester) async {
      var overviewCalls = 0;
      await tester.pumpWidget(
        host(
          loadWorkspaces: () async => <Map<String, dynamic>>[],
          loadOverview: (id) async {
            overviewCalls++;
            return overviewFixture();
          },
        ),
      );
      await tester.pumpAndSettle();

      expect(overviewCalls, 0);
      expect(
        find.text('No business workspace is linked to your account.'),
        findsOneWidget,
      );
      expect(find.text("Today's Appointments"), findsNothing);
      expect(find.textContaining('\$'), findsNothing);
    },
  );

  testWidgets('overview failure does not fake zero stats and Retry recovers', (
    tester,
  ) async {
    var calls = 0;
    await tester.pumpWidget(
      host(
        loadWorkspaces: () async => <Map<String, dynamic>>[
          <String, dynamic>{'id': 'ws_1', 'name': 'Northside Auto'},
        ],
        loadOverview: (id) async {
          calls++;
          if (calls == 1) {
            throw ApiException(
              statusCode: 500,
              message: 'Internal server error',
            );
          }
          return overviewFixture();
        },
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Internal server error'), findsOneWidget);
    expect(find.text("Today's Appointments"), findsNothing);
    expect(find.text('0'), findsNothing);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(calls, 2);
    expect(find.text("Today's Appointments"), findsOneWidget);
  });

  testWidgets('403 denial shows the access message, never server data', (
    tester,
  ) async {
    await tester.pumpWidget(
      host(
        loadWorkspaces: () async => <Map<String, dynamic>>[
          <String, dynamic>{'id': 'ws_1', 'name': 'Northside Auto'},
        ],
        loadOverview: (id) async {
          throw ApiException(statusCode: 403, message: 'Forbidden');
        },
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('You do not have access to this business workspace.'),
      findsOneWidget,
    );
    expect(find.text('Northside Auto'), findsNothing);
    expect(find.text("Today's Appointments"), findsNothing);
    expect(find.textContaining('\$'), findsNothing);
  });

  testWidgets('401 offers sign-in through the named /auth route', (
    tester,
  ) async {
    await tester.pumpWidget(
      host(
        extraRoutes: <String, WidgetBuilder>{
          '/auth': (_) => const Scaffold(body: Text('Sign-in destination')),
        },
        loadWorkspaces: () async => <Map<String, dynamic>>[
          <String, dynamic>{'id': 'ws_1', 'name': 'Northside Auto'},
        ],
        loadOverview: (id) async {
          throw ApiException(statusCode: 401, message: 'Unauthorized');
        },
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('Your session has expired. Please sign in again.'),
      findsOneWidget,
    );
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Sign-in destination'), findsOneWidget);
  });

  testWidgets(
    'multiple workspaces: picker shows the server list and loads only the selected authorized id',
    (tester) async {
      final overviewIds = <String>[];
      await tester.pumpWidget(
        host(
          loadWorkspaces: () async => <Map<String, dynamic>>[
            <String, dynamic>{'id': 'ws_1', 'name': 'Alpha Auto'},
            <String, dynamic>{'id': 'ws_2', 'name': 'Beta Glass'},
          ],
          loadOverview: (id) async {
            overviewIds.add(id);
            return overviewFixture();
          },
        ),
      );
      await tester.pumpAndSettle();

      expect(overviewIds, isEmpty); // no overview until the user picks one
      expect(find.text('Alpha Auto'), findsOneWidget);
      expect(find.text('Beta Glass'), findsOneWidget);
      await tester.tap(find.text('Beta Glass'));
      await tester.pumpAndSettle();
      expect(overviewIds, <String>['ws_2']);
      expect(find.text("Today's Appointments"), findsOneWidget);
    },
  );

  testWidgets('bottom navigation uses the existing named routes', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      host(
        extraRoutes: <String, WidgetBuilder>{
          '/home': (_) => const Scaffold(body: Text('Home destination')),
        },
        loadWorkspaces: () async => <Map<String, dynamic>>[
          <String, dynamic>{'id': 'ws_1', 'name': 'Northside Auto'},
        ],
        loadOverview: (id) async => overviewFixture(),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Home'));
    await tester.pumpAndSettle();
    expect(find.text('Home destination'), findsOneWidget);
  });

  test(
    'workspaces contract: bare array parses; malformed never fakes empty',
    () {
      final bare = ApiService.parseBusinessWorkspaces(
        jsonDecode(
          '[{"id":"ws_1","name":"Alpha"},{"id":"ws_2","name":"Beta"}]',
        ),
      );
      expect(bare.map((w) => w['id']), <String>['ws_1', 'ws_2']);

      // A legitimate empty array stays valid (zero authorized workspaces).
      expect(ApiService.parseBusinessWorkspaces(jsonDecode('[]')), isEmpty);

      // Non-array payloads, null and malformed entries are rejected instead of
      // rendering an invented no-workspace state.
      expect(
        () => ApiService.parseBusinessWorkspaces(jsonDecode('{"error":"x"}')),
        throwsFormatException,
      );
      expect(
        () => ApiService.parseBusinessWorkspaces(
          jsonDecode('[{"name":"No id"}]'),
        ),
        throwsFormatException,
      );
      expect(
        () => ApiService.parseBusinessWorkspaces(null),
        throwsFormatException,
      );
    },
  );

  test(
    'overview contract: counts parsed; malformed counts never fake zero',
    () {
      final data = ApiService.parseBusinessOverview(overviewFixture());
      expect(data.activeOrders, 2);
      expect(data.pendingQuotes, 1);
      expect(data.todayAppointments, 3);
      expect(data.revenueThisMonthMinor, 124050);
      expect(data.upcomingAppointments, hasLength(1));
      expect(data.recentOrders, hasLength(1));
      expect(data.staff, hasLength(2));

      final baseCounts = <String, dynamic>{
        'activeOrders': 0,
        'pendingQuotes': 0,
        'todayAppointments': 0,
        'upcomingAppointments': <dynamic>[],
        'recentOrders': <dynamic>[],
        'staff': <dynamic>[],
      };

      // Legitimate zero counts and empty lists stay valid; optional revenue
      // stays null when the server omits it.
      final allZero = ApiService.parseBusinessOverview(baseCounts);
      expect(allZero.activeOrders, 0);
      expect(allZero.upcomingAppointments, isEmpty);
      expect(allZero.revenueThisMonthMinor, isNull);

      // Missing required counts are rejected, never faked as 0.
      expect(() {
        final missing = Map<String, dynamic>.of(baseCounts)
          ..remove('activeOrders');
        ApiService.parseBusinessOverview(missing);
      }, throwsFormatException);

      // Null or malformed required counts are rejected.
      expect(() {
        ApiService.parseBusinessOverview(
          Map<String, dynamic>.of(baseCounts)..['pendingQuotes'] = null,
        );
      }, throwsFormatException);
      expect(() {
        ApiService.parseBusinessOverview(
          Map<String, dynamic>.of(baseCounts)..['todayAppointments'] = '3',
        );
      }, throwsFormatException);

      // Missing or malformed required lists are rejected, never faked as [].
      for (final invalidCount in <num>[-1, 0.5, double.infinity]) {
        expect(
          () => ApiService.parseBusinessOverview(
            Map<String, dynamic>.of(baseCounts)
              ..['activeOrders'] = invalidCount,
          ),
          throwsFormatException,
        );
      }

      expect(() {
        final missingList = Map<String, dynamic>.of(baseCounts)
          ..remove('staff');
        ApiService.parseBusinessOverview(missingList);
      }, throwsFormatException);
      expect(() {
        ApiService.parseBusinessOverview(
          Map<String, dynamic>.of(baseCounts)..['recentOrders'] = 'nope',
        );
      }, throwsFormatException);
    },
  );
}
