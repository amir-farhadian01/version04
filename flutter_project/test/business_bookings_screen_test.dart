import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/business/business_bookings_screen.dart';
import 'package:neighborly_app/screens/dashboard_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Keeps the state of one order like the server does.
class _FakeApi implements BusinessBookingsApi {
  _FakeApi({this.attempt, this.order = 'matching'});

  String? attempt;
  String order;
  String orderWorkspace = 'w1';
  final List<String> calls = [];
  Object? failure;

  Future<void> _act(String call, void Function() change) async {
    calls.add(call);
    if (failure != null) throw failure!;
    change();
  }

  @override
  Future<Map<String, dynamic>> getWorkspaceInbox(
    String workspaceId,
    List<String> statuses,
  ) async {
    expect(workspaceId, 'w1');
    final items = [
      if (statuses.contains(attempt))
        {
          'id': 'attempt-1',
          'status': attempt,
          'expiresAt': '2027-01-05T15:30:00.000Z',
          'package': {'name': 'Fast', 'finalPrice': 79, 'currency': 'CAD'},
          'serviceCatalog': {'name': 'Oil change'},
          'customer': {'displayName': 'Sample Customer'},
          'order': {
            'id': 'order-1',
            'status': order,
            'description': 'Please change the oil.',
            'address': '1 Sample St',
            'scheduleFlexibility': 'asap',
          },
        },
    ];
    return {'items': items, 'total': items.length};
  }

  @override
  Future<Map<String, dynamic>> getProviderOrders(List<String> statuses) async {
    final items = [
      if (statuses.contains(order))
        {
          'id': 'order-1',
          'status': order,
          'matchedWorkspaceId': orderWorkspace,
          'serviceCatalog': {'name': 'Oil change'},
          'scheduleFlexibility': 'asap',
          'matchedSummary': {
            'package': {'name': 'Fast', 'finalPrice': 79, 'currency': 'CAD'},
          },
        },
    ];
    return {'items': items, 'total': items.length};
  }

  @override
  Future<void> acceptInvitation(String orderId) =>
      _act('accept $orderId', () => attempt = 'accepted');

  @override
  Future<void> declineInvitation(String orderId, String reason) =>
      _act('decline $orderId $reason', () => attempt = 'declined');

  @override
  Future<void> startJob(String orderId) =>
      _act('start $orderId', () => order = 'in_progress');

  @override
  Future<void> completeJob(String orderId) =>
      _act('finish $orderId', () => order = 'completed');
}

void main() {
  Widget app(Widget child, {Locale locale = const Locale('en')}) => MaterialApp(
    locale: locale,
    theme: ThemeData(brightness: Brightness.dark),
    supportedLocales: OrderLocalizations.supportedLocales,
    localizationsDelegates: const [
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
      OrderLocalizations.delegate,
    ],
    home: Scaffold(body: child),
  );

  Future<void> open(
    WidgetTester tester,
    _FakeApi api, {
    Locale locale = const Locale('en'),
  }) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      app(
        BusinessBookingsScreen(workspaceId: 'w1', api: api),
        locale: locale,
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  testWidgets('shows an invitation and accepts it', (tester) async {
    final api = _FakeApi(attempt: 'invited');
    await open(tester, api);
    for (final text in ['Oil change', 'Sample Customer', 'CAD 79.00']) {
      expect(find.text(text), findsOneWidget);
    }
    await tap(tester, 'Accept');
    expect(api.calls, ['accept order-1']);
    expect(find.text('Waiting for the customer to choose'), findsOneWidget);
    expect(find.text('Accept'), findsNothing);
    expect(find.text('Start work'), findsNothing);
  });

  testWidgets('a decline needs a reason of at least five characters', (
    tester,
  ) async {
    final api = _FakeApi(attempt: 'invited');
    await open(tester, api);
    await tap(tester, 'Decline');
    await tester.enterText(find.byType(TextField), ' no  ');
    await tap(tester, 'Send decline');
    expect(
      find.text('Give a reason of at least 5 characters.'),
      findsOneWidget,
    );
    expect(api.calls, isEmpty);

    api.failure = ApiException(
      statusCode: 400,
      message: 'Order is not in matching status',
    );
    await tester.enterText(find.byType(TextField), 'No staff today');
    await tap(tester, 'Send decline');
    expect(find.text('Order is not in matching status'), findsOneWidget);
    expect(find.text('No staff today'), findsOneWidget);

    api.failure = null;
    await tap(tester, 'Send decline');
    expect(api.calls.last, 'decline order-1 No staff today');
    expect(find.text('No new invitations.'), findsOneWidget);
  });

  testWidgets('starts and finishes a confirmed booking', (tester) async {
    final api = _FakeApi(attempt: 'matched', order: 'contracted');
    await open(tester, api);
    expect(find.text('Booking confirmed'), findsOneWidget);
    expect(find.text('Sample Customer'), findsOneWidget);
    expect(
      find.text(
        'Payment for this order is made by agreement or in person between you '
        'and the customer. No online payment is needed.',
      ),
      findsOneWidget,
    );
    await tap(tester, 'Start work');
    expect(find.text('Work in progress'), findsOneWidget);
    await tap(tester, 'Finish work');
    expect(api.calls, ['start order-1', 'finish order-1']);
    expect(find.text('Finished work'), findsOneWidget);
    expect(find.text('Work finished'), findsOneWidget);
    expect(find.text('Finish work'), findsNothing);
  });

  testWidgets('shows why the work cannot start', (tester) async {
    final api = _FakeApi(order: 'contracted')
      ..failure = ApiException(
        statusCode: 409,
        message: 'The customer has not approved the contract yet.',
      );
    await open(tester, api);
    await tap(tester, 'Start work');
    expect(
      find.text('The customer has not approved the contract yet.'),
      findsOneWidget,
    );
    expect(find.text('Start work'), findsOneWidget);
  });

  testWidgets('a match waits for the customer and has no action', (
    tester,
  ) async {
    await open(tester, _FakeApi(attempt: 'matched', order: 'matched'));
    expect(find.text('Waiting for the customer to confirm'), findsOneWidget);
    for (final action in ['Accept', 'Decline', 'Start work', 'Finish work']) {
      expect(find.text(action), findsNothing);
    }
  });

  testWidgets('leaves out the bookings of another business', (tester) async {
    await open(tester, _FakeApi(order: 'contracted')..orderWorkspace = 'w2');
    expect(find.text('No bookings yet.'), findsOneWidget);
  });

  testWidgets('is in French for a French phone', (tester) async {
    await open(
      tester,
      _FakeApi(attempt: 'invited'),
      locale: const Locale('fr'),
    );
    expect(find.text('Accepter'), findsOneWidget);
    expect(find.text('Refuser'), findsOneWidget);
  });

  testWidgets('the business dashboard opens the invitations and bookings', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    Object? arguments;
    await tester.pumpWidget(
      MaterialApp(
        onGenerateRoute: (settings) {
          arguments = settings.arguments;
          expect(settings.name, '/business/bookings');
          return MaterialPageRoute(builder: (_) => const Text('bookings'));
        },
        home: DashboardScreen(
          loadWorkspaces: () async => [
            {'id': 'w1', 'name': 'Sample Business'},
          ],
          loadOverview: (_) async => {
            'activeOrders': 0,
            'pendingQuotes': 0,
            'todayAppointments': 0,
            'revenueThisMonth': 0,
            'upcomingAppointments': [],
            'recentOrders': [],
            'staff': [],
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Invitations and bookings'));
    await tester.pumpAndSettle();
    expect((arguments as Map)['id'], 'w1');
  });
}
