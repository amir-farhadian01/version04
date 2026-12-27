import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:neighborly_app/l10n/order_localizations.dart';
import 'package:neighborly_app/screens/customer/new_order_screen.dart';
import 'package:neighborly_app/services/api_service.dart';

const _description = 'Please change the oil of my car this week.';

class _FakeApi implements OrderRequestApi {
  List<Map<String, dynamic>> fields = [
    {
      'id': 'size',
      'label': 'Size',
      'type': 'select',
      'required': true,
      'order': 1,
      'options': [
        {'value': 's', 'label': 'Small'},
        {'value': 'l', 'label': 'Large'},
      ],
    },
    {
      'id': 'rooms',
      'label': 'Rooms',
      'type': 'number',
      'required': true,
      'order': 2,
      'showIf': {'fieldId': 'size', 'equals': 'l'},
    },
  ];
  List<Map<String, dynamic>> addresses = [
    {
      'id': 'a1',
      'label': 'Home',
      'street': '1 Sample St',
      'city': 'Toronto',
      'province': 'ON',
      'postalCode': 'A1A 1A1',
      'latitude': 43.7,
      'longitude': -79.4,
    },
  ];
  bool failServices = false;

  /// One entry per send; null means the server accepted it.
  final List<Object?> submitAnswers = [];
  final List<Map<String, dynamic>> drafts = [];
  final List<Map<String, dynamic>> sent = [];
  final List<String> sentTo = [];
  Completer<void>? holdSubmit;

  @override
  Future<List<Map<String, dynamic>>> getCategories({bool tree = false}) async {
    if (failServices) throw ApiException(statusCode: 500, message: 'Down');
    return [
      {'id': 'c1', 'name': 'Auto', 'children': []},
    ];
  }

  @override
  Future<List<Map<String, dynamic>>> getCatalogServices(String id) async => [
    {'id': 'service-1', 'name': 'Oil change', 'description': 'All cars'},
  ];

  @override
  Future<Map<String, dynamic>> getCatalogSchema(String id) async => {
    'schema': {'version': 1, 'fields': fields},
  };

  @override
  Future<Map<String, dynamic>> getCatalogSummary(String id) async => {
    'id': id,
    'name': 'Oil change',
    'price': 79,
  };

  @override
  Future<Map<String, dynamic>> getCatalogPackage(String id) async => {
    'id': id,
    'serviceId': 'service-1',
    'price': 95,
    'currency': 'CAD',
  };

  @override
  Future<List<Map<String, dynamic>>> getAddresses() async => addresses;

  @override
  Future<Map<String, dynamic>> createDraftOrder(
    Map<String, dynamic> body,
  ) async {
    drafts.add(body);
    return {'id': 'order-${drafts.length}'};
  }

  @override
  Future<Map<String, dynamic>> submitDraftOrder(
    String orderId,
    Map<String, dynamic> body,
  ) async {
    sentTo.add(orderId);
    sent.add(body);
    await holdSubmit?.future;
    final answer = submitAnswers.isEmpty ? null : submitAnswers.removeAt(0);
    if (answer != null) throw answer;
    return {'id': orderId};
  }

  final List<String> rebooked = [];
  bool failEarlier = false;
  final Map<String, dynamic> earlier = {
    'originalOrderId': 'order-9',
    'serviceCatalogId': 'service-1',
    'serviceName': 'Oil change',
    'description': _description,
    'address': '9 Old St',
    'locationLat': 43.1,
    'locationLng': -79.1,
    'answers': {'size': 'l', 'rooms': '3'},
    'photos': <Map<String, dynamic>>[],
    'business': {
      'name': 'Old Business',
      'askedFirst': true,
      'package': {'name': 'Fast', 'price': 95, 'currency': 'CAD'},
    },
  };

  @override
  Future<Map<String, dynamic>> getRebooking(String orderId) async {
    if (failEarlier) {
      throw ApiException(statusCode: 409, message: 'No longer offered');
    }
    return earlier;
  }

  @override
  Future<String> createRebookingDraft(String orderId) async {
    rebooked.add(orderId);
    return 'order-again';
  }

