import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../widgets/bottom_nav.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';

/// Activity screen — read-only display of the signed-in user's actual
/// notifications (GET /api/notifications: bare array of id/title/message/
/// type/read/link?/createdAt/category). No fabricated events, staff,
/// amounts or timestamps; malformed responses surface as errors, never
/// fake-empty lists.
class ActivityScreen extends StatefulWidget {
  final Future<List<dynamic>> Function()? loadNotifications;

  const ActivityScreen({super.key, this.loadNotifications});

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  final ApiService _api = ApiService();
  bool _showBizTab = false;
  bool _loading = true;
  String? _error;
  bool _sessionExpired = false;
  List<Map<String, dynamic>> _notifications = const <Map<String, dynamic>>[];
  int _requestSeq = 0; // stale-response guard for Retry races.

  static const List<String> _monthNames = <String>[
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  static const Map<String, (IconData, Color)> _categoryPresentation =
      <String, (IconData, Color)>{
    'payment': (Icons.payment, AppColors.secondary),
    'reminder': (Icons.schedule, AppColors.primary),
    'request': (Icons.handshake, AppColors.accent),
    'security': (Icons.check_circle, AppColors.warn),
    'system': (Icons.notifications, AppColors.primary),
  };

  @override
  void initState() {
    super.initState();
    _checkRole();
    _loadNotifications();
  }

  Future<void> _checkRole() async {
    final role = await AuthService().getUserRole();
    if (!mounted) return;
    if (role != null && (role.toLowerCase() == 'provider' || role.toLowerCase() == 'owner' || role.toLowerCase() == 'platform_admin')) {
      setState(() => _showBizTab = true);
    }
  }

  Future<void> _loadNotifications() async {
    final seq = ++_requestSeq;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final payload =
          await (widget.loadNotifications?.call() ?? _api.getNotifications());
      if (!mounted || seq != _requestSeq) return;
      setState(() {
        _notifications = ApiService.parseNotifications(payload);
        _loading = false;
      });
    } catch (error) {
      if (!mounted || seq != _requestSeq) return;
      setState(() {
        _sessionExpired = error is ApiException && error.statusCode == 401;
        _error = _sessionExpired
            ? 'Your session has expired. Please sign in again.'
            : 'Could not load your activity. Please try again.';
        _loading = false;
      });
    }
  }

  /// Renders the actual server timestamp; falls back to the raw value when
  /// unparseable rather than inventing one.
  String _formatCreatedAt(String raw) {
    final DateTime? parsed = DateTime.tryParse(raw);
    if (parsed == null) return raw;
    final DateTime local = parsed.toLocal();
    String pad(int value) => value.toString().padLeft(2, '0');
    return '${_monthNames[local.month - 1]} ${local.day}, ${local.year} · '
        '${pad(local.hour)}:${pad(local.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 14),
              decoration: const BoxDecoration(
                color: AppColors.bg,
                border: Border(bottom: BorderSide(color: AppColors.border)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.auto_awesome_motion, size: 20, color: AppColors.primary),
                  SizedBox(width: 10),
                  Text('Activity',
                      style: TextStyle(
                          fontFamily: 'Space Grotesk',
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: AppColors.text)),
                ],
              ),
            ),
            // Notification list
            Expanded(
              child: _loading
                  ? const Center(
                      child: CircularProgressIndicator(color: AppColors.primary),
                    )
                  : _error != null
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Semantics(
                          liveRegion: true,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(_error!, textAlign: TextAlign.center),
                              const SizedBox(height: 12),
                              TextButton(
                                onPressed: _sessionExpired
                                    ? () => Navigator.pushReplacementNamed(
                                        context,
                                        '/auth',
                                      )
                                    : _loadNotifications,
                                child: Text(
                                  _sessionExpired ? 'Sign in' : 'Retry',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    )
                  : _notifications.isEmpty
                  ? const Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No notifications yet.',
                        style: TextStyle(fontSize: 13, color: AppColors.text2),
                      ),
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.fromLTRB(14, 14, 14, 0),
                      itemCount: _notifications.length,
                      itemBuilder: (context, index) =>
                          _buildNotificationItem(_notifications[index]),
                    ),
            ),
          ],
        ),
        // Floating bottom nav
        Positioned(
          left: 0,
          right: 0,
          bottom: 24,
          child: BottomNav(
            showBizTab: _showBizTab,
            onItemTap: (id) {
              if (id == 'home') Navigator.pushReplacementNamed(context, '/home');
              if (id == 'social') Navigator.pushReplacementNamed(context, '/feed');
              if (id == 'activity') Navigator.pushReplacementNamed(context, '/activity');
              if (id == 'biz') Navigator.pushReplacementNamed(context, '/dashboard');
            },
            items: const [
              BottomNavItem(id: 'home', label: 'Home', icon: Icons.home),
              BottomNavItem(id: 'social', label: 'Social', icon: Icons.people),
              BottomNavItem(id: 'activity', label: 'Activity', icon: Icons.auto_awesome_motion, active: true),
              BottomNavItem(id: 'biz', label: 'Business', icon: Icons.business, isBiz: true),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildNotificationItem(Map<String, dynamic> notification) {
    final String category = notification['category'] as String;
    final (IconData, Color) presentation =
        _categoryPresentation[category] ?? (Icons.check_circle, AppColors.primary);
    final String categoryLabel =
        category.isEmpty ? '' : category[0].toUpperCase() + category.substring(1);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: presentation.$2.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(presentation.$1, size: 18, color: presentation.$2),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(notification['title'] as String,
                    style: const TextStyle(
                        fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.text)),
                const SizedBox(height: 2),
                Text(notification['message'] as String,
                    style: const TextStyle(fontSize: 11, color: AppColors.text2)),
                const SizedBox(height: 4),
                Text(_formatCreatedAt(notification['createdAt'] as String),
                    style: const TextStyle(fontSize: 10, color: AppColors.text3)),
                if (categoryLabel.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(categoryLabel,
                      style: const TextStyle(
                          fontSize: 10, fontWeight: FontWeight.w600, color: AppColors.text2)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
