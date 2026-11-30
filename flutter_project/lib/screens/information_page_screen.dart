import 'package:flutter/material.dart';

import '../services/api_service.dart';
import '../theme/app_theme.dart';

/// Public CMS informational screen used by the Profile support section.
///
/// Renders server-managed content (GET /api/pages/:slug) as selectable
/// plain text. Literal HTML in the CMS body is displayed as text only —
/// it is never interpreted or executed. Slugs are whitelisted at the
/// screen boundary: an unknown slug is rejected locally without any
/// network request.
class InformationPageScreen extends StatefulWidget {
  const InformationPageScreen({
    super.key,
    required this.slug,
    this.pageLoader,
  });

  /// CMS page slug to fetch (must be in [allowedSlugs]).
  final String slug;

  /// Injectable read-only page loader for tests. Defaults to
  /// [ApiService.get] with the exact same `/pages/:slug` path contract.
  final Future<Map<String, dynamic>> Function(String path)? pageLoader;

  /// Slugs the backend is allowed to serve. Terms and Privacy are drafts
  /// server-side and show "not published yet" until an admin publishes.
  static const Set<String> allowedSlugs = {
    'about',
    'contact',
    'terms',
    'privacy',
  };

  @override
  State<InformationPageScreen> createState() => _InformationPageScreenState();
}

enum _InfoPageStatus { loading, loaded, notPublished, error }

class _InformationPageScreenState extends State<InformationPageScreen> {
  _InfoPageStatus _status = _InfoPageStatus.loading;
  String _title = '';
  String _content = '';
  String _lastEdit = '';
  String _errorMessage = 'Something went wrong. Please try again.';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    // Whitelist at the boundary: reject invalid slugs locally, no request.
    if (!InformationPageScreen.allowedSlugs.contains(widget.slug)) {
      if (!mounted) return;
      setState(() {
        _status = _InfoPageStatus.notPublished;
        _title = '';
        _content = '';
        _lastEdit = '';
      });
      return;
    }
    if (!mounted) return;
    setState(() => _status = _InfoPageStatus.loading);
    final loader = widget.pageLoader;
    try {
      final result = loader != null
          ? await loader('/pages/${widget.slug}')
          : await ApiService().get('/pages/${widget.slug}');
      if (!mounted) return;
      final data = result['data'];
      if (data is! Map<String, dynamic>) {
        setState(() {
          _status = _InfoPageStatus.error;
          _errorMessage = 'Unexpected response from the server.';
        });
        return;
      }
      setState(() {
        _status = _InfoPageStatus.loaded;
        _title = (data['title'] as String?) ?? '';
        _content = (data['content'] as String?) ?? '';
        _lastEdit = (data['lastEdit'] as String?) ?? '';
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        if (error.statusCode == 404) {
          _status = _InfoPageStatus.notPublished;
        } else {
          _status = _InfoPageStatus.error;
          _errorMessage = error.message.isNotEmpty
              ? error.message
              : 'Something went wrong. Please try again.';
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _status = _InfoPageStatus.error;
        _errorMessage =
            'Network error. Please check your connection and try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Neighborly'),
        automaticallyImplyLeading: true,
      ),
      body: switch (_status) {
        _InfoPageStatus.loading => Center(
            child: Semantics(
              label: 'Loading page',
              child: const CircularProgressIndicator(),
            ),
          ),
        _InfoPageStatus.notPublished => const Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.lock_outline, size: 40, color: AppColors.text3),
                  SizedBox(height: 12),
                  Text(
                    'This page is not published yet.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 15, color: AppColors.text2),
                  ),
                ],
              ),
            ),
          ),
        _InfoPageStatus.error => Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline, size: 40, color: AppColors.red),
                  const SizedBox(height: 12),
                  Text(
                    _errorMessage,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 15, color: AppColors.text2),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    key: const ValueKey('info-page-retry'),
                    onPressed: _load,
                    child: const Text('Retry'),
                  ),
                ],
              ),
            ),
          ),
        _InfoPageStatus.loaded => ListView(
            padding: const EdgeInsets.all(18),
            children: [
              Text(
                _title,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: AppColors.text,
                ),
              ),
              if (_lastEdit.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  'Last updated $_lastEdit',
                  style: const TextStyle(fontSize: 12, color: AppColors.text3),
                ),
              ],
              const SizedBox(height: 14),
              SelectableText(
                _content,
                semanticsLabel: _content,
                style: const TextStyle(
                  fontSize: 15,
                  height: 1.5,
                  color: AppColors.text,
                ),
              ),
            ],
          ),
      },
    );
  }
}