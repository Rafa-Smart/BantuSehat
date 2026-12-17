import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/entities/chat_entity.dart';

/// Interactive clarification wizard card for AI follow-up questions in Flutter Chat.
/// Supports single choice, multi-select chips, 0-10 pain scale, and custom text input.
class ChatClarificationCard extends StatefulWidget {
  final List<ChatFollowUpQuestionEntity> questions;
  final bool disabled;
  final void Function(
    String summaryText,
    List<ChatClarificationAnswerEntity> answers,
  )
  onComplete;

  const ChatClarificationCard({
    super.key,
    required this.questions,
    this.disabled = false,
    required this.onComplete,
  });

  @override
  State<ChatClarificationCard> createState() => _ChatClarificationCardState();
}

class _ChatClarificationCardState extends State<ChatClarificationCard> {
  int _step = 0;
  final List<ChatClarificationAnswerEntity> _collected = [];
  final Set<String> _selectedMulti = {};
  bool _isCustomOpen = false;
  bool _isFinished = false;
  final TextEditingController _customController = TextEditingController();

  @override
  void dispose() {
    _customController.dispose();
    super.dispose();
  }

  void _commitAnswer(String? answerText) {
    if (widget.disabled) return;
    final current = widget.questions[_step];
    final trimmed = answerText?.trim() ?? '';
    if (trimmed.isNotEmpty) {
      _collected.add(
        ChatClarificationAnswerEntity(
          questionId: current.id,
          question: current.question,
          answer: trimmed,
        ),
      );
    }

    _selectedMulti.clear();
    _isCustomOpen = false;
    _customController.clear();

    if (_step + 1 < widget.questions.length) {
      setState(() => _step++);
      return;
    }

    setState(() => _isFinished = true);
    final summary = _collected.isEmpty
        ? 'Saya ingin melanjutkan tanpa mengisi detail tambahan saat ini.'
        : 'Berikut detail tambahan saya:\n${_collected.map((e) => '- ${e.question ?? e.questionId}: ${e.answer}').join('\n')}';
    widget.onComplete(summary, List.unmodifiable(_collected));
  }

  @override
  Widget build(BuildContext context) {
    if (widget.questions.isEmpty) return const SizedBox.shrink();

    if (_isFinished) {
      return Container(
        margin: const EdgeInsets.only(top: 10),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFECFDF5),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFA7F3D0)),
        ),
        child: Text(
          '✓ Detail klarifikasi telah dikirim (${_collected.length} jawaban).',
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: Color(0xFF065F46),
          ),
        ),
      );
    }

    final current = widget.questions[_step];
    final isMulti = current.inputType == 'multi';
    final isScale = current.inputType == 'scale' && current.options.isEmpty;

    return Container(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFBAE6FD)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'PERTANYAAN ${_step + 1} DARI ${widget.questions.length}${isMulti ? ' · PILIH BISA LEBIH DARI 1' : ''}',
                  style: const TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF0284C7),
                    letterSpacing: 0.4,
                  ),
                ),
              ),
              TextButton(
                onPressed: widget.disabled ? null : () => _commitAnswer(null),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  minimumSize: const Size(0, 32),
                ),
                child: const Text(
                  'Lewati',
                  style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            current.question,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: Color(0xFF0F172A),
            ),
          ),
          const SizedBox(height: 10),
          if (isScale)
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: List.generate(11, (score) {
                return OutlinedButton(
                  onPressed: widget.disabled
                      ? null
                      : () => _commitAnswer('Skala $score/10'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(38, 38),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    side: const BorderSide(color: Color(0xFFBAE6FD)),
                    foregroundColor: const Color(0xFF0369A1),
                    backgroundColor: Colors.white,
                  ),
                  child: Text(
                    '$score',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
              }),
            ),
          if (current.options.isNotEmpty && !isMulti)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: current.options
                  .map((opt) {
                    return OutlinedButton(
                      onPressed: widget.disabled
                          ? null
                          : () => _commitAnswer(opt),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: Color(0xFFBAE6FD)),
                        foregroundColor: const Color(0xFF0369A1),
                        backgroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        opt,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    );
                  })
                  .toList(growable: false),
            ),
          if (current.options.isNotEmpty && isMulti) ...[
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: current.options
                  .map((opt) {
                    final selected = _selectedMulti.contains(opt);
                    return FilterChip(
                      selected: selected,
                      label: Text(
                        opt,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: selected
                              ? Colors.white
                              : const Color(0xFF0369A1),
                        ),
                      ),
                      selectedColor: AppColors.sky500,
                      backgroundColor: Colors.white,
                      side: const BorderSide(color: Color(0xFFBAE6FD)),
                      onSelected: widget.disabled
                          ? null
                          : (val) => setState(() {
                              if (val) {
                                _selectedMulti.add(opt);
                              } else {
                                _selectedMulti.remove(opt);
                              }
                            }),
                    );
                  })
                  .toList(growable: false),
            ),
            if (_selectedMulti.isNotEmpty) ...[
              const SizedBox(height: 10),
              ElevatedButton(
                onPressed: widget.disabled
                    ? null
                    : () => _commitAnswer(_selectedMulti.join(', ')),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.sky500,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  _step + 1 < widget.questions.length
                      ? 'Lanjut (${_selectedMulti.length} dipilih)'
                      : 'Kirim Jawaban (${_selectedMulti.length} dipilih)',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ],
          if (current.allowCustom) ...[
            const SizedBox(height: 8),
            if (!_isCustomOpen)
              TextButton(
                onPressed: widget.disabled
                    ? null
                    : () => setState(() => _isCustomOpen = true),
                style: TextButton.styleFrom(
                  backgroundColor: const Color(0xFFF1F5F9),
                  foregroundColor: const Color(0xFF334155),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                child: const Text(
                  'Tulis jawaban lain...',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                ),
              )
            else
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _customController,
                      decoration: InputDecoration(
                        hintText:
                            current.customPlaceholder ??
                            'Ketik jawaban singkat Anda...',
                        isDense: true,
                        filled: true,
                        fillColor: Colors.white,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      onSubmitted: (v) {
                        if (v.trim().isNotEmpty) _commitAnswer(v);
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed: widget.disabled
                        ? null
                        : () {
                            if (_customController.text.trim().isNotEmpty) {
                              _commitAnswer(_customController.text);
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.sky500,
                      foregroundColor: Colors.white,
                    ),
                    child: Text(
                      _step + 1 < widget.questions.length ? 'Lanjut' : 'Kirim',
                    ),
                  ),
                ],
              ),
          ],
        ],
      ),
    );
  }
}
