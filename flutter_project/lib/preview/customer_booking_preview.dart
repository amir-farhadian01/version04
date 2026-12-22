import 'package:flutter/material.dart';

/// Display-only data for the opt-in preview. No service or booking logic.
class BookingPreviewOffer {
  const BookingPreviewOffer({
    required this.id,
    required this.provider,
    required this.package,
  });

  final String id;
  final String provider;
  final String package;
}

sealed class BookingPreviewState {
  const BookingPreviewState();
}

final class BookingPreviewWaiting extends BookingPreviewState {
  const BookingPreviewWaiting();
}

final class BookingPreviewOffers extends BookingPreviewState {
  BookingPreviewOffers(
    Iterable<BookingPreviewOffer> offers, {
    this.slotUnavailable = false,
  }) : offers = List.unmodifiable(offers);

  final List<BookingPreviewOffer> offers;
  final bool slotUnavailable;
}

final class BookingPreviewConfirmed extends BookingPreviewState {
  const BookingPreviewConfirmed(this.selected);

  final BookingPreviewOffer selected;
}

/// An authoritative fixture says the search ended with no selectable offer.
/// This does not infer a booking or retry a selection.
final class BookingPreviewNoOffer extends BookingPreviewState {
  const BookingPreviewNoOffer();
}

/// A capacity response was received, but its follow-up status read failed.
/// The preview deliberately exposes no offer or booking conclusion here.
final class BookingPreviewCapacityReadUncertain extends BookingPreviewState {
  const BookingPreviewCapacityReadUncertain();
}

/// A disconnected preview of AA4. All visible state is supplied by the caller.
class CustomerBookingPreview extends StatefulWidget {
  const CustomerBookingPreview({
    super.key,
    required this.state,
    required this.onRefresh,
    required this.onSelectOffer,
    required this.onBackToOrders,
  });

  final BookingPreviewState state;
  final VoidCallback onRefresh;
  final ValueChanged<String> onSelectOffer;
  final VoidCallback onBackToOrders;

  @override
  State<CustomerBookingPreview> createState() => _CustomerBookingPreviewState();
}

class _CustomerBookingPreviewState extends State<CustomerBookingPreview> {
  final _noticeFocus = FocusNode(
    debugLabel: 'preview capacity notice',
    skipTraversal: true,
  );

  bool _hasRefusal(BookingPreviewState state) =>
      state is BookingPreviewOffers && state.slotUnavailable;

