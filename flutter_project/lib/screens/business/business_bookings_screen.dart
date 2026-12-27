import 'package:flutter/material.dart';

import '../../l10n/order_localizations.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/booking_contract.dart';
import '../../widgets/booking_time_change.dart';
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

/// The part of the list that shows; closed work has a place of its own above the list.
enum _Part { open, finished, cancelled }

class _BusinessBookingsScreenState extends State<BusinessBookingsScreen> {
  static const _openStatuses = <String>[
    'matched',
    'contracted',
    'paid',
    'in_progress',
    'disputed',
  ];

  /// As many as the server gives at once.
  static const _pageSize = 100;

  BusinessBookingsApi get _api => widget.api ?? ApiService();

  bool _loading = true;

  /// Only the newest load may change the lists.
  int _loadSequence = 0;
  Object? _loadError;
  bool _hasMore = false;

  /// How many pages of each list are shown.
  int _pages = 1;
  List<Map<String, dynamic>> _invitations = const [];
  List<Map<String, dynamic>> _waiting = const [];
  List<Map<String, dynamic>> _bookings = const [];
  List<Map<String, dynamic>> _finished = const [];
  List<Map<String, dynamic>> _cancelled = const [];
  Map<String, String> _customers = const {};
  _Part _part = _Part.open;

  /// The invitation or order whose action runs; one action at a time.
  String? _busyId;
  String? _errorId;
  Object? _actionError;

  /// The invitation to decline or the booking to cancel.
  String? _reasonForId;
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

  /// The first [pages] pages of a list as one answer. They are read from the
  /// start again, so that an order that moved is not missed or shown twice.
  static Future<({List<Map<String, dynamic>> items, bool hasMore})> _read(
    int pages,
    Future<Map<String, dynamic>> Function(int page) fetch,
  ) async {
    final items = <Object?, Map<String, dynamic>>{};
    for (var page = 1; ; page++) {
      final response = await fetch(page);
      final rows = _items(response);
      for (final row in rows) {
        items[row['id']] = row;
      }
      final total = response['total'];
      final hasMore =
          rows.isNotEmpty && total is num && total > page * _pageSize;
      if (!hasMore || page == pages) {
        return (items: items.values.toList(), hasMore: hasMore);
      }
    }
  }

  Future<void> _load({bool more = false}) async {
    final sequence = ++_loadSequence;
    final pages = more ? _pages + 1 : _pages;
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final responses = await Future.wait([
        _read(
          pages,
          (page) => _api.getWorkspaceInbox(widget.workspaceId, const [
            'invited',
            'accepted',
            'matched',
          ], page: page),
        ),
        for (final statuses in const [
          _openStatuses,
          ['completed', 'closed'],
          ['cancelled'],
        ])
          _read(pages, (page) => _api.getProviderOrders(statuses, page: page)),
      ]);
      if (!mounted || sequence != _loadSequence) return;
      final attempts = responses[0].items;
      List<Map<String, dynamic>> attemptsWith(String status) => [
        for (final attempt in attempts)
          if (attempt['status'] == status &&
              (attempt['order'] as Map)['status'] == 'matching')
            attempt,
      ];
      List<Map<String, dynamic>> ordersOf(int index) => [
        for (final order in responses[index].items)
          if (order['matchedWorkspaceId'] == widget.workspaceId) order,
      ];
      setState(() {
        _invitations = attemptsWith('invited');
        _waiting = attemptsWith('accepted');
        _bookings = ordersOf(1);
        _finished = ordersOf(2);
        _cancelled = ordersOf(3);
        if (!_parts.contains(_part)) _part = _Part.open;
        _customers = {
          for (final attempt in attempts)
            (attempt['order'] as Map)['id'] as String: _customerName(attempt),
        };
        _hasMore = responses.any((response) => response.hasMore);
        _pages = pages;
      });
    } catch (error) {
      if (!mounted || sequence != _loadSequence) return;
      setState(() => _loadError = error);
    }
    if (mounted && sequence == _loadSequence) {
      setState(() => _loading = false);
    }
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

