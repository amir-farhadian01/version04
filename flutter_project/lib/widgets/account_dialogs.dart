import 'dart:async';

import 'package:flutter/material.dart';

import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../theme/app_theme.dart';

/// Name, email, phone and username. Only what changed is sent, and the dialog
/// stays open with the reason when the server refuses something. Closes with
/// true once something was saved.
class EditProfileDialog extends StatefulWidget {
  final Map<String, dynamic> user;
  final String displayName;

  const EditProfileDialog({
    super.key,
    required this.user,
    required this.displayName,
  });

  @override
  State<EditProfileDialog> createState() => _EditProfileDialogState();
}

class _EditProfileDialogState extends State<EditProfileDialog> {
  final ApiService _api = ApiService();
  late final Map<String, String> _saved = <String, String>{
    'name': widget.displayName,
    'email': _text('email'),
    'phone': _text('phone'),
    'username': _text('username'),
  };
  late final Map<String, TextEditingController> _fields =
      <String, TextEditingController>{
        for (final entry in _saved.entries)
          entry.key: TextEditingController(text: entry.value),
      };
  final Map<String, String> _errors = <String, String>{};
  final _password = TextEditingController();
  Timer? _debounce;
  String? _usernameHint;
  bool _saving = false;
  bool _savedSomething = false;

  String _text(String key) => widget.user[key] as String? ?? '';
  String _value(String field) => _fields[field]!.text.trim();

  @override
  void dispose() {
    _debounce?.cancel();
    _password.dispose();
    for (final controller in _fields.values) {
      controller.dispose();
    }
    super.dispose();
  }

  void _checkUsername(String _) {
    _debounce?.cancel();
    final username = _value('username');
    setState(() {
      _errors.remove('username');
      _usernameHint = null;
    });
    if (username.isEmpty || username == _saved['username']) return;
    _debounce = Timer(const Duration(milliseconds: 500), () async {
      try {
        final check = await _api.validateUsername(username);
        if (!mounted || username != _value('username')) return;
        final suggestion = check['suggestion'];
        setState(() {
          if (check['available'] == true) {
            final normalized = check['normalized'];
            _usernameHint = normalized is String && normalized != username
                ? 'Free. It will be saved as $normalized.'
                : 'This username is free.';
          } else if (check['error'] != null) {
            _errors['username'] = 'Use 3 to 30 letters, numbers or dashes.';
          } else {
            _errors['username'] =
                'This username is taken.${suggestion is String ? ' Try $suggestion.' : ''}';
          }
        });
      } catch (_) {
        // Saving asks the server again.
      }
    });
  }

  Future<void> _save() async {
    final next = <String, String>{
      for (final field in _saved.keys) field: _value(field),
    };
    final problems = <String, String>{
      if (next['name']!.length < 2) 'name': 'Use at least 2 characters.',
      if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$').hasMatch(next['email']!))
        'email': 'Enter a valid email address.',
      if (next['username']!.isEmpty && _saved['username']!.isNotEmpty)
        'username': 'Enter a username.',
      if (next['email'] != _saved['email'] && _password.text.isEmpty)
        'password': 'Enter your password to change the email.',
    };
    if (problems.isNotEmpty) {
      setState(() {
        _errors
          ..clear()
          ..addAll(problems);
      });
      return;
    }

    final send = <String, Future<Object?> Function()>{
      'name': () => _api.put('/auth/me', body: {'displayName': next['name']}),
      'email': () => _api.put(
        '/auth/me/email',
        body: {'email': next['email'], 'currentPassword': _password.text},
      ),
      'phone': () => _api.put('/auth/me/phone', body: {'phone': next['phone']}),
      'username': () => _api.updateUsername(next['username']!),
    };
    setState(() {
      _saving = true;
      _errors.clear();
    });
    for (final field in send.keys) {
      if (next[field] == _saved[field]) continue;
      try {
        final answer = await send[field]!();
        // The server writes a username its own way: `sam-lee` for `Sam Lee`.
        final username = answer is Map ? answer['newUsername'] : null;
        _saved[field] = username is String ? username : next[field]!;
        if (username is String) _fields[field]!.text = username;
        _savedSomething = true;
      } catch (error) {
        if (error is ApiException && error.body['code'] == 'WRONG_PASSWORD') {
          problems['password'] =
              'This is not your password, so the email is not changed.';
          continue;
        }
        problems[field] = error is ApiException
            ? error.message
            : 'Could not connect. Please try again.';
      }
    }
    if (!mounted) return;
    if (problems.isEmpty) {
      Navigator.pop(context, _savedSomething);
      return;
    }
    setState(() {
      _saving = false;
      _errors.addAll(problems);
    });
  }

