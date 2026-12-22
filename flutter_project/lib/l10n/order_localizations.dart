import 'package:flutter/widgets.dart';

/// Small, slice-owned localization surface for the customer order journey.
/// User- and provider-authored content is intentionally never translated here.
class OrderLocalizations {
  const OrderLocalizations(this.locale);

  final Locale locale;

  static const supportedLocales = <Locale>[Locale('en'), Locale('fr')];
  static const LocalizationsDelegate<OrderLocalizations> delegate =
      _OrderLocalizationsDelegate();

  static OrderLocalizations of(BuildContext context) {
    return Localizations.of<OrderLocalizations>(context, OrderLocalizations) ??
        const OrderLocalizations(Locale('en'));
  }

  bool get _isFrench => locale.languageCode == 'fr';

  String get orders => _isFrench ? 'Commandes' : 'Orders';
  String get active => _isFrench ? 'En cours' : 'Active';
  String get completed => _isFrench ? 'Terminées' : 'Completed';
  String get noActiveOrders =>
      _isFrench ? 'Aucune commande en cours' : 'No active orders';
  String get noCompletedOrders =>
      _isFrench ? 'Aucune commande terminée' : 'No completed orders';
  String get couldNotLoadOrders => _isFrench
      ? 'Impossible de charger les commandes.'
      : 'Could not load orders.';
  String get orderDetail =>
      _isFrench ? 'Détails de la commande' : 'Order Detail';
  String get details => _isFrench ? 'Détails' : 'Details';
  String get contract => _isFrench ? 'Contrat' : 'Contract';
  String get contractDetails =>
      _isFrench ? 'Détails du contrat' : 'Contract details';
  String get status => _isFrench ? 'Statut' : 'Status';
  String orderStatusLabel(String status) => status == 'contracted'
      ? (_isFrench ? 'Réservation confirmée' : 'Booking confirmed')
      : status.toUpperCase();
  String get noContractVersion => _isFrench
      ? 'Aucun contrat n’est encore disponible.'
      : 'No contract is available yet.';
  String contractVersionStatusLabel(Object? status) => switch (status) {
    'draft' =>
      _isFrench ? 'Contrat pas encore envoyé' : 'Contract not sent yet',
    'sent' =>
      _isFrench
          ? 'En attente de l’approbation du client'
          : 'Awaiting customer approval',
    'approved' => _isFrench ? 'Contrat approuvé' : 'Contract approved',
    'rejected' => _isFrench ? 'Contrat refusé' : 'Contract declined',
    'superseded' =>
      _isFrench ? 'Version du contrat remplacée' : 'Contract version replaced',
    _ =>
      _isFrench
          ? 'Statut du contrat indisponible'
          : 'Contract status unavailable',
  };
  String get retry => _isFrench ? 'Réessayer' : 'Retry';
  String get couldNotLoadOrder => _isFrench
      ? 'Impossible de charger cette commande.'
      : 'Could not load this order.';
  String get orderUnavailable => _isFrench
      ? 'Cette commande n’est pas accessible avec ce compte.'
      : 'This order is not available to this account.';
  String get selectedProvider => _isFrench ? 'Prestataire' : 'Provider';
  String get selectedPackage => _isFrench ? 'Forfait' : 'Package';
  String get selectedPrice => _isFrench ? 'Prix' : 'Price';
  String get detailUnavailable => _isFrench ? 'Indisponible' : 'Unavailable';
  String get providerOffers =>
      _isFrench ? 'Offres des prestataires' : 'Provider offers';
  String get couldNotLoadOffers => _isFrench
      ? 'Impossible de charger les offres.'
      : 'Could not load offers.';
  String get noAcceptedOffers => _isFrench
      ? 'Aucun prestataire n’a encore accepté votre demande.'
      : 'No providers have accepted your request yet.';
  String get refreshOrder =>
      _isFrench ? 'Actualiser la commande' : 'Refresh order';
  String get select => _isFrench ? 'Sélectionner' : 'Select';
  String get selecting => _isFrench ? 'Sélection…' : 'Selecting…';
  String get selectionUnavailable => _isFrench
      ? 'Cette offre n’est plus disponible. Actualisez et réessayez.'
      : 'This offer is no longer available. Refresh and try again.';
}

class _OrderLocalizationsDelegate
    extends LocalizationsDelegate<OrderLocalizations> {
  const _OrderLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => OrderLocalizations.supportedLocales.any(
    (supported) => supported.languageCode == locale.languageCode,
  );

  @override
  Future<OrderLocalizations> load(Locale locale) async =>
      OrderLocalizations(locale);

  @override
  bool shouldReload(_OrderLocalizationsDelegate old) => false;
}
