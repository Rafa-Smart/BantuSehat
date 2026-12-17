import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../controllers/medical_profile_wizard_controller.dart';

class MedicalProfileTagSelector extends StatefulWidget {
  const MedicalProfileTagSelector({
    super.key,
    required this.controller,
    required this.kind,
    required this.label,
    required this.hint,
    required this.values,
    required this.onChanged,
  });

  final MedicalProfileWizardController controller;
  final String kind;
  final String label;
  final String hint;
  final List<String> values;
  final ValueChanged<List<String>> onChanged;

  @override
  State<MedicalProfileTagSelector> createState() =>
      _MedicalProfileTagSelectorState();
}

class _MedicalProfileTagSelectorState extends State<MedicalProfileTagSelector> {
  final _input = TextEditingController();
  Timer? _debounce;
  int _requestId = 0;
  List<String> _suggestions = const [];

  @override
  void initState() {
    super.initState();
    _loadSuggestions('');
  }

  @override
  void didUpdateWidget(covariant MedicalProfileTagSelector oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.kind != widget.kind) {
      _debounce?.cancel();
      _requestId++;
      _input.clear();
      _suggestions = const [];
      _loadSuggestions('');
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _input.dispose();
    super.dispose();
  }

  Future<void> _loadSuggestions(String query) async {
    final requestId = ++_requestId;
    try {
      final items = await widget.controller.repository.suggest(
        widget.kind,
        query: query,
      );
      if (mounted && requestId == _requestId) {
        setState(() => _suggestions = items);
      }
    } catch (_) {
      if (mounted && requestId == _requestId) {
        setState(() => _suggestions = const []);
      }
    }
  }

  void _add(String raw) {
    final value = raw.trim();
    if (value.isEmpty) return;
    final exists = widget.values.any(
      (item) => item.toLowerCase() == value.toLowerCase(),
    );
    if (!exists) widget.onChanged([...widget.values, value]);
    _debounce?.cancel();
    _input.clear();
    _loadSuggestions('');
  }

  @override
  Widget build(BuildContext context) {
    final available = _suggestions.where(
      (item) => !widget.values.any(
        (selected) => selected.toLowerCase() == item.toLowerCase(),
      ),
    );

    final input = TextField(
      controller: _input,
      textInputAction: TextInputAction.done,
      decoration: InputDecoration(
        labelText: widget.label,
        hintText: widget.hint,
        prefixIcon: const Icon(Icons.search_rounded),
        filled: true,
        fillColor: AppColors.surfaceOff,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
      ),
      onSubmitted: _add,
      onChanged: (query) {
        _debounce?.cancel();
        _debounce = Timer(
          const Duration(milliseconds: 300),
          () => _loadSuggestions(query),
        );
      },
    );

    final addButton = FilledButton.icon(
      onPressed: () => _add(_input.text),
      icon: const Icon(Icons.add_rounded, size: 18),
      label: const Text('Tambah'),
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.navy800,
        foregroundColor: Colors.white,
        minimumSize: const Size(110, 50),
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth < 380) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [input, const SizedBox(height: 10), addButton],
              );
            }
            return Row(
              children: [
                Expanded(child: input),
                const SizedBox(width: 10),
                addButton,
              ],
            );
          },
        ),
        if (widget.values.isNotEmpty) ...[
          const SizedBox(height: 18),
          Text(
            'Ditambahkan',
            style: Theme.of(context).textTheme.labelLarge
                ?.copyWith(color: AppColors.navy800),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final item in widget.values)
                InputChip(
                  label: Text(item),
                  backgroundColor: AppColors.sky100,
                  side: const BorderSide(color: AppColors.sky200),
                  onDeleted: () => widget.onChanged(
                    widget.values.where((value) => value != item).toList(),
                  ),
                ),
            ],
          ),
        ],
        if (available.isNotEmpty) ...[
          const SizedBox(height: 20),
          Text(
            'Pilihan cepat',
            style: Theme.of(context).textTheme.labelLarge
                ?.copyWith(color: AppColors.textMuted),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final item in available)
                ActionChip(
                  label: Text(item),
                  backgroundColor: AppColors.surfaceOff,
                  side: const BorderSide(color: AppColors.sky200),
                  onPressed: () => _add(item),
                ),
            ],
          ),
        ],
      ],
    );
  }
}
