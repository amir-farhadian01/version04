import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/customer/orders_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

class _FakeOrdersApi {
  String status = 'matching';
  int activeCalls = 0;
  int completedCalls = 0;
  bool failNext = false;
  Completer<Map<String, dynamic>>? pendingActive;

  Map<String, dynamic> activeResponse() => {
    'items': [
      {'id': 'order-a', 'serviceName': 'Synthetic service', 'status': status},
    ],
  };

  Future<Map<String, dynamic>> getActiveOrders() async {
    activeCalls++;
    if (failNext) {
      failNext = false;
      throw ApiException(statusCode: 500, message: 'Synthetic failure');
    }
    if (pendingActive != null) return pendingActive!.future;
    return activeResponse();
  }

  Future<Map<String, dynamic>> getCompletedOrders() async {
    completedCalls++;
    return {
      'items': [
        if (status == 'contracted')
          {
            'id': 'order-b',
            'serviceName': 'Completed fixture',
            'status': 'completed',
          },
      ],
    };
  }
}

Widget _app(_FakeOrdersApi api, GlobalKey<NavigatorState> navigatorKey) {
  return MaterialApp(
    navigatorKey: navigatorKey,
    home: Scaffold(
      body: CustomerOrdersScreen(
        loadActiveOrders: api.getActiveOrders,
        loadCompletedOrders: api.getCompletedOrders,
      ),
    ),
    onGenerateRoute: (settings) {
      expect(settings.name, '/customer/order-detail');
      expect(settings.arguments, 'order-a');
      return MaterialPageRoute<void>(
        settings: settings,
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () {
              api.status = 'contracted';
              Navigator.pop(context);
            },
            child: const Text('Return from detail'),
          ),
        ),
      );
    },
  );
}

Future<void> _openDetail(WidgetTester tester) async {
  await tester.tap(find.text('Synthetic service'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('returning from detail refreshes active and completed orders', (
    tester,
  ) async {
    final api = _FakeOrdersApi();
    await tester.pumpWidget(_app(api, GlobalKey<NavigatorState>()));
    await tester.pumpAndSettle();
    expect(find.text('MATCHING'), findsOneWidget);
    await _openDetail(tester);
    await tester.tap(find.text('Return from detail'));
    await tester.pumpAndSettle();
    expect(find.text('CONTRACTED'), findsOneWidget);
    expect(find.text('MATCHING'), findsNothing);
    expect(api.activeCalls, 2);
    expect(api.completedCalls, 2);
    await tester.tap(find.text('Completed'));
    await tester.pumpAndSettle();
    expect(find.text('Completed fixture'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('failed return refresh recovers through Retry', (tester) async {
    final api = _FakeOrdersApi();
    await tester.pumpWidget(_app(api, GlobalKey<NavigatorState>()));
    await tester.pumpAndSettle();
    await _openDetail(tester);
    api.failNext = true;
    await tester.tap(find.text('Return from detail'));
    await tester.pumpAndSettle();
    expect(find.text('Could not load orders.'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('CONTRACTED'), findsOneWidget);
    expect(api.activeCalls, 3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('returning after list disposal does not reload or setState', (
    tester,
  ) async {
    final api = _FakeOrdersApi();
    final navigatorKey = GlobalKey<NavigatorState>();
    await tester.pumpWidget(_app(api, navigatorKey));
    await tester.pumpAndSettle();
    final listContext = tester.element(find.byType(CustomerOrdersScreen));
    final listRoute = ModalRoute.of(listContext)!;
    await _openDetail(tester);
    navigatorKey.currentState!.removeRoute(listRoute);
    await tester.pumpAndSettle();
    navigatorKey.currentState!.pushReplacement<void, void>(
      MaterialPageRoute<void>(
        builder: (_) => const Scaffold(body: Text('Done')),
      ),
    );
    await tester.pumpAndSettle();
    expect(api.activeCalls, 1);
    expect(api.completedCalls, 1);
    expect(tester.takeException(), isNull);
  });

  testWidgets('pending refresh can complete after list disposal', (
    tester,
  ) async {
    final api = _FakeOrdersApi();
    await tester.pumpWidget(_app(api, GlobalKey<NavigatorState>()));
    await tester.pumpAndSettle();
    await _openDetail(tester);
    final pending = Completer<Map<String, dynamic>>();
    api.pendingActive = pending;
    await tester.tap(find.text('Return from detail'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(api.activeCalls, 2);
    await tester.pumpWidget(const MaterialApp(home: SizedBox()));
    pending.complete(api.activeResponse());
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
