import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../l10n/order_localizations.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/booking_ui.dart';
import '../../widgets/service_question_field.dart';

/// A new request: service, questions, time and address, check, send.
///
/// Optional route arguments: `serviceCatalogId` or `serviceId`, `packageId`
/// and `description`, or `originalOrderId` to book an earlier order again. After sending, the order page follows the request.
class NewOrderScreen extends StatefulWidget {
  const NewOrderScreen({super.key, this.api, this.pickPhoto});

  final OrderRequestApi? api;
  final Future<XFile?> Function()? pickPhoto;

  @override
  State<NewOrderScreen> createState() => _NewOrderScreenState();
}

enum _Step { service, questions, whenAndWhere, check }

class _NewOrderScreenState extends State<NewOrderScreen> {
  OrderRequestApi get _api => widget.api ?? ApiService();

  _Step _step = _Step.service;
  bool _argumentsRead = false;
  bool _loading = false;
  Object? _loadError;
  VoidCallback? _retryLoad;

  /// A chosen service is loading, not a list to choose from.
  bool _loadingService = false;

  /// Only the newest load may change the screen.
  int _loadSequence = 0;

  List<Map<String, dynamic>> _categories = const [];
  List<Map<String, dynamic>> _services = const [];
  String? _categoryId;

  String? _serviceId;
  String _serviceName = '';
  String? _price;
  List<Map<String, dynamic>> _questions = const [];
  final Map<String, Object?> _answers = {};
  final Map<String, List<Map<String, dynamic>>> _photos = {};
  Map<String, String> _questionErrors = const {};
  String? _uploadingQuestion;
  final _description = TextEditingController();
  bool _descriptionError = false;

  String _flexibility = 'asap';
  DateTime? _time;
  bool _timeError = false;
  List<Map<String, dynamic>> _addresses = const [];
  bool _addressesFailed = false;
  Map<String, dynamic>? _savedAddress;
  final _typedAddress = TextEditingController();
  bool _addressError = false;