  Future<void> _run(String id, Future<void> Function() action) async {
    if (_busyId != null) return;
    setState(() {
      _busyId = id;
      _errorId = null;
      _actionError = null;
    });
    try {
      await action();
      if (!mounted) return;
      if (_reasonForId == id) _askReason(null);
      await _load();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _errorId = id;
        _actionError = error;
      });
      // Somebody else changed it: show how it is now, next to the reason.
      if (error is ApiException &&
          const [400, 404, 409].contains(error.statusCode)) {
        await _load();
      }
    }
    if (mounted) setState(() => _busyId = null);
  }

  /// Opens the reason of one card with an empty text, or closes it.
  void _askReason(String? id) {
    _reason.clear();
    setState(() => _reasonForId = id);
  }

  Widget _reasonForm(
    OrderLocalizations strings,
    String id,
    String confirmLabel,
    Future<void> Function(String reason) send,
  ) => BookingReasonForm(
    key: ValueKey('reason $id'),
    reason: _reason,
    confirmLabel: confirmLabel,
    backLabel: strings.goBack,
    busy: _busyId != null,
    onConfirm: (reason) => _run(id, () => send(reason)),
    onBack: () => _askReason(null),
  );

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final empty =
        _invitations.isEmpty &&
        _waiting.isEmpty &&
        _bookings.isEmpty &&
        _finished.isEmpty &&
        _cancelled.isEmpty;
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
                    children: [
                      if (_loadError != null)
                        BookingError(
                          bookingErrorText(
                            _loadError!,
                            strings,
                            strings.couldNotLoadBookings,
                          ),
                          onRetry: _load,
                        ),
                      // What was loaded before stays, with any text in it.
                      if (_loadError == null || !empty) ..._sections(strings),
                    ],
                  ),
                ),
        ),
      ],
    );
  }

  bool get _errorCardShown =>
      [..._invitations, ..._bookings].any((item) => item['id'] == _errorId);

  /// The parts that can be chosen.
  List<_Part> get _parts => [
    _Part.open,
    if (_finished.isNotEmpty) _Part.finished,
    if (_cancelled.isNotEmpty) _Part.cancelled,
  ];

  List<Widget> _sections(OrderLocalizations strings) => [
    if (_errorId != null && !_errorCardShown) _error(strings),
    if (_parts.length > 1)
      Wrap(
        spacing: 8,
        children: [
          for (final part in _parts)
            BookingChoice(
              label: switch (part) {
                _Part.open => strings.openBookings,
                _Part.finished => strings.finishedWork,
                _Part.cancelled => strings.cancellations,
              },
              selected: part == _part,
              onSelected: (_) => setState(() => _part = part),
            ),
        ],
      ),
    if (_part == _Part.open) ..._openSection(strings),
    // Hidden, not removed: a contract that is being written stays.
    for (final order in _bookings)
      Offstage(
        key: ValueKey('booking ${order['id']}'),
        offstage: _part != _Part.open,
        child: _bookingCard(order, strings),
      ),
    ...switch (_part) {
      _Part.open => const <Widget>[],
      _Part.finished => [
        for (final order in _finished)
          BookingCard(children: _orderRows(order, strings)),
      ],
      _Part.cancelled => [
        for (final order in _cancelled)
          BookingCard(
            children: [
              ..._orderRows(order, strings),
              BookingText(
                strings.cancelledBy(order['cancelledBy'], isCustomer: false),
              ),
              if (order['cancelReason'] is String)
                BookingText(strings.reasonGiven(order['cancelReason'])),
            ],
          ),
      ],
    },
    if (_hasMore) ...[
      BookingText(strings.newestOnly),
      BookingOutlinedButton(
        label: strings.loadMore,
        onPressed: _loading || _busyId != null ? null : () => _load(more: true),
      ),
    ],
  ];

  List<Widget> _openSection(OrderLocalizations strings) => [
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
      // The exact address comes after the customer has picked this business.
      if (order['address'] case final String area when area.isNotEmpty)
        BookingRow(strings.area, area),
      if (description is String && description.isNotEmpty)
        BookingText(description),
    ];
  }

  Widget _error(OrderLocalizations strings) =>
      BookingError(bookingErrorText(_actionError!, strings));

  Widget _invitationCard(
    Map<String, dynamic> attempt,
    OrderLocalizations strings,
  ) {
    final attemptId = attempt['id'] as String;
    final expires = DateTime.tryParse('${attempt['expiresAt']}')?.toLocal();
    final busy = _busyId != null;
    return BookingCard(
      children: [
        ..._attemptRows(attempt, strings),
        if (expires != null)
          BookingRow(strings.answerBefore, formatDateTime(context, expires)),
        if (_errorId == attemptId) _error(strings),
        const SizedBox(height: 10),
        if (_reasonForId == attemptId)
          _reasonForm(
            strings,
            attemptId,
            strings.confirmDecline,
            (reason) =>
                _api.declineInvitation(widget.workspaceId, attemptId, reason),
          )
        else
          Row(
            children: [
              Expanded(
                child: BookingOutlinedButton(
                  label: strings.decline,
                  onPressed: busy ? null : () => _askReason(attemptId),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: BookingButton(
                  label: strings.accept,
                  color: AppColors.accent,
                  onPressed: busy
                      ? null
                      : () => _run(
                          attemptId,
                          () => _api.acceptInvitation(
                            widget.workspaceId,
                            attemptId,
                          ),
                        ),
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
    final customer = _customers[order['id']] ?? _customerName(order);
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
      if (order['address'] case final String place when place.isNotEmpty)
        BookingRow(status == 'matched' ? strings.area : strings.address, place),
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
        if (_errorId == orderId) _error(strings),
        // A match is not a booking yet: only the customer can confirm it.
        if (status != 'matched' && status != 'disputed') ...[
          const SizedBox(height: 10),
          BookingButton(
            label: working ? strings.finishWork : strings.startWork,
            color: working ? AppColors.secondary : AppColors.accent,
            onPressed: _busyId != null
                ? null
                : () => _run(
                    orderId,
                    () => working
                        ? _api.completeJob(orderId)
                        : _api.startJob(orderId),
                  ),
          ),
        ],
        if (status == 'contracted' || status == 'paid') ...[
          const SizedBox(height: 10),
          BookingContract(
            key: ValueKey('contract $orderId'),
            order: order,
            api: _api,
          ),
          const SizedBox(height: 10),
          BookingTimeChange(
            key: ValueKey('time $orderId'),
            order: order,
            isCustomer: false,
            api: _api,
            onChanged: _load,
          ),
          const SizedBox(height: 10),
          if (_reasonForId == orderId)
            _reasonForm(
              strings,
              orderId,
              strings.confirmCancellation,
              (reason) => _api.cancelOrder(orderId, reason),
            )
          else
            BookingOutlinedButton(
              label: strings.cancelBooking,
              color: AppColors.red,
              onPressed: _busyId != null ? null : () => _askReason(orderId),
            ),
        ],
      ],
    );
  }
}
