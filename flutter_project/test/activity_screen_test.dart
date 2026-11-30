import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/activity_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, dynamic> validNotification({
  String id = 'n1',
  String title = 'Contract approved',
  String message = 'Your electrical repair contract was approved.',
  String type = 'contract_approved',
  bool read = false,
  String createdAt = '2026-11-04T10:00:00.000Z',
  String category = 'request',
  Object? link,
}) {
  final map = <String, dynamic>{
    'id': id,
    'title': title,
    'message': message,
    'type': type,
    'read': read,
    'createdAt': createdAt,
    'category': category,
  };
  if (link != null) map['link'] = link;
  return map;
}

void main() {
  setUpAll(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  group('parseNotifications', () {
    test('accepts a valid bare-array contract payload', () {
      final parsed =
          ApiService.parseNotifications(<dynamic>[validNotification(link: '/orders/1')]);
      expect(parsed, hasLength(1));
      expect(parsed.first['title'], 'Contract approved');
    });

    test('rejects malformed payloads instead of faking an empty list', () {
      const malformedLists = <List<dynamic>>[
        <dynamic>[7],
        <dynamic>['nope'],
        <dynamic>[null],
        <dynamic>[<dynamic, dynamic>{'id': 'n1'}],
        <dynamic>[
          <dynamic, dynamic>{
            'id': '',
            'title': 't',
            'message': 'm',
            'type': 'system',
            'read': false,
            'createdAt': '2026-11-04T10:00:00.000Z',
            'category': 'system',
          },
        ],
        <dynamic>[
          <dynamic, dynamic>{
            'id': 'n1',
            'title': 't',
            'message': 'm',
            'type': 'system',
            'read': 'no',
            'createdAt': '2026-11-04T10:00:00.000Z',
            'category': 'system',
          },
        ],
        <dynamic>[
          <dynamic, dynamic>{
            'id': 'n1',
            'title': 't',
            'message': 'm',
            'type': 'system',
            'read': false,
            'createdAt': 17,
            'category': 'system',
          },
        ],
        <dynamic>[
          <dynamic, dynamic>{
            'id': 'n1',
            'title': 't',
            'message': 'm',
            'type': 'system',
            'read': false,
            'createdAt': '2026-11-04T10:00:00.000Z',
            'category': 'system',
            'link': 5,
          },
        ],
      ];
      for (final list in malformedLists) {
        expect(
          () => ApiService.parseNotifications(list),
          throwsFormatException,
          reason: 'payload should be rejected: $list',
        );
      }
    });
  });

  Future<void> pumpScreen(
    WidgetTester tester,
    Future<List<dynamic>> Function() loader, {
    Map<String, WidgetBuilder> routes = const <String, WidgetBuilder>{},
  }) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        routes: routes,
        home: Scaffold(body: ActivityScreen(loadNotifications: loader)),
      ),
    );
  }

  testWidgets('renders actual server notifications without demo fixtures',
      (tester) async {
    await pumpScreen(tester, () async => <dynamic>[validNotification()]);
    await tester.pumpAndSettle();

    expect(find.text('Contract approved'), findsOneWidget);
    expect(find.text('Your electrical repair contract was approved.'),
        findsOneWidget);
    expect(find.text('Request'), findsOneWidget);
    expect(find.textContaining(RegExp(r'\w{3} \d{1,2}, \d{4}')), findsOneWidget);
    expect(find.textContaining('Mike'), findsNothing);
    expect(find.textContaining('Sarah'), findsNothing);
    expect(find.textContaining(r'$149'), findsNothing);
    expect(find.textContaining('CleanPro'), findsNothing);
    expect(find.text('9:41'), findsNothing);
    expect(find.text('No notifications yet.'), findsNothing);
    // Shared navigation preserved (Business item is role-gated).
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Social'), findsOneWidget);
    expect(find.text('Activity'), findsNWidgets(2));
  });

  testWidgets('shows an honest empty state for a real zero-notification account',
      (tester) async {
    await pumpScreen(tester, () async => <dynamic>[]);
    await tester.pumpAndSettle();

    expect(find.text('No notifications yet.'), findsOneWidget);
    expect(find.textContaining('Mike'), findsNothing);
    expect(find.textContaining(r'$149'), findsNothing);
  });

  testWidgets('failure is not rendered as an empty list and Retry recovers',
      (tester) async {
    var calls = 0;
    await pumpScreen(tester, () async {
      calls++;
      if (calls == 1) {
        throw ApiException(statusCode: 500, message: 'Fixture failure');
      }
      return <dynamic>[validNotification()];
    });
    await tester.pumpAndSettle();

    expect(find.text('Could not load your activity. Please try again.'),
        findsOneWidget);
    expect(find.text('No notifications yet.'), findsNothing);
    expect(find.textContaining('Mike'), findsNothing);

    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    expect(calls, 2);
    expect(find.text('Could not load your activity. Please try again.'),
        findsNothing);
    expect(find.text('Contract approved'), findsOneWidget);
  });

  testWidgets('expired session offers sign-in instead of fake data',
      (tester) async {
    await pumpScreen(
      tester,
      () async => throw ApiException(statusCode: 401, message: 'Unauthorized'),
      routes: <String, WidgetBuilder>{
        '/auth': (_) => const Scaffold(body: Text('Sign-in destination')),
      },
    );
    await tester.pumpAndSettle();

    expect(find.text('Your session has expired. Please sign in again.'),
        findsOneWidget);
    expect(find.text('No notifications yet.'), findsNothing);
    expect(find.textContaining('Mike'), findsNothing);

    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Sign-in destination'), findsOneWidget);
  });

  testWidgets('malformed 200 payload is an error, never a fake empty list',
      (tester) async {
    await pumpScreen(
      tester,
      () async => <dynamic>[<dynamic, dynamic>{'id': 'n1'}],
    );
    await tester.pumpAndSettle();

    expect(find.text('Could not load your activity. Please try again.'),
        findsOneWidget);
    expect(find.text('No notifications yet.'), findsNothing);
    expect(find.textContaining('Mike'), findsNothing);
  });
}
