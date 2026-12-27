import 'package:flutter/material.dart';

import '../l10n/order_localizations.dart';
import '../services/api_service.dart';
import 'booking_ui.dart';

/// The business writes a contract for a confirmed booking and sends it to the
/// customer. It is optional, but once sent the work waits for the approval.
class BookingContract extends StatefulWidget {
  const BookingContract({super.key, required this.order, required this.api});

  final Map<String, dynamic> order;
  final BusinessContractApi api;

  @override
  State<BookingContract> createState() => _BookingContractState();
}

class _BookingContractState extends State<BookingContract>
    with AutomaticKeepAliveClientMixin {
  final _text = TextEditingController();

  /// Newest first. Null until the business opens the contract.
  List<Map<String, dynamic>>? _versions;
  bool _writing = false;
  bool _busy = false;
  bool _empty = false;
  bool _saved = false;
  Object? _error;

  String get _orderId => widget.order['id'] as String;

  Map? get _package {
    final summary = widget.order['matchedSummary'];
    final package = summary is Map ? summary['package'] : null;
    return package is Map ? package : null;
  }

  /// A text that is being written stays when the card scrolls away.
  @override
  bool get wantKeepAlive => _writing;

  /// The list was loaded again: the customer can have answered.
  @override
  void didUpdateWidget(BookingContract oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.order, widget.order) &&
        _versions != null &&
        !_writing &&
        !_busy) {
      _run(() => _load(open: false));
    }
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
      _empty = false;
      _saved = false;
    });
    try {
      await action();
    } catch (error) {
      _error = error;
    }
    if (!mounted) return;
    setState(() => _busy = false);
    updateKeepAlive();
  }

  Future<void> _load({bool open = true}) async {
    final bundle = await widget.api.getOrderContracts(_orderId);
    final versions =
        (bundle['versions'] as List).cast<Map<String, dynamic>>().toList()
          ..sort(
            (a, b) => (b['versionNumber'] as num).compareTo(
              a['versionNumber'] as num,
            ),
          );
    if (!mounted) return;
    _versions = versions;
    _writing =
        open && versions.isNotEmpty && versions.first['status'] == 'draft';
    if (_writing) _text.text = versions.first['termsMarkdown'] as String;
  }

  void _write(OrderLocalizations strings, String? earlier) {
    final order = widget.order;
    String? filled(Object? value) =>
        value is String && value.trim().isNotEmpty ? value.trim() : null;
    _text.text =
        earlier ??
        strings.contractText(
          service: _service,
          package: filled(_package?['name']),
          price: _package?['finalPrice'] is num
              ? formatMoney(_package!['finalPrice'], _package!['currency'])
              : null,
          time: formatBookingTime(context, order),
          address: filled(order['address']),
          description: filled(order['description']),
        );
    setState(() => _writing = true);
    updateKeepAlive();
  }

  void _close() {
    setState(() => _writing = false);
    updateKeepAlive();
  }

  String get _service =>
      (widget.order['serviceCatalog'] as Map?)?['name'] as String? ?? '—';

  void _save(OrderLocalizations strings, {required bool send}) {
    if (_text.text.trim().isEmpty) {
      setState(() => _empty = true);
      return;
    }
    _run(() async {
      final title = strings.contractTitle(_service);
      final id = await widget.api.saveContractDraft(
        _orderId,
        title: title.length > 200 ? title.substring(0, 200) : title,
        terms: _text.text.trim(),
        amount: _package?['finalPrice'] as num?,
        currency: _package?['currency'] as String? ?? 'CAD',
      );
      final draft = {
        'id': id,
        'status': 'draft',
        'termsMarkdown': _text.text.trim(),
      };
      final earlier = [
        for (final version in _versions!)
          if (version['id'] != id) version,
      ];
      _versions = [draft, ...earlier];
      if (send) {
        await widget.api.sendContract(_orderId, id);
        _versions = [
          {...draft, 'status': 'sent'},
          ...earlier,
        ];
        _writing = false;
      } else {
        _saved = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final strings = OrderLocalizations.of(context);
    final versions = _versions;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (versions != null) ..._contract(strings, versions),
        if (!_writing) ..._problem(strings),
        if (versions == null)
          BookingOutlinedButton(
            label: strings.contractOptional,
            onPressed: _busy ? null : () => _run(_load),
          )
        else if (_writing)
          ..._form(strings),
      ],
    );
  }

  List<Widget> _contract(
    OrderLocalizations strings,
    List<Map<String, dynamic>> versions,
  ) {
    // Only the newest version that was sent counts.
    final current = versions
        .where(
          (version) => const [
            'sent',
            'approved',
            'rejected',
          ].contains(version['status']),
        )
        .firstOrNull;
    final draft = versions.isNotEmpty && versions.first['status'] == 'draft'
        ? versions.first
        : null;
    final status = current?['status'];
    final note = current?['reviewNote'];
    return [
      BookingTitle(strings.contract),
      if (status == 'sent')
        Semantics(liveRegion: true, child: BookingText(strings.contractWaits)),
      if (status == 'approved')
        BookingText(strings.contractApprovedForBusiness),
      if (status == 'rejected') ...[
        BookingText(strings.contractDeclinedForBusiness),
        if (note is String && note.isNotEmpty)
          BookingText(strings.reasonGiven(note)),
      ],
      if (!_writing) ...[
        if (current != null)
          BookingText(current['termsMarkdown'] as String)
        else
          BookingText(strings.contractStopsStart),
        if (draft != null || status != 'approved')
          BookingOutlinedButton(
            label: draft != null
                ? strings.continueDraft
                : current == null
                ? strings.writeContract
                : strings.writeNewVersion,
            onPressed: _busy
                ? null
                : () => _write(
                    strings,
                    (draft ?? current)?['termsMarkdown'] as String?,
                  ),
          ),
      ],
    ];
  }

  List<Widget> _problem(OrderLocalizations strings) => [
    if (_empty) BookingError(strings.writeWhatYouAgreeOn),
    if (_error != null) BookingError(bookingErrorText(_error!, strings)),
  ];

  List<Widget> _form(OrderLocalizations strings) => [
    TextField(
      controller: _text,
      minLines: 6,
      maxLines: 14,
      maxLength: 20000,
      onChanged: (_) {
        if (_saved || _empty) setState(() => _saved = _empty = false);
      },
      decoration: bookingInput(context, label: strings.whatYouAgreeOn),
    ),
    BookingText(strings.contractStopsStart),
    ..._problem(strings),
    if (_saved)
      Semantics(liveRegion: true, child: BookingText(strings.contractSaved)),
    BookingButton(
      label: strings.sendToCustomer,
      onPressed: _busy ? null : () => _save(strings, send: true),
    ),
    const SizedBox(height: 10),
    BookingOutlinedButton(
      label: strings.saveForLater,
      onPressed: _busy ? null : () => _save(strings, send: false),
    ),
    TextButton(onPressed: _busy ? null : _close, child: Text(strings.close)),
  ];
}
