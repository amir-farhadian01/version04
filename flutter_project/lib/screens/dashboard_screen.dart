import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../widgets/flutter_app_scaffold.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../l10n/order_localizations.dart';
import '../widgets/booking_ui.dart';

/// Business dashboard — server-backed workspace overview.
///
/// Replaces the earlier hardcoded demo (fake appointments, revenue, rating
/// and the "AutoFix Vaughan" workspace) with the authorized API contract:
/// - GET /workspaces/me → bare array of server-authorized workspaces
/// - GET /workspaces/:id/dashboard/overview → overview map (the server
///   asserts workspace membership and preserves denials)
///
/// Every displayed value comes from a successful server response. Anything
/// unavailable renders as an honest loading/empty/error state — never
/// fabricated stats, ratings, trends or currencies.
class DashboardScreen extends StatefulWidget {
  /// Injectable loaders for widget tests (screen-boundary DI). When omitted,
  /// the real [ApiService] methods are used.
  final Future<List<Map<String, dynamic>>> Function()? loadWorkspaces;
  final Future<Map<String, dynamic>> Function(String workspaceId)?
      loadOverview;

  const DashboardScreen({super.key, this.loadWorkspaces, this.loadOverview});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

enum _BizPhase { loading, picker, dashboard, error, denied, sessionExpired }

class _DashboardScreenState extends State<DashboardScreen> {
  bool _showBizTab = false;

  _BizPhase _phase = _BizPhase.loading;
  String? _error;
  List<Map<String, dynamic>> _workspaces = const <Map<String, dynamic>>[];
  Map<String, dynamic>? _selectedWorkspace;
  BusinessOverviewData? _overview;

  /// Monotonic request token. Responses from superseded requests are
  /// discarded so a slow stale response can never overwrite newer state
  /// (tenant selection / retry guard).
  int _seq = 0;

  @override
  void initState() {
    super.initState();
    _checkRole();
    _bootstrap();
  }

  /// Existing visibility rule: only provider/owner/platform_admin see the
  /// Business tab. Unchanged — no role expansion.
  Future<void> _checkRole() async {
    final role = await AuthService().getUserRole();
    if (role != null &&
        (role.toLowerCase() == 'provider' ||
            role.toLowerCase() == 'owner' ||
            role.toLowerCase() == 'platform_admin')) {
      if (mounted) setState(() => _showBizTab = true);
    }
  }

  Future<List<Map<String, dynamic>>> _defaultLoadWorkspaces() =>
      ApiService().getMyWorkspacesForBusiness();

  Future<Map<String, dynamic>> _defaultLoadOverview(String workspaceId) =>
      ApiService().getWorkspaceDashboardOverview(workspaceId);

  Future<void> _bootstrap() async {
    final seq = ++_seq;
    setState(() {
      _phase = _BizPhase.loading;
      _error = null;
      _overview = null;
      _selectedWorkspace = null;
    });
    try {
      final raw = await (widget.loadWorkspaces ?? _defaultLoadWorkspaces)();
      if (!mounted || seq != _seq) return;
      final workspaces = ApiService.parseBusinessWorkspaces(raw);
      if (workspaces.isEmpty) {
        setState(() {
          _workspaces = const <Map<String, dynamic>>[];
          _phase = _BizPhase.picker;
        });
        return;
      }
      setState(() => _workspaces = workspaces);
      if (workspaces.length == 1) {
        await _selectWorkspace(workspaces.first, seq: seq);
        return;
      }
      // Multiple workspaces: auto-select the cached companyId only when it is
      // one of the server-authorized ids — never a default or invented id.
      String? cachedCompanyId;
      try {
        final user = await AuthService().getUserData();
        cachedCompanyId = user?['companyId'] as String?;
      } catch (_) {
        cachedCompanyId = null; // cache unavailable → picker, not a fake id
      }
      if (!mounted || seq != _seq) return;
      Map<String, dynamic>? match;
      for (final w in workspaces) {
        if (w['id'] == cachedCompanyId) {
          match = w;
          break;
        }
      }
      if (match != null) {
        await _selectWorkspace(match, seq: seq);
      } else {
        setState(() => _phase = _BizPhase.picker);
      }
    } on ApiException catch (e) {
      if (!mounted || seq != _seq) return;
      setState(() => _applyApiFailure(e));
    } on FormatException {
      if (!mounted || seq != _seq) return;
      setState(() {
        _error = 'Received malformed business data. Please try again.';
        _phase = _BizPhase.error;
      });
    } catch (_) {
      if (!mounted || seq != _seq) return;
      setState(() {
        _error = 'Could not load your business dashboard.';
        _phase = _BizPhase.error;
      });
    }
  }