  @override
  Future<String> uploadImageBytes(String fileName, List<int> bytes) async =>
      '/uploads/$fileName';
}

void main() {
  late _FakeApi api;
  late List<Object?> opened;

  setUp(() {
    api = _FakeApi();
    opened = [];
  });

  Future<void> open(
    WidgetTester tester, {
    Object? arguments,
    Locale locale = const Locale('en'),
    Future<XFile?> Function()? pickPhoto,
  }) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        locale: locale,
        theme: ThemeData(brightness: Brightness.dark),
        supportedLocales: OrderLocalizations.supportedLocales,
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
          OrderLocalizations.delegate,
        ],
        onGenerateRoute: (settings) {
          if (settings.name == '/customer/order-detail') {
            opened.add(settings.arguments);
            return MaterialPageRoute(builder: (_) => const Text('order page'));
          }
          return MaterialPageRoute(
            settings: RouteSettings(name: '/', arguments: arguments),
            builder: (_) => Scaffold(
              body: NewOrderScreen(api: api, pickPhoto: pickPhoto),
            ),
          );
        },
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text).last);
    await tester.tap(find.text(text).last);
    await tester.pumpAndSettle();
  }

  Future<void> describe(WidgetTester tester, [String text = _description]) =>
      tester.enterText(
        find.widgetWithText(TextField, 'Describe what you need'),
        text,
      );

  /// From the open questions to the check step.
  Future<void> fill(WidgetTester tester) async {
    await tap(tester, 'Small');
    await describe(tester);
    await tap(tester, 'Next');
    await tap(tester, 'Next');
    expect(find.text('Check your request'), findsOneWidget);
  }

  const service = {'serviceCatalogId': 'service-1'};

  testWidgets('chooses a service, sends the request and opens the order', (
    tester,
  ) async {
    await open(tester);
    await tap(tester, 'Auto');
    await tap(tester, 'Oil change');
    await fill(tester);
    expect(find.text('From CAD 79.00'), findsOneWidget);
    expect(find.text('Small'), findsOneWidget);
    expect(find.text('1 Sample St, Toronto, ON A1A 1A1'), findsOneWidget);
    expect(
      find.text(
        'Payment for this order is made by agreement or in person between you '
        'and the provider. No online payment is needed.',
      ),
      findsOneWidget,
    );
    expect(find.textContaining('fee'), findsNothing);
    expect(find.text('You pay'), findsNothing);
    expect(api.sent, isEmpty);

    await tap(tester, 'Send request');
    expect(api.drafts.single['serviceCatalogId'], 'service-1');
    expect(api.sentTo, ['order-1']);
    expect(api.sent.single, {
      'description': _description,
      'address': '1 Sample St, Toronto, ON A1A 1A1',
      'locationLat': 43.7,
      'locationLng': -79.4,
      'scheduleFlexibility': 'asap',
      'scheduledAt': null,
      'answers': {'size': 's', 'rooms': null},
      'photos': [],
    });
    expect(opened, ['order-1']);
  });

  testWidgets('shows the price of the chosen package', (tester) async {
    await open(tester, arguments: {'packageId': 'package-1'});
    expect(find.text('CAD 95.00'), findsOneWidget);
    expect(find.textContaining('From'), findsNothing);
    expect(
      find.textContaining('Another business may have another price'),
      findsOneWidget,
    );
  });

  testWidgets('does not go on without the answers and a description', (
    tester,
  ) async {
    await open(tester, arguments: service);
    await describe(tester, 'Too short');
    await tap(tester, 'Next');
    expect(find.text('This field is required'), findsOneWidget);
    expect(
      find.text('Describe the job with at least 20 characters.'),
      findsOneWidget,
    );
    expect(find.text('Address'), findsNothing);

    await tap(tester, 'Large');
    await tester.enterText(find.byType(TextFormField), 'many');
    await describe(tester);
    await tap(tester, 'Next');
    expect(find.text('Must be a number'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField), '3');
    await tap(tester, 'Next');
    await tap(tester, 'Next');
    await tap(tester, 'Send request');
    expect(api.sent.single['answers'], {'size': 'l', 'rooms': 3});
  });

  testWidgets('a typed address is sent without the saved coordinates', (
    tester,
  ) async {
    await open(tester, arguments: service);
    await tap(tester, 'Small');
    await describe(tester);
    await tap(tester, 'Next');
    await tap(tester, 'Another address');
    await tap(tester, 'Next');
    expect(find.text('Enter the address of the job.'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '2 Other Rd, Toronto');
    await tap(tester, 'Next');
    await tap(tester, 'Send request');
    expect(api.sent.single['address'], '2 Other Rd, Toronto');
    expect(api.sent.single['locationLat'], isNull);
    expect(api.sent.single['locationLng'], isNull);
  });

  testWidgets('an address saved without a position is sent without one', (
    tester,
  ) async {
    api.addresses = [
      {...api.addresses.single, 'latitude': 0, 'longitude': 0},
    ];
    await open(tester, arguments: service);
    await fill(tester);
    await tap(tester, 'Send request');
    expect(api.sent.single['address'], '1 Sample St, Toronto, ON A1A 1A1');
    expect(api.sent.single['locationLat'], isNull);
    expect(api.sent.single['locationLng'], isNull);
  });

  testWidgets('a precise time must be chosen and is sent in UTC', (
    tester,
  ) async {
    await open(tester, arguments: service);
    await tap(tester, 'Small');
    await describe(tester);
    await tap(tester, 'Next');
    await tap(tester, 'Date and time');
    await tap(tester, 'Next');
    expect(find.text('Choose a date and time in the future.'), findsOneWidget);
    await tap(tester, 'Choose a date');
    await tap(tester, 'OK');
    await tap(tester, 'OK');
    await tap(tester, 'Next');
    await tap(tester, 'Send request');
    expect(api.sent.single['scheduleFlexibility'], 'specific');
    final time = DateTime.parse(api.sent.single['scheduledAt'] as String);
    expect(time.isUtc, isTrue);
    expect(time.isAfter(DateTime.now()), isTrue);
  });

  testWidgets('shows a refusal, keeps the entries and sends the same draft', (
    tester,
  ) async {
    api.submitAnswers.addAll([
      ApiException(statusCode: 500, message: 'The server is busy'),
      TimeoutException('lost'),
    ]);
    await open(tester, arguments: service);
    await fill(tester);
    await tap(tester, 'Send request');
    expect(find.text('The server is busy'), findsOneWidget);
    expect(find.text(_description), findsOneWidget);
    await tap(tester, 'Send request');
    expect(find.textContaining('Could not reach the server'), findsOneWidget);
    expect(opened, isEmpty);
    await tap(tester, 'Send request');
    expect(api.drafts, hasLength(1));
    expect(api.sentTo, ['order-1', 'order-1', 'order-1']);
    expect(api.sent.toSet().map((body) => body['description']).toSet(), {
      _description,
    });
    expect(opened, ['order-1']);
  });

  testWidgets('shows what the server says next to the question', (
    tester,
  ) async {
    api.submitAnswers.add(
      ApiException(
        statusCode: 400,
        message: 'Validation failed',
        body: {
          'errors': {'size': 'Invalid option'},
        },
      ),
    );
    await open(tester, arguments: service);
    await fill(tester);
    await tap(tester, 'Send request');
    expect(find.text('Invalid option'), findsOneWidget);
    expect(find.text(_description), findsOneWidget);
    expect(opened, isEmpty);
  });

  for (final (status, body) in [
    (409, {'code': 'CAPACITY_EXCEEDED', 'orderSaved': true}),
    (
      400,
      {
        'order': {'id': 'order-1', 'status': 'submitted'},
      },
    ),
  ]) {
    testWidgets('a request that is already saved opens its order ($status)', (
      tester,
    ) async {
      api.submitAnswers.add(
        ApiException(
          statusCode: status,
          message: 'Not matched',
          body: Map<String, dynamic>.from(body),
        ),
      );
      await open(tester, arguments: service);
      await fill(tester);
      await tap(tester, 'Send request');
      expect(opened, ['order-1']);
    });
  }

  testWidgets('two quick taps send one request', (tester) async {
    api.holdSubmit = Completer();
    await open(tester, arguments: service);
    await fill(tester);
    await tester.tap(find.text('Send request'));
    await tester.pump();
    await tester.tap(find.text('Sending…'));
    await tester.pump();
    api.holdSubmit!.complete();
    await tester.pumpAndSettle();
    expect(api.sent, hasLength(1));
  });

  testWidgets('a required photo is uploaded and sent', (tester) async {
    api.fields = [
      {
        'id': 'photo',
        'label': 'Photo',
        'type': 'photo',
        'required': true,
        'order': 1,
      },
    ];
    await open(
      tester,
      arguments: service,
      pickPhoto: () async =>
          XFile.fromData(Uint8List(3), name: 'car.png', path: 'car.png'),
    );
    await describe(tester);
    await tap(tester, 'Next');
    expect(find.text('This field is required'), findsOneWidget);
    await tester.runAsync(() async {
      await tester.tap(find.text('Add a photo'));
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await tester.pumpAndSettle();
    await tap(tester, 'Next');
    await tap(tester, 'Next');
    await tap(tester, 'Send request');
    final photo = (api.sent.single['photos'] as List).single as Map;
    expect(photo['fieldId'], 'photo');
    expect(photo['mimeType'], 'image/png');
    expect('${photo['url']}', startsWith('/uploads/'));
  });

  testWidgets('shows a failed load and loads again; no sample services', (
    tester,
  ) async {
    api.failServices = true;
    await open(tester);
    expect(find.text('Down'), findsOneWidget);
    expect(find.textContaining('Auto'), findsNothing);
    api.failServices = false;
    await tap(tester, 'Retry');
    expect(find.text('Auto'), findsOneWidget);
  });

  const again = {'originalOrderId': 'order-9'};

  testWidgets('books an earlier order again, at a new time and today’s price', (
    tester,
  ) async {
    api.fields[1].remove('showIf');
    await open(tester, arguments: again);
    expect(find.text('Book again'), findsOneWidget);
    expect(find.text('CAD 95.00'), findsOneWidget);
    expect(find.textContaining('which is asked first'), findsOneWidget);
    await tap(tester, 'Next');
    await tap(tester, 'Next');
    expect(find.text('Choose a date and time in the future.'), findsOneWidget);
    await tap(tester, 'Choose a date');
    await tap(tester, 'OK');
    await tap(tester, 'OK');
    await tap(tester, 'Next');
    expect(find.text('Large'), findsOneWidget);
    expect(find.text('CAD 95.00'), findsOneWidget);
    await tap(tester, 'Send request');
    expect(api.drafts, isEmpty);
    expect(api.rebooked, ['order-9']);
    expect(api.sentTo, ['order-again']);
    expect(api.sent.single, {
      'description': _description,
      'address': '9 Old St',
      'locationLat': 43.1,
      'locationLng': -79.1,
      'scheduleFlexibility': 'specific',
      'scheduledAt': isA<String>(),
      // The website saved the number as text.
      'answers': {'size': 'l', 'rooms': 3},
      'photos': [],
    });
    expect(opened, ['order-again']);
  });

  testWidgets('says when the earlier business can no longer be booked', (
    tester,
  ) async {
    api.earlier['business'] = {
      'name': 'Old Business',
      'askedFirst': false,
      'package': null,
    };
    await open(tester, arguments: again);
    expect(
      find.textContaining('Old Business can no longer be booked'),
      findsOneWidget,
    );
    expect(find.text('From CAD 79.00'), findsOneWidget);
  });

  testWidgets('shows why an earlier order cannot be booked again', (
    tester,
  ) async {
    api.failEarlier = true;
    await open(tester, arguments: again);
    expect(find.text('No longer offered'), findsOneWidget);
    await tap(tester, 'Choose a service');
    expect(find.text('Auto'), findsOneWidget);
  });

  testWidgets('is in French for a French phone', (tester) async {
    await open(tester, arguments: service, locale: const Locale('fr'));
    expect(find.text('Nouvelle demande'), findsOneWidget);
    expect(find.text('À partir de CAD 79.00'), findsOneWidget);
    expect(find.text('Suivant'), findsOneWidget);
  });
}