  @override
  void didUpdateWidget(CustomerBookingPreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_hasRefusal(widget.state) && !_hasRefusal(oldWidget.state)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _hasRefusal(widget.state)) _noticeFocus.requestFocus();
      });
    }
  }

  @override
  void dispose() {
    _noticeFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fr = Localizations.localeOf(context).languageCode == 'fr';
    String tr(String en, String french) => fr ? french : en;
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final focusSide = WidgetStateProperty.resolveWith<BorderSide?>(
      (states) => states.contains(WidgetState.focused)
          ? BorderSide(width: 2, color: scheme.onSurface)
          : null,
    );
    final filledStyle = FilledButton.styleFrom(
      minimumSize: const Size(44, 48),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
    ).copyWith(side: focusSide);
    final outlinedStyle =
        OutlinedButton.styleFrom(
          minimumSize: const Size(44, 48),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        ).copyWith(
          side: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.focused)
                ? BorderSide(width: 2, color: scheme.onSurface)
                : BorderSide(color: scheme.outline),
          ),
        );

    // Refusal is a recoverable warning, not the application's generic error.
    // Keep this contrast pair local to the preview.
    final (warningSurface, warningText) = theme.brightness == Brightness.dark
        ? (const Color(0xFF372A1E), const Color(0xFFFFE6BD))
        : (const Color(0xFFFFF1DC), const Color(0xFF7D430C));

    Widget status(String heading, String body, {bool refused = false}) {
      final notice = Semantics(
        container: true,
        liveRegion: !refused,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: refused ? warningSurface : scheme.secondaryContainer,
            borderRadius: BorderRadius.circular(18),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    heading,
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: refused
                          ? warningText
                          : scheme.onSecondaryContainer,
                    ),
                  ),
                ),
                if (body.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    body,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: refused
                          ? warningText
                          : scheme.onSecondaryContainer,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      );
      return refused ? Focus(focusNode: _noticeFocus, child: notice) : notice;
    }

    Widget refresh() => Align(
      alignment: AlignmentDirectional.centerStart,
      child: OutlinedButton(
        onPressed: widget.onRefresh,
        style: outlinedStyle,
        child: Text(tr('Refresh status', 'Actualiser le statut')),
      ),
    );

    List<Widget> waiting() => [
      status(
        tr('Looking for offers', 'Recherche d\u2019offres'),
        tr(
          'No booking yet. Check here for offers.',
          'Aucune réservation pour le moment. Consultez les offres ici.',
        ),
      ),
      const SizedBox(height: 14),
      refresh(),
    ];

    List<Widget> offers(BookingPreviewOffers state) => [
      if (state.slotUnavailable)
        status(
          tr(
            'That offer is not available at that time',
            'Cette offre n\u2019est pas disponible pour ce créneau',
          ),
          state.offers.isEmpty
              ? tr(
                  'Your request is still open. Refresh the status for updates.',
                  'Votre demande est toujours ouverte. Actualisez le statut.',
                )
              : tr(
                  'Your request is still open. Review another offer.',
                  'Votre demande est toujours ouverte. Consultez une autre offre.',
                ),
          refused: true,
        )
      else
        status(
          tr('Compare your offers', 'Comparez les offres'),
          tr(
            'Select an offer to continue.',
            'Choisissez une offre pour continuer.',
          ),
        ),
      const SizedBox(height: 16),
      if (state.offers.isEmpty)
        refresh()
      else
        for (final offer in state.offers)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Card.outlined(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(offer.provider, style: theme.textTheme.titleMedium),
                    const SizedBox(height: 3),
                    Text(offer.package),
                    const SizedBox(height: 10),
                    FilledButton(
                      key: ValueKey('preview-offer-${offer.id}'),
                      style: filledStyle,
                      onPressed: () => widget.onSelectOffer(offer.id),
                      child: Text(
                        tr(
                          'Select ${offer.provider}',
                          'Choisir ${offer.provider}',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
    ];

    List<Widget> confirmed(BookingPreviewConfirmed state) => [
      status(tr('Booking confirmed', 'Réservation confirmée'), ''),
      const SizedBox(height: 16),
      Card.outlined(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                tr('Provider', 'Prestataire'),
                style: theme.textTheme.labelLarge,
              ),
              Text(state.selected.provider),
              const SizedBox(height: 8),
              Text(tr('Package', 'Forfait'), style: theme.textTheme.labelLarge),
              Text(state.selected.package),
              const SizedBox(height: 8),
              Text(
                tr('Agreed price unavailable.', 'Prix convenu indisponible.'),
              ),
              const SizedBox(height: 6),
              Text(
                tr(
                  'No contract is available yet.',
                  'Aucun contrat n\u2019est encore disponible.',
                ),
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 14),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: OutlinedButton(
          onPressed: widget.onBackToOrders,
          style: outlinedStyle,
          child: Text(tr('Back to orders', 'Retour aux commandes')),
        ),
      ),
    ];

    List<Widget> noOffer() => [
      status(
        tr(
          'The search ended without an offer',
          'La recherche s’est terminée sans offre',
        ),
        tr(
          'No booking was made.',
          'Aucune réservation n’a été faite.',
        ),
      ),
      const SizedBox(height: 14),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: OutlinedButton(
          onPressed: widget.onBackToOrders,
          style: outlinedStyle,
          child: Text(tr('Back to orders', 'Retour aux commandes')),
        ),
      ),
    ];

    List<Widget> uncertainCapacityRead() => [
      status(
        tr(
          'We could not refresh availability',
          'Nous n’avons pas pu actualiser la disponibilité',
        ),
        tr(
          'Try reading the current status again before choosing an offer.',
          'Réessayez de consulter le statut actuel avant de choisir une offre.',
        ),
      ),
      const SizedBox(height: 14),
      refresh(),
    ];

    final children = switch (widget.state) {
      BookingPreviewWaiting() => waiting(),
      BookingPreviewOffers state => offers(state),
      BookingPreviewConfirmed state => confirmed(state),
      BookingPreviewNoOffer() => noOffer(),
      BookingPreviewCapacityReadUncertain() => uncertainCapacityRead(),
    };

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 600),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
            Text(
              tr(
                'Preview · Sample data only',
                'Aperçu · Données fictives seulement',
              ),
              style: theme.textTheme.labelLarge,
            ),
            const SizedBox(height: 8),
            ...children,
            ],
          ),
        ),
      ),
    );
  }
}
