import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';

/// Kolom cari nama faskes. Pencarian berjalan otomatis setelah jeda mengetik.
class RadarNameSearchField extends StatefulWidget {
  const RadarNameSearchField({
    super.key,
    required this.initialValue,
    required this.onSearch,
    this.enabled = true,
    this.debounce = const Duration(milliseconds: 400),
  });

  final String initialValue;
  final ValueChanged<String> onSearch;
  final bool enabled;
  final Duration debounce;

  @override
  State<RadarNameSearchField> createState() => _RadarNameSearchFieldState();
}

class _RadarNameSearchFieldState extends State<RadarNameSearchField> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.initialValue,
  );
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _schedule(String value) {
    _timer?.cancel();
    _timer = Timer(widget.debounce, () => widget.onSearch(value));
    setState(() {});
  }

  void _clear() {
    _controller.clear();
    _timer?.cancel();
    widget.onSearch('');
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      key: const Key('radar-name-search'),
      controller: _controller,
      enabled: widget.enabled,
      maxLength: 60,
      textInputAction: TextInputAction.search,
      onChanged: _schedule,
      onSubmitted: (value) {
        _timer?.cancel();
        widget.onSearch(value);
      },
      style: AppTypography.bodyMedium,
      decoration: InputDecoration(
        counterText: '',
        hintText: 'Cari nama rumah sakit, klinik, atau apotek',
        prefixIcon: const Icon(Icons.search_rounded),
        suffixIcon: _controller.text.isEmpty
            ? null
            : IconButton(
                tooltip: 'Hapus pencarian',
                onPressed: _clear,
                icon: const Icon(Icons.close_rounded),
              ),
        filled: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        isDense: true,
      ),
    );
  }
}
