import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// One published CMS page exposed in the Profile support section.
class _SupportPage {
  const _SupportPage(this.label, this.slug, this.icon);

  final String label;
  final String slug;
  final IconData icon;
}

const List<_SupportPage> _kSupportPages = [
  _SupportPage('About', 'about', Icons.info_outline),
  _SupportPage('Contact', 'contact', Icons.support_agent),
  _SupportPage('Terms of Service', 'terms', Icons.description_outlined),
  _SupportPage('Privacy Policy', 'privacy', Icons.privacy_tip_outlined),
];

/// Semantic, focusable menu tiles for the Profile support section.
///
/// [ProfileSupportMenu] exposes the CMS pages the backend publishes via
/// [ProfileSupportMenu.onOpenPage] (called with a validated slug).
/// [ProfileUnavailableTile] shows an honest "Not available yet"
/// explanation for capabilities that are not implemented yet, instead of
/// silently doing nothing.
class ProfileSupportMenu extends StatelessWidget {
  const ProfileSupportMenu({super.key, required this.onOpenPage});

  /// Called with the page slug when a support entry is activated.
  final ValueChanged<String> onOpenPage;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (int i = 0; i < _kSupportPages.length; i++) ...[
          if (i > 0)
            const Divider(
              height: 1,
              thickness: 0.5,
              indent: 74,
              endIndent: 16,
            ),
          _SupportTile(
            icon: _kSupportPages[i].icon,
            title: _kSupportPages[i].label,
            color: AppColors.primary,
            onTap: () => onOpenPage(_kSupportPages[i].slug),
          ),
        ],
      ],
    );
  }
}

/// Menu tile for a capability that has no implementation yet.
///
/// Tapping it opens an accessible dialog explaining the action is not
/// available, so the UI never pretends a feature exists.
class ProfileUnavailableTile extends StatelessWidget {
  const ProfileUnavailableTile({
    super.key,
    required this.icon,
    required this.title,
    required this.color,
  });

  final IconData icon;
  final String title;
  final Color color;

  void _showNotAvailable(BuildContext context) {
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Not available yet'),
        content: Text(
          '$title is not available in this release yet. '
          'It is planned, but nothing happens here for now.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return _SupportTile(
      icon: icon,
      title: title,
      color: color,
      onTap: () => _showNotAvailable(context),
    );
  }
}

/// Shared tile: semantic button (InkWell inside Material) with keyboard
/// focus support, matching the Profile menu visual style.
class _SupportTile extends StatelessWidget {
  const _SupportTile({
    required this.icon,
    required this.title,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      type: MaterialType.transparency,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, size: 22, color: color),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                    color: AppColors.text,
                  ),
                ),
              ),
              const Icon(Icons.chevron_right, size: 20, color: AppColors.text3),
            ],
          ),
        ),
      ),
    );
  }
}