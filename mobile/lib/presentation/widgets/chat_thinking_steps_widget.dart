import 'dart:async';

import 'package:flutter/material.dart';

import '../../domain/entities/chat_entity.dart';

/// Kalimat bergantian saat server belum mengirim langkah nyata (gaya "sedang berpikir" aplikasi chat modern).
const List<String> kThinkingPhrases = [
  'Berpikir…',
  'Membaca keluhan Anda…',
  'Memeriksa sumber medis…',
  'Menimbang tingkat urgensi…',
  'Menyusun jawaban…',
];

/// Status berpikir tanpa kartu: satu baris teks berkilau yang berganti-ganti selama AI bekerja,
/// lalu menjadi ringkasan "Proses analisis" yang bisa dibuka. Langkah nyata tampil sebagai garis waktu polos.
class ChatThinkingStepsWidget extends StatefulWidget {
  final List<ChatThinkingStepEntity> steps;
  final bool isStreaming;

  const ChatThinkingStepsWidget({
    super.key,
    required this.steps,
    this.isStreaming = false,
  });

  @override
  State<ChatThinkingStepsWidget> createState() =>
      _ChatThinkingStepsWidgetState();
}

class _ChatThinkingStepsWidgetState extends State<ChatThinkingStepsWidget>
    with SingleTickerProviderStateMixin {
  static const _muted = Color(0xFF64748B);
  bool? _userExpanded;
  int _phrase = 0;
  Timer? _rotation;
  late final AnimationController _shimmer = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1800),
  );

  @override
  void initState() {
    super.initState();
    _syncAnimations();
  }

  @override
  void didUpdateWidget(covariant ChatThinkingStepsWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    _syncAnimations();
  }

  void _syncAnimations() {
    if (widget.isStreaming) {
      _rotation ??= Timer.periodic(const Duration(milliseconds: 2200), (_) {
        if (mounted) {
          setState(() => _phrase = (_phrase + 1) % kThinkingPhrases.length);
        }
      });
      if (!_shimmer.isAnimating && !_reduceMotion) {
        _shimmer.repeat();
      }
    } else {
      _rotation?.cancel();
      _rotation = null;
      _shimmer.stop();
    }
  }

  bool get _reduceMotion => WidgetsBinding
      .instance
      .platformDispatcher
      .accessibilityFeatures
      .disableAnimations;

  @override
  void dispose() {
    _rotation?.cancel();
    _shimmer.dispose();
    super.dispose();
  }

  ChatThinkingStepEntity? get _activeStep {
    for (final step in widget.steps) {
      if (step.status == 'active') return step;
    }
    return null;
  }

  Widget _shimmerText(String text, {double size = 14}) {
    final style = TextStyle(
      fontSize: size,
      fontWeight: FontWeight.w500,
      color: _muted,
    );
    if (!widget.isStreaming || _reduceMotion) {
      return Text(
        text,
        style: style,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      );
    }
    return AnimatedBuilder(
      animation: _shimmer,
      builder: (context, child) => ShaderMask(
        blendMode: BlendMode.srcIn,
        shaderCallback: (bounds) {
          final t = _shimmer.value;
          return LinearGradient(
            begin: Alignment(-1.5 + 3 * t, 0),
            end: Alignment(-0.5 + 3 * t, 0),
            colors: const [_muted, Color(0xFF0F172A), _muted],
          ).createShader(bounds);
        },
        child: child,
      ),
      child: Text(
        text,
        style: style,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.isStreaming && widget.steps.isEmpty) {
      return const SizedBox.shrink();
    }
    final canExpand = widget.steps.isNotEmpty;
    final isExpanded = canExpand && (_userExpanded ?? false);
    final doneCount = widget.steps.where((s) => s.status == 'done').length;
    final label = widget.isStreaming
        ? (_activeStep?.label ?? kThinkingPhrases[_phrase])
        : 'Proses analisis ($doneCount langkah)';

    return Semantics(
      liveRegion: widget.isStreaming,
      label: widget.isStreaming
          ? 'Asisten sedang menyiapkan jawaban. $label'
          : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: canExpand
                ? () => setState(() => _userExpanded = !isExpanded)
                : null,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (widget.isStreaming)
                    const _PulseDot()
                  else
                    const Icon(
                      Icons.check_rounded,
                      size: 16,
                      color: Color(0xFF059669),
                    ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 350),
                      transitionBuilder: (child, animation) => FadeTransition(
                        opacity: animation,
                        child: SlideTransition(
                          position: Tween<Offset>(
                            begin: const Offset(0, 0.25),
                            end: Offset.zero,
                          ).animate(animation),
                          child: child,
                        ),
                      ),
                      child: KeyedSubtree(
                        key: ValueKey(label),
                        child: _shimmerText(label),
                      ),
                    ),
                  ),
                  if (canExpand) ...[
                    const SizedBox(width: 4),
                    AnimatedRotation(
                      turns: isExpanded ? 0.25 : 0,
                      duration: const Duration(milliseconds: 200),
                      child: const Icon(
                        Icons.chevron_right_rounded,
                        size: 18,
                        color: Color(0xFF94A3B8),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (isExpanded)
            Container(
              margin: const EdgeInsets.only(left: 6, top: 4, bottom: 4),
              padding: const EdgeInsets.only(left: 14),
              decoration: const BoxDecoration(
                border: Border(
                  left: BorderSide(color: Color(0xFFE2E8F0), width: 2),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final step in widget.steps)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (step.status == 'done') ...[
                                const Icon(
                                  Icons.check_rounded,
                                  size: 14,
                                  color: Color(0xFF059669),
                                ),
                                const SizedBox(width: 6),
                              ],
                              Flexible(
                                child: Text(
                                  step.label,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: step.status == 'pending'
                                        ? const Color(0xFF94A3B8)
                                        : const Color(0xFF475569),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          if (step.detail != null && step.detail!.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(top: 2),
                              child: Text(
                                step.detail!,
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: Color(0xFF94A3B8),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _PulseDot extends StatefulWidget {
  const _PulseDot();

  @override
  State<_PulseDot> createState() => _PulseDotState();
}

class _PulseDotState extends State<_PulseDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1300),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _c,
        builder: (context, _) => Opacity(
          opacity: 0.55 + 0.45 * _c.value,
          child: Transform.scale(
            scale: 0.75 + 0.4 * _c.value,
            child: Container(
              width: 9,
              height: 9,
              decoration: const BoxDecoration(
                color: Color(0xFF1C8CD8),
                shape: BoxShape.circle,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
