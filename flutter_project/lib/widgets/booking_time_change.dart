import 'package:flutter/material.dart';

import '../l10n/order_localizations.dart';
import '../services/api_service.dart';
import 'booking_ui.dart';

/// Either side of a confirmed booking proposes another time before the work
/// starts. The booking changes only when the other side accepts.
class BookingTimeChange extends StatefulWidget {
  const BookingTimeChange({
    super.key,
    required this.order,
    required this.isCustomer,
    required this.api,
    required this.onChanged,
  });

  final Map<String, dynamic> order;
  final bool isCustomer;
  final BookingTimeApi api;

  /// Loads the booking again.
  final Future<void> Function() onChanged;

  @override
  State<BookingTimeChange> createState() => _BookingTimeChangeState();
}

class _BookingTimeChangeState extends State<BookingTimeChange> {
  DateTime? _chosen;
  bool _busy = false;
  bool _past = false;
  Object? _error;

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      _chosen = null;
      if (mounted) await widget.onChanged();
    } catch (error) {
      _error = error;
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _choose() async {
    final time = await pickDateTime(context, _chosen);
    if (time == null || !mounted) return;
    setState(() {
      _chosen = time;
      _past = false;
      _error = null;
    });
  }

  void _send() {
    final time = _chosen!;
    setState(() => _past = !time.isAfter(DateTime.now()));
    if (_past) return;
    _run(() => widget.api.proposeTime(widget.order['id'] as String, time));
  }

  void _answer(String proposalId, String answer) => _run(
    () => widget.api.answerTimeProposal(
      widget.order['id'] as String,
      proposalId,
      answer,
    ),
  );

  Widget _errorText(OrderLocalizations strings) {
    final error = _error!;
    final code = error is ApiException ? error.body['code'] : null;
    // Somebody else was faster: the booking has to be loaded again.
    final changed = const [
      'ORDER_CHANGED',
      'PROPOSAL_CLOSED',
      'PROPOSAL_OPEN',
      'WORK_STARTED',
    ].contains(code);
    return BookingError(
      isFullTime(error)
          ? strings.proposedTimeFull(isCustomer: widget.isCustomer)
          : bookingErrorText(error, strings),
      onRetry: changed ? () => _run(() async {}) : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final proposal = widget.order['timeProposal'];
    final status = proposal is Map ? proposal['status'] : null;
    final mine =
        proposal is Map &&
        (proposal['proposedBy'] == 'customer') == widget.isCustomer;
    final startAt = proposal is Map
        ? DateTime.tryParse('${proposal['startAt']}')?.toLocal()
        : null;
    final time = startAt == null ? '' : formatDateTime(context, startAt);
    final byCustomer = proposal is Map && proposal['proposedBy'] == 'customer';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (status == 'open') ...[
          BookingText(
            mine
                ? strings.youProposed(time, isCustomer: widget.isCustomer)
                : strings.otherProposed(time, byCustomer: byCustomer),
          ),
          BookingText(
            strings.currentTimeStays(formatBookingTime(context, widget.order)),
          ),
        ],
        if (status == 'declined' && _chosen == null)
          BookingText(strings.timeDeclined(time)),
        if (_error != null) _errorText(strings),
        const SizedBox(height: 6),
        if (status == 'open' && proposal is Map) ...[
          if (mine)
            BookingOutlinedButton(
              label: strings.withdrawProposal,
              onPressed: _busy
                  ? null
                  : () => _answer(proposal['id'] as String, 'withdraw'),
            )
          else ...[
            BookingButton(
              label: strings.acceptNewTime,
              onPressed: _busy
                  ? null
                  : () => _answer(proposal['id'] as String, 'accept'),
            ),
            const SizedBox(height: 10),
            BookingOutlinedButton(
              label: strings.declineNewTime,
              onPressed: _busy
                  ? null
                  : () => _answer(proposal['id'] as String, 'decline'),
            ),
          ],
        ] else if (_chosen == null)
          BookingOutlinedButton(
            label: strings.proposeOtherTime,
            onPressed: _busy ? null : _choose,
          )
        else ...[
          BookingRow(strings.newTime, formatDateTime(context, _chosen!)),
          BookingText(
            strings.changesWhenAccepted(isCustomer: widget.isCustomer),
          ),
          if (_past) BookingError(strings.chooseFutureTime),
          BookingButton(
            label: strings.sendProposal,
            onPressed: _busy ? null : _send,
          ),
          Row(
            children: [
              Expanded(
                child: TextButton(
                  onPressed: _busy
                      ? null
                      : () => setState(() {
                          _chosen = null;
                          _past = false;
                          _error = null;
                        }),
                  child: Text(strings.keepTime),
                ),
              ),
              Expanded(
                child: TextButton(
                  onPressed: _busy ? null : _choose,
                  child: Text(strings.chooseDate),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}
