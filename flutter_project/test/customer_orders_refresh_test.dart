import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/customer/order_detail_screen.dart';
import 'package:neighborly_app/screens/customer/orders_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

class _FakeOrdersApi {
  String status = 'matching';
  Map<String, dynamic> activeFields = const <String, dynamic>{};
  int activeCalls = 0;
  int completedCalls = 0;
  bool failNext = false;
  Completer<Map<String, dynamic>>? pendingActive;

  Map<String, dynamic> activeResponse() => {
    'items': [
      {
        'id': 'order-a',
        'serviceName': 'Synthetic service',
        'status': status,
        ...activeFields,
      },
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

class _KeyboardDetailApi implements OrderJourneyApi {
  _KeyboardDetailApi(this.orders);
  final _FakeOrdersApi orders;
  final requestedOrderIds = <String>[];

  @override
  Future<Map<String, dynamic>> getOrderDetail(String orderId) async {
    requestedOrderIds.add(orderId);
    orders.status = 'contracted';
    return {'id': orderId, 'status': 'contracted', 'customerContract': null};
  }

  @override
  Future<List<Map<String, dynamic>>> getOrderCandidates(String orderId) async =>
      const [];

  @override
  Future<void> selectOrderProvider(
    String orderId,
    String attemptId, {
    num? price,
    String? currency,
  }) async {}
}

Future<void> _tabToButton(WidgetTester tester, Finder button) async {
  final target = tester.element(button);
  bool isFocused() {
    var found = false;
    FocusManager.instance.primaryFocus?.context?.visitAncestorElements((node) {
      found = identical(node, target);
      return !found;
    });
    return found;
  }

  for (var i = 0; i < 12 && !isFocused(); i++) {
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
  }
  expect(isFocused(), isTrue);

  final focusedMaterials = tester
      .widgetList<Material>(
        find.descendant(of: button, matching: find.byType(Material)),
      )
      .where((widget) {
        final shape = widget.shape;
        return shape is OutlinedBorder &&
            shape.side.style == BorderStyle.solid &&
            shape.side.width == 2;
      });
  expect(focusedMaterials, isNotEmpty);
}

Widget _app(
  _FakeOrdersApi api,
  GlobalKey<NavigatorState> navigatorKey, {
  Locale locale = const Locale('en'),
  Brightness brightness = Brightness.light,
}) {
  return MaterialApp(
    navigatorKey: navigatorKey,
    theme: ThemeData(brightness: brightness),
    locale: locale,
    supportedLocales: OrderLocalizations.supportedLocales,
    localizationsDelegates: const [
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
      OrderLocalizations.delegate,
    ],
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
  testWidgets('keyboard opens the actual order, returns and refreshes', (
    tester,
  ) async {
    final orders = _FakeOrdersApi();
    final details = _KeyboardDetailApi(orders);
    final routeIds = <Object?>[];
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => Navigator.push<void>(
                context,
                MaterialPageRoute(
                  builder: (_) => Scaffold(
                    body: CustomerOrdersScreen(
                      loadActiveOrders: orders.getActiveOrders,
                      loadCompletedOrders: orders.getCompletedOrders,
                    ),
                  ),
                ),
              ),
              child: const Text('Open orders'),
            ),
          ),
        ),
        onGenerateRoute: (settings) {
          expect(settings.name, '/customer/order-detail');
          routeIds.add(settings.arguments);
          return MaterialPageRoute<void>(
            settings: settings,
            builder: (_) => Scaffold(
              body: CustomerOrderDetailScreen(
                orderId: settings.arguments! as String,
                api: details,
                loadCurrentUserId: () async => 'customer-a',
              ),
            ),
          );
        },
      ),
    );
    await tester.tap(find.text('Open orders'));
    await tester.pumpAndSettle();

    final card = find.widgetWithText(TextButton, 'Synthetic service');
    expect(card, findsOneWidget);
    await _tabToButton(tester, card);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.byType(CustomerOrderDetailScreen), findsOneWidget);
    expect(routeIds, ['order-a']);
    expect(details.requestedOrderIds, ['order-a']);

