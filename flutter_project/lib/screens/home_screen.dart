import 'package:flutter/material.dart';

import '../services/auth_service.dart';
import '../widgets/flutter_app_scaffold.dart';
import 'home/home_screen.dart';

/// Default `/home` route — thin role-aware wrapper around the existing
/// API-backed [FlutterHomeScreen] rendered inside the shared
/// [FlutterAppScaffold] chrome (Home / Explorer / Activity bottom
/// navigation, with the provider-only Business tab).
///
/// The previous legacy home fabricated a greeting name, weather, Vaughan
/// news/events and interaction stats; this wrapper owns no content of its
/// own — all content comes from the home APIs via [FlutterHomeScreen].
/// Business tab visibility keeps the exact provider-only role check the
/// legacy screen used — no owner/admin expansion.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _showBizTab = false;

  @override
  void initState() {
    super.initState();
    _checkRole();
  }

  Future<void> _checkRole() async {
    try {
      final role = await AuthService().getUserRole();
      if (!mounted) return;
      setState(() {
        _showBizTab = role != null && role.toLowerCase() == 'provider';
      });
    } catch (_) {
      // Role lookup is best-effort chrome; never grant the Business tab on
      // failure (provider-only, exactly as the legacy screen behaved).
    }
  }

  @override
  Widget build(BuildContext context) {
    return FlutterAppScaffold(
      showBottomNav: true,
      currentTab: 'home',
      showBizTab: _showBizTab,
      child: const FlutterHomeScreen(),
    );
  }
}
