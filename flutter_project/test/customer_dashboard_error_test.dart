import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/customer/dashboard_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

void main() {
  test('malformed order lists are never reported as an empty dashboard', () {
    final valid = <String, dynamic>{'total': 0, 'items': <dynamic>[]};
    for (final malformed in <Map<String, dynamic>>[
      <String, dynamic>{},
      {'total': null, 'items': <dynamic>[]},
      {'total': '0', 'items': <dynamic>[]},
      {'total': -1, 'items': <dynamic>[]},
      {'total': 0.5, 'items': <dynamic>[]},
      {'total': 0, 'items': 'unavailable'},
      {
        'total': 1,
        'items': <dynamic>[7],
      },
    ]) {
      expect(
        () => ApiService.parseCustomerDashboard(malformed, valid),
        throwsFormatException,
      );
      expect(
        () => ApiService.parseCustomerDashboard(valid, malformed),
        throwsFormatException,
      );
    }
  });

  testWidgets('failure is not rendered as empty orders and Retry recovers', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    var calls = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CustomerDashboardScreen(
            loadDashboard: () async {
              calls++;
              if (calls == 1) {
                throw ApiException(statusCode: 500, message: 'Fixture failure');
              }
              return const CustomerDashboardData(
                stats: {'activeOrders': 0, 'completedOrders': 0},
                activeItems: [],
              );
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      find.text('Could not load your services. Please try again.'),
      findsOneWidget,
    );
    expect(find.text('No active orders'), findsNothing);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(calls, 2);
    expect(
      find.text('Could not load your services. Please try again.'),
      findsNothing,
    );
    expect(find.text('No active orders'), findsOneWidget);
  });

  testWidgets('expired session offers sign-in instead of false zero orders', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        routes: {
          '/auth': (_) => const Scaffold(body: Text('Sign-in destination')),
        },
        home: Scaffold(
          body: CustomerDashboardScreen(
            loadDashboard: () async {
              throw ApiException(statusCode: 401, message: 'Expired token');
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      find.text('Your session has expired. Please sign in again.'),
      findsOneWidget,
    );
    expect(find.text('No active orders'), findsNothing);
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Sign-in destination'), findsOneWidget);
  });
}