  @override
  Widget build(BuildContext context) {
    return AccountDialog(
      title: 'Edit Profile',
      action: 'Save',
      busy: _saving,
      onCancel: () => Navigator.pop(context, _savedSomething),
      onSubmit: _save,
      children: [
        AccountField(
          label: 'Name',
          controller: _fields['name']!,
          error: _errors['name'],
        ),
        AccountField(
          label: 'Email',
          controller: _fields['email']!,
          error: _errors['email'],
          keyboardType: TextInputType.emailAddress,
          enabled: widget.user['hasPassword'] != false,
          helper: widget.user['hasPassword'] == false
              ? 'It comes from your Google or Apple sign-in.'
              : null,
          onChanged: (_) => setState(() => _errors.remove('email')),
        ),
        if (_value('email') != _saved['email'])
          AccountField(
            label: 'Your password',
            controller: _password,
            error: _errors['password'],
            helper: 'Needed to change the email.',
            obscure: true,
          ),
        AccountField(
          label: 'Phone (optional)',
          controller: _fields['phone']!,
          error: _errors['phone'],
          keyboardType: TextInputType.phone,
        ),
        AccountField(
          label: 'Username',
          controller: _fields['username']!,
          error: _errors['username'],
          helper: _usernameHint,
          onChanged: _checkUsername,
        ),
      ],
    );
  }
}

/// Closes with true once the other devices were signed out.
class SignOutOthersDialog extends StatefulWidget {
  const SignOutOthersDialog({super.key});

  @override
  State<SignOutOthersDialog> createState() => _SignOutOthersDialogState();
}

class _SignOutOthersDialogState extends State<SignOutOthersDialog> {
  bool _sending = false;
  String? _error;

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await AuthService().logoutOthers();
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _sending = false;
        _error = error is ApiException
            ? error.message
            : 'Could not connect. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AccountDialog(
      title: 'Sign out other devices',
      action: 'Sign out',
      busy: _sending,
      onCancel: () => Navigator.pop(context),
      onSubmit: _send,
      children: [
        const Text(
          'You stay signed in here. Every other phone and computer is signed out within 15 minutes.',
          style: TextStyle(color: AppColors.text2, fontSize: 14),
        ),
        if (_error != null)
          Text(
            _error!,
            style: const TextStyle(color: AppColors.red, fontSize: 14),
          ),
      ],
    );
  }
}

/// Closes with true once the password was changed.
class ChangePasswordDialog extends StatefulWidget {
  const ChangePasswordDialog({super.key});

  @override
  State<ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<ChangePasswordDialog> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  String? _currentError;
  String? _nextError;
  String? _confirmError;
  bool _saving = false;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _currentError = _current.text.isEmpty
          ? 'Enter your current password.'
          : null;
      _nextError = _next.text.length < 8 ? 'Use at least 8 characters.' : null;
      _confirmError = _confirm.text != _next.text
          ? 'Passwords don’t match.'
          : null;
    });
    if (_currentError != null || _nextError != null || _confirmError != null) {
      return;
    }
    setState(() => _saving = true);
    try {
      await AuthService().changePassword(_current.text, _next.text);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        if (error is ApiException && error.body['code'] == 'WRONG_PASSWORD') {
          _currentError = 'This is not your current password.';
        } else {
          _nextError = error is ApiException
              ? error.message
              : 'Could not connect. Please try again.';
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AccountDialog(
      title: 'Change password',
      action: 'Change password',
      busy: _saving,
      onCancel: () => Navigator.pop(context),
      onSubmit: _save,
      children: [
        const Text(
          'You stay signed in here and are signed out on your other devices.',
          style: TextStyle(color: AppColors.text2, fontSize: 14),
        ),
        AccountField(
          label: 'Current password',
          controller: _current,
          error: _currentError,
          obscure: true,
        ),
        AccountField(
          label: 'New password',
          controller: _next,
          error: _nextError,
          obscure: true,
        ),
        AccountField(
          label: 'Confirm new password',
          controller: _confirm,
          error: _confirmError,
          obscure: true,
        ),
      ],
    );
  }
}

