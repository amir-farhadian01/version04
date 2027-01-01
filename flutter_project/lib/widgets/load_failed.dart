import 'package:flutter/material.dart';

/// A failure is shown as a failure, never as made-up content, and can be tried again.
class LoadFailed extends StatelessWidget {
  final VoidCallback onRetry;

  const LoadFailed({super.key, required this.onRetry});

  @override
  Widget build(BuildContext context) => Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('This did not load.'),
            const SizedBox(height: 8),
            FilledButton(onPressed: onRetry, child: const Text('Try again')),
          ],
        ),
      );
}

/// "14:05" today, "3/1" on another day. Empty when the server sent no time.
String shortTime(Object? iso) {
  final at = DateTime.tryParse(iso?.toString() ?? '')?.toLocal();
  if (at == null) return '';
  final now = DateTime.now();
  if (at.year == now.year && at.month == now.month && at.day == now.day) {
    return '${at.hour}:${at.minute.toString().padLeft(2, '0')}';
  }
  return '${at.month}/${at.day}';
}