    final back = find.widgetWithIcon(IconButton, Icons.arrow_back);
    expect(find.byTooltip('Back'), findsOneWidget);
    await _tabToButton(tester, back);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.byType(CustomerOrdersScreen), findsOneWidget);
    expect(orders.activeCalls, 2);
    expect(orders.completedCalls, 2);
    expect(find.text('Booking confirmed'), findsOneWidget);

    expect(find.byTooltip('Back'), findsOneWidget);
    await _tabToButton(tester, back);
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    expect(find.text('Open orders'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  for (final brightness in Brightness.values) {
    testWidgets('booking badge contrast meets 4.5:1 in ${brightness.name}', (
      tester,
    ) async {
      final api = _FakeOrdersApi()..status = 'contracted';
      await tester.pumpWidget(
        _app(api, GlobalKey<NavigatorState>(), brightness: brightness),
      );
      await tester.pumpAndSettle();

      final label = find.text('Booking confirmed');
      final text = tester.widget<Text>(label);
      final badge = tester
          .element(label)
          .findAncestorWidgetOfExactType<Container>()!;
      final background = (badge.decoration! as BoxDecoration).color!;
      final foreground = text.style!.color!;
      expect(background.a, 1.0);
      expect(foreground.a, 1.0);
      final bgLum = background.computeLuminance();
      final fgLum = foreground.computeLuminance();
      final ratio = (bgLum < fgLum)
          ? (fgLum + 0.05) / (bgLum + 0.05)
          : (bgLum + 0.05) / (fgLum + 0.05);
      debugPrint(
        'BOOKING_BADGE_${brightness.name} ${ratio.toStringAsFixed(5)}',
      );
      expect(ratio, greaterThanOrEqualTo(4.5));
    });
  }

  testWidgets('returning from detail refreshes active and completed orders', (
    tester,
  ) async {
    final api = _FakeOrdersApi();
    await tester.pumpWidget(_app(api, GlobalKey<NavigatorState>()));
    await tester.pumpAndSettle();
    expect(find.text('Waiting for businesses'), findsOneWidget);
    await _openDetail(tester);
    await tester.tap(find.text('Return from detail'));
    await tester.pumpAndSettle();
    expect(find.text('Booking confirmed'), findsOneWidget);
    expect(find.text('CONTRACTED'), findsNothing);
    expect(find.text('Waiting for businesses'), findsNothing);
    expect(find.text(r'$0'), findsNothing);
    expect(api.activeCalls, 2);
    expect(api.completedCalls, 2);
    await tester.tap(find.text('Completed'));
    await tester.pumpAndSettle();
    expect(find.text('Completed fixture'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('refreshes after a detail page that was replaced', (
    tester,
  ) async {
    final api = _FakeOrdersApi();
    final navigatorKey = GlobalKey<NavigatorState>();
    await tester.pumpWidget(_app(api, navigatorKey));
    await tester.pumpAndSettle();
    await _openDetail(tester);
    // As "Continue the request" does, and then the sent request.
    navigatorKey.currentState!.pushReplacement<void, void>(
      MaterialPageRoute<void>(builder: (_) => const Text('New request')),
    );
    await tester.pumpAndSettle();
    expect(api.activeCalls, 1);
    api.status = 'contracted';
    navigatorKey.currentState!.pop();
    await tester.pumpAndSettle();
    expect(api.activeCalls, 2);
    expect(find.text('Booking confirmed'), findsOneWidget);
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
    expect(find.text('Booking confirmed'), findsOneWidget);
    expect(find.text('CONTRACTED'), findsNothing);
    expect(api.activeCalls, 3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('French booked card does not show catalog or budget as price', (
    tester,
  ) async {
    final api = _FakeOrdersApi()
      ..status = 'contracted'
      ..activeFields = <String, dynamic>{
        'budget': 250,
        'price': 99,
        'matchedSummary': <String, dynamic>{
          'package': <String, dynamic>{'finalPrice': 125, 'currency': 'CAD'},
        },
      };
    await tester.pumpWidget(
      _app(api, GlobalKey<NavigatorState>(), locale: const Locale('fr')),
    );
    await tester.pumpAndSettle();

    expect(find.text('Réservation confirmée'), findsOneWidget);
    expect(find.text('CONTRACTED'), findsNothing);
    expect(find.text('Contrat approuvé'), findsNothing);
    expect(find.textContaining(r'$'), findsNothing);
  });

  for (final (total, display) in <(Object, String?)>[
    (0, r'$0'),
    (12.25, r'$12.25'),
    ('42', null),
    (double.nan, null),
  ]) {
    testWidgets('only valid explicit order total renders: $total', (
      tester,
    ) async {
      final api = _FakeOrdersApi()
        ..status = 'contracted'
        ..activeFields = <String, dynamic>{'total': total};
      await tester.pumpWidget(_app(api, GlobalKey<NavigatorState>()));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      if (display == null) {
        expect(find.textContaining(r'$'), findsNothing);
      } else {
        expect(find.text(display), findsOneWidget);
      }
    });
  }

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
