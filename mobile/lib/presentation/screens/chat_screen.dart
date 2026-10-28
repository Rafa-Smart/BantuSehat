import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/chat_entity.dart';
import '../state/healty_app_state.dart';

class ChatScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ChatScreen({super.key, required this.appState});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _controller = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  bool _showClinicalParams = false;

  @override
  void dispose() {
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _sendMessage() {
    final text = _controller.text.trim();
    if (text.isEmpty) return;
    _controller.clear();
    HapticFeedback.lightImpact();
    widget.appState.sendChatMessage(text);

    Future.delayed(const Duration(milliseconds: 150), () {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  Future<void> _call119() async {
    final uri = Uri.parse('tel:119');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  Future<void> _openCitationUrl(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final messages = widget.appState.chatMessages;
        final isLoading = widget.appState.isChatLoading;

        // Cek apakah turn terakhir adalah kedaruratan Kode Merah
        final hasEmergency = messages.isNotEmpty && messages.last.isEmergency;

        return Scaffold(
          backgroundColor: Colors.transparent,
          appBar: _buildAppBar(),
          body: Column(
            children: [
              _buildGuidelineVerificationBanner(),
              if (hasEmergency) _buildRedFlagEmergencyNotice(),
              Expanded(
                child: ListView.builder(
                  controller: _scrollController,
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                  itemCount: messages.length + (isLoading ? 1 : 0),
                  itemBuilder: (context, index) {
                    if (index == messages.length && isLoading) {
                      return _buildTypingIndicator();
                    }
                    final msg = messages[index];
                    return _buildMessageItem(msg);
                  },
                ),
              ),
              _buildClinicalParameterBar(),
              _buildInputArea(isLoading),
            ],
          ),
        );
      },
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return AppBar(
      backgroundColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      title: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Anamnesis Klinis AI',
            style: AppTypography.heading2.copyWith(fontSize: 18),
          ),
          const SizedBox(height: 2),
          Row(
            children: [
              Container(
                width: 6,
                height: 6,
                decoration: const BoxDecoration(
                  color: AppColors.kemenkesGreen,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 6),
              Text(
                'KMK 1186 & Pre-LLM Emergency Gate',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky500,
                  fontSize: 11,
                ),
              ),
            ],
          ),
        ],
      ),
      actions: [
        IconButton(
          tooltip: 'Panggilan Darurat 119',
          icon: const Icon(Icons.emergency_rounded, color: AppColors.rose500, size: 24),
          onPressed: _call119,
        ),
        IconButton(
          tooltip: 'Atur Parameter Klinis (Nyeri & Durasi)',
          icon: Icon(
            _showClinicalParams ? Icons.tune_rounded : Icons.tune_outlined,
            color: _showClinicalParams ? AppColors.sky500 : Colors.white70,
            size: 22,
          ),
          onPressed: () {
            setState(() {
              _showClinicalParams = !_showClinicalParams;
            });
          },
        ),
      ],
    );
  }

  Widget _buildGuidelineVerificationBanner() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.kemenkesGreen.withValues(alpha: 0.12),
        border: Border(
          bottom: BorderSide(color: AppColors.kemenkesGreen.withValues(alpha: 0.25)),
        ),
      ),
      child: Row(
        children: [
          const Icon(Icons.verified_rounded, color: AppColors.kemenkesGreen, size: 16),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'RAG Aktif: Berpedoman pada Panduan Praktik Klinis Dokter Kemenkes RI',
              style: AppTypography.caption.copyWith(
                color: Colors.white.withValues(alpha: 0.9),
                fontSize: 11,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRedFlagEmergencyNotice() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.rose500.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.rose500.withValues(alpha: 0.6)),
      ),
      child: Row(
        children: [
          const Icon(Icons.warning_amber_rounded, color: AppColors.rose500, size: 28),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'KEDARURATAN MEDIS TERDETEKSI',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.rose500,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Keluhan Anda berisiko fatal. Segera hubungi ambulans atau menuju IGD terdekat!',
                  style: AppTypography.caption.copyWith(
                    color: Colors.white,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.rose500,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            ),
            icon: const Icon(Icons.phone_in_talk, size: 16),
            label: const Text('119', style: TextStyle(fontWeight: FontWeight.w700)),
            onPressed: _call119,
          ),
        ],
      ),
    );
  }

  Widget _buildClinicalParameterBar() {
    if (!_showClinicalParams) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: BoxDecoration(
        color: AppColors.darkSurface.withValues(alpha: 0.9),
        border: Border(
          top: BorderSide(color: Colors.white.withValues(alpha: 0.1)),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Parameter Klinis Anamnesis:',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky500,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                'Nyeri: ${widget.appState.painScale}/10 | Durasi: ${widget.appState.durationDays} hari',
                style: AppTypography.caption.copyWith(color: Colors.white70),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              const Text('Nyeri: ', style: TextStyle(color: Colors.white70, fontSize: 11)),
              Expanded(
                child: Slider(
                  value: widget.appState.painScale.toDouble(),
                  min: 0,
                  max: 10,
                  divisions: 10,
                  activeColor: widget.appState.painScale > 6 ? AppColors.rose500 : AppColors.sky500,
                  onChanged: (v) => widget.appState.setPainScale(v.toInt()),
                ),
              ),
              const SizedBox(width: 8),
              const Text('Durasi: ', style: TextStyle(color: Colors.white70, fontSize: 11)),
              IconButton(
                icon: const Icon(Icons.remove_circle_outline, size: 18, color: Colors.white70),
                onPressed: () => widget.appState.setDurationDays(widget.appState.durationDays - 1),
              ),
              Text(
                '${widget.appState.durationDays}h',
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 12),
              ),
              IconButton(
                icon: const Icon(Icons.add_circle_outline, size: 18, color: Colors.white70),
                onPressed: () => widget.appState.setDurationDays(widget.appState.durationDays + 1),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildMessageItem(ChatMessageEntity msg) {
    final isAi = msg.isAi;
    final isEmergency = msg.isEmergency;

    Color bubbleColor = isAi ? Colors.white.withValues(alpha: 0.07) : AppColors.sky500.withValues(alpha: 0.25);
    Color borderColor = isAi ? Colors.white.withValues(alpha: 0.12) : AppColors.sky500.withValues(alpha: 0.5);

    if (isEmergency) {
      bubbleColor = AppColors.rose500.withValues(alpha: 0.2);
      borderColor = AppColors.rose500;
    }

    return Align(
      alignment: isAi ? Alignment.centerLeft : Alignment.centerRight,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.84,
        ),
        margin: const EdgeInsets.symmetric(vertical: 6),
        child: FrostedGlassCard(
          borderRadius: BorderRadius.circular(16),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          backgroundColor: bubbleColor,
          borderColor: borderColor,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (isAi) ...[
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isEmergency ? Icons.warning_rounded : Icons.health_and_safety_rounded,
                      color: isEmergency ? AppColors.rose500 : AppColors.sky500,
                      size: 16,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      isEmergency ? 'TRIAGE KODE MERAH' : 'MediCore AI Clinical RAG',
                      style: AppTypography.eyebrow.copyWith(
                        color: isEmergency ? AppColors.rose500 : AppColors.sky500,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
              ],
              Text(
                msg.text,
                style: AppTypography.bodyMedium.copyWith(
                  color: Colors.white.withValues(alpha: 0.95),
                  height: 1.45,
                ),
              ),
              if (msg.citations.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: msg.citations.map((c) {
                    return InkWell(
                      onTap: () => _openCitationUrl(c.sourceUrl),
                      child: Container(
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.of(context).size.width * 0.72,
                        ),
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppColors.sky500.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: AppColors.sky500.withValues(alpha: 0.3)),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.bookmark_outline_rounded, color: AppColors.sky500, size: 12),
                            const SizedBox(width: 4),
                            Flexible(
                              child: Text(
                                c.formatted,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTypography.caption.copyWith(
                                  color: AppColors.sky500,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTypingIndicator() {
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 6),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.sky500),
            ),
            const SizedBox(width: 10),
            Text(
              'Menelusuri panduan klinis KMK 1186 & triase...',
              style: AppTypography.caption.copyWith(
                color: Colors.white70,
                fontSize: 11,
                fontStyle: FontStyle.italic,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInputArea(bool isLoading) {
    return Container(
      padding: EdgeInsets.fromLTRB(16, 10, 16, 20 + MediaQuery.of(context).padding.bottom),
      decoration: BoxDecoration(
        color: AppColors.darkSurface.withValues(alpha: 0.95),
        border: Border(
          top: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
              ),
              child: TextField(
                controller: _controller,
                style: const TextStyle(color: Colors.white, fontSize: 14),
                minLines: 1,
                maxLines: 4,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _sendMessage(),
                decoration: InputDecoration(
                  hintText: 'Jelaskan keluhan sakit Anda...',
                  hintStyle: TextStyle(color: Colors.white.withValues(alpha: 0.4), fontSize: 13),
                  border: InputBorder.none,
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            style: IconButton.styleFrom(
              backgroundColor: AppColors.sky500,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.all(12),
            ),
            icon: isLoading
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Icon(Icons.send_rounded, size: 20),
            onPressed: isLoading ? null : _sendMessage,
          ),
        ],
      ),
    );
  }
}