  /// Kept for a retry, so an answer lost on the way never sends two requests.
  String? _draftId;
  bool _sending = false;
  Object? _sendError;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_argumentsRead) return;
    _argumentsRead = true;
    final arguments = ModalRoute.of(context)?.settings.arguments;
    final values = arguments is Map ? arguments : const <String, Object?>{};
    String? text(String key) {
      final value = values[key];
      return value is String && value.isNotEmpty ? value : null;
    }

    _description.text = text('description') ?? '';
    final serviceId = text('serviceCatalogId') ?? text('serviceId');
    final packageId = text('packageId');
    final originalOrderId = text('originalOrderId');
    if (originalOrderId != null) {
      _openEarlierOrder(originalOrderId);
    } else if (packageId != null) {
      _openPackage(packageId);
    } else if (serviceId != null) {
      _openService(serviceId);
    } else {
      _loadCategories();
    }
    _loadAddresses();
  }

  @override
  void dispose() {
    _description.dispose();
    _typedAddress.dispose();
    super.dispose();
  }

  Future<void> _load(Future<VoidCallback> Function() load) async {
    final sequence = ++_loadSequence;
    setState(() {
      _loading = true;
      _loadError = null;
      _retryLoad = () => _load(load);
    });
    VoidCallback? apply;
    Object? failure;
    try {
      apply = await load();
    } catch (error) {
      failure = error;
    }
    if (!mounted || sequence != _loadSequence) return;
    setState(() {
      _loading = false;
      _loadError = failure;
      apply?.call();
    });
  }

  Future<void> _loadCategories() {
    _loadingService = false;
    return _load(() async {
      final categories = await _api.getCategories(tree: true);
      return () => _categories = categories;
    });
  }

  void _chooseCategory(String id) {
    setState(() {
      _categoryId = id;
      _loadingService = false;
      _services = const [];
    });
    _load(() async {
      final services = await _api.getCatalogServices(id);
      return () => _services = services;
    });
  }

  Future<void> _openPackage(String packageId) => _loadService(() async {
    final package = await _api.getCatalogPackage(packageId);
    return _serviceLoaded(
      package['serviceId'] as String,
      price: formatMoney(package['price'], package['currency']),
    );
  });

  /// Everything of the earlier order except its time and its price.
  Future<void> _openEarlierOrder(String orderId) => _loadService(() async {
    final earlier = await _api.getRebooking(orderId);
    final package = (earlier['business'] as Map?)?['package'] as Map?;
    final showService = await _serviceLoaded(
      earlier['serviceCatalogId'] as String,
      price: package == null
          ? null
          : formatMoney(package['price'], package['currency']),
      rebooking: earlier,
    );
    return () {
      showService();
      final answers = earlier['answers'] as Map;
      final photoQuestions = [
        for (final question in _questions)
          if (question['type'] == 'photo') question['id'] as String,
      ];
      for (final question in _questions) {
        final answer = usableAnswer(question, answers[question['id']]);
        if (answer != null) _answers[question['id'] as String] = answer;
      }
      for (final photo in (earlier['photos'] as List).cast<Map>()) {
        final question = photo['fieldId'] ?? photoQuestions.firstOrNull;
        if (question is! String) continue;
        _photos.putIfAbsent(question, () => []).add({
          ...photo.cast<String, dynamic>(),
          'fieldId': question,
        });
      }
      _description.text = earlier['description'] as String? ?? '';
      _typedAddress.text = earlier['address'] as String? ?? '';
      _savedAddress = null;
      _flexibility = 'specific';
      _time = null;
    };
  });

  Future<void> _openService(String serviceId) =>
      _loadService(() => _serviceLoaded(serviceId));

  Future<void> _loadService(Future<VoidCallback> Function() load) {
    _loadingService = true;
    return _load(load);
  }

  Future<VoidCallback> _serviceLoaded(
    String serviceId, {
    String? price,
    Map<String, dynamic>? rebooking,
  }) async {
    final loaded = await Future.wait([
      _api.getCatalogSchema(serviceId),
      _api.getCatalogSummary(serviceId),
    ]);
    final fields = (loaded[0]['schema'] as Map?)?['fields'] as List<dynamic>?;
    final questions = [...?fields?.cast<Map<String, dynamic>>()]
      ..sort((a, b) => (a['order'] as num).compareTo(b['order'] as num));
    return () {
      if (_serviceId != serviceId || _rebooking != rebooking) {
        _answers.clear();
        _photos.clear();
        _draftId = null;
        _sendError = null;
      }
      _serviceId = serviceId;
      _rebooking = rebooking;
      _serviceName = loaded[1]['name'] as String? ?? '';
      _price =
          price ??
          (loaded[1]['price'] is num
              ? formatMoney(loaded[1]['price'], null)
              : null);
      _priceIsLowest = price == null;
      _questions = questions;
      _questionErrors = const {};
      _step = _Step.questions;
    };
  }

  bool _priceIsLowest = true;

  /// The earlier order that this request books again.
  Map<String, dynamic>? _rebooking;

  Future<void> _loadAddresses() async {
    try {
      final addresses = await _api.getAddresses();
      if (!mounted) return;
      setState(() {
        _addresses = addresses;
        if (_typedAddress.text.isEmpty) _savedAddress = addresses.firstOrNull;
      });
    } catch (_) {
      if (mounted) setState(() => _addressesFailed = true);
    }
  }

  List<Map<String, dynamic>> get _visibleQuestions => [
    for (final question in _questions)
      if (isQuestionVisible(question, _answers)) question,
  ];

  static String _addressText(Map<String, dynamic> address) => [
    address['street'],
    address['city'],
    [
      address['province'],
      address['postalCode'],
    ].whereType<String>().where((part) => part.isNotEmpty).join(' '),
  ].whereType<String>().where((part) => part.isNotEmpty).join(', ');

  String get _address => _savedAddress != null
      ? _addressText(_savedAddress!)
      : _typedAddress.text.trim();

  Future<void> _addPhoto(String questionId) async {
    if (_uploadingQuestion != null) return;
    setState(() {
      _uploadingQuestion = questionId;
      _questionErrors = {..._questionErrors}..remove(questionId);
    });
    String? failure;
    try {
      final pick =
          widget.pickPhoto ??
          () => ImagePicker().pickImage(
            source: ImageSource.gallery,
            maxWidth: 1600,
          );
      final file = await pick();
      if (file != null) {
        final bytes = await file.readAsBytes();
        final url = await _api.uploadImageBytes(file.name, bytes);
        _photos.putIfAbsent(questionId, () => []).add({
          'url': url,
          'fileName': file.name,
          'mimeType':
              file.mimeType ??
              (file.name.toLowerCase().endsWith('.png')
                  ? 'image/png'
                  : 'image/jpeg'),
          'sizeBytes': bytes.length,
          'fieldId': questionId,
        });
      }
    } catch (error) {
      if (!mounted) return;
      final strings = OrderLocalizations.of(context);
      failure = bookingErrorText(error, strings, strings.photoFailed);
    }
    if (!mounted) return;
    setState(() {
      _uploadingQuestion = null;
      if (failure != null) {
        _questionErrors = {..._questionErrors, questionId: failure};
      }
    });
  }

  bool _checkQuestions() {
    final strings = OrderLocalizations.of(context);
    final errors = <String, String>{};
    for (final question in _visibleQuestions) {
      final id = question['id'] as String;
      final answer = _answers[id];
      final empty = question['type'] == 'photo'
          ? (_photos[id] ?? const []).isEmpty
          : isAnswerEmpty(answer);
      if (empty) {
        if (question['required'] == true) errors[id] = strings.requiredField;
      } else if ((question['type'] == 'number' ||
              question['type'] == 'measurement_weight') &&
          answer is! num) {
        errors[id] = strings.mustBeNumber;
      }
    }
    setState(() {
      _questionErrors = errors;
      _descriptionError = _description.text.trim().length < 20;
    });
    return errors.isEmpty && !_descriptionError;
  }

  bool _checkTimeAndAddress() {
    setState(() {
      _timeError =
          _flexibility == 'specific' &&
          (_time == null || !_time!.isAfter(DateTime.now()));
      _addressError = _address.isEmpty;
    });
    return !_timeError && !_addressError;
  }

  void _next() {
    final valid = switch (_step) {
      _Step.service => false,
      _Step.questions => _checkQuestions(),
      _Step.whenAndWhere => _checkTimeAndAddress(),
      _Step.check => false,
    };
    if (valid) setState(() => _step = _Step.values[_step.index + 1]);
  }

  void _back() {
    if (_sending) return;
    if (_step == _Step.service) {
      Navigator.maybePop(context);
      return;
    }
    setState(() => _step = _Step.values[_step.index - 1]);
    if (_step == _Step.service && _categories.isEmpty) _loadCategories();
  }

  Map<String, dynamic> _requestBody() {
    final visible = {
      for (final question in _visibleQuestions) question['id'] as String,
    };
    // The place of the earlier order belongs to its address.
    final sameAddress =
        _savedAddress == null &&
        _rebooking != null &&
        _address == _rebooking!['address'];
    final latitude = sameAddress
        ? _rebooking!['locationLat']
        : _savedAddress?['latitude'];
    final longitude = sameAddress
        ? _rebooking!['locationLng']
        : _savedAddress?['longitude'];
    // An address saved without a position has 0/0: a real point far from everyone.
    final hasLocation =
        latitude is num &&
        longitude is num &&
        !(latitude == 0 && longitude == 0);
    return {
      'description': _description.text.trim(),
      'address': _address,
      'locationLat': hasLocation ? latitude : null,
      'locationLng': hasLocation ? longitude : null,
      'scheduleFlexibility': _flexibility,
      'scheduledAt': _flexibility == 'specific'
          ? _time!.toUtc().toIso8601String()
          : null,
      // An empty answer is sent too: the draft may hold an older one.
      'answers': {
        for (final question in _questions)
          if (question['type'] != 'photo')
            question['id'] as String: visible.contains(question['id'])
                ? _answers[question['id']]
                : null,
      },
      'photos': [
        for (final entry in _photos.entries)
          if (visible.contains(entry.key)) ...entry.value,
      ],
    };
  }

  Future<void> _send() async {
    if (_sending) return;
    if (!_checkTimeAndAddress()) {
      setState(() => _step = _Step.whenAndWhere);
      return;
    }
    setState(() {
      _sending = true;
      _sendError = null;
    });
    try {
      final originalOrderId = _rebooking?['originalOrderId'];
      _draftId ??= originalOrderId is String
          ? await _api.createRebookingDraft(originalOrderId)
          : (await _api.createDraftOrder({
                  'serviceCatalogId': _serviceId,
                  'entryPoint': 'wizard',
                  'prefill': <String, dynamic>{},
                }))['id']
                as String;
      await _api.submitDraftOrder(_draftId!, _requestBody());
      _openOrder();
    } on ApiException catch (error) {
      if (!mounted) return;
      // The request itself is saved: for example no business has room.
      if (error.body['orderSaved'] == true || error.body['order'] is Map) {
        _openOrder();
        return;
      }
      if (error.statusCode == 404) _draftId = null;
      final fields = error.body['errors'];
      setState(() {
        _sending = false;
        _sendError = error;
        if (error.statusCode == 400 && fields is Map && fields.isNotEmpty) {
          _questionErrors = {
            for (final entry in fields.entries)
              '${entry.key}': '${entry.value}',
          };
          _step = _Step.questions;
        }
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _sending = false;
        _sendError = error;
      });
    }
  }

  void _openOrder() {
    if (!mounted) return;
    Navigator.pushReplacementNamed(
      context,
      '/customer/order-detail',
      arguments: _draftId,
    );
  }

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    return PopScope(
      canPop: _step == _Step.service && !_sending,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Column(
        children: [
          BookingHeader(
            title: _rebooking == null ? strings.newRequest : strings.bookAgain,
            subtitle: strings.stepOf(_step.index + 1, _Step.values.length),
            onBack: _back,
          ),
          LinearProgressIndicator(
            value: _loading ? null : (_step.index + 1) / _Step.values.length,
            minHeight: 3,
            backgroundColor: BookingColors.of(context).border,
            color: AppColors.primary,
          ),
          Expanded(
            child: ListView(
              key: ValueKey(_step),
              padding: const EdgeInsets.all(14),
              children: switch (_step) {
                _Step.service => _serviceStep(strings),
                _Step.questions => _questionsStep(strings),
                _Step.whenAndWhere => _whenAndWhereStep(strings),
                _Step.check => _checkStep(strings),
              },
            ),
          ),
          if (_step == _Step.questions || _step == _Step.whenAndWhere)
            Padding(
              padding: const EdgeInsets.all(14),
              child: BookingButton(
                label: strings.next,
                onPressed: _uploadingQuestion != null ? null : _next,
              ),
            ),
          if (_step == _Step.check)
            Padding(
              padding: const EdgeInsets.all(14),
              child: BookingButton(
                label: _sending ? strings.sending : strings.sendRequest,
                onPressed: _sending ? null : _send,
              ),
            ),
        ],
      ),
    );
  }

  List<Widget> _serviceStep(OrderLocalizations strings) => [
    BookingTitle(strings.chooseService),
    if (_loadError != null) ...[
      BookingError(
        bookingErrorText(
          _loadError!,
          strings,
          _loadingService
              ? strings.couldNotLoadForm
              : strings.couldNotLoadServices,
        ),
        onRetry: _retryLoad,
      ),
      if (_categories.isEmpty)
        TextButton(
          onPressed: _loadCategories,
          child: Text(strings.chooseService),
        ),
    ],
    Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final category in _categories)
          BookingChoice(
            label: category['name'] as String? ?? '',
            selected: category['id'] == _categoryId,
            onSelected: (_) => _chooseCategory(category['id'] as String),
          ),
      ],
    ),
    const SizedBox(height: 12),
    if (_categoryId == null && _categories.isNotEmpty)
      BookingText(strings.chooseCategoryFirst),
    if (_categoryId != null &&
        !_loading &&
        _loadError == null &&
        _services.isEmpty)
      BookingText(strings.noServicesHere),
    for (final service in _services)
      _tile(
        title: service['name'] as String? ?? '',
        subtitle: service['description'] as String?,
        onTap: _loading ? null : () => _openService(service['id'] as String),
      ),
  ];

  Widget _tile({
    required String title,
    String? subtitle,
    bool selected = false,
    required VoidCallback? onTap,
  }) {
    final colors = BookingColors.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: colors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(color: selected ? AppColors.primary : colors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          onTap: onTap,
          selected: selected,
          title: Text(
            title,
            style: TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: colors.text,
            ),
          ),
          subtitle: subtitle == null || subtitle.isEmpty
              ? null
              : Text(
                  subtitle,
                  style: TextStyle(fontSize: 12, color: colors.caption),
                ),
          trailing: selected
              ? const Icon(Icons.check_circle, color: AppColors.primary)
              : null,
        ),
      ),
    );
  }

  String? _priceText(OrderLocalizations strings) => _price == null
      ? null
      : _priceIsLowest
      ? strings.priceFrom(_price!)
      : _price;

  Widget? _whoAndPrice(OrderLocalizations strings) {
    if (_rebooking != null) {
      final business = _rebooking!['business'] as Map?;
      return BookingText(
        strings.whoGetsRebooking(
          business?['name'] as String?,
          bookable: business?['package'] != null,
          askedFirst: business?['askedFirst'] == true,
        ),
      );
    }
    // The request goes to every business, not only to the one of this package.
    return _price != null && !_priceIsLowest
        ? BookingText(strings.priceMayDiffer)
        : null;
  }

  List<Widget> _questionsStep(OrderLocalizations strings) => [
    BookingCard(
      children: [
        BookingRow(strings.service, _serviceName),
        if (_price != null)
          BookingRow(strings.selectedPrice, _priceText(strings)!),
        ?_whoAndPrice(strings),
      ],
    ),
    if (_sendError != null && _questionErrors.isNotEmpty)
      BookingError(strings.checkAnswers),
    BookingTitle(strings.questions),
    for (final question in _visibleQuestions)
      ServiceQuestionField(
        key: ValueKey('$_serviceId/${question['id']}'),
        question: question,
        answer: _answers[question['id']],
        photos: _photos[question['id']] ?? const [],
        uploading: _uploadingQuestion == question['id'],
        error: _questionErrors[question['id']],
        onChanged: (value) =>
            setState(() => _answers[question['id'] as String] = value),
        onAddPhoto: () => _addPhoto(question['id'] as String),
        onRemovePhoto: (photo) =>
            setState(() => _photos[question['id']]!.remove(photo)),
      ),
    TextField(
      controller: _description,
      maxLines: 4,
      maxLength: 2000,
      decoration: bookingInput(
        context,
        label: strings.describeJob,
        hint: strings.describeJobHint,
        error: _descriptionError ? strings.descriptionTooShort : null,
      ),
    ),
  ];

  Future<void> _pickTime() async {
    final time = await pickDateTime(context, _time);
    if (time == null || !mounted) return;
    setState(() {
      _time = time;
      _timeError = false;
    });
  }

  List<Widget> _whenAndWhereStep(OrderLocalizations strings) => [
    BookingTitle(strings.selectedTime),
    Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final option in const ['asap', 'this_week', 'specific'])
          BookingChoice(
            label: option == 'specific'
                ? strings.specificTime
                : strings.flexibleTimeLabel(option),
            selected: _flexibility == option,
            onSelected: (_) => setState(() {
              _flexibility = option;
              _timeError = false;
            }),
          ),
      ],
    ),
    if (_flexibility == 'specific')
      _tile(
        title: _time == null
            ? strings.chooseDate
            : formatDateTime(context, _time!),
        onTap: _pickTime,
      ),
    if (_timeError) BookingError(strings.chooseFutureTime),
    const SizedBox(height: 12),
    BookingTitle(strings.address),
    if (_addressesFailed) BookingText(strings.couldNotLoadAddresses),
    for (final address in _addresses)
      _tile(
        title: address['label'] as String? ?? '',
        subtitle: _addressText(address),
        selected: identical(address, _savedAddress),
        onTap: () => setState(() {
          _savedAddress = address;
          _addressError = false;
        }),
      ),
    if (_addresses.isNotEmpty)
      _tile(
        title: strings.otherAddress,
        selected: _savedAddress == null,
        onTap: () => setState(() => _savedAddress = null),
      ),
    if (_savedAddress == null)
      TextField(
        controller: _typedAddress,
        decoration: bookingInput(
          context,
          label: strings.address,
          error: _addressError ? strings.enterAddress : null,
        ),
      ),
  ];

  List<Widget> _checkStep(OrderLocalizations strings) => [
    BookingTitle(strings.checkRequest),
    BookingCard(
      children: [
        BookingRow(strings.service, _serviceName),
        if (_price != null)
          BookingRow(strings.selectedPrice, _priceText(strings)!),
        ?_whoAndPrice(strings),
        for (final question in _visibleQuestions)
          if (_answerText(question, strings) case final String answer)
            BookingRow(question['label'] as String, answer),
        BookingRow(
          strings.selectedTime,
          _flexibility == 'specific'
              ? formatDateTime(context, _time!)
              : strings.flexibleTimeLabel(_flexibility),
        ),
        BookingRow(strings.address, _address),
        BookingRow(strings.description, _description.text.trim()),
      ],
    ),
    if (_rebooking == null) BookingText(strings.whoGetsRequest),
    BookingText(strings.offlinePaymentNotice),
    if (_sendError != null)
      BookingError(bookingErrorText(_sendError!, strings)),
  ];

  String? _answerText(
    Map<String, dynamic> question,
    OrderLocalizations strings,
  ) {
    if (question['type'] == 'photo') {
      final photos = _photos[question['id']] ?? const [];
      return photos.isEmpty
          ? null
          : photos.map((photo) => photo['fileName']).join(', ');
    }
    final answer = _answers[question['id']];
    if (isAnswerEmpty(answer)) return null;
    return formatAnswer(context, question, answer);
  }
}