/// Asks for the email address of a reset link.
class ForgotPasswordDialog extends StatefulWidget {
  final String email;

  const ForgotPasswordDialog({super.key, this.email = ''});

  @override
  State<ForgotPasswordDialog> createState() => _ForgotPasswordDialogState();
}

class _ForgotPasswordDialogState extends State<ForgotPasswordDialog> {
  late final _email = TextEditingController(
    text: widget.email.contains('@') ? widget.email : '',
  );
  String? _error;
  bool _sending = false;
  bool _sent = false;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final email = _email.text.trim();
    if (!email.contains('@')) {
      setState(() => _error = 'Enter the email you signed up with.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await AuthService().forgotPassword(email);
      if (mounted) setState(() => _sent = true);
    } catch (error) {
      if (!mounted) return;
      setState(
        () => _error = error is ApiException
            ? error.message
            : 'Could not connect. Please try again.',
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AccountDialog(
      title: _sent ? 'Check your inbox' : 'Reset your password',
      action: _sent ? 'Done' : 'Send reset link',
      busy: _sending,
      onCancel: _sent ? null : () => Navigator.pop(context),
      onSubmit: _sent ? () => Navigator.pop(context) : _send,
      children: [
        if (_sent)
          Text(
            'If an account exists for ${_email.text.trim()}, we’ve sent a link to reset your password. It expires in 15 minutes.',
            style: const TextStyle(color: AppColors.text2, fontSize: 15),
          )
        else
          AccountField(
            label: 'Email',
            controller: _email,
            error: _error,
            keyboardType: TextInputType.emailAddress,
          ),
      ],
    );
  }
}

/// The frame of the account dialogs.
class AccountDialog extends StatelessWidget {
  final String title;
  final String action;
  final bool busy;
  final VoidCallback? onCancel;
  final VoidCallback onSubmit;
  final List<Widget> children;

  const AccountDialog({
    super.key,
    required this.title,
    required this.action,
    required this.busy,
    required this.onCancel,
    required this.onSubmit,
    required this.children,
  });

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.card,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: Text(
        title,
        style: const TextStyle(
          color: AppColors.text,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 360,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 14,
            children: children,
          ),
        ),
      ),
      actions: [
        if (onCancel != null)
          TextButton(
            onPressed: busy ? null : onCancel,
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.text2),
            ),
          ),
        ElevatedButton(
          onPressed: busy ? null : onSubmit,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.white,
            minimumSize: const Size(0, 48),
          ),
          child: busy
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : Text(action),
        ),
      ],
    );
  }
}

/// A field with its label above it and its reason below it.
class AccountField extends StatelessWidget {
  final String label;
  final TextEditingController controller;
  final String? error;
  final String? helper;
  final bool obscure;
  final bool enabled;
  final TextInputType? keyboardType;
  final ValueChanged<String>? onChanged;

  /// The label is its key, so a field that comes or goes does not move the others.
  AccountField({
    required this.label,
    required this.controller,
    this.error,
    this.helper,
    this.obscure = false,
    this.enabled = true,
    this.keyboardType,
    this.onChanged,
  }) : super(key: ValueKey<String>(label));

  @override
  Widget build(BuildContext context) {
    OutlineInputBorder border(Color color) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(10),
      borderSide: BorderSide(color: color),
    );
    return TextField(
      controller: controller,
      enabled: enabled,
      obscureText: obscure,
      keyboardType: keyboardType,
      autocorrect: false,
      onChanged: onChanged,
      style: const TextStyle(color: AppColors.text, fontSize: 16),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppColors.text2),
        errorText: error,
        errorMaxLines: 3,
        helperText: helper,
        helperMaxLines: 2,
        helperStyle: const TextStyle(color: AppColors.text2),
        filled: true,
        fillColor: AppColors.bg,
        enabledBorder: border(AppColors.border2),
        focusedBorder: border(AppColors.primary),
        errorBorder: border(AppColors.red),
        focusedErrorBorder: border(AppColors.red),
      ),
    );
  }
}