  Future<void> _selectWorkspace(
    Map<String, dynamic> workspace, {
    int? seq,
  }) async {
    final id = workspace['id'] as String?;
    if (id == null || id.isEmpty) return;
    // Only ids present in the server-authorized /workspaces/me list.
    if (!_workspaces.any((w) => w['id'] == id)) return;
    final effectiveSeq = seq ?? ++_seq;
    setState(() {
      _selectedWorkspace = workspace;
      _overview = null;
      _error = null;
      _phase = _BizPhase.loading;
    });
    try {
      final raw = await (widget.loadOverview ?? _defaultLoadOverview)(id);
      if (!mounted || effectiveSeq != _seq) return;
      final data = ApiService.parseBusinessOverview(raw);
      setState(() {
        _overview = data;
        _phase = _BizPhase.dashboard;
      });
    } on ApiException catch (e) {
      if (!mounted || effectiveSeq != _seq) return;
      setState(() => _applyApiFailure(e));
    } on FormatException {
      if (!mounted || effectiveSeq != _seq) return;
      setState(() {
        _error = 'Received malformed business data. Please try again.';
        _phase = _BizPhase.error;
      });
    } catch (_) {
      if (!mounted || effectiveSeq != _seq) return;
      setState(() {
        _error = 'Could not load your business dashboard.';
        _phase = _BizPhase.error;
      });
    }
  }

  void _applyApiFailure(ApiException e) {
    if (e.statusCode == 401) {
      _phase = _BizPhase.sessionExpired;
    } else if (e.statusCode == 403) {
      _phase = _BizPhase.denied;
    } else {
      _error = e.message.trim().isNotEmpty
          ? e.message
          : 'Could not load your business dashboard.';
      _phase = _BizPhase.error;
    }
  }

  void _retry() {
    final selected = _selectedWorkspace;
    if (selected != null) {
      _selectWorkspace(selected);
    } else {
      _bootstrap();
    }
  }

  /// CAD money from server minor units: `$` + (minor / 100).toFixed(2).
  /// Amounts without a server-provided currency are never rendered.
  String _formatCadMinor(Object? minorUnits) {
    final minor = minorUnits is num ? minorUnits.toInt() : null;
    if (minor == null) return '—';
    return '\$${(minor / 100).toStringAsFixed(2)}';
  }

  String _timeLabel(Object? iso) {
    if (iso is! String || iso.isEmpty) return '—';
    final parsed = DateTime.tryParse(iso)?.toLocal();
    if (parsed == null) return '—';
    final hh = parsed.hour.toString().padLeft(2, '0');
    final mm = parsed.minute.toString().padLeft(2, '0');
    return '$hh:$mm';
  }

