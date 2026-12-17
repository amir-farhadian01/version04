import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:neighborly_app/preview/customer_booking_preview.dart';
import 'package:neighborly_app/theme/app_theme.dart';

/// This example is never routed from, or imported by, the normal app.
/// Run only if explicitly selecting this target.
void main() {
  runApp(const BookingPreviewDemo());
}

class BookingPreviewDemo extends StatefulWidget {
  const BookingPreviewDemo({
    super.key,
    this.initialLocale = const Locale('en'),
  });

  final Locale initialLocale;

  @override
  State<BookingPreviewDemo> createState() => _BookingPreviewDemoState();
}

class _BookingPreviewDemoState extends State<BookingPreviewDemo> {
  static const _first = BookingPreviewOffer(
    id: 'demo-a',
    provider: 'Example A',
    package: 'Standard',
  );
  static const _alternate = BookingPreviewOffer(
    id: 'demo-b',
    provider: 'Example B',
    package: 'Standard',
  );

  late Locale _locale = widget.initialLocale;
  BookingPreviewState _state = const BookingPreviewWaiting();
  bool _showOrders = false;

  void _refresh() {
    if (_state is BookingPreviewWaiting) {
      setState(() => _state = BookingPreviewOffers([_first, _alternate]));
    }
  }

  void _select(String id) {
    final state = _state;
    if (state is! BookingPreviewOffers ||
        !state.offers.any((offer) => offer.id == id)) {
      return;
    }
    setState(() {
      _state = id == _first.id
          ? BookingPreviewOffers([_alternate], slotUnavailable: true)
          : const BookingPreviewConfirmed(_alternate);
    });
  }

  @override
  Widget build(BuildContext context) {
    final fr = _locale.languageCode == 'fr';
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      locale: _locale,
      supportedLocales: const [Locale('en'), Locale('fr')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      home: Scaffold(
        appBar: AppBar(
          title: Text(
            fr ? 'Aperçu de réservation' : 'Booking preview',
            overflow: TextOverflow.ellipsis,
          ),
          actions: [
            TextButton(
              onPressed: () => setState(
                () => _locale = fr ? const Locale('en') : const Locale('fr'),
              ),
              child: Text(fr ? 'English' : 'Français'),
            ),
          ],
        ),
        body: SafeArea(
          child: _showOrders
              ? Center(
                  child: OutlinedButton(
                    onPressed: () => setState(() => _showOrders = false),
                    child: Text(
                      fr
                          ? 'Rouvrir la réservation fictive'
                          : 'Reopen the sample booking',
                    ),
                  ),
                )
              : CustomerBookingPreview(
                  state: _state,
                  onRefresh: _refresh,
                  onSelectOffer: _select,
                  onBackToOrders: () => setState(() => _showOrders = true),
                ),
        ),
      ),
    );
  }
}
