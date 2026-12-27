import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/customer/order_detail_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

class _FakeApi implements OrderJourneyApi, OrderDecisionApi {
  _FakeApi(this.order);

  Map<String, dynamic> order;
  List<Map<String, dynamic>> versions = [];
  List<Map<String, dynamic>> offers = [];
  Object? failure;
  final List<String> calls = [];

  Future<void> _act(String call, void Function() change) async {
    calls.add(call);
    if (failure != null) throw failure!;
    change();
  }

  @override
  Future<Map<String, dynamic>> getOrderDetail(String orderId) async => order;

  @override
  Future<List<Map<String, dynamic>>> getOrderCandidates(String id) async =>
      offers;

  @override
  Future<void> selectOrderProvider(
    String orderId,
    String attemptId, {
    num? price,
    String? currency,
  }) => _act(
    'select $attemptId $price $currency',
    () => order = {...order, 'status': 'contracted'},
  );

  @override
  Future<void> refuseMatch(String orderId, String packageId) => _act(
    'refuse $packageId',
    () => order = _order('submitted', {
      'lastSubmitMatchOutcome': 'no_eligible_providers',
    }),
  );

  @override
  Future<void> cancelOrder(String orderId, String reason) => _act(
    'cancel $orderId $reason',
    () => order = {
      ...order,
      'status': 'cancelled',
      'cancelReason': reason,
      'cancelledBy': 'customer',
    },
  );

  @override
  Future<void> confirmBooking(
    String orderId,
    String packageId, {
    num? price,
    String? currency,
  }) => _act(
    'confirm $orderId $packageId $price $currency',
    () => order = {...order, 'status': 'contracted'},
  );

  @override
  Future<void> proposeTime(String orderId, DateTime startAt) => _act(
    'propose $orderId ${startAt.toIso8601String()}',
    () => order = _booking(_proposal('customer')),
  );

  @override
  Future<void> answerTimeProposal(
    String orderId,
    String proposalId,
    String answer,
  ) => _act('$answer $orderId $proposalId', () => order = _booking());

  @override
  Future<Map<String, dynamic>> getOrderContracts(String orderId) async => {
    'versions': versions,
  };

  void _decide(String versionId, String status) {
    versions = [
      for (final version in versions)
        version['id'] == versionId ? {...version, 'status': status} : version,
    ];
  }

  @override
  Future<void> approveContract(String orderId, String versionId) =>
      _act('approve $versionId', () => _decide(versionId, 'approved'));

  @override
  Future<void> rejectContract(String orderId, String versionId, String note) =>
      _act('reject $versionId $note', () => _decide(versionId, 'rejected'));
}

Map<String, dynamic> _order(String status, [Map<String, dynamic>? more]) => {
  'id': 'order-1',
  'customerId': 'customer-1',
  'serviceCatalogId': 'service-1',
  'serviceCatalog': {'name': 'Oil change'},
  'status': status,
  'description': 'Please change the oil.',
  'scheduleFlexibility': 'asap',
  ...?more,
};

final _match = {
  'matchedWorkspaceId': 'w1',
  'matchedPackageId': 'package-1',
  'matchedSummary': {
    'workspace': {'name': 'Sample Business'},
    'package': {'name': 'Fast', 'finalPrice': 79, 'currency': 'CAD'},
  },
};

Map<String, dynamic> _booking([Map<String, dynamic>? proposal]) =>
    _order('contracted', {
      ..._match,
      'viewerSide': 'customer',
      'scheduledAt': '2027-01-05T15:30:00.000',
      'timeProposal': proposal,
    });

Map<String, dynamic> _proposal(String by, [String status = 'open']) => {
  'id': 'proposal-1',
  'status': status,
  'proposedBy': by,
  'startAt': '2027-01-08T12:00:00.000',
};

Map<String, dynamic> _version(int number, String status) => {
  'id': 'version-$number',
  'versionNumber': number,
  'status': status,
  'title': 'Contract $number',
  'amount': 120,
  'currency': 'CAD',
  'termsMarkdown': 'Terms $number',
};

