import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/information_page_screen.dart';
import 'package:neighborly_app/services/api_service.dart';
import 'package:neighborly_app/widgets/profile_support_menu.dart';

Map<String, dynamic> _page(Map<String, dynamic> data) => {'data': data};

void main() {
  testWidgets('published page renders CMS body as selectable plain text',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final calls = <String>[];
    await tester.pumpWidget(MaterialApp(
      home: InformationPageScreen(
        slug: 'contact',
        pageLoader: (path) async {
          calls.add(path);
          return _page({
            'title': 'Contact Us',
            'slug': 'contact',
            'content':
                '<p>Email: support@example.com</p><script>alert("x")</script>',
            'lastEdit': '2026-11-01',
          });
        },
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(calls, ['/pages/contact']);
    expect(find.text('Contact Us'), findsOneWidget);
    // Literal HTML is shown as plain text, never executed.
    expect(find.textContaining('<p>Email: support@example.com</p>'),
        findsOneWidget);
    expect(find.textContaining('<script>alert("x")</script>'), findsOneWidget);
    expect(find.byType(SelectableText), findsOneWidget);
  });

  testWidgets('404 shows honest not-published message', (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(MaterialApp(
      home: InformationPageScreen(
        slug: 'terms',
        pageLoader: (path) async =>
            throw ApiException(statusCode: 404, message: 'Page not found'),
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('not published yet'), findsOneWidget);
  });

  testWidgets('500 shows error and Retry refetches successfully',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    var attempt = 0;
    await tester.pumpWidget(MaterialApp(
      home: InformationPageScreen(
        slug: 'about',
        pageLoader: (path) async {
          attempt += 1;
          if (attempt == 1) {
            throw ApiException(statusCode: 500, message: 'Server error');
          }
          return _page({
            'title': 'About Neighborly',
            'slug': 'about',
            'content': 'Neighborly connects neighbors.',
            'lastEdit': '2026-11-02',
          });
        },
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Server error'), findsOneWidget);
    expect(find.byKey(const ValueKey('info-page-retry')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('info-page-retry')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(attempt, 2);
    expect(find.text('About Neighborly'), findsOneWidget);
    expect(find.text('Neighborly connects neighbors.'), findsOneWidget);
  });

  testWidgets('invalid slug is rejected locally with no network request',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final calls = <String>[];
    await tester.pumpWidget(MaterialApp(
      home: InformationPageScreen(
        slug: 'fake-page',
        pageLoader: (path) async {
          calls.add(path);
          return _page({
            'title': 'Should not load',
            'slug': 'fake-page',
            'content': 'x',
            'lastEdit': '',
          });
        },
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(calls, isEmpty);
    expect(find.textContaining('not published yet'), findsOneWidget);
    expect(find.text('Should not load'), findsNothing);
  });

  testWidgets('support menu exposes About/Contact/Terms/Privacy with no fake badge',
      (tester) async {
    final opened = <String>[];
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: ProfileSupportMenu(onOpenPage: (slug) => opened.add(slug)),
      ),
    ));
    expect(find.text('About'), findsOneWidget);
    expect(find.text('Contact'), findsOneWidget);
    expect(find.text('Terms of Service'), findsOneWidget);
    expect(find.text('Privacy Policy'), findsOneWidget);
    expect(find.text('3'), findsNothing);
    await tester.tap(find.text('Contact'));
    await tester.pump();
    await tester.tap(find.text('Terms of Service'));
    await tester.pump();
    expect(opened, ['contact', 'terms']);
  });

  testWidgets('unavailable menu action explains itself instead of no-op',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: ProfileUnavailableTile(
          icon: Icons.calendar_month_outlined,
          title: 'My Appointments',
          color: Colors.blue,
        ),
      ),
    ));
    expect(find.bySemanticsLabel(RegExp('My Appointments')), findsOneWidget);
    await tester.tap(find.text('My Appointments'));
    await tester.pumpAndSettle();
    expect(find.text('Not available yet'), findsOneWidget);
    expect(find.textContaining('My Appointments is not available'),
        findsOneWidget);
    expect(find.byType(AlertDialog), findsOneWidget);
  });

  testWidgets('Settings explains it is unavailable instead of silently no-op',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: ProfileUnavailableTile(
          icon: Icons.settings_outlined,
          title: 'Settings',
          color: Colors.grey,
        ),
      ),
    ));
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Not available yet'), findsOneWidget);
    expect(find.textContaining('Settings is not available'), findsOneWidget);
    expect(find.byType(AlertDialog), findsOneWidget);
  });

  testWidgets('published CMS body is exposed to screen readers via semantics',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final semantics = tester.ensureSemantics();
    const body = 'Email: support@example.com\nPhone: +1 555 0100';
    await tester.pumpWidget(MaterialApp(
      home: InformationPageScreen(
        slug: 'contact',
        pageLoader: (path) async => _page({
          'title': 'Contact Us',
          'slug': 'contact',
          'content': body,
          'lastEdit': '2026-11-01',
        }),
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    // The selectable body carries the full published content as its
    // semantics label, so assistive tech can read the published
    // email/address that the visual plain text shows.
    expect(find.bySemanticsLabel(RegExp(RegExp.escape(body))), findsOneWidget);
    expect(
      tester.getSemantics(find.bySemanticsLabel(RegExp(RegExp.escape(body))))
          .label,
      body,
    );
    semantics.dispose();
  });
}