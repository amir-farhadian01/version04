import 'package:flutter/material.dart';

import '../l10n/order_localizations.dart';
import 'booking_ui.dart';

/// The same `showIf` rule as the server.
bool isQuestionVisible(
  Map<String, dynamic> question,
  Map<String, Object?> answers,
) {
  final condition = question['showIf'];
  if (condition is! Map) return true;
  final answer = answers[condition['fieldId']];
  if (condition.containsKey('equals')) return answer == condition['equals'];
  final options = condition['in'];
  return options is! List || options.contains(answer);
}

bool isAnswerEmpty(Object? answer) =>
    answer == null ||
    (answer is String && answer.trim().isEmpty) ||
    (answer is Iterable && answer.isEmpty) ||
    (answer is Map && answer.isEmpty);

/// An answer of an earlier order, when the field of [question] can show it.
/// The website saves numbers and yes/no as text.
Object? usableAnswer(Map<String, dynamic> question, Object? answer) =>
    switch (question['type']) {
      'photo' => null,
      'number' ||
      'measurement_weight' => answer is num ? answer : num.tryParse('$answer'),
      'boolean' => answer is bool ? answer : bool.tryParse('$answer'),
      'multiselect' => answer is List ? answer : null,
      'measurement_dimensions' => answer is Map ? answer : null,
      'date' ||
      'datetime' => DateTime.tryParse('$answer') == null ? null : answer,
      _ => answer is String ? answer : null,
    };

String _optionLabel(Map<String, dynamic> question, Object? value) {
  for (final option in question['options'] as List<dynamic>? ?? const []) {
    if (option is Map && option['value'] == value) return '${option['label']}';
  }
  return '$value';
}

String _booleanLabel(
  Map<String, dynamic> question,
  bool value,
  OrderLocalizations strings,
) =>
    question[value ? 'trueLabel' : 'falseLabel'] as String? ??
    (value ? strings.yes : strings.no);

String _twoDigits(int value) => value.toString().padLeft(2, '0');

/// An answer as the customer reads it.
String formatAnswer(
  BuildContext context,
  Map<String, dynamic> question,
  Object? answer,
) {
  final strings = OrderLocalizations.of(context);
  return switch (question['type']) {
    'boolean' => _booleanLabel(question, answer == true, strings),
    'select' => _optionLabel(question, answer),
    'multiselect' => [
      for (final value in answer as List) _optionLabel(question, value),
    ].join(', '),
    'date' => MaterialLocalizations.of(
      context,
    ).formatMediumDate(DateTime.parse(answer as String)),
    'datetime' => formatDateTime(
      context,
      DateTime.parse(answer as String).toLocal(),
    ),
    'measurement_dimensions' => [
      for (final side in const ['w', 'h', 'd'])
        if ((answer as Map)[side] != null) '${answer[side]}',
    ].join(' × '),
    _ => '$answer',
  };
}

/// One question of a service, in the form its type needs.
class ServiceQuestionField extends StatelessWidget {
  const ServiceQuestionField({
    super.key,
    required this.question,
    required this.answer,
    required this.photos,
    required this.uploading,
    required this.error,
    required this.onChanged,
    required this.onAddPhoto,
    required this.onRemovePhoto,
  });

  final Map<String, dynamic> question;
  final Object? answer;
  final List<Map<String, dynamic>> photos;
  final bool uploading;
  final String? error;
  final ValueChanged<Object?> onChanged;
  final VoidCallback onAddPhoto;
  final ValueChanged<Map<String, dynamic>> onRemovePhoto;

