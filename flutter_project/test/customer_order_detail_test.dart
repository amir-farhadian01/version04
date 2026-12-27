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
    this.selectedOrder,
  });

  Map<String, dynamic> order;
  final List<Map<String, dynamic>> candidates;
  final ApiException? orderError;
  final Completer<void>? selectCompleter;
  final Map<String, dynamic>? selectedOrder;
  int selectCalls = 0;
  int detailCalls = 0;

  @override
  Future<List<Map<String, dynamic>>> getOrderCandidates(String orderId) async =>
      candidates;

  @override
  Future<Map<String, dynamic>> getOrderDetail(String orderId) async {
    detailCalls++;
    if (orderError != null) throw orderError!;
    return order;
  }

  @override
  Future<void> selectOrderProvider(
    String orderId,
    String attemptId, {
    num? price,
    String? currency,
  }) async {
    selectCalls++;
    if (selectCompleter != null) await selectCompleter!.future;
    order =
        selectedOrder ?? <String, dynamic>{...order, 'status': 'contracted'};
  }
}

Widget _app(
  Widget child, {
  Locale locale = const Locale('en'),
  Brightness brightness = Brightness.light,
  TextScaler? textScaler,
}) {
  return MaterialApp(
    locale: locale,
    theme: ThemeData(brightness: brightness),
    supportedLocales: OrderLocalizations.supportedLocales,
    localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
      OrderLocalizations.delegate,
    ],
    builder: (context, child) => textScaler == null
        ? child!
        : MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: textScaler),
            child: child!,
          ),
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
      selectedOrder: <String, dynamic>{
        'id': 'order-a',
        'customerId': 'customer-a',
        'status': 'contracted',
        'matchedWorkspaceId': 'workspace-a',
        'matchedSummary': <String, dynamic>{
          'provider': <String, dynamic>{'displayName': 'Personal Operator'},
          'workspace': <String, dynamic>{'name': 'Synthetic Workspace'},
          'package': <String, dynamic>{
            'name': 'Fixed offer',
            'finalPrice': 299,
            'currency': 'CAD',
          },
        },
      },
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
    expect(find.text('Booking confirmed'), findsWidgets);
    expect(find.text('CONTRACTED'), findsNothing);
    expect(find.text('Provider offers'), findsNothing);
    expect(find.text('Synthetic Workspace'), findsOneWidget);
    expect(find.text('Fixed offer'), findsOneWidget);
    expect(find.text('Price'), findsOneWidget);
    expect(find.text('CAD 299.00'), findsOneWidget);
    expect(find.text('Unavailable'), findsNothing);
    expect(find.text('Personal Operator'), findsNothing);
    expect(find.textContaining(r'$0'), findsNothing);

    // Open a new detail widget and load the post-selection resource again.
    await tester.pumpWidget(const SizedBox.shrink());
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
    expect(find.text('Synthetic Workspace'), findsOneWidget);
    expect(find.text('Fixed offer'), findsOneWidget);
  });

  for (final brightness in Brightness.values) {
    testWidgets(
      'contract empty text contrast meets 4.5:1 in ${brightness.name}',
      (tester) async {
        final api = _FakeOrderApi(
          order: <String, dynamic>{
            'id': 'order-a',
            'customerId': 'customer-a',
            'status': 'contracted',
            'customerContract': null,
          },
        );
        await tester.pumpWidget(
          _app(
            CustomerOrderDetailScreen(
              orderId: 'order-a',
              api: api,
              loadCurrentUserId: () async => 'customer-a',
            ),
            brightness: brightness,
          ),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Contract'));
        await tester.pumpAndSettle();

        final label = find.text('No contract is available yet.');
        final foreground = tester.widget<Text>(label).style!.color!;
        Color? surface;
        tester.element(label).visitAncestorElements((element) {
          if (element.widget case Container(color: final Color color)) {
            surface = color;
            return false;
          }
          return true;
        });
        final background = surface!;
        expect(background.a, 1.0);
        expect(foreground.a, 1.0);
        final bgLum = background.computeLuminance();
        final fgLum = foreground.computeLuminance();
        final ratio = (bgLum < fgLum)
            ? (fgLum + 0.05) / (bgLum + 0.05)
            : (bgLum + 0.05) / (fgLum + 0.05);
        debugPrint(
          'CONTRACT_EMPTY_${brightness.name} ${ratio.toStringAsFixed(5)}',
        );
        expect(ratio, greaterThanOrEqualTo(4.5));
      },
    );
  }

  testWidgets('a booking without a contract does not imply approval', (
    tester,
  ) async {
    final api = _FakeOrderApi(
      order: <String, dynamic>{
        'id': 'order-a',
        'customerId': 'customer-a',
        'status': 'contracted',
        'customerContract': null,
      },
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

    expect(find.text('Booking confirmed'), findsWidgets);
    await tester.tap(find.text('Contract'));
    await tester.pumpAndSettle();
    expect(find.text('No contract is available yet.'), findsOneWidget);
    expect(find.text('Contract approved'), findsNothing);
  });

  for (final (status, locale, text) in [
    ('draft', const Locale('en'), 'Contract not sent yet'),
    ('sent', const Locale('en'), 'Awaiting customer approval'),
    ('approved', const Locale('fr'), 'Contrat approuvé'),
    ('rejected', const Locale('en'), 'Contract declined'),
    ('superseded', const Locale('en'), 'Contract version replaced'),
    ('unexpected', const Locale('en'), 'Contract status unavailable'),
  ]) {
    testWidgets('contract tab reflects persisted $status status', (
      tester,
    ) async {
      final api = _FakeOrderApi(
        order: <String, dynamic>{
          'id': 'order-a',
          'customerId': 'customer-a',
          'status': 'contracted',
          'customerContract': <String, dynamic>{
            'id': 'contract-a',
            'currentVersion': <String, dynamic>{
              'id': 'version-a',
              'status': status,
            },
          },
        },
      );
      await tester.pumpWidget(
        _app(
          CustomerOrderDetailScreen(
            orderId: 'order-a',
            api: api,
            loadCurrentUserId: () async => 'customer-a',
          ),
          locale: locale,
        ),
      );
      await tester.pumpAndSettle();

      final contractTab = locale.languageCode == 'fr' ? 'Contrat' : 'Contract';
      await tester.tap(find.text(contractTab));
      await tester.pumpAndSettle();
      expect(find.text(text), findsOneWidget);
    });
  }

  testWidgets('missing confirmed facts remain unavailable in French', (
    tester,
  ) async {
    final api = _FakeOrderApi(
      order: <String, dynamic>{
        'id': 'order-a',
        'customerId': 'customer-a',
        'status': 'contracted',
        'entryPoint': 'direct',
        'matchedSummary': null,
        'payment': <String, dynamic>{
          'status': 'paid',
          'lastAmount': 97,
          'currency': 'CAD',
        },
      },
    );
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

    expect(find.text('Réservation confirmée'), findsWidgets);
    expect(find.text('PAID'), findsNothing);
    expect(find.text('Prestataire'), findsOneWidget);
    expect(find.text('Forfait'), findsOneWidget);
    expect(find.text('Prix'), findsOneWidget);
    expect(find.text('Indisponible'), findsNWidgets(3));
    expect(find.textContaining('97'), findsNothing);
    expect(find.textContaining(r'$0'), findsNothing);
  });

  testWidgets(
    'explicit legacy fields remain visible without a matched summary',
    (tester) async {
      final api = _FakeOrderApi(
        order: <String, dynamic>{
          'id': 'order-a',
          'customerId': 'customer-a',
          'status': 'contracted',
          'entryPoint': 'direct',
          'serviceName': 'Legacy service',
          'providerName': 'Legacy business',
          'total': 42,
        },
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

      expect(find.text('Legacy service'), findsWidgets);
      expect(find.text('Legacy business'), findsOneWidget);
      expect(find.text(r'$42'), findsOneWidget);
      expect(find.text('Accepted quote'), findsNothing);
    },
  );

  for (final (locale, time, notice) in [
    (
      const Locale('en'),
      'Jan 5',
      'Payment for this order is made by agreement or in person between you and the provider. No online payment is needed.',
    ),
    (
      const Locale('fr'),
      'janv.',
      'Le paiement de cette commande se fait d’un commun accord ou en personne entre vous et le prestataire. Aucun paiement en ligne n’est nécessaire.',
    ),
  ]) {
    testWidgets('confirmed booking shows time and payment text in $locale', (
      tester,
    ) async {
      Map<String, dynamic> order(String status, String payment) =>
          <String, dynamic>{
            'id': 'order-a',
            'customerId': 'customer-a',
            'status': status,
            'scheduledAt': DateTime(2027, 1, 5, 15, 30).toIso8601String(),
            'payment': <String, dynamic>{'status': payment},
            'matchedSummary': <String, dynamic>{
              'workspace': <String, dynamic>{'name': 'Synthetic Workspace'},
              'package': <String, dynamic>{
                'name': 'Fixed offer',
                'finalPrice': 79,
                'currency': 'CAD',
              },
            },
          };
      Future<void> show(Map<String, dynamic> data) async {
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pumpWidget(
          _app(
            CustomerOrderDetailScreen(
              orderId: 'order-a',
              api: _FakeOrderApi(order: data),
              loadCurrentUserId: () async => 'customer-a',
            ),
            locale: locale,
          ),
        );
        await tester.pumpAndSettle();
      }

      await show(order('contracted', 'none'));
      expect(find.textContaining(time), findsOneWidget);
      expect(find.text('CAD 79.00'), findsOneWidget);
      expect(find.text(notice), findsOneWidget);

      await show(order('completed', 'none'));
      expect(
        find.text(
          locale.languageCode == 'fr' ? 'Travail terminé' : 'Work finished',
        ),
        findsWidgets,
      );
      expect(find.text(notice), findsOneWidget);

      for (final hidden in [
        order('paid', 'paid'),
        order('cancelled', 'none'),
      ]) {
        await show(hidden);
        expect(find.text(notice), findsNothing);
      }
    });
  }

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

  testWidgets(
    'terminal access denial keeps Back but omits Retry at compact 2x text in EN and fr-CA',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 568));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      for (final scenario in <({Locale locale, String unavailable})>[
        (
          locale: const Locale('en'),
          unavailable: 'This order is not available to this account.',
        ),
        (
          locale: const Locale('fr', 'CA'),
          unavailable: 'Cette commande n’est pas accessible avec ce compte.',
        ),
      ]) {
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pump();
        final api = _FakeOrderApi(
          order: _matchingOrder(),
          orderError: ApiException(statusCode: 403, message: 'Forbidden'),
        );
        await tester.pumpWidget(
          _app(
            CustomerOrderDetailScreen(
              orderId: 'order-a',
              api: api,
              loadCurrentUserId: () async => 'customer-a',
            ),
            locale: scenario.locale,
            textScaler: TextScaler.linear(2),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text(scenario.unavailable), findsOneWidget);
        expect(find.byIcon(Icons.arrow_back), findsOneWidget);
        expect(find.text('Retry'), findsNothing);
        expect(find.text('Réessayer'), findsNothing);
        expect(api.detailCalls, 1);
        expect(tester.takeException(), isNull);
      }
    },
  );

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