  String _dateLabel(Object? iso) {
    if (iso is! String || iso.isEmpty) return '—';
    final parsed = DateTime.tryParse(iso)?.toLocal();
    if (parsed == null) return '—';
    const months = <String>[
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return '${months[parsed.month - 1]} ${parsed.day}';
  }

  String _nameOrDash(Object? value) {
    final name = value is String ? value.trim() : '';
    return name.isEmpty ? '—' : name;
  }

  String _staffName(Map<String, dynamic> member) {
    final displayName = member['displayName'];
    if (displayName is String && displayName.trim().isNotEmpty) {
      return displayName.trim();
    }
    final first = member['firstName'];
    final last = member['lastName'];
    final firstPart = first is String ? first.trim() : '';
    final lastPart = last is String ? last.trim() : '';
    return [firstPart, lastPart].where((p) => p.isNotEmpty).join(' ');
  }

  String _statusLabel(String status) {
    switch (status) {
      case 'confirmed':
        return 'Confirmed';
      case 'pending':
        return 'Pending';
      case 'done':
        return 'Done';
      case 'contracted':
        return 'Booking confirmed';
      default:
        return status.replaceAll('_', ' ');
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'confirmed':
      case 'completed':
      case 'paid':
        return AppColors.secondary;
      case 'pending':
      case 'submitted':
      case 'matching':
      case 'matched':
        return AppColors.warn;
      case 'contracted':
      case 'in_progress':
        return AppColors.primary;
      case 'disputed':
        return AppColors.red;
      default:
        return AppColors.text3;
    }
  }

  @override
  Widget build(BuildContext context) {
    return FlutterAppScaffold(
      title: 'My Business',
      showBottomNav: true,
      currentTab: 'biz',
      showBizTab: _showBizTab,
      child: _body(context),
    );
  }

  Widget _body(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final card = isDark ? AppColors.card : AppColorsLight.card;
    final text = isDark ? AppColors.text : AppColorsLight.text;
    final text2 = isDark ? AppColors.text2 : AppColorsLight.text2;
    final text3 = isDark ? AppColors.text3 : AppColorsLight.text3;
    final border = isDark ? AppColors.border : AppColorsLight.border;

    if (_phase == _BizPhase.loading) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const CircularProgressIndicator(),
            const SizedBox(height: 12),
            Text('Loading your business dashboard…',
                style: TextStyle(fontSize: 13, color: text3)),
          ],
        ),
      );
    }
    if (_phase == _BizPhase.sessionExpired) {
      return _messageState(
        icon: Icons.lock_outline,
        title: 'Your session has expired. Please sign in again.',
        actionLabel: 'Sign in',
        onAction: () => Navigator.of(context).pushNamed('/auth'),
        text3: text3,
      );
    }
    if (_phase == _BizPhase.denied) {
      return _messageState(
        icon: Icons.lock_outline,
        title: 'You do not have access to this business workspace.',
        subtitle: 'Ask the workspace owner to grant you access.',
        actionLabel: 'Retry',
        onAction: _retry,
        text3: text3,
      );
    }
    if (_phase == _BizPhase.error) {
      return _messageState(
        icon: Icons.cloud_off,
        title: _error ?? 'Could not load your business dashboard.',
        actionLabel: 'Retry',
        onAction: _retry,
        text3: text3,
      );
    }
    if (_phase == _BizPhase.picker) {
      return _pickerBody(card, text, text2, text3, border);
    }
    return _dashboardBody(card, text, text2, text3, border);
  }

  Widget _messageState({
    required IconData icon,
    required String title,
    String? subtitle,
    required String actionLabel,
    required VoidCallback onAction,
    required Color text3,
  }) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 40, color: text3),
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  fontSize: 14, fontWeight: FontWeight.w600),
            ),
            if (subtitle != null) ...<Widget>[
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: text3),
              ),
            ],
            const SizedBox(height: 18),
            TextButton(
              onPressed: onAction,
              child: Text(actionLabel,
                  style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primary)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _pickerBody(
      Color card, Color text, Color text2, Color text3, Color border) {
    if (_workspaces.isEmpty) {
      // Zero authorized workspaces: honest state, never a default/fake id.
      return _messageState(
        icon: Icons.business_center_outlined,
        title: 'No business workspace is linked to your account.',
        subtitle: 'Ask your business owner to add you, then sign in again.',
        actionLabel: 'Go to Home',
        onAction: () => Navigator.of(context).pushNamed('/home'),
        text3: text3,
      );
    }
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text('Choose your business',
              style: TextStyle(
                  fontSize: 16, fontWeight: FontWeight.w700, color: text)),
          const SizedBox(height: 4),
          Text('Workspaces you are authorized to view.',
              style: TextStyle(fontSize: 12, color: text3)),
          const SizedBox(height: 14),
          for (final w in _workspaces)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Material(
                color: card,
                borderRadius: BorderRadius.circular(12),
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => _selectWorkspace(w),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: border),
                    ),
                    child: Row(
                      children: <Widget>[
                        Icon(Icons.business, size: 18, color: text2),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            _nameOrDash(w['name']),
                            style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                                color: text),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Icon(Icons.chevron_right, size: 18, color: text3),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _dashboardBody(
      Color card, Color text, Color text2, Color text3, Color border) {
    final data = _overview;
    if (data == null) return const SizedBox.shrink();
    final workspaceName = _nameOrDash(_selectedWorkspace?['name']);

    Widget statCard(String label, String value, String sub, Color accent) =>
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: card,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(value,
                  style: TextStyle(
                      fontSize: 19,
                      fontWeight: FontWeight.w700,
                      color: accent)),
              const SizedBox(height: 4),
              Text(label, style: TextStyle(fontSize: 12, color: text2)),
              const SizedBox(height: 2),
              Text(sub, style: TextStyle(fontSize: 10, color: text3)),
            ],
          ),
        );

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 110),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(workspaceName,
              style: TextStyle(
                  fontSize: 16, fontWeight: FontWeight.w700, color: text)),
          const SizedBox(height: 2),
          Text('Workspace overview',
              style: TextStyle(fontSize: 12, color: text3)),
          const SizedBox(height: 14),
          BookingButton(
            label: OrderLocalizations.of(context).invitationsAndBookings,
            color: AppColors.accent,
            onPressed: () => Navigator.of(context).pushNamed(
              '/business/bookings',
              arguments: _selectedWorkspace,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: <Widget>[
              Expanded(
                child: statCard(
                    "Today's Appointments",
                    '${data.todayAppointments}',
                    '${data.upcomingAppointments.length} upcoming',
                    AppColors.primary),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: statCard('Pending Quotes', '${data.pendingQuotes}',
                    'Awaiting response', AppColors.warn),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: <Widget>[
              Expanded(
                child: statCard(
                    'Revenue This Month',
                    _formatCadMinor(data.revenueThisMonthMinor),
                    '${data.activeOrders} active orders',
                    AppColors.secondary),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: statCard('Staff Members', '${data.staff.length}',
                    'Workspace members', AppColors.purple),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _sectionTitle('Upcoming Appointments', text2),
          if (data.upcomingAppointments.isEmpty)
            _emptyCard('No upcoming appointments.', card, border, text3)
          else
            for (final apt in data.upcomingAppointments.take(5))
              _appointmentRow(apt, card, border, text, text2, text3),
          const SizedBox(height: 16),
          _sectionTitle('Recent Orders', text2),
          if (data.recentOrders.isEmpty)
            _emptyCard('No recent orders.', card, border, text3)
          else
            for (final order in data.recentOrders.take(5))
              _orderRow(order, card, border, text, text2, text3),
          const SizedBox(height: 16),
          _sectionTitle('Staff', text2),
          if (data.staff.isEmpty)
            _emptyCard('No staff yet.', card, border, text3)
          else
            for (final member in data.staff.take(5))
              _staffRow(member, card, border, text, text2, text3),
        ],
      ),
    );
  }

  Widget _sectionTitle(String title, Color text2) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(title,
            style: TextStyle(
                fontSize: 13, fontWeight: FontWeight.w600, color: text2)),
      );

  Widget _emptyCard(String message, Color card, Color border, Color text3) =>
      Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: card,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: border),
        ),
        child: Text(message,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: text3)),
      );

  Widget _appointmentRow(Map<String, dynamic> apt, Color card, Color border,
      Color text, Color text2, Color text3) {
    final status = apt['status'] is String ? apt['status'] as String : '';
    final statusColor =
        status.isEmpty ? AppColors.text3 : _statusColor(status);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: border),
      ),
      child: Row(
        children: <Widget>[
          Container(
            width: 3,
            height: 34,
            decoration: BoxDecoration(
              color: statusColor,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 10),
          SizedBox(
            width: 44,
            child: Text(_timeLabel(apt['scheduledAt']),
                style: TextStyle(fontSize: 11, color: text3)),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(_nameOrDash(apt['customerName']),
                    style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: text),
                    overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Text(_nameOrDash(apt['title']),
                    style: TextStyle(fontSize: 11, color: text2),
                    overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
          const SizedBox(width: 8),
          if (status.isNotEmpty)
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: statusColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(_statusLabel(status),
                  style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      color: statusColor)),
            ),
        ],
      ),
    );
  }

  Widget _orderRow(Map<String, dynamic> order, Color card, Color border,
      Color text, Color text2, Color text3) {
    final status = order['status'] is String ? order['status'] as String : '';
    final statusColor =
        status.isEmpty ? AppColors.text3 : _statusColor(status);
    final descRaw = order['description'];
    final description = descRaw is String && descRaw.trim().isNotEmpty
        ? descRaw
        : _dateLabel(order['createdAt']);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: border),
      ),
      child: Row(
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(_nameOrDash(order['title']),
                    style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: text),
                    overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Text(description,
                    style: TextStyle(fontSize: 11, color: text3),
                    overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
          const SizedBox(width: 8),
          // NOTE: recentOrders totals carry no per-row currency, so amounts
          // are omitted rather than assumed CAD.
          if (status.isNotEmpty)
            Text(_statusLabel(status),
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: statusColor)),
        ],
      ),
    );
  }

  Widget _staffRow(Map<String, dynamic> member, Color card, Color border,
      Color text, Color text2, Color text3) {
    final role = member['role'] is String ? member['role'] as String : '';
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: border),
      ),
      child: Row(
        children: <Widget>[
          CircleAvatar(
            radius: 14,
            backgroundColor: AppColors.primary.withValues(alpha: 0.12),
            child: const Icon(Icons.person_outline,
                size: 16, color: AppColors.primary),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(_nameOrDash(_staffName(member)),
                style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: text),
                overflow: TextOverflow.ellipsis),
          ),
          const SizedBox(width: 8),
          if (role.isNotEmpty)
            Text(role.replaceAll('_', ' '),
                style: TextStyle(fontSize: 11, color: text2)),
        ],
      ),
    );
  }
}