  String get _type => question['type'] as String? ?? 'text';

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final help = question['helpText'];
    final required = question['required'] == true;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          BookingTitle('${question['label']}${required ? ' *' : ''}'),
          if (help is String && help.isNotEmpty) BookingText(help),
          _input(context, strings),
          if (error != null) BookingError(error!),
        ],
      ),
    );
  }

  Widget _input(BuildContext context, OrderLocalizations strings) {
    switch (_type) {
      case 'boolean':
        return Wrap(
          spacing: 8,
          children: [
            for (final value in const [true, false])
              BookingChoice(
                label: _booleanLabel(question, value, strings),
                selected: answer == value,
                onSelected: (selected) => onChanged(selected ? value : null),
              ),
          ],
        );
      case 'select':
        return _options(
          selected: (value) => answer == value,
          changed: (value, selected) => onChanged(selected ? value : null),
        );
      case 'multiselect':
        final chosen = answer is List ? answer as List : const [];
        return _options(
          selected: chosen.contains,
          changed: (value, selected) => onChanged([
            for (final item in chosen)
              if (item != value) item,
            if (selected) value,
          ]),
        );
      case 'date' || 'time' || 'datetime':
        return OutlinedButton.icon(
          onPressed: () => _pickTime(context),
          icon: Icon(
            _type == 'time' ? Icons.schedule : Icons.calendar_today,
            size: 16,
          ),
          label: Text(
            answer != null
                ? formatAnswer(context, question, answer)
                : _type == 'time'
                ? strings.chooseTime
                : strings.chooseDate,
          ),
        );
      case 'photo':
        final limit = question['maxFiles'] as num? ?? 1;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final photo in photos)
              Row(
                children: [
                  const Icon(Icons.photo, size: 18),
                  const SizedBox(width: 8),
                  Expanded(child: BookingText('${photo['fileName']}')),
                  TextButton(
                    onPressed: () => onRemovePhoto(photo),
                    child: Text(strings.remove),
                  ),
                ],
              ),
            if (uploading)
              const LinearProgressIndicator()
            else if (photos.length < limit)
              OutlinedButton.icon(
                onPressed: onAddPhoto,
                icon: const Icon(Icons.add_a_photo, size: 16),
                label: Text(strings.addPhoto),
              ),
          ],
        );
      case 'measurement_dimensions':
        final sizes = answer is Map ? answer as Map : const {};
        final labels = {
          'w': strings.width,
          'h': strings.height,
          'd': strings.depth,
        };
        return Row(
          children: [
            for (final MapEntry(key: side, value: label) in labels.entries)
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: TextFormField(
                    initialValue: sizes[side]?.toString(),
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: bookingInput(
                      context,
                      label: question['dimensionUnit'] == null
                          ? label
                          : '$label (${question['dimensionUnit']})',
                    ),
                    onChanged: (text) => onChanged({
                      for (final entry in sizes.entries)
                        if (entry.key != side) entry.key: entry.value,
                      if (text.trim().isNotEmpty) side: _number(text),
                    }),
                  ),
                ),
              ),
          ],
        );
      default:
        final numeric = _type == 'number' || _type == 'measurement_weight';
        return TextFormField(
          initialValue: answer?.toString(),
          maxLines: _type == 'textarea' ? 3 : 1,
          maxLength: (question['maxLength'] as num?)?.toInt(),
          keyboardType: numeric
              ? const TextInputType.numberWithOptions(decimal: true)
              : null,
          decoration: bookingInput(
            context,
            hint:
                question['placeholder'] as String? ??
                question['weightUnit'] as String?,
          ),
          onChanged: (text) => onChanged(
            text.trim().isEmpty
                ? null
                : numeric
                ? _number(text)
                : text,
          ),
        );
    }
  }

  /// A number, or the text itself so the check can point at it.
  static Object _number(String text) =>
      num.tryParse(text.trim().replaceAll(',', '.')) ?? text;

  Widget _options({
    required bool Function(Object? value) selected,
    required void Function(Object? value, bool selected) changed,
  }) => Wrap(
    spacing: 8,
    runSpacing: 8,
    children: [
      for (final option in question['options'] as List<dynamic>? ?? const [])
        BookingChoice(
          label: '${(option as Map)['label']}',
          selected: selected(option['value']),
          onSelected: (value) => changed(option['value'], value),
        ),
    ],
  );

  Future<void> _pickTime(BuildContext context) async {
    final current = answer is String && _type != 'time'
        ? DateTime.tryParse(answer as String)?.toLocal()
        : null;
    final now = DateTime.now();
    var date = current ?? now;
    if (_type != 'time') {
      final picked = await showDatePicker(
        context: context,
        initialDate: date,
        firstDate: DateTime(1900),
        lastDate: DateTime(now.year + 10),
      );
      if (picked == null) return;
      date = picked;
    }
    if (_type == 'date') {
      onChanged(
        '${date.year}-${_twoDigits(date.month)}-${_twoDigits(date.day)}',
      );
      return;
    }
    if (!context.mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(current ?? now),
    );
    if (time == null) return;
    onChanged(
      _type == 'time'
          ? '${_twoDigits(time.hour)}:${_twoDigits(time.minute)}'
          : DateTime(
              date.year,
              date.month,
              date.day,
              time.hour,
              time.minute,
            ).toUtc().toIso8601String(),
    );
  }
}
