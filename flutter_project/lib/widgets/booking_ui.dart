import 'package:flutter/material.dart';

import '../l10n/order_localizations.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';

/// Colors of the current theme for the booking screens.
class BookingColors {
  const BookingColors._(this._dark);

  factory BookingColors.of(BuildContext context) =>
      BookingColors._(Theme.of(context).brightness == Brightness.dark);

  final bool _dark;

  Color get background => _dark ? AppColors.bg : AppColorsLight.bg;
  Color get card => _dark ? AppColors.card : AppColorsLight.card;
  Color get border => _dark ? AppColors.border : AppColorsLight.border;
  Color get text => _dark ? AppColors.text : AppColorsLight.text;
  Color get caption => _dark ? AppColors.text2 : AppColorsLight.text2;
}

/// What the server answered, as on the web, or [fallback].
String bookingErrorText(
  Object error,
  OrderLocalizations strings, [
  String? fallback,
]) {
  if (error is! ApiException) return fallback ?? strings.noConnection;
  if (error.statusCode == 401) return strings.signInAgain;
  return error.message;
}

String formatMoney(Object? amount, Object? currency) =>
    amount is num ? '${currency ?? 'CAD'} ${amount.toStringAsFixed(2)}' : '—';

String formatDateTime(BuildContext context, DateTime time) {
  final material = MaterialLocalizations.of(context);
  return '${material.formatMediumDate(time)}, '
      '${material.formatTimeOfDay(TimeOfDay.fromDateTime(time))}';
}

/// The chosen time of an order, or how flexible it is.
String formatBookingTime(BuildContext context, Map<String, dynamic> order) {
  final raw = order['scheduledAt'];
  final time = raw is String ? DateTime.tryParse(raw)?.toLocal() : null;
  return time == null
      ? OrderLocalizations.of(
          context,
        ).flexibleTimeLabel(order['scheduleFlexibility'])
      : formatDateTime(context, time);
}

class BookingHeader extends StatelessWidget {
  const BookingHeader({
    super.key,
    required this.title,
    required this.onBack,
    this.subtitle,
    this.action,
  });

  final String title;
  final String? subtitle;
  final VoidCallback onBack;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final colors = BookingColors.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(4, 4, 8, 4),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: colors.border)),
      ),
      child: Row(
        children: [
          IconButton(
            onPressed: onBack,
            tooltip: MaterialLocalizations.of(context).backButtonTooltip,
            icon: Icon(Icons.arrow_back, size: 20, color: colors.text),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontFamily: 'Space Grotesk',
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: colors.text,
                  ),
                ),
                if (subtitle != null)
                  Text(
                    subtitle!,
                    style: TextStyle(fontSize: 11, color: colors.caption),
                  ),
              ],
            ),
          ),
          ?action,
        ],
      ),
    );
  }
}

class BookingCard extends StatelessWidget {
  const BookingCard({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final colors = BookingColors.of(context);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: children,
      ),
    );
  }
}

class BookingTitle extends StatelessWidget {
  const BookingTitle(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 4, bottom: 8),
    child: Text(
      text,
      style: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: BookingColors.of(context).text,
      ),
    ),
  );
}

class BookingText extends StatelessWidget {
  const BookingText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 4),
    child: Text(
      text,
      style: TextStyle(
        fontSize: 13,
        height: 1.5,
        color: BookingColors.of(context).caption,
      ),
    ),
  );
}

class BookingRow extends StatelessWidget {
  const BookingRow(this.label, this.value, {super.key});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colors = BookingColors.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 104,
            child: Text(
              label,
              style: TextStyle(fontSize: 12, color: colors.caption),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w500,
                color: colors.text,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// An error next to the action it belongs to; screen readers announce it.
class BookingError extends StatelessWidget {
  const BookingError(this.message, {super.key, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          const Icon(Icons.error_outline, size: 18, color: AppColors.red),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                fontSize: 13,
                color: BookingColors.of(context).text,
              ),
            ),
          ),
          if (onRetry != null)
            TextButton(
              onPressed: onRetry,
              child: Text(OrderLocalizations.of(context).retry),
            ),
        ],
      ),
    ),
  );
}

/// One of several options; the chosen one is filled.
class BookingChoice extends StatelessWidget {
  const BookingChoice({
    super.key,
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final String label;
  final bool selected;
  final ValueChanged<bool> onSelected;

  @override
  Widget build(BuildContext context) {
    final colors = BookingColors.of(context);
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: onSelected,
      labelStyle: TextStyle(
        fontSize: 13,
        color: selected ? Colors.white : colors.text,
      ),
      checkmarkColor: Colors.white,
      backgroundColor: colors.card,
      selectedColor: AppColors.primary,
      side: BorderSide(color: selected ? AppColors.primary : colors.border),
    );
  }
}

class BookingButton extends StatelessWidget {
  const BookingButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.color = AppColors.primary,
  });

  final String label;
  final VoidCallback? onPressed;
  final Color color;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: double.infinity,
    height: 48,
    child: ElevatedButton(
      onPressed: onPressed,
      style: ElevatedButton.styleFrom(
        backgroundColor: color,
        foregroundColor: Colors.white,
        disabledBackgroundColor: color.withValues(alpha: 0.4),
        disabledForegroundColor: Colors.white70,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      child: Text(
        label,
        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
      ),
    ),
  );
}

InputDecoration bookingInput(
  BuildContext context, {
  String? label,
  String? hint,
  String? error,
}) {
  final colors = BookingColors.of(context);
  OutlineInputBorder border(Color color) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(12),
    borderSide: BorderSide(color: color),
  );
  return InputDecoration(
    labelText: label,
    hintText: hint,
    errorText: error,
    errorMaxLines: 3,
    filled: true,
    fillColor: colors.card,
    labelStyle: TextStyle(fontSize: 13, color: colors.caption),
    hintStyle: TextStyle(fontSize: 13, color: colors.caption),
    enabledBorder: border(colors.border),
    focusedBorder: border(AppColors.primary),
    errorBorder: border(AppColors.red),
    focusedErrorBorder: border(AppColors.red),
  );
}
