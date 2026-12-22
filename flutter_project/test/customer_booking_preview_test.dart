import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/preview/customer_booking_preview.dart';
import 'package:neighborly_app/theme/app_theme.dart';

import '../tool/booking_preview_main.dart';

void _compact(WidgetTester tester) {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = const Size(320, 568);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

Future<void> _activate(WidgetTester tester, Finder finder) async {
  final target = tester.element(finder);
  bool hasPrimaryFocus() {
    var hit = false;
    FocusManager.instance.primaryFocus?.context?.visitAncestorElements((node) {
      hit = identical(node, target);
      return !hit;
    });
    return hit;
  }

  for (var tab = 0; tab < 10 && !hasPrimaryFocus(); tab++) {
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
  }
  expect(hasPrimaryFocus(), isTrue);
  final focusRing = tester
      .widgetList<Material>(
        find.descendant(of: finder, matching: find.byType(Material)),
      )
      .map((material) => material.shape)
      .whereType<OutlinedBorder>()
      .any(
        (shape) =>
            shape.side.width == 2 && shape.side.style == BorderStyle.solid,
      );
  expect(focusRing, isTrue);
  await tester.sendKeyEvent(LogicalKeyboardKey.enter);
  await tester.pumpAndSettle();
}

void main() {
  for (final brightness in Brightness.values) {
    testWidgets('refusal text meets 4.5:1 in ${brightness.name}', (
      tester,
    ) async {
      _compact(tester);
      await tester.pumpWidget(
        MaterialApp(
          theme: brightness == Brightness.dark
              ? AppTheme.darkTheme
              : AppTheme.lightTheme,
          home: Scaffold(
            body: CustomerBookingPreview(
              state: BookingPreviewOffers([], slotUnavailable: true),
              onRefresh: () {},
              onSelectOffer: (_) {},
              onBackToOrders: () {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      for (final label in [
        'That offer is not available at that time',
        'Your request is still open. Refresh the status for updates.',
      ]) {
        final finder = find.text(label);
        final color = tester.widget<Text>(finder).style!.color!;
        final box = tester
            .element(finder)
            .findAncestorWidgetOfExactType<DecoratedBox>()!;
        final background = (box.decoration as BoxDecoration).color!;
        expect(color.a, 1.0);
        expect(background.a, 1.0);
        final a = color.computeLuminance();
        final b = background.computeLuminance();
        final ratio = a > b ? (a + 0.05) / (b + 0.05) : (b + 0.05) / (a + 0.05);
        debugPrint(
          'REFUSAL_${brightness.name} ${color.toARGB32().toRadixString(16)} '
          '${background.toARGB32().toRadixString(16)} ${ratio.toStringAsFixed(5)}',
        );
        expect(ratio, greaterThanOrEqualTo(4.5));
      }
    });
  }

  testWidgets(
    'compact opt-in preview uses the keyboard through alternate and reopen',
    (tester) async {
      _compact(tester);
      await tester.pumpWidget(const BookingPreviewDemo());
      await tester.pumpAndSettle();

      expect(find.text('Preview · Sample data only'), findsOneWidget);
      expect(find.text('Looking for offers'), findsOneWidget);
      expect(find.textContaining('No booking yet'), findsOneWidget);
      expect(find.text('Booking confirmed'), findsNothing);
      await _activate(
        tester,
        find.widgetWithText(OutlinedButton, 'Refresh status'),
      );

      expect(find.text('Compare your offers'), findsOneWidget);
      await _activate(
        tester,
        find.byKey(const ValueKey('preview-offer-demo-a')),
      );
      expect(
        find.text('That offer is not available at that time'),
        findsOneWidget,
      );
      expect(
        find.text('Your request is still open. Review another offer.'),
        findsOneWidget,
      );
      expect(
        FocusManager.instance.primaryFocus?.debugLabel,
        'preview capacity notice',
      );
      expect(find.byKey(const ValueKey('preview-offer-demo-a')), findsNothing);
      expect(find.text('Booking confirmed'), findsNothing);

      await _activate(
        tester,
        find.byKey(const ValueKey('preview-offer-demo-b')),
      );
      expect(find.text('Booking confirmed'), findsOneWidget);
      expect(find.text('Example B'), findsOneWidget);
      expect(find.text('Standard'), findsOneWidget);
      expect(find.text('Agreed price unavailable.'), findsOneWidget);
      expect(find.text('No contract is available yet.'), findsOneWidget);
      expect(find.textContaining(r'$0'), findsNothing);
      expect(find.text('PAID'), findsNothing);

      await _activate(
        tester,
        find.widgetWithText(OutlinedButton, 'Back to orders'),
      );
      await tester.tap(find.text('Reopen the sample booking'));
      await tester.pumpAndSettle();
      expect(find.text('Booking confirmed'), findsOneWidget);
      expect(find.text('Example B'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('French preserves status and selected offer at compact width', (
    tester,
  ) async {
    _compact(tester);
    await tester.pumpWidget(const BookingPreviewDemo());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Français'));
    await tester.pumpAndSettle();
    expect(find.text('Aperçu · Données fictives seulement'), findsOneWidget);
    expect(find.text('Recherche d\u2019offres'), findsOneWidget);
    await tester.tap(find.text('Actualiser le statut'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Choisir Example A'));
    await tester.tap(find.text('Choisir Example A'));
    await tester.pumpAndSettle();
    expect(
      find.text('Cette offre n\u2019est pas disponible pour ce créneau'),
      findsOneWidget,
    );
    expect(
      find.text(
        'Votre demande est toujours ouverte. Consultez une autre offre.',
      ),
      findsOneWidget,
    );
    await tester.ensureVisible(find.text('Choisir Example B'));
    await tester.tap(find.text('Choisir Example B'));
    await tester.pumpAndSettle();
    expect(find.text('Réservation confirmée'), findsOneWidget);
    expect(find.text('Example B'), findsOneWidget);
    expect(find.text('Prix convenu indisponible.'), findsOneWidget);
    expect(
      find.text('Aucun contrat n\u2019est encore disponible.'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('without an alternate, refused state only offers refresh', (
    tester,
  ) async {
    _compact(tester);
    var refreshed = 0;
    final selected = <String>[];
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('en'),
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: Scaffold(
          body: CustomerBookingPreview(
            state: BookingPreviewOffers([], slotUnavailable: true),
            onRefresh: () => refreshed++,
            onSelectOffer: selected.add,
            onBackToOrders: () {},
          ),
        ),
      ),
    );
    expect(
      find.text('That offer is not available at that time'),
      findsOneWidget,
    );
    expect(
      find.text('Your request is still open. Refresh the status for updates.'),
      findsOneWidget,
    );
    expect(find.byType(FilledButton), findsNothing);
    await tester.tap(find.text('Refresh status'));
    expect(refreshed, 1);
    expect(selected, isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets('ended no-offer state returns to orders without selecting', (
    tester,
  ) async {
    _compact(tester);
    var returnedToOrders = 0;
    var refreshed = 0;
    final selected = <String>[];
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('en'),
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: Scaffold(
          body: CustomerBookingPreview(
            state: const BookingPreviewNoOffer(),
            onRefresh: () => refreshed++,
            onSelectOffer: selected.add,
            onBackToOrders: () => returnedToOrders++,
          ),
        ),
      ),
    );

    expect(find.text('The search ended without an offer'), findsOneWidget);
    expect(find.text('No booking was made.'), findsOneWidget);
    expect(find.byType(FilledButton), findsNothing);
    expect(find.text('Booking confirmed'), findsNothing);
    expect(find.text('Refresh status'), findsNothing);
    await tester.tap(find.text('Back to orders'));
    expect(returnedToOrders, 1);
    expect(refreshed, 0);
    expect(selected, isEmpty);
    expect(tester.takeException(), isNull);
  });

  for (final locale in [const Locale('en'), const Locale('fr', 'CA')]) {
    testWidgets(
      'ended no-offer state remains readable and semantic at 2x in ${locale.toLanguageTag()}',
      (tester) async {
        _compact(tester);
        final isFrench = locale.languageCode == 'fr';
        final heading = isFrench
            ? 'La recherche s’est terminée sans offre'
            : 'The search ended without an offer';
        final message = isFrench
            ? 'Aucune réservation n’a été faite.'
            : 'No booking was made.';
        final backLabel = isFrench ? 'Retour aux commandes' : 'Back to orders';
        await tester.pumpWidget(
          MaterialApp(
            locale: locale,
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            supportedLocales: const [Locale('en'), Locale('fr', 'CA')],
            home: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(2)),
              child: Scaffold(
                body: CustomerBookingPreview(
                  state: const BookingPreviewNoOffer(),
                  onRefresh: () {},
                  onSelectOffer: (_) {},
                  onBackToOrders: () {},
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text(heading), findsOneWidget);
        expect(find.text(message), findsOneWidget);
        await tester.scrollUntilVisible(
          find.text(backLabel),
          100,
          scrollable: find.byType(Scrollable),
        );
        expect(find.widgetWithText(OutlinedButton, backLabel), findsOneWidget);
        final headingSemantics = tester.getSemantics(find.text(heading));
        expect(headingSemantics.label, '$heading\n$message');
        expect(headingSemantics.hasFlag(SemanticsFlag.isHeader), isTrue);
        final backSemantics = tester.getSemantics(
          find.widgetWithText(OutlinedButton, backLabel),
        );
        expect(backSemantics.label, backLabel);
        expect(
          backSemantics.getSemanticsData().hasAction(SemanticsAction.tap),
          isTrue,
        );
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'ended no-offer keyboard returns once without another booking action at 2x in ${locale.toLanguageTag()}',
      (tester) async {
        _compact(tester);
        final isFrench = locale.languageCode == 'fr';
        final heading = isFrench
            ? 'La recherche s’est terminée sans offre'
            : 'The search ended without an offer';
        final message = isFrench
            ? 'Aucune réservation n’a été faite.'
            : 'No booking was made.';
        final backLabel = isFrench ? 'Retour aux commandes' : 'Back to orders';
        var returnedToOrders = 0;
        var refreshed = 0;
        final selected = <String>[];
        await tester.pumpWidget(
          MaterialApp(
            locale: locale,
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            supportedLocales: const [Locale('en'), Locale('fr', 'CA')],
            home: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(2)),
              child: Scaffold(
                body: CustomerBookingPreview(
                  state: const BookingPreviewNoOffer(),
                  onRefresh: () => refreshed++,
                  onSelectOffer: selected.add,
                  onBackToOrders: () => returnedToOrders++,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text(heading), findsOneWidget);
        expect(find.text(message), findsOneWidget);
        expect(find.byType(FilledButton), findsNothing);
        expect(
          find.text(isFrench ? 'Actualiser le statut' : 'Refresh status'),
          findsNothing,
        );
        expect(find.widgetWithText(OutlinedButton, backLabel), findsOneWidget);

        await _activate(tester, find.widgetWithText(OutlinedButton, backLabel));

        expect(returnedToOrders, 1);
        expect(refreshed, 0);
        expect(selected, isEmpty);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'failed reread after capacity response is uncertain and retries only the read',
    (tester) async {
      _compact(tester);
      var refreshed = 0;
      final selected = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('en'),
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          home: Scaffold(
            body: CustomerBookingPreview(
              state: const BookingPreviewCapacityReadUncertain(),
              onRefresh: () => refreshed++,
              onSelectOffer: selected.add,
              onBackToOrders: () {},
            ),
          ),
        ),
      );

      expect(find.text('We could not refresh availability'), findsOneWidget);
      expect(
        find.text(
          'Try reading the current status again before choosing an offer.',
        ),
        findsOneWidget,
      );
      expect(find.byType(FilledButton), findsNothing);
      expect(find.text('Booking confirmed'), findsNothing);
      await tester.tap(find.text('Refresh status'));
      expect(refreshed, 1);
      expect(selected, isEmpty);
      expect(tester.takeException(), isNull);
    },
  );

  for (final locale in [const Locale('en'), const Locale('fr', 'CA')]) {
    testWidgets(
      'uncertain capacity reread stays semantic and refreshes once by pointer at 2x in ${locale.toLanguageTag()}',
      (tester) async {
        _compact(tester);
        final isFrench = locale.languageCode == 'fr';
        final heading = isFrench
            ? 'Nous n’avons pas pu actualiser la disponibilité'
            : 'We could not refresh availability';
        final message = isFrench
            ? 'Réessayez de consulter le statut actuel avant de choisir une offre.'
            : 'Try reading the current status again before choosing an offer.';
        final refreshLabel = isFrench
            ? 'Actualiser le statut'
            : 'Refresh status';
        var refreshed = 0;
        var returnedToOrders = 0;
        final selected = <String>[];
        await tester.pumpWidget(
          MaterialApp(
            locale: locale,
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            supportedLocales: const [Locale('en'), Locale('fr', 'CA')],
            home: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(2)),
              child: Scaffold(
                body: CustomerBookingPreview(
                  state: const BookingPreviewCapacityReadUncertain(),
                  onRefresh: () => refreshed++,
                  onSelectOffer: selected.add,
                  onBackToOrders: () => returnedToOrders++,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text(heading), findsOneWidget);
        expect(find.text(message), findsOneWidget);
        expect(find.byType(FilledButton), findsNothing);
        final headingSemantics = tester.getSemantics(find.text(heading));
        expect(headingSemantics.label, '$heading\n$message');
        expect(headingSemantics.hasFlag(SemanticsFlag.isHeader), isTrue);
        await tester.scrollUntilVisible(
          find.widgetWithText(OutlinedButton, refreshLabel),
          100,
          scrollable: find.byType(Scrollable),
        );
        final refreshSemantics = tester.getSemantics(
          find.widgetWithText(OutlinedButton, refreshLabel),
        );
        expect(refreshSemantics.label, refreshLabel);
        expect(
          refreshSemantics.getSemanticsData().hasAction(SemanticsAction.tap),
          isTrue,
        );
        await tester.tap(find.text(refreshLabel));
        await tester.pumpAndSettle();

        expect(refreshed, 1);
        expect(returnedToOrders, 0);
        expect(selected, isEmpty);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'uncertain capacity reread refreshes once by keyboard at 2x in ${locale.toLanguageTag()}',
      (tester) async {
        _compact(tester);
        final isFrench = locale.languageCode == 'fr';
        final refreshLabel = isFrench
            ? 'Actualiser le statut'
            : 'Refresh status';
        var refreshed = 0;
        var returnedToOrders = 0;
        final selected = <String>[];
        await tester.pumpWidget(
          MaterialApp(
            locale: locale,
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            supportedLocales: const [Locale('en'), Locale('fr', 'CA')],
            home: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(2)),
              child: Scaffold(
                body: CustomerBookingPreview(
                  state: const BookingPreviewCapacityReadUncertain(),
                  onRefresh: () => refreshed++,
                  onSelectOffer: selected.add,
                  onBackToOrders: () => returnedToOrders++,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(
          find.widgetWithText(OutlinedButton, refreshLabel),
          100,
          scrollable: find.byType(Scrollable),
        );
        await _activate(
          tester,
          find.widgetWithText(OutlinedButton, refreshLabel),
        );

        expect(refreshed, 1);
        expect(returnedToOrders, 0);
        expect(selected, isEmpty);
        expect(tester.takeException(), isNull);
      },
    );
  }
}
