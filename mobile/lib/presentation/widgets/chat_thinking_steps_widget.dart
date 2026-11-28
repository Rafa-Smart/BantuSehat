import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/entities/chat_entity.dart';

/// aplikasi chat modern-style expandable progressive thinking steps card for Flutter Chat AI.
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

class _ChatThinkingStepsWidgetState extends State<ChatThinkingStepsWidget> {
  bool? _userExpanded;

  @override
  Widget build(BuildContext context) {
    if (widget.steps.isEmpty) return const SizedBox.shrink();

    final isExpanded = _userExpanded ?? widget.isStreaming;
    final activeStep = widget.steps.cast<ChatThinkingStepEntity?>().firstWhere(
          (s) => s?.status == 'active',
          orElse: () => null,
        );
    final doneCount = widget.steps.where((s) => s.status == 'done').length;
    final headerLabel = widget.isStreaming
        ? (activeStep?.label ?? 'Sedang menganalisis keluhan Anda...')
        : 'Proses analisis ($doneCount langkah)';

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Material(
        type: MaterialType.transparency,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => setState(() => _userExpanded = !isExpanded),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 9,
                ),
                child: Row(
                  children: [
                    if (widget.isStreaming)
                      const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: AppColors.sky500,
                        ),
                      )
                    else
                      const Icon(
                        Icons.check_circle_outline_rounded,
                        size: 16,
                        color: Color(0xFF059669),
                      ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        headerLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF334155),
                        ),
                      ),
                    ),
                    Icon(
                      isExpanded
                          ? Icons.keyboard_arrow_up_rounded
                          : Icons.keyboard_arrow_down_rounded,
                      size: 18,
                      color: const Color(0xFF64748B),
                    ),
                  ],
                ),
              ),
            ),
            if (isExpanded) ...[
              const Divider(height: 1, color: Color(0xFFE2E8F0)),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: widget.steps.map((step) {
                    final isDone = step.status == 'done';
                    final isActive = step.status == 'active';
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 7),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(top: 2),
                            child: isDone
                                ? const Icon(
                                    Icons.check_rounded,
                                    size: 14,
                                    color: Color(0xFF059669),
                                  )
                                : isActive
                                    ? const SizedBox(
                                        width: 12,
                                        height: 12,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 1.8,
                                          color: AppColors.sky500,
                                        ),
                                      )
                                    : const Icon(
                                        Icons.circle,
                                        size: 8,
                                        color: Color(0xFFCBD5E1),
                                      ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  step.label,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: isActive
                                        ? const Color(0xFF0369A1)
                                        : const Color(0xFF334155),
                                  ),
                                ),
                                if (step.detail != null &&
                                    step.detail!.isNotEmpty)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 2),
                                    child: Text(
                                      step.detail!,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF64748B),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(growable: false),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
