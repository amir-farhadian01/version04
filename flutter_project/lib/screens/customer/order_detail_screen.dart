import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../services/api_service.dart';
import '../../services/auth_service.dart';
import '../../l10n/order_localizations.dart';
import '../../widgets/booking_time_change.dart';
import '../../widgets/booking_ui.dart';

/// Order detail screen with Details, Contract, and Chat tabs.
class CustomerOrderDetailScreen extends StatefulWidget {
  final String orderId;
  final OrderJourneyApi? api;
  final Future<String?> Function()? loadCurrentUserId;

  const CustomerOrderDetailScreen({
    super.key,
    required this.orderId,
    this.api,
    this.loadCurrentUserId,
  });

  @override
  State<CustomerOrderDetailScreen> createState() =>
      _CustomerOrderDetailScreenState();
}

class _CustomerOrderDetailScreenState extends State<CustomerOrderDetailScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final ApiService _api = ApiService();
  bool _loading = true;
  Map<String, dynamic>? _order;
  bool _orderError = false;
  bool _accessDenied = false;
  bool _canSelectProvider = false;
  bool _loadingOffers = false;
  bool _offerError = false;
  Object? _selectionError;
  bool _selecting = false;
  List<Map<String, dynamic>> _offers = [];
  bool _isCustomer = false;
  bool _confirming = false;
  Object? _confirmError;
  bool _loadingContract = false;
  Object? _contractError;
  Map<String, dynamic>? _contractVersion;
  bool _deciding = false;
  Object? _decisionError;
  final _contractNote = TextEditingController();
  bool _refusing = false;
  bool _askingCancelReason = false;
  bool _cancelling = false;
  Object? _cancelError;
  final _cancelReason = TextEditingController();

  OrderDecisionApi get _decisions {
    final api = widget.api;
    return api is OrderDecisionApi ? api as OrderDecisionApi : _api;
  }

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _loadOrder();
  }

  @override
  void dispose() {
    _contractNote.dispose();
    _cancelReason.dispose();
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadOrder() async {
    setState(() {
      _loading = true;
      _orderError = false;
      _accessDenied = false;
      _order = null;
      _canSelectProvider = false;
      _isCustomer = false;
      _contractVersion = null;
      _offers = [];
    });
    try {
      final result = await (widget.api ?? _api).getOrderDetail(widget.orderId);
      final order = result['data'] as Map<String, dynamic>? ?? result;
      final userId = await _currentUserId();
      if (!mounted) return;
      setState(() {
        _order = order;
        _isCustomer = userId is String && order['customerId'] == userId;
        _canSelectProvider = _isCustomer && order['status'] == 'matching';
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _accessDenied = error.statusCode == 401 || error.statusCode == 403;
        _orderError = !_accessDenied;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _orderError = true);
    }
    if (!mounted) return;
    setState(() => _loading = false);
    final contract = _order?['customerContract'];
    await Future.wait([
      if (_canSelectProvider) _loadOffers(),
      if (contract is Map &&
          contract['currentVersion'] is Map &&
          _order?['status'] != 'cancelled')
        _loadContract(),
    ]);
  }

  /// The server names the version to show: the one that waits for a decision first.
  Future<void> _loadContract() async {
    final contract = _order?['customerContract'] as Map;
    final shownId = (contract['currentVersion'] as Map)['id'];
    setState(() {
      _loadingContract = true;
      _contractError = null;
    });
    try {
      final bundle = await _decisions.getOrderContracts(widget.orderId);
      final versions = (bundle['versions'] as List<dynamic>? ?? const [])
          .cast<Map<String, dynamic>>();
      if (!mounted) return;
      setState(
        () => _contractVersion = versions
            .where(
              (version) =>
                  version['id'] == shownId && version['status'] != 'draft',
            )
            .firstOrNull,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() => _contractError = error);
    }
    if (mounted) setState(() => _loadingContract = false);
  }

  Future<void> _decideContract({required bool approve}) async {
    final versionId = _contractVersion?['id'];
    if (_deciding || versionId is! String) return;
    setState(() {
      _deciding = true;
      _decisionError = null;
    });
    try {
      if (approve) {
        await _decisions.approveContract(widget.orderId, versionId);
      } else {
        await _decisions.rejectContract(
          widget.orderId,
          versionId,
          _contractNote.text.trim(),
        );
      }
      if (!mounted) return;
      _contractNote.clear();
      await _loadOrder();
    } catch (error) {
      if (!mounted) return;
      setState(() => _decisionError = error);
    }
    if (mounted) setState(() => _deciding = false);
  }

  /// Confirms the business that was found, or looks for another one.
  Future<void> _answerMatch(String packageId, {required bool confirm}) async {
    if (_confirming || _refusing) return;
    setState(() {
      _confirming = confirm;
      _refusing = !confirm;
      _confirmError = null;
    });
    try {
      if (confirm) {
        final summary = _order?['matchedSummary'];
        final package = summary is Map ? summary['package'] : null;
        await _decisions.confirmBooking(
          widget.orderId,
          packageId,
          price: package is Map ? package['finalPrice'] as num? : null,
          currency: package is Map ? package['currency'] as String? : null,
        );
      } else {
        await _decisions.refuseMatch(widget.orderId, packageId);
      }
    } catch (error) {
      if (!mounted) return;
      setState(() => _confirmError = error);
    }
    if (!mounted) return;
    await _loadOrder();
    if (mounted) setState(() => _confirming = _refusing = false);
  }

  Future<void> _cancel(String reason) async {
    if (_cancelling) return;
    setState(() {
      _cancelling = true;
      _cancelError = null;
    });
    try {
      await _decisions.cancelOrder(widget.orderId, reason);
      _askingCancelReason = false;
    } catch (error) {
      _cancelError = error;
    }
    if (!mounted) return;
    await _loadOrder();
    if (mounted) setState(() => _cancelling = false);
  }

  Future<void> _loadOffers() async {
    setState(() {
      _loadingOffers = true;
      _offerError = false;
    });
    try {
      final offers = await (widget.api ?? _api).getOrderCandidates(
        widget.orderId,
      );
      if (!mounted) return;
      setState(() => _offers = offers);
    } catch (_) {
      if (!mounted) return;
      setState(() => _offerError = true);
    }
    if (mounted) setState(() => _loadingOffers = false);
  }

  Future<void> _selectProvider(Map<String, dynamic> offer) async {
    if (_selecting) return;
    setState(() {
      _selecting = true;
      _selectionError = null;
    });
    try {
      await (widget.api ?? _api).selectOrderProvider(
        widget.orderId,
        offer['attemptId'] as String,
        price: offer['packageFinalPrice'] as num,
        currency: offer['packageCurrency'] as String?,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() => _selectionError = error);
    }
    if (!mounted) return;
    await _loadOrder();
    if (mounted) setState(() => _selecting = false);
  }

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? AppColors.bg : AppColorsLight.bg;
    final text = isDark ? AppColors.text : AppColorsLight.text;
    final text3 = isDark ? AppColors.text2 : AppColorsLight.text2;
    final border = isDark ? AppColors.border : AppColorsLight.border;

    return Container(
      color: bg,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(12, 2, 16, 2),
            decoration: BoxDecoration(
              color: bg,
              border: Border(bottom: BorderSide(color: border)),
            ),
            child: Row(
              children: [
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                  icon: const Icon(Icons.arrow_back, size: 20),
                  style:
                      IconButton.styleFrom(
                        foregroundColor: text3,
                        minimumSize: const Size.square(36),
                        fixedSize: const Size.square(36),
                        padding: EdgeInsets.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ).copyWith(
                        side: WidgetStateProperty.resolveWith(
                          (states) => states.contains(WidgetState.focused)
                              ? BorderSide(color: text, width: 2)
                              : BorderSide.none,
                        ),
                      ),
                ),
                Expanded(
                  child: Text(
                    _serviceName(_order) ?? strings.orderDetail,
                    style: TextStyle(
                      fontFamily: 'Space Grotesk',
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: text,
                    ),
                  ),
                ),
              ],
            ),
          ),
          TabBar(
            controller: _tabController,
            indicator: BoxDecoration(
              color: AppColors.primary,
              borderRadius: BorderRadius.circular(8),
            ),
            indicatorSize: TabBarIndicatorSize.tab,
            labelColor: Colors.white,
            unselectedLabelColor: text3,
            labelStyle: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
            unselectedLabelStyle: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
            dividerColor: Colors.transparent,
            tabs: [
              Tab(text: strings.details),
              Tab(text: strings.contract),
              const Tab(text: 'Chat'),
            ],
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _accessDenied
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [Text(strings.orderUnavailable)],
                    ),
                  )
                : _orderError
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(strings.couldNotLoadOrder),
                        TextButton(
                          onPressed: _loadOrder,
                          child: Text(strings.retry),
                        ),
                      ],
                    ),
                  )
                : TabBarView(
                    controller: _tabController,
                    children: [
                      _buildDetailsTab(),
                      _buildContractTab(),
                      _buildChatTab(),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildDetailsTab() {
    if (_order == null) return const SizedBox();
    final o = _order!;
    final strings = OrderLocalizations.of(context);
    final status = o['status'] as String? ?? 'pending';
    final matchedSummary = o['matchedSummary'];
    final legacyTotal = o['total'];
    final useLegacyDetails =
        matchedSummary == null &&
        (o['serviceName'] is String ||
            o['providerName'] is String ||
            legacyTotal is num);
    final showSelectedSummary =
        o['status'] == 'contracted' ||
        o['matchedWorkspaceId'] != null ||
        matchedSummary is Map;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Status badge
          _statusBadge(status),
          const SizedBox(height: 16),
          if (showSelectedSummary && !useLegacyDetails) ...[
            _infoRow(
              strings.selectedProvider,
              _matchedName(matchedSummary, 'workspace') ??
                  strings.detailUnavailable,
            ),
            _infoRow(
              strings.selectedPackage,
              _matchedName(matchedSummary, 'package') ??
                  strings.detailUnavailable,
            ),
            _infoRow(
              strings.selectedPrice,
              _packagePrice(matchedSummary) ?? strings.detailUnavailable,
            ),
            _infoRow(strings.selectedTime, formatBookingTime(context, o)),
          ] else ...[
            _infoRow(strings.service, _serviceName(o) ?? '—'),
            if (o['providerName'] != null)
              _infoRow(strings.selectedProvider, o['providerName'].toString()),
            if (o['scheduleFlexibility'] != null)
              _infoRow(strings.selectedTime, formatBookingTime(context, o)),
          ],
          _infoRow(strings.status, strings.orderStatusLabel(status)),
          if ((!showSelectedSummary || useLegacyDetails) && legacyTotal is num)
            _infoRow('Total', '\$${legacyTotal.toStringAsFixed(0)}'),
          if (o['scheduledDate'] != null) ...[
            _infoRow('Scheduled', o['scheduledDate'].toString()),
          ],
          if (status != 'cancelled' && !_paidOnline(o)) ...[
            const SizedBox(height: 12),
            Text(
              strings.offlinePaymentNotice,
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.text,
                height: 1.5,
              ),
            ),
          ],
          const SizedBox(height: 12),
          const Text(
            'Description',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: AppColors.text2,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            o['description']?.toString() ?? 'No description',
            style: const TextStyle(
              fontSize: 13,
              color: AppColors.text,
              height: 1.6,
            ),
          ),
          const SizedBox(height: 16),
          if (status == 'cancelled') ...[
            BookingText(
              strings.cancelledBy(o['cancelledBy'], isCustomer: _isCustomer),
            ),
            if (o['cancelReason'] is String)
              BookingText(strings.reasonGiven(o['cancelReason'] as String)),
            const SizedBox(height: 16),
          ],
          if (_isCustomer &&
              const ['submitted', 'matching', 'matched'].contains(status) &&
              (o['rebookedFrom'] as Map?)?['asked'] == false)
            BookingText(
              strings.earlierBusinessNotFree(
                (o['rebookedFrom'] as Map)['businessName'] as String,
              ),
            ),
          if (_isCustomer) ..._customerNextStep(o, strings),
          if (o['viewerSide'] != null &&
              const ['contracted', 'paid'].contains(status)) ...[
            BookingTimeChange(
              order: o,
              isCustomer: o['viewerSide'] == 'customer',
              api: _decisions,
              onChanged: _loadOrder,
            ),
            const SizedBox(height: 10),
          ],
          if (_canSelectProvider) ...[
            _buildOffers(),
            const SizedBox(height: 16),
          ],
          if (_isCustomer) ..._cancellation(status, strings),
          // Contact
          if (o['providerPhone'] != null || o['providerEmail'] != null)
            const Text(
              'Contact Provider',
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: AppColors.text2,
              ),
            ),
          const SizedBox(height: 8),
          if (o['providerPhone'] != null)
            _contactTile(Icons.phone, o['providerPhone'].toString(), 'Call'),
          if (o['providerEmail'] != null)
            _contactTile(Icons.email, o['providerEmail'].toString(), 'Email'),
        ],
      ),
    );
  }

  String? _matchedName(Object? summary, String key) {
    final entry = summary is Map ? summary[key] : null;
    final name = entry is Map ? entry['name'] : null;
    return name is String && name.trim().isNotEmpty ? name.trim() : null;
  }

  /// The price of the ready package; there is no separate quote yet.
  String? _packagePrice(Object? summary) {
    final package = summary is Map ? summary['package'] : null;
    final price = package is Map ? package['finalPrice'] : null;
    if (price is! num) return null;
    return '${(package as Map)['currency'] ?? 'CAD'} ${price.toStringAsFixed(2)}';
  }

  String? _serviceName(Map<String, dynamic>? order) {
    final catalog = order?['serviceCatalog'];
    final name =
        order?['serviceName'] ?? (catalog is Map ? catalog['name'] : null);
    return name is String ? name : null;
  }

  /// What the customer has to do or wait for before a business is booked.
  List<Widget> _customerNextStep(
    Map<String, dynamic> order,
    OrderLocalizations strings,
  ) {
    final packageId = order['matchedPackageId'];
    return switch (order['status']) {
      'draft' => [
        BookingText(strings.draftNotSent),
        BookingButton(
          label: strings.continueRequest,
          // Replaced: this page would still offer a request that was sent.
          onPressed: () => Navigator.pushReplacementNamed(
            context,
            '/order/new',
            arguments: order['originalOrderId'] is String
                ? <String, dynamic>{'originalOrderId': order['originalOrderId']}
                : <String, dynamic>{
                    'serviceCatalogId': order['serviceCatalogId'],
                    'description': order['description'],
                  },
          ),
        ),
        const SizedBox(height: 16),
      ],
      // A custom order already names its business and waits for its answer.
      'submitted' when order['matchedWorkspaceId'] == null => [
        BookingText(
          order['lastSubmitMatchOutcome'] == 'capacity_exceeded'
              ? strings.noCapacityYet
              : strings.noBusinessYet,
        ),
        TextButton(onPressed: _loadOrder, child: Text(strings.refreshOrder)),
        const SizedBox(height: 16),
      ],
      'matched' => [
        BookingText(strings.confirmMatchText),
        if (_confirmError != null)
          BookingError(
            isFullTime(_confirmError)
                ? strings.matchFull
                : isPriceChanged(_confirmError)
                ? strings.priceChanged
                : bookingErrorText(_confirmError!, strings),
          ),
        BookingButton(
          label: _confirming ? strings.confirming : strings.confirmBooking,
          onPressed: _confirming || _refusing || packageId is! String
              ? null
              : () => _answerMatch(packageId, confirm: true),
        ),
        const SizedBox(height: 10),
        BookingOutlinedButton(
          label: strings.lookForAnother,
          onPressed: _confirming || _refusing || packageId is! String
              ? null
              : () => _answerMatch(packageId, confirm: false),
        ),
        const SizedBox(height: 16),
      ],
      'completed' || 'closed' || 'cancelled' => [
        BookingButton(
          label: strings.bookAgain,
          onPressed: () => Navigator.pushNamed(
            context,
            '/order/new',
            arguments: <String, dynamic>{'originalOrderId': widget.orderId},
          ),
        ),
        const SizedBox(height: 16),
      ],
      _ => const [],
    };
  }

  /// The customer cancels until the work starts; the business sees the reason.
  List<Widget> _cancellation(String status, OrderLocalizations strings) {
    final open = const [
      'draft',
      'submitted',
      'matching',
      'matched',
      'contracted',
      'paid',
    ].contains(status);
    return [
      if (_cancelError != null)
        BookingError(bookingErrorText(_cancelError!, strings)),
      if (open && _askingCancelReason)
        BookingReasonForm(
          reason: _cancelReason,
          confirmLabel: strings.confirmCancellation,
          backLabel: strings.goBack,
          busy: _cancelling,
          onConfirm: _cancel,
          onBack: () => setState(() {
            _askingCancelReason = false;
            _cancelError = null;
          }),
        )
      else if (open)
        BookingOutlinedButton(
          label: strings.cancelOrder,
          color: AppColors.red,
          onPressed: () => setState(() => _askingCancelReason = true),
        ),
    ];
  }

  bool _paidOnline(Map<String, dynamic> order) {
    final payment = order['payment'];
    return order['status'] == 'paid' ||
        (payment is Map && payment['status'] == 'paid');
  }

  Widget _buildOffers() {
    final strings = OrderLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings.providerOffers,
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
        if (_loadingOffers)
          const LinearProgressIndicator()
        else if (_offerError) ...[
          Text(strings.couldNotLoadOffers),
          TextButton(onPressed: _loadOffers, child: Text(strings.retry)),
        ] else if (_offers.isEmpty) ...[
          Text(strings.noAcceptedOffers),
          TextButton(onPressed: _loadOrder, child: Text(strings.refreshOrder)),
        ] else ...[
          for (final offer in _offers)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(
                '${offer['providerName']} · ${offer['workspaceName']}',
              ),
              subtitle: Text(
                '${offer['packageName']} · ${offer['packageCurrency']} '
                '${(offer['packageFinalPrice'] as num).toStringAsFixed(2)}',
              ),
              trailing: TextButton(
                onPressed: _selecting ? null : () => _selectProvider(offer),
                child: Text(_selecting ? strings.selecting : strings.select),
              ),
            ),
          TextButton(onPressed: _loadOrder, child: Text(strings.refreshOrder)),
        ],
        if (_selectionError != null)
          BookingError(
            isFullTime(_selectionError)
                ? strings.offerFull
                : isPriceChanged(_selectionError)
                ? strings.priceChanged
                : strings.selectionUnavailable,
          ),
      ],
    );
  }

  Future<String?> _currentUserId() async {
    final explicit = widget.loadCurrentUserId;
    if (explicit != null) return explicit();
    return (await AuthService().getUserData())?['id'] as String?;
  }

  Widget _buildContractTab() {
    final strings = OrderLocalizations.of(context);
    final contract = _order?['customerContract'];
    final version = contract is Map ? contract['currentVersion'] : null;
    final versionStatus = version is Map ? version['status'] : null;
    final statusLabel = version == null
        ? strings.noContractVersion
        : strings.contractVersionStatusLabel(versionStatus);
    final captionColor = Theme.of(context).brightness == Brightness.dark
        ? AppColors.text2
        : AppColors.text3;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(14),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.description, size: 48, color: AppColors.text3),
            const SizedBox(height: 12),
            Text(
              strings.contractDetails,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: AppColors.text,
                fontFamily: 'Space Grotesk',
              ),
            ),
            const SizedBox(height: 6),
            Text(
              statusLabel,
              style: TextStyle(fontSize: 12, color: captionColor),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            if (_loadingContract) const LinearProgressIndicator(),
            if (_contractError != null)
              BookingError(
                bookingErrorText(
                  _contractError!,
                  strings,
                  strings.couldNotLoadContract,
                ),
                onRetry: _loadContract,
              ),
            if (_contractVersion != null) ..._contractView(strings),
            ElevatedButton.icon(
              onPressed: () {
                Navigator.pushNamed(
                  context,
                  '/customer/contract-chat',
                  arguments: widget.orderId,
                );
              },
              icon: const Icon(Icons.chat, size: 16),
              label: const Text('Open Contract Chat'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _contractView(OrderLocalizations strings) {
    final version = _contractVersion!;
    bool filled(String key) => (version[key] as String?)?.isNotEmpty ?? false;
    return [
      BookingCard(
        children: [
          BookingTitle(version['title'] as String? ?? strings.contract),
          if (version['amount'] is num)
            BookingRow(
              strings.selectedPrice,
              formatMoney(version['amount'], version['currency']),
            ),
          if (filled('scopeSummary')) ...[
            BookingTitle(strings.contractScope),
            BookingText(version['scopeSummary'] as String),
          ],
          for (final key in const ['termsMarkdown', 'policiesMarkdown'])
            if (filled(key)) ...[
              if (key == 'termsMarkdown') BookingTitle(strings.contractTerms),
              BookingText(version[key] as String),
            ],
        ],
      ),
      if (_isCustomer && version['status'] == 'sent') ...[
        TextField(
          controller: _contractNote,
          maxLines: 2,
          decoration: bookingInput(context, label: strings.contractNote),
        ),
        if (_decisionError != null)
          BookingError(bookingErrorText(_decisionError!, strings)),
        const SizedBox(height: 10),
        BookingButton(
          label: strings.approveContract,
          color: AppColors.secondary,
          onPressed: _deciding ? null : () => _decideContract(approve: true),
        ),
        const SizedBox(height: 10),
        BookingButton(
          label: strings.rejectContract,
          color: AppColors.red,
          onPressed: _deciding ? null : () => _decideContract(approve: false),
        ),
        const SizedBox(height: 16),
      ],
    ];
  }

  Widget _buildChatTab() {
    return Column(
      children: [
        Expanded(
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.chat_bubble_outline,
                  size: 48,
                  color: AppColors.text3,
                ),
                const SizedBox(height: 12),
                const Text(
                  'Messages',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: AppColors.text,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Chat securely with your provider.\nPersonal info is blocked.',
                  style: TextStyle(fontSize: 12, color: AppColors.text3),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  onPressed: () {
                    Navigator.pushNamed(
                      context,
                      '/customer/contract-chat',
                      arguments: widget.orderId,
                    );
                  },
                  icon: const Icon(Icons.chat, size: 16),
                  label: const Text('Open Chat'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _statusBadge(String status) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        color: status == 'completed' || status == 'done'
            ? AppColors.secondary.withValues(alpha: 0.15)
            : AppColors.primary.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        OrderLocalizations.of(context).orderStatusLabel(status),
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w700,
          color: status == 'completed' || status == 'done'
              ? AppColors.secondary
              : AppColors.primary,
        ),
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          SizedBox(
            width: 80,
            child: Text(
              label,
              style: const TextStyle(fontSize: 12, color: AppColors.text2),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w500,
                color: AppColors.text,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _contactTile(IconData icon, String value, String action) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 13, color: AppColors.text),
            ),
          ),
          Text(
            action,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: AppColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}
