part of 'chat_screen.dart';

extension _ChatVoiceActions on _ChatScreenState {
  Future<void> _initializeVoice() async {
    var available = false;
    try {
      available = await _speech.initialize(
        onStatus: (status) {
          if (!mounted ||
              _activeVoiceRequestGeneration != _voiceRequestGeneration) {
            return;
          }
          if (status == 'notListening' || status == 'done') {
            _update(() {
              _isListening = false;
              _activeVoiceRequestGeneration = null;
            });
          }
        },
        onError: (error) {
          if (!mounted ||
              _activeVoiceRequestGeneration != _voiceRequestGeneration) {
            return;
          }
          _update(() {
            _isListening = false;
            _activeVoiceRequestGeneration = null;
          });
          _showFeedbackMessage('Input suara berhenti: ${error.errorMsg}');
        },
      );

      if (available) {
        final locales = await _speech.locales();
        for (final locale in locales) {
          if (locale.localeId.toLowerCase().startsWith('id')) {
            _speechLocaleId = locale.localeId;
            break;
          }
        }
      }
    } catch (_) {
      available = false;
    }

    if (mounted) {
      _update(() => _speechAvailable = available);
    }
  }

  Future<void> _initializeTts() async {
    try {
      await _tts.setLanguage('id-ID');
      await _tts.setSpeechRate(0.48);
      await _tts.setVolume(1.0);
      await _tts.setPitch(1.0);
      await _tts.awaitSpeakCompletion(true);
      _tts.setErrorHandler((_) {
        if (!mounted) return;
        _update(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
        _showFeedbackMessage(
          'Jawaban belum bisa dibacakan oleh mesin suara perangkat.',
        );
      });
    } catch (_) {
      // Mesin TTS boleh tidak tersedia di perangkat tertentu.
      _ttsInitialization = null;
    }
  }

  Future<void> _toggleListening() async {
    if (_isListening) {
      _voiceRequestGeneration++;
      _activeVoiceRequestGeneration = null;
      HapticFeedback.selectionClick();
      try {
        await _speech.stop();
      } catch (_) {
        _showFeedbackMessage(
          'Input suara belum dapat dihentikan di perangkat ini.',
        );
      }
      if (mounted) _update(() => _isListening = false);
      return;
    }
    if (_isInitializingSpeech) return;
    final requestGeneration = ++_voiceRequestGeneration;

    if (!_speechAvailable) {
      _update(() => _isInitializingSpeech = true);
      try {
        _speechInitialization ??= _initializeVoice();
        await _speechInitialization;
      } finally {
        _speechInitialization = null;
        if (mounted) _update(() => _isInitializingSpeech = false);
      }
    }
    if (!mounted || requestGeneration != _voiceRequestGeneration) return;
    if (!_speechAvailable) {
      _showFeedbackMessage(
        'Pengenalan suara tidak tersedia. Pastikan izin mikrofon aktif dan mesin suara perangkat terpasang.',
      );
      return;
    }

    _voiceDraftPrefix = _controller.text.trim();
    _activeVoiceRequestGeneration = requestGeneration;
    try {
      HapticFeedback.selectionClick();
      await _speech.listen(
        listenOptions: SpeechListenOptions(
          localeId: _speechLocaleId,
          listenFor: const Duration(seconds: 45),
          pauseFor: const Duration(seconds: 4),
          partialResults: true,
        ),
        onResult: (result) {
          final recognized = result.recognizedWords.trim();
          if (recognized.isEmpty ||
              !mounted ||
              requestGeneration != _voiceRequestGeneration ||
              requestGeneration != _activeVoiceRequestGeneration) {
            return;
          }
          final prefix = _voiceDraftPrefix.isEmpty ? '' : '$_voiceDraftPrefix ';
          _controller.value = TextEditingValue(
            text: '$prefix$recognized',
            selection: TextSelection.collapsed(
              offset: prefix.length + recognized.length,
            ),
          );
        },
      );
      if (!mounted || requestGeneration != _voiceRequestGeneration) {
        _activeVoiceRequestGeneration = null;
        await _speech.stop();
        return;
      }
      if (mounted) {
        _update(
          () =>
              _isListening = _activeVoiceRequestGeneration == requestGeneration,
        );
      }
    } catch (_) {
      if (!mounted || requestGeneration != _voiceRequestGeneration) return;
      _update(() {
        _isListening = false;
        _activeVoiceRequestGeneration = null;
      });
      _showFeedbackMessage('Mikrofon belum bisa digunakan di perangkat ini.');
    }
  }

  Future<void> _speakMessage(ChatMessageEntity message) async {
    final requestGeneration = ++_ttsRequestGeneration;
    _ttsInitialization ??= _initializeTts();
    final pendingInitialization = _ttsInitialization;
    if (pendingInitialization != null) {
      await pendingInitialization;
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    final cleaned = _plainTextForSpeech(message.text);
    if (cleaned.isEmpty) return;

    if (_isSpeaking && _speakingMessageId == message.id) {
      try {
        await _tts.stop();
      } catch (_) {
        // Clear the visible state even when the device TTS cannot stop cleanly.
      }
      if (mounted && requestGeneration == _ttsRequestGeneration) {
        _update(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
      }
      return;
    }

    try {
      await _tts.stop();
    } catch (_) {
      // Try to start the requested message after best-effort cancellation.
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    if (mounted) {
      _update(() {
        _isSpeaking = true;
        _speakingMessageId = message.id;
      });
    }
    try {
      final result = await _tts.speak(cleaned);
      if (!mounted || requestGeneration != _ttsRequestGeneration) return;
      if (result == 1) {
        _update(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
        return;
      }
      _update(() {
        _isSpeaking = false;
        _speakingMessageId = null;
      });
      _showFeedbackMessage('Mesin suara perangkat belum siap digunakan.');
    } catch (_) {
      if (!mounted || requestGeneration != _ttsRequestGeneration) return;
      _update(() {
        _isSpeaking = false;
        _speakingMessageId = null;
      });
      _showFeedbackMessage('Mesin suara perangkat belum siap digunakan.');
    }
  }

  Future<void> _stopSpeaking() async {
    final requestGeneration = ++_ttsRequestGeneration;
    try {
      await _tts.stop();
    } catch (_) {
      // Reset the local control state even if the device TTS fails to stop.
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    _update(() {
      _isSpeaking = false;
      _speakingMessageId = null;
    });
  }

  String _plainTextForSpeech(String value) {
    return value
        .replaceAll(RegExp(r'\[([^\]]+)\]\([^)]*\)'), r'$1')
        .replaceAll(RegExp(r'[*_`#>~-]'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
  }

  String _plainTextForCopy(String value) {
    return value
        .replaceAll(RegExp(r'^[ \t]*#{1,4}[ \t]+', multiLine: true), '')
        .replaceAll(RegExp(r'\*\*(.+?)\*\*'), r'$1')
        .replaceAll(RegExp(r'\*(.+?)\*'), r'$1')
        .replaceAll(RegExp(r'`([^`]+)`'), r'$1')
        .trim();
  }

  Future<void> _copyMessage(ChatMessageEntity message) async {
    final sections = <String>[
      _plainTextForCopy(message.text),
      if (message.emergencyInstruction?.trim().isNotEmpty == true)
        'Instruksi darurat:\n${_plainTextForCopy(message.emergencyInstruction!)}',
      if (message.citations.isNotEmpty)
        'Rujukan:\n${message.citations.map((citation) => '• ${citation.formatted}\n  ${citation.sourceUrl}').join('\n')}',
    ].where((section) => section.trim().isNotEmpty).toList();
    if (sections.isEmpty) return;

    try {
      await Clipboard.setData(ClipboardData(text: sections.join('\n\n')));
      HapticFeedback.lightImpact();
      _showFeedbackMessage('Jawaban dan rujukan berhasil disalin.');
    } catch (_) {
      _showFeedbackMessage('Jawaban belum berhasil disalin. Coba lagi.');
    }
  }

  void _showFeedbackMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
  }

  Future<void> _startNewConsultation() async {
    if (widget.appState.isChatLoading || widget.appState.isLoadingChatHistory) {
      return;
    }
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Mulai konsultasi baru?'),
        content: const Text(
          'Percakapan ini tetap tersimpan. Keluhan baru dimulai dengan konteks yang terpisah.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Lanjutkan percakapan'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Konsultasi baru'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    _voiceRequestGeneration++;
    _activeVoiceRequestGeneration = null;
    _ttsRequestGeneration++;
    if (_isListening || _isInitializingSpeech) {
      try {
        await _speech.stop();
      } catch (_) {
        // Continue starting a fresh consultation if the microphone fails to stop.
      }
    }
    if (_isSpeaking) {
      try {
        await _tts.stop();
      } catch (_) {
        // Reset the visible playback state even if the device TTS rejects stop.
      }
    }
    if (!mounted) return;
    _update(() {
      _isListening = false;
      _isSpeaking = false;
      _speakingMessageId = null;
      _messageAnnouncementId = null;
    });
    widget.appState.startNewConsultation();
    _controller.clear();
    if (_scrollController.hasClients) _scrollController.jumpTo(0);
  }

  Future<void> _showChatHistory() =>
      showChatHistorySheet(context, widget.appState);

  Future<void> _call119() async {
    final uri = safePhoneUri('119');
    try {
      if (uri != null && await launchUrl(uri)) return;
    } catch (_) {
      // Show a usable fallback below when the platform cannot place a call.
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Panggilan tidak dapat dibuka. Hubungi 119 melalui aplikasi Telepon.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _openCitationUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.host.isEmpty) {
      _showFeedbackMessage('Tautan rujukan tidak valid atau tidak tersedia.');
      return;
    }
    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // Report a recoverable message below when the platform rejects the URL.
    }
    _showFeedbackMessage(
      'Tautan rujukan tidak dapat dibuka. Periksa koneksi internet lalu coba lagi.',
    );
  }
}