void main() {
  Future<void> open(
    WidgetTester tester,
    _FakeApi api, {
    String user = 'customer-1',
    RouteFactory? onGenerateRoute,
  }) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(brightness: Brightness.dark),
        supportedLocales: OrderLocalizations.supportedLocales,
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
          OrderLocalizations.delegate,
        ],
        onGenerateRoute: onGenerateRoute,
        home: Scaffold(
          body: CustomerOrderDetailScreen(
            orderId: 'order-1',
            api: api,
            loadCurrentUserId: () async => user,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  testWidgets('the customer confirms the business that was matched', (
    tester,
  ) async {
    final api = _FakeApi(_order('matched', _match));
    await open(tester, api);
    expect(find.text('Sample Business'), findsOneWidget);
    expect(find.text('CAD 79.00'), findsOneWidget);
    expect(find.text('Booking confirmed'), findsNothing);
    await tap(tester, 'Confirm booking');
    expect(api.calls, ['confirm order-1 package-1 79 CAD']);
    expect(find.text('Booking confirmed'), findsWidgets);
    expect(find.text('Confirm booking'), findsNothing);
  });

  testWidgets('shows why the match cannot be confirmed', (tester) async {
    final api = _FakeApi(_order('matched', _match))
      ..failure = ApiException(
        statusCode: 409,
        message: 'This business is not available for booking right now.',
      );
    await open(tester, api);
    await tap(tester, 'Confirm booking');
    expect(
      find.text('This business is not available for booking right now.'),
      findsOneWidget,
    );
    expect(find.text('Confirm booking'), findsOneWidget);
  });

  testWidgets('says that the price changed', (tester) async {
    final api = _FakeApi(_order('matched', _match))
      ..failure = ApiException(
        statusCode: 409,
        message: 'From the server',
        body: const {'code': 'PRICE_CHANGED'},
      );
    await open(tester, api);
    await tap(tester, 'Confirm booking');
    expect(find.textContaining('changed its price'), findsOneWidget);
    expect(find.text('Confirm booking'), findsOneWidget);
  });

  testWidgets('only the customer can confirm', (tester) async {
    await open(tester, _FakeApi(_order('matched', _match)), user: 'provider-1');
    expect(find.text('Sample Business'), findsOneWidget);
    expect(find.text('Confirm booking'), findsNothing);
  });

  final fullTime = ApiException(
    statusCode: 409,
    message: 'From the server',
    body: const {'code': 'CAPACITY_EXCEEDED'},
  );

  testWidgets('a full business is refused and another one is looked for', (
    tester,
  ) async {
    final api = _FakeApi(_order('matched', _match))..failure = fullTime;
    await open(tester, api);
    await tap(tester, 'Confirm booking');
    expect(
      find.textContaining('Your request is still open: look for another'),
      findsOneWidget,
    );
    api.failure = null;
    await tap(tester, 'Look for another business');
    expect(api.calls.last, 'refuse package-1');
    expect(find.textContaining('no business is available'), findsOneWidget);
    expect(find.textContaining('This business is full'), findsNothing);
    expect(find.text('Cancel order'), findsOneWidget);
  });

  testWidgets('a full offer keeps the others open to choose', (tester) async {
    final api = _FakeApi(_order('matching'))
      ..failure = fullTime
      ..offers = [
        for (final n in [1, 2])
          {
            'attemptId': 'attempt-$n',
            'providerName': 'Provider $n',
            'workspaceName': 'Business $n',
            'packageName': 'Fast',
            'packageCurrency': 'CAD',
            'packageFinalPrice': 79,
          },
      ];
    await open(tester, api);
    await tester.ensureVisible(find.text('Select').first);
    await tester.tap(find.text('Select').first);
    await tester.pumpAndSettle();
    expect(
      find.textContaining('the other offers are still open'),
      findsOneWidget,
    );
    api.failure = null;
    await tester.ensureVisible(find.text('Select').last);
    await tester.tap(find.text('Select').last);
    await tester.pumpAndSettle();
    expect(api.calls, ['select attempt-1 79 CAD', 'select attempt-2 79 CAD']);
    expect(find.text('Booking confirmed'), findsWidgets);
  });

  testWidgets('the customer cancels with a reason', (tester) async {
    final api = _FakeApi(_order('contracted', _match))
      ..failure = ApiException(statusCode: 409, message: 'It changed');
    await open(tester, api);
    await tap(tester, 'Cancel order');
    await tester.enterText(find.byType(TextField), ' no  ');
    await tap(tester, 'Confirm cancellation');
    expect(
      find.text('Give a reason of at least 5 characters.'),
      findsOneWidget,
    );
    expect(api.calls, isEmpty);
    await tester.enterText(find.byType(TextField), 'Changed my plans');
    await tap(tester, 'Confirm cancellation');
    expect(find.text('It changed'), findsOneWidget);
    expect(find.text('Changed my plans'), findsOneWidget);
    api.failure = null;
    await tap(tester, 'Confirm cancellation');
    expect(api.calls.last, 'cancel order-1 Changed my plans');
    expect(find.text('You cancelled this order.'), findsOneWidget);
    expect(find.text('Reason: Changed my plans'), findsOneWidget);
    expect(find.text('Cancel order'), findsNothing);
    expect(find.byType(TextField), findsNothing);
  });

  testWidgets('says that the business cancelled', (tester) async {
    await open(
      tester,
      _FakeApi(
        _order('cancelled', {
          ..._match,
          'cancelledBy': 'business',
          'cancelReason': 'No staff that day',
        }),
      ),
    );
    expect(
      find.text('This order was cancelled by the business.'),
      findsOneWidget,
    );
    expect(find.text('Reason: No staff that day'), findsOneWidget);
    expect(find.text('Cancelled'), findsWidgets);
  });

  for (final (status, user) in [
    ('in_progress', 'customer-1'),
    ('completed', 'customer-1'),
    ('contracted', 'provider-1'),
  ]) {
    testWidgets('no cancellation here: $status for $user', (tester) async {
      await open(tester, _FakeApi(_order(status, _match)), user: user);
      expect(find.text('Cancel order'), findsNothing);
      expect(find.text('Look for another business'), findsNothing);
    });
  }

  for (final (outcome, text) in [
    (
      'no_eligible_providers',
      'Your request is saved, but no business is available for it right now.',
    ),
    (
      'capacity_exceeded',
      'Your request is saved, but no business has room at this time.',
    ),
  ]) {
    testWidgets('says that a request is saved after $outcome', (tester) async {
      await open(
        tester,
        _FakeApi(_order('submitted', {'lastSubmitMatchOutcome': outcome})),
      );
      expect(find.text(text), findsOneWidget);
    });
  }

  testWidgets('a draft says it was not sent and can be continued', (
    tester,
  ) async {
    Object? arguments;
    await open(
      tester,
      _FakeApi(_order('draft')),
      onGenerateRoute: (settings) {
        arguments = settings.arguments;
        return MaterialPageRoute(builder: (_) => const Text('new order'));
      },
    );
    expect(find.text('This request has not been sent yet.'), findsOneWidget);
    expect(find.text('Oil change'), findsWidgets);
    await tap(tester, 'Continue the request');
    expect((arguments as Map)['serviceCatalogId'], 'service-1');
    tester.state<NavigatorState>(find.byType(Navigator)).maybePop();
    await tester.pumpAndSettle();
    expect(find.text('Continue the request'), findsNothing);
  });

  _FakeApi withContract() =>
      _FakeApi(
          _order('contracted', {
            ..._match,
            'customerContract': {
              'currentVersion': {'id': 'version-2', 'status': 'sent'},
            },
          }),
        )
        ..versions = [
          _version(1, 'superseded'),
          _version(3, 'draft'),
          _version(2, 'sent'),
        ];

  testWidgets('the customer reads and approves the newest sent contract', (
    tester,
  ) async {
    final api = withContract();
    await open(tester, api);
    await tap(tester, 'Contract');
    expect(find.text('Contract 2'), findsOneWidget);
    expect(find.text('Terms 2'), findsOneWidget);
    expect(find.text('CAD 120.00'), findsOneWidget);
    await tap(tester, 'Approve contract');
    expect(api.calls, ['approve version-2']);
    expect(find.text('Approve contract'), findsNothing);
  });

  testWidgets('shows the approved contract after a later one was declined', (
    tester,
  ) async {
    final api = _FakeApi(
      _order('contracted', {
        ..._match,
        'customerContract': {
          'currentVersion': {'id': 'version-1', 'status': 'approved'},
        },
      }),
    )..versions = [_version(2, 'rejected'), _version(1, 'approved')];
    await open(tester, api);
    await tap(tester, 'Contract');
    expect(find.text('Contract 1'), findsOneWidget);
    expect(find.text('Contract 2'), findsNothing);
  });

  testWidgets('does not show a contract that was not sent yet', (tester) async {
    final api = _FakeApi(
      _order('contracted', {
        ..._match,
        'customerContract': {
          'currentVersion': {'id': 'version-1', 'status': 'draft'},
        },
      }),
    )..versions = [_version(1, 'draft')];
    await open(tester, api);
    await tap(tester, 'Contract');
    expect(find.text('Contract not sent yet'), findsOneWidget);
    expect(find.text('Contract 1'), findsNothing);
  });

  testWidgets('the customer declines a contract with a reason', (tester) async {
    final api = withContract()
      ..failure = ApiException(statusCode: 400, message: 'Not the newest');
    await open(tester, api);
    await tap(tester, 'Contract');
    await tester.enterText(find.byType(TextField), 'The price is wrong');
    await tap(tester, 'Decline contract');
    expect(find.text('Not the newest'), findsOneWidget);
    expect(find.text('The price is wrong'), findsOneWidget);
    api.failure = null;
    await tap(tester, 'Decline contract');
    expect(api.calls.last, 'reject version-2 The price is wrong');
    expect(find.text('Decline contract'), findsNothing);
  });

  testWidgets('another viewer reads the contract without deciding', (
    tester,
  ) async {
    await open(tester, withContract(), user: 'provider-1');
    await tap(tester, 'Contract');
    expect(find.text('Contract 2'), findsOneWidget);
    expect(find.text('Approve contract'), findsNothing);
  });

  Future<void> press(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text).last);
    await tester.tap(find.text(text).last);
    await tester.pumpAndSettle();
  }

  testWidgets('proposes another time and can withdraw it', (tester) async {
    final api = _FakeApi(_booking());
    await open(tester, api);
    await press(tester, 'Propose another time');
    await press(tester, 'OK');
    await press(tester, 'OK');
    expect(api.calls, isEmpty);
    expect(
      find.text('The booking changes only when the business accepts.'),
      findsOneWidget,
    );
    await press(tester, 'Send proposal');
    expect(api.calls.single, startsWith('propose order-1 '));
    expect(find.textContaining('You proposed a new time: '), findsOneWidget);
    expect(
      find.textContaining('the current time stays: Tue, Jan 5'),
      findsOneWidget,
    );
    await press(tester, 'Withdraw proposal');
    expect(api.calls.last, 'withdraw order-1 proposal-1');
    expect(find.text('Propose another time'), findsOneWidget);
  });

  testWidgets('says when the proposed time is full; it can be declined', (
    tester,
  ) async {
    final api = _FakeApi(_booking(_proposal('business')))
      ..failure = ApiException(
        statusCode: 409,
        message: 'Full',
        body: {'code': 'CAPACITY_EXCEEDED'},
      );
    await open(tester, api);
    expect(
      find.textContaining('The business proposes a new time: Fri, Jan 8'),
      findsOneWidget,
    );
    await press(tester, 'Accept new time');
    expect(
      find.textContaining('This business is full at the proposed time.'),
      findsOneWidget,
    );
    api.failure = null;
    await press(tester, 'Decline new time');
    expect(api.calls, [
      'accept order-1 proposal-1',
      'decline order-1 proposal-1',
    ]);
  });

  testWidgets('offers no other time before the booking or to others', (
    tester,
  ) async {
    for (final order in [
      {..._booking(), 'status': 'matched'},
      {..._booking(), 'status': 'in_progress'},
      {..._booking(), 'viewerSide': null},
    ]) {
      await open(tester, _FakeApi(order));
      expect(find.text('Propose another time'), findsNothing);
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('books a finished or cancelled order again', (tester) async {
    for (final status in ['completed', 'closed', 'cancelled']) {
      Object? arguments;
      await open(
        tester,
        _FakeApi(_order(status, _match)),
        onGenerateRoute: (settings) {
          if (settings.name != '/order/new') return null;
          arguments = settings.arguments;
          return MaterialPageRoute(builder: (_) => const Text('new request'));
        },
      );
      await press(tester, 'Book again');
      expect(arguments, {'originalOrderId': 'order-1'});
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('says that the earlier business could not take the request', (
    tester,
  ) async {
    await open(
      tester,
      _FakeApi(
        _order('matched', {
          ..._match,
          'rebookedFrom': {'businessName': 'Old Business', 'asked': false},
        }),
      ),
    );
    expect(
      find.textContaining('Old Business was not asked for this request'),
      findsOneWidget,
    );
  });
}
