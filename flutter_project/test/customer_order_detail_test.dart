import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/customer/order_detail_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

class _FakeOrderApi implements OrderJourneyApi {
  _FakeOrderApi({
    required this.order,
    this.candidates = const <Map<String, dynamic>>[],
    this.orderError,
    this.selectCompleter,
  });

  Map<String, dynamic> order;
  final List<Map<String, dynamic>> candidates;
  final ApiException? orderError;
  final Completer<void>? selectCompleter;
  int selectCalls = 0;

  @override
  Future<List<Map<String, dynamic>>> getOrderCandidates(String orderId) async =>
      candidates;

  @override
  Future<Map<String, dynamic>> getOrderDetail(String orderId) async {
    if (orderError != null) throw orderError!;
    return order;
  }

  @override
  Future<void> selectOrderProvider(String orderId, String attemptId) async {
    selectCalls++;
    if (selectCompleter != null) await selectCompleter!.future;
    order = <String, dynamic>{...order, 'status': 'contracted'};
  }
}

Widget _app(Widget child, {Locale locale = const Locale('en')}) {
  return MaterialApp(
    locale: locale,
    supportedLocales: OrderLocalizations.supportedLocales,
    localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
      OrderLocalizations.delegate,
    ],
    home: Scaffold(body: child),
  );
}

Map<String, dynamic> _matchingOrder() => <String, dynamic>{
  'id': 'order-a',
  'customerId': 'customer-a',
  'status': 'matching',
  'serviceName': 'Synthetic service',
  'description': 'Synthetic fixture order',
  'total': 125,
};

void main() {
  testWidgets('owner sees accepted offer and cannot submit it twice', (
    tester,
  ) async {
    final selection = Completer<void>();
    final api = _FakeOrderApi(
      order: _matchingOrder(),
      candidates: <Map<String, dynamic>>[
        <String, dynamic>{
          'attemptId': 'attempt-a',
          'providerName': 'Synthetic Provider',
          'workspaceName': 'Synthetic Workspace',
          'packageName': 'Fixed offer',
          'packageCurrency': 'CAD',
          'packageFinalPrice': 125,
        },
      ],
      selectCompleter: selection,
    );

    await tester.pumpWidget(
      _app(
        CustomerOrderDetailScreen(
          orderId: 'order-a',
          api: api,
          loadCurrentUserId: () async => 'customer-a',
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Provider offers'), findsOneWidget);
    expect(
      find.text('Synthetic Provider · Synthetic Workspace'),
      findsOneWidget,
    );
    await tester.tap(find.text('Select'));
    await tester.pump();
    await tester.tap(find.text('Selecting…'));
    await tester.pump();
    expect(api.selectCalls, 1);

    selection.complete();
    await tester.pumpAndSettle();
    expect(find.text('CONTRACTED'), findsWidgets);
    expect(find.text('Provider offers'), findsNothing);
  });

  testWidgets('403 hides order details and provider offers', (tester) async {
    final api = _FakeOrderApi(
      order: _matchingOrder(),
      orderError: ApiException(statusCode: 403, message: 'Forbidden'),
    );

    await tester.pumpWidget(
      _app(
        CustomerOrderDetailScreen(
          orderId: 'order-a',
          api: api,
          loadCurrentUserId: () async => 'customer-b',
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('This order is not available to this account.'),
      findsOneWidget,
    );
    expect(find.text('Synthetic fixture order'), findsNothing);
    expect(find.text('Provider offers'), findsNothing);
  });

  testWidgets('French order-flow labels come from the locale resource', (
    tester,
  ) async {
    final api = _FakeOrderApi(order: _matchingOrder());
    await tester.pumpWidget(
      _app(
        CustomerOrderDetailScreen(
          orderId: 'order-a',
          api: api,
          loadCurrentUserId: () async => 'customer-a',
        ),
        locale: const Locale('fr'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Détails'), findsOneWidget);
    expect(find.text('Contrat'), findsOneWidget);
    expect(
      find.text('Aucun prestataire n’a encore accepté votre demande.'),
      findsOneWidget,
    );
  });
}
