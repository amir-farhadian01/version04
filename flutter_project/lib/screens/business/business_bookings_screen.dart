import 'package:flutter/material.dart';

import '../../l10n/order_localizations.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/booking_ui.dart';

/// Invitations and bookings of one business: answer, start and finish.
class BusinessBookingsScreen extends StatefulWidget {
  const BusinessBookingsScreen({
    super.key,
    required this.workspaceId,
    this.workspaceName,
    this.api,
  });

  final String workspaceId;
  final String? workspaceName;
  final BusinessBookingsApi? api;

  @override
  State<BusinessBookingsScreen> createState() => _BusinessBookingsScreenState();
}

class _BusinessBookingsScreenState extends State<BusinessBookingsScreen> {
  static const _openStatuses = <String>[
    'matched',
    'contracted',
    'paid',
    'in_progress',
  ];

  BusinessBookingsApi get _api => widget.api ?? ApiService();

  bool _loading = true;
  Object? _loadError;
  bool _hasMore = false;
  List<Map<String, dynamic>> _invitations = const [];
  List<Map<String, dynamic>> _waiting = const [];
  List<Map<String, dynamic>> _bookings = const [];
  List<Map<String, dynamic>> _finished = const [];
  Map<String, String> _customers = const {};

  /// The order whose action runs; one action at a time.
  String? _busyOrderId;
  String? _errorOrderId;
  Object? _actionError;
  String? _decliningOrderId;
  bool _reasonTooShort = false;
  final _reason = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  static List<Map<String, dynamic>> _items(Map<String, dynamic> response) =>
      (response['items'] as List<dynamic>).cast<Map<String, dynamic>>();

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final responses = await Future.wait([
        _api.getWorkspaceInbox(widget.workspaceId, const [
          'invited',
          'accepted',
          'matched',
        ]),
        _api.getProviderOrders(_openStatuses),
        _api.getProviderOrders(const ['completed']),
      ]);
      if (!mounted) return;
      final attempts = _items(responses[0]);
      List<Map<String, dynamic>> attemptsWith(String status) => [
        for (final attempt in attempts)
          if (attempt['status'] == status &&
              (attempt['order'] as Map)['status'] == 'matching')
            attempt,
      ];
      List<Map<String, dynamic>> ordersOf(Map<String, dynamic> response) => [
        for (final order in _items(response))
          if (order['matchedWorkspaceId'] == widget.workspaceId) order,
      ];
      setState(() {
        _invitations = attemptsWith('invited');
        _waiting = attemptsWith('accepted');
        _bookings = ordersOf(responses[1]);
        _finished = ordersOf(responses[2]);
        _customers = {
          for (final attempt in attempts)
            (attempt['order'] as Map)['id'] as String: _customerName(attempt),
        };
        _hasMore = responses.any((response) {
          final total = response['total'];
          return total is num && total > _items(response).length;
        });
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _loadError = error);
    }
    if (mounted) setState(() => _loading = false);
  }

  static String _customerName(Map<String, dynamic> attempt) {
    final customer = attempt['customer'];
    if (customer is! Map) return '';
    final name = customer['displayName'];
    if (name is String && name.trim().isNotEmpty) return name.trim();
    return [
      customer['firstName'],
      customer['lastName'],
    ].whereType<String>().join(' ').trim();
  }

  Future<void> _run(String orderId, Future<void> Function() action) async {
    if (_busyOrderId != null) return;
    setState(() {
      _busyOrderId = orderId;
      _errorOrderId = null;
      _actionError = null;
    });
    try {
      await action();
      if (!mounted) return;
      if (_decliningOrderId == orderId) _closeDecline();
      await _load();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _errorOrderId = orderId;
        _actionError = error;
      });
    }
    if (mounted) setState(() => _busyOrderId = null);
  }

  void _closeDecline() {
    _reason.clear();
    setState(() {
      _decliningOrderId = null;
      _reasonTooShort = false;
    });
  }

  void _sendDecline(String orderId) {
    final reason = _reason.text.trim();
    setState(() => _reasonTooShort = reason.length < 5);
    if (_reasonTooShort) return;
    _run(orderId, () => _api.declineInvitation(orderId, reason));
  }

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final empty =
        _invitations.isEmpty &&
        _waiting.isEmpty &&
        _bookings.isEmpty &&
        _finished.isEmpty;
    return Column(
      children: [
        BookingHeader(
          title: strings.invitationsAndBookings,
          subtitle: widget.workspaceName,
          onBack: () => Navigator.maybePop(context),
          action: IconButton(
            onPressed: _loading ? null : _load,
            tooltip: strings.refreshOrder,
            icon: const Icon(Icons.refresh, size: 20),
          ),
        ),
        if (_loading && !empty) const LinearProgressIndicator(minHeight: 2),
        Expanded(
          child: _loading && empty
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: _loadError != null
                        ? [
                            BookingError(
                              bookingErrorText(
                                _loadError!,
                                strings,
                                strings.couldNotLoadBookings,
                              ),
                              onRetry: _load,
                            ),
                          ]
                        : _sections(strings),
                  ),
                ),
        ),
      ],
    );
  }

  List<Widget> _sections(OrderLocalizations strings) => [
    BookingTitle(strings.invitations),
    if (_invitations.isEmpty) BookingText(strings.noInvitations),
    for (final attempt in _invitations) _invitationCard(attempt, strings),
    if (_waiting.isNotEmpty) ...[
      BookingTitle(strings.waitingForChoice),
      for (final attempt in _waiting)
        BookingCard(children: _attemptRows(attempt, strings)),
    ],
    BookingTitle(strings.bookings),
    if (_bookings.isEmpty) BookingText(strings.noBookings),
    for (final order in _bookings) _bookingCard(order, strings),
    if (_finished.isNotEmpty) ...[
      BookingTitle(strings.finishedWork),
      for (final order in _finished)
        BookingCard(children: _orderRows(order, strings)),
    ],
    if (_hasMore) BookingText(strings.newestOnly),
  ];

  List<Widget> _attemptRows(
    Map<String, dynamic> attempt,
    OrderLocalizations strings,
  ) {
    final order = (attempt['order'] as Map).cast<String, dynamic>();
    final package = attempt['package'];
    final customer = _customers[order['id']] ?? '';
    final description = order['description'];
    return [
      BookingTitle((attempt['serviceCatalog'] as Map?)?['name'] ?? '—'),
      if (customer.isNotEmpty) BookingRow(strings.customer, customer),
      if (package is Map) ...[
        BookingRow(strings.selectedPackage, package['name'] ?? '—'),
        BookingRow(
          strings.selectedPrice,
          formatMoney(package['finalPrice'], package['currency']),
        ),
      ],
      BookingRow(strings.selectedTime, formatBookingTime(context, order)),
      if (order['address'] is String)
        BookingRow(strings.address, order['address']),
      if (description is String && description.isNotEmpty)
        BookingText(description),
    ];
  }

  Widget _error(String orderId, OrderLocalizations strings) =>
      BookingError(bookingErrorText(_actionError!, strings));

  Widget _invitationCard(
    Map<String, dynamic> attempt,
    OrderLocalizations strings,
  ) {
    final orderId = (attempt['order'] as Map)['id'] as String;
    final expires = DateTime.tryParse('${attempt['expiresAt']}')?.toLocal();
    final busy = _busyOrderId != null;
    return BookingCard(
      children: [
        ..._attemptRows(attempt, strings),
        if (expires != null)
          BookingRow(strings.answerBefore, formatDateTime(context, expires)),
        if (_errorOrderId == orderId) _error(orderId, strings),
        const SizedBox(height: 10),
        if (_decliningOrderId == orderId) ...[
          TextField(
            controller: _reason,
            maxLines: 2,
            onChanged: (_) {
              if (_reasonTooShort) setState(() => _reasonTooShort = false);
            },
            decoration: bookingInput(
              context,
              label: strings.declineReason,
              error: _reasonTooShort ? strings.declineReasonTooShort : null,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextButton(
                  onPressed: busy ? null : _closeDecline,
                  child: Text(strings.cancel),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: BookingButton(
                  label: strings.confirmDecline,
                  color: AppColors.red,
                  onPressed: busy ? null : () => _sendDecline(orderId),
                ),
              ),
            ],
          ),
        ] else
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: busy
                      ? null
                      : () {
                          _closeDecline();
                          setState(() => _decliningOrderId = orderId);
                        },
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                    visualDensity: VisualDensity.standard,
                    foregroundColor: BookingColors.of(context).text,
                    side: BorderSide(color: BookingColors.of(context).border),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(strings.decline),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: BookingButton(
                  label: strings.accept,
                  color: AppColors.accent,
                  onPressed: busy
                      ? null
                      : () =>
                            _run(orderId, () => _api.acceptInvitation(orderId)),
                ),
              ),
            ],
          ),
      ],
    );
  }

  List<Widget> _orderRows(
    Map<String, dynamic> order,
    OrderLocalizations strings,
  ) {
    final summary = order['matchedSummary'];
    final package = summary is Map ? summary['package'] : null;
    final customer = _customers[order['id']] ?? '';
    final status = order['status'] as String;
    return [
      BookingTitle((order['serviceCatalog'] as Map?)?['name'] ?? '—'),
      BookingRow(
        strings.status,
        status == 'matched'
            ? strings.waitingForConfirmation
            : strings.orderStatusLabel(status),
      ),
      if (customer.isNotEmpty) BookingRow(strings.customer, customer),
      if (package is Map) ...[
        BookingRow(strings.selectedPackage, package['name'] ?? '—'),
        BookingRow(
          strings.selectedPrice,
          formatMoney(package['finalPrice'], package['currency']),
        ),
      ],
      BookingRow(strings.selectedTime, formatBookingTime(context, order)),
      if (order['address'] is String)
        BookingRow(strings.address, order['address']),
    ];
  }

  Widget _bookingCard(Map<String, dynamic> order, OrderLocalizations strings) {
    final orderId = order['id'] as String;
    final status = order['status'];
    final payment = order['payment'];
    final paidOnline =
        status == 'paid' || (payment is Map && payment['status'] == 'paid');
    final working = status == 'in_progress';
    return BookingCard(
      children: [
        ..._orderRows(order, strings),
        if (!paidOnline) BookingText(strings.offlinePaymentNoticeForBusiness),
        if (_errorOrderId == orderId) _error(orderId, strings),
        // A match is not a booking yet: only the customer can confirm it.
        if (status != 'matched') ...[
          const SizedBox(height: 10),
          BookingButton(
            label: working ? strings.finishWork : strings.startWork,
            color: working ? AppColors.secondary : AppColors.accent,
            onPressed: _busyOrderId != null
                ? null
                : () => _run(
                    orderId,
                    () => working
                        ? _api.completeJob(orderId)
                        : _api.startJob(orderId),
                  ),
          ),
        ],
      ],
    );
  }
}
