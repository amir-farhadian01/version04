import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/business/business_bookings_screen.dart';
import 'package:neighborly_app/screens/dashboard_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:neighborly_app/widgets/booking_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Keeps the state of one order like the server does.
class _FakeApi implements BusinessBookingsApi {
  _FakeApi({this.attempt, this.order = 'matching'});

  String? attempt;
  String order;
  String orderWorkspace = 'w1';
  String? cancelReason;
  String? cancelledBy;
  final List<String> calls = [];
  Object? failure;
  Map<String, dynamic>? timeProposal;

  /// A second package of the same business for the same order.
  bool twoPackages = false;

  /// An invitation for the order of another customer.
  bool otherInvitation = false;
  bool finishedOrder = false;

  /// How many cancelled orders the business has, newest first.
  int cancelledOrders = 0;
  bool offline = false;
  Completer<void>? holdInbox;

  Future<void> _act(String call, void Function() change) async {
    calls.add(call);
    if (failure != null) throw failure!;
    change();
  }

  @override
  Future<Map<String, dynamic>> getWorkspaceInbox(
    String workspaceId,
    List<String> statuses, {
    int page = 1,
  }) async {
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
            'address': 'Toronto, ON',
            'scheduleFlexibility': 'asap',
          },
        },
    ];
    if (twoPackages && items.isNotEmpty) {
      items.add({
        ...items.first,
        'id': 'attempt-2',
        'package': {'name': 'Premium', 'finalPrice': 140, 'currency': 'CAD'},
      });
    }
    if (otherInvitation && statuses.contains('invited')) {
      items.add({
        'id': 'attempt-9',
        'status': 'invited',
        'order': {'id': 'order-9', 'status': 'matching'},
      });
    }
    if (offline) throw ApiException(statusCode: 0, message: 'Offline');
    final hold = holdInbox;
    holdInbox = null;
    await hold?.future;
    return {'items': items, 'total': items.length};
  }

  @override
  Future<Map<String, dynamic>> getProviderOrders(
    List<String> statuses, {
    int page = 1,
  }) async {
    if (cancelledOrders > 0 && statuses.contains('cancelled')) {
      return {
        'items': [
          for (var i = (page - 1) * 100; i < page * 100; i++)
            if (i < cancelledOrders)
              {
                'id': 'old-$i',
                'status': 'cancelled',
                // Only the first and the last belong to this business.
                'matchedWorkspaceId': i == 0 || i == cancelledOrders - 1
                    ? 'w1'
                    : 'w2',
                'serviceCatalog': {'name': 'Order $i'},
              },
        ],
        'total': cancelledOrders,
      };
    }
    final items = [
      if (statuses.contains(order))
        {
          'id': 'order-1',
          'status': order,
          'cancelReason': cancelReason,
          'cancelledBy': cancelledBy,
          'matchedWorkspaceId': orderWorkspace,
          'serviceCatalog': {'name': 'Oil change'},
          'scheduleFlexibility': 'asap',
          'timeProposal': timeProposal,
          'matchedSummary': {
            'package': {'name': 'Fast', 'finalPrice': 79, 'currency': 'CAD'},
          },
        },
      if (finishedOrder && statuses.contains('closed'))
        {'id': 'order-8', 'status': 'closed', 'matchedWorkspaceId': 'w1'},
    ];
    return {'items': items, 'total': items.length};
  }

  @override
  Future<void> acceptInvitation(String workspaceId, String attemptId) =>
      _act('accept $workspaceId $attemptId', () => attempt = 'accepted');

  @override
  Future<void> declineInvitation(
    String workspaceId,
    String attemptId,
    String reason,
  ) => _act(
    'decline $workspaceId $attemptId $reason',
    () => attempt = 'declined',
  );

  final List<Map<String, dynamic>> versions = [];

  @override
  Future<Map<String, dynamic>> getOrderContracts(String orderId) async => {
    'versions': [for (final version in versions) Map.of(version)],
  };

  @override
  Future<String> saveContractDraft(
    String orderId, {
    required String title,
    required String terms,
    num? amount,
    required String currency,
  }) async {
    await _act('draft $title $amount $currency', () {
      if (versions.isEmpty || versions.last['status'] != 'draft') {
        versions.add({
          'id': 'v${versions.length + 1}',
          'versionNumber': versions.length + 1,
          'status': 'draft',
        });
      }
      versions.last['termsMarkdown'] = terms;
    });
    return versions.last['id'] as String;
  }

  @override
  Future<void> sendContract(String orderId, String versionId) =>
      _act('send $versionId', () => versions.last['status'] = 'sent');

  @override
  Future<void> startJob(String orderId) =>
      _act('start $orderId', () => order = 'in_progress');

  @override
  Future<void> completeJob(String orderId) =>
      _act('finish $orderId', () => order = 'completed');

  @override
  Future<void> cancelOrder(String orderId, String reason) =>
      _act('cancel $orderId $reason', () {
        order = 'cancelled';
        cancelReason = reason;
        cancelledBy = 'business';
      });

  @override
  Future<void> proposeTime(String orderId, DateTime startAt) => _act(
    'propose $orderId ${startAt.toIso8601String()}',
    () => timeProposal = null,
  );

  @override
  Future<void> answerTimeProposal(
    String orderId,
    String proposalId,
    String answer,
  ) => _act('$answer $orderId $proposalId', () => timeProposal = null);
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
    await tester.pumpAndSettle();
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  testWidgets('shows an invitation and accepts it', (tester) async {
    final api = _FakeApi(attempt: 'invited');
    await open(tester, api);
    for (final text in [
      'Oil change',
      'Sample Customer',
      'CAD 79.00',
      'Area',
      'Toronto, ON',
    ]) {
      expect(find.text(text), findsOneWidget);
    }
    await tap(tester, 'Accept');
    expect(api.calls, ['accept w1 attempt-1']);
    expect(find.text('Waiting for the customer to choose'), findsOneWidget);
    expect(find.text('Accept'), findsNothing);
    expect(find.text('Start work'), findsNothing);
  });

  testWidgets('loads more than the newest bookings', (tester) async {
    await open(tester, _FakeApi()..cancelledOrders = 150);
    await tap(tester, 'Cancellations');
    expect(find.text('Order 0'), findsOneWidget);
    expect(find.text('Order 149'), findsNothing);
    await tap(tester, 'Load more');
    expect(find.text('Order 0'), findsOneWidget);
    expect(find.text('Order 149'), findsOneWidget);
    expect(find.text('Load more'), findsNothing);
  });

  testWidgets('names the year of a time in another year only', (tester) async {
    late BuildContext context;
    await tester.pumpWidget(
      app(
        Builder(
          builder: (inner) {
            context = inner;
            return const SizedBox();
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    final year = DateTime.now().year;
    expect(
      formatDateTime(context, DateTime(year + 1, 1, 5, 10)),
      contains('Jan 5, ${year + 1}'),
    );
    expect(
      formatDateTime(context, DateTime(year, 1, 5, 10)),
      isNot(contains('$year')),
    );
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
    expect(api.calls.last, 'decline w1 attempt-1 No staff today');
    expect(find.text('No new invitations.'), findsOneWidget);
  });

  testWidgets('answers the invitation of the package that was tapped', (
    tester,
  ) async {
    final api = _FakeApi(attempt: 'invited')..twoPackages = true;
    await open(tester, api);
    final second = find.ancestor(
      of: find.text('Premium'),
      matching: find.byType(BookingCard),
    );
    Finder inSecond(String text) =>
        find.descendant(of: second, matching: find.text(text));
    await tester.ensureVisible(inSecond('Decline'));
    await tester.tap(inSecond('Decline'));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsOneWidget);
    await tap(tester, 'Back');
    await tester.ensureVisible(inSecond('Accept'));
    await tester.tap(inSecond('Accept'));
    await tester.pumpAndSettle();
    expect(api.calls, ['accept w1 attempt-2']);
  });

  testWidgets('an older load does not bring an answered invitation back', (
    tester,
  ) async {
    final api = _FakeApi(attempt: 'invited');
    await open(tester, api);
    final old = api.holdInbox = Completer<void>();
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pump();
    await tester.ensureVisible(find.text('Accept'));
    await tester.tap(find.text('Accept'));
    await tester.pumpAndSettle();
    expect(find.text('Waiting for the customer to choose'), findsOneWidget);
    old.complete();
    await tester.pumpAndSettle();
    expect(find.text('Accept'), findsNothing);
  });

  for (final status in [400, 404, 409]) {
    testWidgets('a refusal ($status) shows the reason and the order as it is', (
      tester,
    ) async {
      final api = _FakeApi(attempt: 'invited')
        ..failure = ApiException(statusCode: status, message: 'It changed');
      await open(tester, api);
      api.attempt = 'expired';
      await tap(tester, 'Accept');
      expect(find.text('It changed'), findsOneWidget);
      expect(find.text('No new invitations.'), findsOneWidget);
    });
  }

  testWidgets('keeps closed work and shows a dispute without actions', (
    tester,
  ) async {
    await open(tester, _FakeApi(order: 'closed'));
    await tap(tester, 'Finished work');
    expect(find.text('Order closed'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await open(tester, _FakeApi(order: 'disputed'));
    expect(find.text('In dispute'), findsOneWidget);
    expect(find.text('Start work'), findsNothing);
  });

  testWidgets('writes, saves and sends a contract, then a new version', (
    tester,
  ) async {
    final api = _FakeApi(attempt: 'matched', order: 'contracted');
    await open(tester, api);
    await tap(tester, 'Contract (optional)');
    await tap(tester, 'Write a contract');
    final field = find.byType(TextField);
    expect(
      tester.widget<TextField>(field).controller!.text,
      allOf(contains('Service: Oil change'), contains('Price: CAD 79.00')),
    );
    await tester.enterText(field, '  ');
    await tap(tester, 'Send to the customer');
    expect(find.text('Write what you agree on.'), findsOneWidget);
    expect(api.calls, isEmpty);

    await tester.enterText(field, 'Oil and filter');
    await tap(tester, 'Save for later');
    expect(
      find.text('Saved. The customer does not see it yet.'),
      findsOneWidget,
    );
    await tap(tester, 'Close');
    await tap(tester, 'Continue the draft');
    expect(find.text('Oil and filter'), findsOneWidget);
    api.failure = ApiException(statusCode: 409, message: 'It changed');
    await tap(tester, 'Send to the customer');
    expect(find.text('It changed'), findsOneWidget);
    expect(find.text('Oil and filter'), findsOneWidget);
    api.failure = null;
    await tap(tester, 'Send to the customer');
    expect(api.calls.last, 'send v1');
    expect(
      find.text('Sent. The work can start after the customer approves it.'),
      findsOneWidget,
    );

    api.versions.last
      ..['status'] = 'rejected'
      ..['reviewNote'] = 'Add the filter price';
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    expect(find.text('Reason: Add the filter price'), findsOneWidget);
    await tap(tester, 'Write a new version');
    expect(tester.widget<TextField>(field).controller!.text, 'Oil and filter');

    // A closed draft stays closed when the list is loaded again.
    await tap(tester, 'Save for later');
    await tap(tester, 'Close');
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    expect(field, findsNothing);
    await tap(tester, 'Continue the draft');

    // A new invitation moves the card; the text stays.
    await tester.enterText(field, 'Not saved yet');
    api.otherInvitation = true;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    expect(find.text('Not saved yet', skipOffstage: false), findsOneWidget);
    await tester.drag(find.byType(ListView), const Offset(0, 5000));
    await tester.pumpAndSettle();
    expect(find.text('Accept'), findsOneWidget);
    api.finishedOrder = true;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    await tap(tester, 'Finished work');
    expect(find.text('Not saved yet'), findsNothing);
    await tap(tester, 'Open');
    api.offline = true;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    expect(find.text('Not saved yet', skipOffstage: false), findsOneWidget);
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
    await tap(tester, 'Finished work');
    expect(find.text('Work finished'), findsOneWidget);
    expect(find.text('Finish work'), findsNothing);
  });

  testWidgets('cancels a confirmed booking with a reason', (tester) async {
    final api = _FakeApi(attempt: 'matched', order: 'contracted')
      ..failure = ApiException(statusCode: 409, message: 'It changed');
    await open(tester, api);
    await tap(tester, 'Cancel booking');
    await tap(tester, 'Confirm cancellation');
    expect(
      find.text('Give a reason of at least 5 characters.'),
      findsOneWidget,
    );
    expect(api.calls, isEmpty);
    await tester.enterText(find.byType(TextField), 'No staff that day');
    await tap(tester, 'Confirm cancellation');
    expect(find.text('It changed'), findsOneWidget);
    expect(find.text('No staff that day'), findsOneWidget);
    api.failure = null;
    await tap(tester, 'Confirm cancellation');
    expect(api.calls.last, 'cancel order-1 No staff that day');
    expect(find.text('Reason: No staff that day'), findsNothing);
    await tap(tester, 'Cancellations');
    expect(find.text('Your business cancelled this order.'), findsOneWidget);
    expect(find.text('Reason: No staff that day'), findsOneWidget);
    expect(find.text('Start work'), findsNothing);
  });

  testWidgets('shows that the customer cancelled and why', (tester) async {
    await open(
      tester,
      _FakeApi(order: 'cancelled')
        ..cancelledBy = 'customer'
        ..cancelReason = 'Changed my plans',
    );
    await tap(tester, 'Cancellations');
    expect(
      find.text('This order was cancelled by the customer.'),
      findsOneWidget,
    );
    expect(find.text('Reason: Changed my plans'), findsOneWidget);
  });

  testWidgets('started work cannot be cancelled', (tester) async {
    await open(tester, _FakeApi(order: 'in_progress'));
    expect(find.text('Finish work'), findsOneWidget);
    expect(find.text('Cancel booking'), findsNothing);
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
    for (final action in [
      'Accept',
      'Decline',
      'Start work',
      'Finish work',
      'Cancel booking',
    ]) {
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

  testWidgets('answers a new time of the customer, also in French', (
    tester,
  ) async {
    final api = _FakeApi(order: 'contracted')
      ..timeProposal = {
        'id': 'proposal-1',
        'status': 'open',
        'proposedBy': 'customer',
        'startAt': '2027-01-08T12:00:00.000',
      };
    await open(tester, api, locale: const Locale('fr'));
    expect(
      find.textContaining('Le client propose une nouvelle heure'),
      findsOneWidget,
    );
    final accept = find.text('Accepter la nouvelle heure');
    await tester.ensureVisible(accept);
    await tester.tap(accept);
    await tester.pumpAndSettle();
    expect(api.calls, ['accept order-1 proposal-1']);
    expect(find.text('Proposer une autre heure'), findsOneWidget);
  });
}
