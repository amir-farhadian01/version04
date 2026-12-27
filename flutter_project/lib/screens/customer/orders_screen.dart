import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../services/api_service.dart';
import '../../widgets/cached_list_view.dart';
import '../../l10n/order_localizations.dart';

/// Orders screen with Active and Completed tabs.
///
class CustomerOrdersScreen extends StatefulWidget {
  final Future<Map<String, dynamic>> Function()? loadActiveOrders;
  final Future<Map<String, dynamic>> Function()? loadCompletedOrders;

  const CustomerOrdersScreen({
    super.key,
    this.loadActiveOrders,
    this.loadCompletedOrders,
  });

  @override
  State<CustomerOrdersScreen> createState() => _CustomerOrdersScreenState();
}

class _CustomerOrdersScreenState extends State<CustomerOrdersScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final ApiService _api = ApiService();

  bool _loading = true;
  bool _loadError = false;
  List<Map<String, dynamic>> _activeOrders = [];
  List<Map<String, dynamic>> _completedOrders = [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadOrders();
  }

  bool? _wasShown;

  /// Loads again when this page comes back, also after a detail page that was
  /// replaced by another one.
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final shown = ModalRoute.isCurrentOf(context) ?? true;
    if (shown && _wasShown == false) _loadOrders();
    _wasShown = shown;
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadOrders() async {
    setState(() {
      _loading = true;
      _loadError = false;
    });
    try {
      final lists = await Future.wait([
        (widget.loadActiveOrders ?? _api.getActiveOrders)(),
        (widget.loadCompletedOrders ?? _api.getCompletedOrders)(),
      ]);
      final active = (lists[0]['items'] as List).cast<Map<String, dynamic>>();
      final completed = (lists[1]['items'] as List)
          .cast<Map<String, dynamic>>();
      if (!mounted) return;
      setState(() {
        _activeOrders = active;
        _completedOrders = completed;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadError = true);
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final strings = OrderLocalizations.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? AppColors.bg : AppColorsLight.bg;
    final text = isDark ? AppColors.text : AppColorsLight.text;
    final text3 = isDark ? AppColors.text3 : AppColorsLight.text3;
    final border = isDark ? AppColors.border : AppColorsLight.border;

    return Container(
      color: bg,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(12, 2, 16, 2),
            decoration: BoxDecoration(
              color: bg,
              border: Border(bottom: BorderSide(color: border)),
            ),
            child: Row(
              children: [
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                  icon: const Icon(Icons.arrow_back, size: 20),
                  style:
                      IconButton.styleFrom(
                        foregroundColor: text3,
                        minimumSize: const Size.square(36),
                        fixedSize: const Size.square(36),
                        padding: EdgeInsets.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ).copyWith(
                        side: WidgetStateProperty.resolveWith(
                          (states) => states.contains(WidgetState.focused)
                              ? BorderSide(color: text, width: 2)
                              : BorderSide.none,
                        ),
                      ),
                ),
                Text(
                  strings.orders,
                  style: TextStyle(
                    fontFamily: 'Space Grotesk',
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: text,
                  ),
                ),
              ],
            ),
          ),
          TabBar(
            controller: _tabController,
            indicator: BoxDecoration(
              color: AppColors.primary,
              borderRadius: BorderRadius.circular(8),
            ),
            indicatorSize: TabBarIndicatorSize.tab,
            labelColor: Colors.white,
            unselectedLabelColor: text3,
            labelStyle: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
            unselectedLabelStyle: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
            dividerColor: Colors.transparent,
            tabs: [
              Tab(text: strings.active),
              Tab(text: strings.completed),
            ],
          ),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildOrderList(_activeOrders, strings.noActiveOrders),
                _buildOrderList(_completedOrders, strings.noCompletedOrders),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOrderList(List<Map<String, dynamic>> orders, String emptyMsg) {
    final strings = OrderLocalizations.of(context);
    if (_loadError) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(strings.couldNotLoadOrders),
            TextButton(onPressed: _loadOrders, child: Text(strings.retry)),
          ],
        ),
      );
    }
    return CachedListView(
      itemCount: orders.length,
      isLoading: _loading,
      loadingWidget: const Center(child: CircularProgressIndicator()),
      emptyWidget: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.receipt_long, size: 48, color: AppColors.text3),
            const SizedBox(height: 12),
            Text(
              emptyMsg,
              style: const TextStyle(fontSize: 13, color: AppColors.text3),
            ),
          ],
        ),
      ),
      padding: const EdgeInsets.all(14),
      itemBuilder: (ctx, i) {
        final o = orders[i];
        return _orderCard(o);
      },
    );
  }

  Widget _orderCard(Map<String, dynamic> order) {
    final strings = OrderLocalizations.of(context);
    final id = order['id'] as String? ?? '';
    final service =
        order['serviceName'] as String? ??
        order['title'] as String? ??
        (order['serviceCatalog'] as Map?)?['name'] as String? ??
        'Service';
    final provider = order['providerName'] as String? ?? '';
    final status = order['status'] as String? ?? 'pending';
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final badgeBackground = status == 'contracted'
        ? (isDark ? AppColors.bg3 : AppColorsLight.bg3)
        : _statusBg(status);
    final badgeText = status == 'contracted'
        ? (isDark ? AppColors.text : AppColorsLight.text)
        : _statusColor(status);
    // The list API does not publish an agreed amount. Keep an explicit
    // legacy total only; price, budget and package pricing are not a total.
    final total = order['total'];
    final displayTotal = total is num && total.isFinite && total >= 0
        ? total.toStringAsFixed(total % 1 == 0 ? 0 : 2)
        : null;
    final date = order['scheduledDate'] as String?;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextButton(
        onPressed: () => Navigator.pushNamed(
          context,
          '/customer/order-detail',
          arguments: id,
        ),
        style:
            TextButton.styleFrom(
              backgroundColor: AppColors.card,
              padding: const EdgeInsets.all(14),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ).copyWith(
              side: WidgetStateProperty.resolveWith(
                (states) => states.contains(WidgetState.focused)
                    ? const BorderSide(color: AppColors.text, width: 2)
                    : const BorderSide(color: AppColors.border),
              ),
            ),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: _statusBg(status),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                _statusIcon(status),
                size: 20,
                color: _statusColor(status),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    service,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.text,
                    ),
                  ),
                  if (provider.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      provider,
                      style: const TextStyle(
                        fontSize: 11,
                        color: AppColors.text3,
                      ),
                    ),
                  ],
                  if (date != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      date,
                      style: const TextStyle(
                        fontSize: 10,
                        color: AppColors.text3,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (displayTotal != null) ...[
                  Text(
                    '\$$displayTotal',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                      fontFamily: 'Space Grotesk',
                    ),
                  ),
                  const SizedBox(height: 4),
                ],
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: badgeBackground,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    strings.orderStatusLabel(status),
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      color: badgeText,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Color _statusColor(String s) {
    switch (s) {
      case 'active':
      case 'confirmed':
        return AppColors.primary;
      case 'pending':
      case 'draft':
        return AppColors.warn;
      case 'completed':
      case 'done':
        return AppColors.secondary;
      default:
        return AppColors.text3;
    }
  }

  Color _statusBg(String s) {
    switch (s) {
      case 'active':
      case 'confirmed':
        return AppColors.primary.withValues(alpha: 0.15);
      case 'pending':
      case 'draft':
        return AppColors.warn.withValues(alpha: 0.15);
      case 'completed':
      case 'done':
        return AppColors.secondary.withValues(alpha: 0.15);
      default:
        return AppColors.bg3;
    }
  }

  IconData _statusIcon(String s) {
    switch (s) {
      case 'active':
        return Icons.play_arrow;
      case 'confirmed':
        return Icons.check_circle;
      case 'pending':
        return Icons.hourglass_empty;
      case 'completed':
      case 'done':
        return Icons.task_alt;
      default:
        return Icons.circle;
    }
  }
}
