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
  String orderStatusLabel(String status) => switch (status) {
    'draft' => _isFrench ? 'Pas encore envoyée' : 'Not sent yet',
    'submitted' => _isFrench ? 'Demande enregistrée' : 'Request saved',
    'matching' =>
      _isFrench ? 'En attente des entreprises' : 'Waiting for businesses',
    'matched' =>
      _isFrench
          ? 'En attente de votre confirmation'
          : 'Waiting for your confirmation',
    'contracted' => _isFrench ? 'Réservation confirmée' : 'Booking confirmed',
    'in_progress' => _isFrench ? 'Travail en cours' : 'Work in progress',
    'completed' => _isFrench ? 'Travail terminé' : 'Work finished',
    'closed' => _isFrench ? 'Commande fermée' : 'Order closed',
    'disputed' => _isFrench ? 'En litige' : 'In dispute',
    'cancelled' => _isFrench ? 'Annulée' : 'Cancelled',
    _ => status.toUpperCase(),
  };
  String get selectedTime => _isFrench ? 'Date et heure' : 'Time';
  String flexibleTimeLabel(Object? flexibility) => switch (flexibility) {
    'asap' => _isFrench ? 'Dès que possible' : 'As soon as possible',
    'this_week' => _isFrench ? 'Cette semaine' : 'This week',
    _ => _isFrench ? 'À convenir' : 'To be agreed',
  };

  /// The official payment text: product decision, section 6.
  String get offlinePaymentNotice => _isFrench
      ? 'Le paiement de cette commande se fait d’un commun accord ou en personne entre vous et le prestataire. Aucun paiement en ligne n’est nécessaire.'
      : 'Payment for this order is made by agreement or in person between you and the provider. No online payment is needed.';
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

  // Sending a request and answering it.
  String get newRequest => _isFrench ? 'Nouvelle demande' : 'New request';
  String get chooseService =>
      _isFrench ? 'Choisissez un service' : 'Choose a service';
  String get chooseCategoryFirst => _isFrench
      ? 'Choisissez une catégorie pour voir ses services.'
      : 'Choose a category to see its services.';
  String get noServicesHere => _isFrench
      ? 'Aucun service dans cette catégorie.'
      : 'There are no services in this category.';
  String get couldNotLoadServices => _isFrench
      ? 'Impossible de charger les services.'
      : 'Could not load the services.';
  String get couldNotLoadForm => _isFrench
      ? 'Impossible de charger les questions de ce service.'
      : 'Could not load the questions for this service.';
  String get next => _isFrench ? 'Suivant' : 'Next';
  String get yes => _isFrench ? 'Oui' : 'Yes';
  String get no => _isFrench ? 'Non' : 'No';
  String get questions => _isFrench ? 'À propos du travail' : 'About the job';
  String get describeJob =>
      _isFrench ? 'Décrivez votre besoin' : 'Describe what you need';
  String get describeJobHint =>
      _isFrench ? 'Au moins 20 caractères' : 'At least 20 characters';
  String get descriptionTooShort => _isFrench
      ? 'Décrivez le travail en 20 caractères au minimum.'
      : 'Describe the job with at least 20 characters.';
  String get requiredField =>
      _isFrench ? 'Ce champ est obligatoire' : 'This field is required';
  String get mustBeNumber =>
      _isFrench ? 'Doit être un nombre' : 'Must be a number';
  String get addPhoto => _isFrench ? 'Ajouter une photo' : 'Add a photo';
  String get photoFailed => _isFrench
      ? 'La photo n’a pas pu être envoyée. Réessayez.'
      : 'The photo could not be uploaded. Try again.';
  String get remove => _isFrench ? 'Retirer' : 'Remove';
  String get chooseDate => _isFrench ? 'Choisir une date' : 'Choose a date';
  String get chooseTime => _isFrench ? 'Choisir une heure' : 'Choose a time';
  String get width => _isFrench ? 'Largeur' : 'Width';
  String get height => _isFrench ? 'Hauteur' : 'Height';
  String get depth => _isFrench ? 'Profondeur' : 'Depth';
  String get specificTime =>
      _isFrench ? 'Date et heure précises' : 'Date and time';
  String get chooseFutureTime => _isFrench
      ? 'Choisissez une date et une heure à venir.'
      : 'Choose a date and time in the future.';
  String get address => _isFrench ? 'Adresse' : 'Address';
  String get otherAddress =>
      _isFrench ? 'Une autre adresse' : 'Another address';
  String get enterAddress => _isFrench
      ? 'Entrez l’adresse du travail.'
      : 'Enter the address of the job.';
  String get couldNotLoadAddresses => _isFrench
      ? 'Impossible de charger vos adresses. Vous pouvez en saisir une.'
      : 'Could not load your saved addresses. You can type one.';
  String get checkRequest =>
      _isFrench ? 'Vérifiez votre demande' : 'Check your request';
  String get service => _isFrench ? 'Service' : 'Service';
  String get description => _isFrench ? 'Description' : 'Description';
  String get whoGetsRequest => _isFrench
      ? 'Votre demande est envoyée aux entreprises qui offrent ce service. Vous choisissez parmi celles qui répondent.'
      : 'Your request goes to the businesses that offer this service. You choose one of those that answer.';
  String get sendRequest => _isFrench ? 'Envoyer la demande' : 'Send request';
  String get sending => _isFrench ? 'Envoi…' : 'Sending…';
  String get checkAnswers => _isFrench
      ? 'Certaines réponses sont à corriger.'
      : 'Some answers need a correction.';
  String get noConnection => _isFrench
      ? 'Serveur injoignable. Vos données sont conservées; réessayez.'
      : 'Could not reach the server. Your entries are kept; try again.';
  String get signInAgain => _isFrench
      ? 'Votre session a expiré. Reconnectez-vous.'
      : 'Your session has expired. Sign in again.';
  String get draftNotSent => _isFrench
      ? 'Cette demande n’a pas encore été envoyée.'
      : 'This request has not been sent yet.';
  String get continueRequest =>
      _isFrench ? 'Continuer la demande' : 'Continue the request';
  String get noBusinessYet => _isFrench
      ? 'Votre demande est enregistrée, mais aucune entreprise n’est disponible pour le moment.'
      : 'Your request is saved, but no business is available for it right now.';
  String get noCapacityYet => _isFrench
      ? 'Votre demande est enregistrée, mais aucune entreprise n’a de place à ce moment.'
      : 'Your request is saved, but no business has room at this time.';
  String get confirmMatchText => _isFrench
      ? 'Cette entreprise a été trouvée pour vous. La réservation n’est confirmée qu’après votre accord.'
      : 'This business was found for you. The booking is confirmed only after you accept it.';
  String get confirmBooking =>
      _isFrench ? 'Confirmer la réservation' : 'Confirm booking';
  String get confirming => _isFrench ? 'Confirmation…' : 'Confirming…';
  String get contractTerms => _isFrench ? 'Conditions' : 'Terms';
  String get contractScope => _isFrench ? 'Étendue' : 'Scope';
  String get couldNotLoadContract => _isFrench
      ? 'Impossible de charger le contrat.'
      : 'Could not load the contract.';
  String get approveContract =>
      _isFrench ? 'Approuver le contrat' : 'Approve contract';
  String get rejectContract =>
      _isFrench ? 'Refuser le contrat' : 'Decline contract';
  String get contractOptional =>
      _isFrench ? 'Contrat (facultatif)' : 'Contract (optional)';
  String get contractStopsStart => _isFrench
      ? 'Une fois le contrat envoyé, le travail ne peut commencer qu’après l’approbation du client.'
      : 'Once you send it, the work can start only after the customer approves it.';
  String get contractWaits => _isFrench
      ? 'Envoyé. Le travail peut commencer après l’approbation du client.'
      : 'Sent. The work can start after the customer approves it.';
  String get contractDeclinedForBusiness => _isFrench
      ? 'Le client a refusé le contrat. Le travail peut commencer après l’approbation d’une nouvelle version.'
      : 'The customer declined the contract. The work can start after they approve a new version.';
  String get contractApprovedForBusiness => _isFrench
      ? 'Le client a approuvé le contrat.'
      : 'The customer approved the contract.';
  String get writeContract =>
      _isFrench ? 'Rédiger un contrat' : 'Write a contract';
  String get writeNewVersion =>
      _isFrench ? 'Rédiger une nouvelle version' : 'Write a new version';
  String get continueDraft =>
      _isFrench ? 'Continuer le brouillon' : 'Continue the draft';
  String get whatYouAgreeOn =>
      _isFrench ? 'Ce dont vous convenez' : 'What you agree on';
  String get writeWhatYouAgreeOn =>
      _isFrench ? 'Écrivez ce dont vous convenez.' : 'Write what you agree on.';
  String get sendToCustomer =>
      _isFrench ? 'Envoyer au client' : 'Send to the customer';
  String get saveForLater =>
      _isFrench ? 'Enregistrer pour plus tard' : 'Save for later';
  String get contractSaved => _isFrench
      ? 'Enregistré. Le client ne le voit pas encore.'
      : 'Saved. The customer does not see it yet.';
  String get close => _isFrench ? 'Fermer' : 'Close';
  String contractTitle(String service) =>
      _isFrench ? 'Entente pour $service' : 'Agreement for $service';
  String contractText({
    required String service,
    required String? package,
    required String? price,
    required String time,
    required String? address,
    required String? description,
  }) => [
    _isFrench ? 'Service : $service' : 'Service: $service',
    if (package != null) _isFrench ? 'Forfait : $package' : 'Package: $package',
    if (price != null)
      _isFrench
          ? 'Prix : $price, payé selon l’entente ou en personne'
          : 'Price: $price, paid by agreement or in person',
    _isFrench
        ? 'Heure : $time, ou une heure ultérieure acceptée par les deux parties'
        : 'Time: $time, or a later time that both sides accept',
    if (address != null) _isFrench ? 'Lieu : $address' : 'Place: $address',
    if (description != null)
      _isFrench
          ? '\nDemande du client :\n$description'
          : '\nRequest of the customer:\n$description',
  ].join('\n');
  String get contractNote =>
      _isFrench ? 'Motif pour l’entreprise' : 'Reason for the business';
  String get invitationsAndBookings =>
      _isFrench ? 'Invitations et réservations' : 'Invitations and bookings';
  String get invitations => _isFrench ? 'Invitations' : 'Invitations';
  String get noInvitations =>
      _isFrench ? 'Aucune nouvelle invitation.' : 'No new invitations.';
  String get waitingForChoice => _isFrench
      ? 'En attente du choix du client'
      : 'Waiting for the customer to choose';
  String get waitingForConfirmation => _isFrench
      ? 'En attente de la confirmation du client'
      : 'Waiting for the customer to confirm';
  String get bookings => _isFrench ? 'Réservations' : 'Bookings';
  String get noBookings =>
      _isFrench ? 'Aucune réservation pour le moment.' : 'No bookings yet.';
  String get openBookings => _isFrench ? 'En cours' : 'Open';
  String get area => _isFrench ? 'Secteur' : 'Area';
  String get finishedWork => _isFrench ? 'Travaux terminés' : 'Finished work';
  String get couldNotLoadBookings => _isFrench
      ? 'Impossible de charger les invitations et réservations.'
      : 'Could not load the invitations and bookings.';
  String get loadMore => _isFrench ? 'En afficher plus' : 'Load more';
  String get newestOnly => _isFrench
      ? 'Seuls les plus récents sont affichés.'
      : 'Only the newest are shown.';
  String get customer => _isFrench ? 'Client' : 'Customer';
  String get answerBefore => _isFrench ? 'Répondre avant' : 'Answer before';
  String get accept => _isFrench ? 'Accepter' : 'Accept';
  String get decline => _isFrench ? 'Refuser' : 'Decline';
  String get declineReason => _isFrench
      ? 'Motif (au moins 5 caractères)'
      : 'Reason (at least 5 characters)';
  String get declineReasonTooShort => _isFrench
      ? 'Donnez un motif d’au moins 5 caractères.'
      : 'Give a reason of at least 5 characters.';
  String get confirmDecline => _isFrench ? 'Envoyer le refus' : 'Send decline';
  String get cancel => _isFrench ? 'Annuler' : 'Cancel';

  // Cancelling, refusing a business that was found, and a full time.
  String get cancelOrder => _isFrench ? 'Annuler la commande' : 'Cancel order';
  String get cancelBooking =>
      _isFrench ? 'Annuler la réservation' : 'Cancel booking';
  String get confirmCancellation =>
      _isFrench ? 'Confirmer l’annulation' : 'Confirm cancellation';
  String get goBack => _isFrench ? 'Retour' : 'Back';
  String get cancellations => _isFrench ? 'Annulations' : 'Cancellations';
  String cancelledBy(Object? by, {required bool isCustomer}) => switch (by) {
    'support' =>
      _isFrench
          ? 'Cette commande a été annulée par le soutien.'
          : 'This order was cancelled by support.',
    'customer' =>
      isCustomer
          ? (_isFrench
                ? 'Vous avez annulé cette commande.'
                : 'You cancelled this order.')
          : (_isFrench
                ? 'Cette commande a été annulée par le client.'
                : 'This order was cancelled by the customer.'),
    'business' =>
      isCustomer
          ? (_isFrench
                ? 'Cette commande a été annulée par l’entreprise.'
                : 'This order was cancelled by the business.')
          : (_isFrench
                ? 'Votre entreprise a annulé cette commande.'
                : 'Your business cancelled this order.'),
    _ =>
      _isFrench ? 'Cette commande a été annulée.' : 'This order was cancelled.',
  };
  String reasonGiven(String reason) =>
      _isFrench ? 'Motif : $reason' : 'Reason: $reason';
  String get lookForAnother =>
      _isFrench ? 'Chercher une autre entreprise' : 'Look for another business';
  String get offerFull => _isFrench
      ? 'Cette entreprise est complète au moment choisi. Votre demande et les autres offres restent ouvertes : choisissez une autre entreprise.'
      : 'This business is full at the time you chose. Your request and the other offers are still open: choose another business.';
  String get priceChanged => _isFrench
      ? 'Cette entreprise a changé son prix entre-temps. Regardez le nouveau prix et choisissez de nouveau.'
      : 'This business changed its price in the meantime. Look at the new price and choose again.';
  String get matchFull => _isFrench
      ? 'Cette entreprise est complète au moment choisi. Votre demande reste ouverte : cherchez une autre entreprise.'
      : 'This business is full at the time you chose. Your request is still open: look for another business.';

  // Booking again, and another time for a confirmed booking.
  String get bookAgain => _isFrench ? 'Réserver à nouveau' : 'Book again';
  String whoGetsRebooking(
    String? business, {
    required bool bookable,
    required bool askedFirst,
  }) {
    if (business == null) {
      return _isFrench
          ? 'Votre demande est envoyée aux entreprises qui offrent ce service.'
          : 'Your request goes to the businesses that offer this service.';
    }
    if (!bookable) {
      return _isFrench
          ? '$business ne peut plus être réservée pour ce service. Votre demande est envoyée à d’autres entreprises.'
          : '$business can no longer be booked for this service. Your request goes to other businesses.';
    }
    if (askedFirst) {
      return _isFrench
          ? 'C’est le prix actuel de $business, qui est demandée en premier. Si elle n’est pas libre à votre heure, une autre entreprise est cherchée, peut-être à un autre prix. Rien n’est réservé avant votre confirmation.'
          : 'This is the price of today of $business, which is asked first. If it cannot take your time, another business is searched, which may have another price. Nothing is booked before you confirm.';
    }
    return _isFrench
        ? 'C’est le prix actuel de $business, qui peut être une des entreprises invitées. Une autre peut avoir un autre prix. Rien n’est réservé avant votre choix.'
        : 'This is the price of today of $business, which can be one of the invited businesses. Another one may have another price. Nothing is booked before you choose.';
  }

  String earlierBusinessNotFree(String business) => _isFrench
      ? '$business n’a pas été sollicitée pour cette demande : d’autres entreprises ont été cherchées.'
      : '$business was not asked for this request; other businesses were searched.';
  String get proposeOtherTime =>
      _isFrench ? 'Proposer une autre heure' : 'Propose another time';
  String get newTime => _isFrench ? 'Nouvelle heure' : 'New time';
  String get sendProposal =>
      _isFrench ? 'Envoyer la proposition' : 'Send proposal';
  String get keepTime =>
      _isFrench ? 'Garder l’heure actuelle' : 'Keep current time';
  String get withdrawProposal =>
      _isFrench ? 'Retirer la proposition' : 'Withdraw proposal';
  String get acceptNewTime =>
      _isFrench ? 'Accepter la nouvelle heure' : 'Accept new time';
  String get declineNewTime =>
      _isFrench ? 'Refuser la nouvelle heure' : 'Decline new time';
  String changesWhenAccepted({required bool isCustomer}) => isCustomer
      ? (_isFrench
            ? 'La réservation ne change que si l’entreprise accepte.'
            : 'The booking changes only when the business accepts.')
      : (_isFrench
            ? 'La réservation ne change que si le client accepte.'
            : 'The booking changes only when the customer accepts.');
  String youProposed(String time, {required bool isCustomer}) => isCustomer
      ? (_isFrench
            ? 'Vous avez proposé une nouvelle heure : $time. En attente de l’entreprise.'
            : 'You proposed a new time: $time. Waiting for the business.')
      : (_isFrench
            ? 'Vous avez proposé une nouvelle heure : $time. En attente du client.'
            : 'You proposed a new time: $time. Waiting for the customer.');
  String otherProposed(String time, {required bool byCustomer}) => byCustomer
      ? (_isFrench
            ? 'Le client propose une nouvelle heure : $time.'
            : 'The customer proposes a new time: $time.')
      : (_isFrench
            ? 'L’entreprise propose une nouvelle heure : $time.'
            : 'The business proposes a new time: $time.');
  String currentTimeStays(String time) => _isFrench
      ? 'Sans accord, l’heure actuelle reste : $time.'
      : 'Without an agreement the current time stays: $time.';
  String timeDeclined(String time) => _isFrench
      ? 'L’heure proposée ($time) a été refusée. La réservation garde son heure actuelle.'
      : 'The proposed time ($time) was declined. The booking keeps its current time.';
  String proposedTimeFull({required bool isCustomer}) => isCustomer
      ? (_isFrench
            ? 'Cette entreprise est complète à l’heure proposée. La réservation garde son heure actuelle : refusez, puis proposez une autre heure.'
            : 'This business is full at the proposed time. The booking keeps its current time: decline, then propose another time.')
      : (_isFrench
            ? 'Votre entreprise est déjà complète à l’heure proposée. La réservation garde son heure actuelle : refusez, puis proposez une autre heure.'
            : 'Your business is already full at the proposed time. The booking keeps its current time: decline, then propose another time.');
  String get startWork => _isFrench ? 'Commencer le travail' : 'Start work';
  String get finishWork => _isFrench ? 'Terminer le travail' : 'Finish work';
  String get offlinePaymentNoticeForBusiness => _isFrench
      ? 'Le paiement de cette commande se fait d’un commun accord ou en personne entre vous et le client. Aucun paiement en ligne n’est nécessaire.'
      : 'Payment for this order is made by agreement or in person between you and the customer. No online payment is needed.';
  String stepOf(int step, int total) =>
      _isFrench ? 'Étape $step sur $total' : 'Step $step of $total';
  String get priceMayDiffer => _isFrench
      ? 'C’est le prix du forfait que vous avez ouvert. Une autre entreprise peut avoir un autre prix; vous le voyez avant de choisir.'
      : 'This is the price of the package you opened. Another business may have another price; you see it before you choose.';
  String priceFrom(String price) =>
      _isFrench ? 'À partir de $price' : 'From $price';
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
