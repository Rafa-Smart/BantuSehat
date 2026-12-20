import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/button_in_button.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/entities/community_limits.dart';

class CommunityComposerResult {
  final String caption;
  final bool anonymous;
  final List<File> photos;
  final File? video;
  final String? videoMime;

  const CommunityComposerResult({
    required this.caption,
    required this.anonymous,
    this.photos = const [],
    this.video,
    this.videoMime,
  });
}

Future<CommunityComposerResult?> showCommunityComposerSheet(
  BuildContext context,
) {
  return showModalBottomSheet<CommunityComposerResult>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (ctx) => const _ComposerSheetBody(),
  );
}

class _ComposerSheetBody extends StatefulWidget {
  const _ComposerSheetBody();

  @override
  State<_ComposerSheetBody> createState() => _ComposerSheetBodyState();
}

class _ComposerSheetBodyState extends State<_ComposerSheetBody> {
  final _controller = TextEditingController();
  final _picker = ImagePicker();
  final List<File> _photos = [];
  File? _video;
  String? _videoMime;
  bool _anonymous = false;
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _pickPhotos() async {
    try {
      final picked = await _picker.pickMultiImage(imageQuality: 85);
      if (picked.isEmpty) return;
      final remaining = maxCommunityPostPhotos - _photos.length;
      if (remaining <= 0) {
        setState(() => _error = 'Maksimal $maxCommunityPostPhotos foto.');
        return;
      }
      setState(() {
        _video = null;
        _videoMime = null;
        _error = null;
        _photos.addAll(picked.take(remaining).map((x) => File(x.path)));
      });
    } catch (_) {
      setState(() => _error = 'Gagal membuka galeri foto.');
    }
  }

  Future<void> _pickVideo() async {
    try {
      final res = await FilePicker.platform.pickFiles(
        type: FileType.video,
        allowMultiple: false,
      );
      final path = res?.files.single.path;
      if (path == null) return;
      final file = File(path);
      final size = await file.length();
      if (size > maxCommunityPostVideoBytes) {
        setState(() => _error = 'Ukuran video maksimal 25 MB.');
        return;
      }
      final ext = path.toLowerCase();
      final mime = ext.endsWith('.mov')
          ? 'video/quicktime'
          : ext.endsWith('.webm')
          ? 'video/webm'
          : 'video/mp4';
      setState(() {
        _photos.clear();
        _video = file;
        _videoMime = mime;
        _error = null;
      });
    } catch (_) {
      setState(() => _error = 'Gagal memilih berkas video.');
    }
  }

  void _submit() {
    final text = _controller.text.trim();
    if (text.isEmpty) {
      setState(() => _error = 'Tulis pengalaman atau pertanyaan Anda dahulu.');
      return;
    }
    Navigator.of(context).pop(
      CommunityComposerResult(
        caption: text,
        anonymous: _anonymous,
        photos: List.unmodifiable(_photos),
        video: _video,
        videoMime: _videoMime,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.viewInsetsOf(context).bottom;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 16, 20, 20 + bottom),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppColors.sky300,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text('Buat Postingan Komunitas', style: AppTypography.titleLarge),
              const SizedBox(height: 4),
              Text(
                'Bagikan cerita kesehatan, hingga 5 foto atau 1 video (maks 25 MB).',
                style: AppTypography.bodySmall,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _controller,
                maxLines: 4,
                maxLength: communityPostMaxLength,
                decoration: InputDecoration(
                  hintText: 'Apa yang ingin Anda diskusikan hari ini?',
                  filled: true,
                  fillColor: AppColors.surfaceOff,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: const BorderSide(color: AppColors.sky200),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: _pickPhotos,
                    icon: const Icon(Icons.photo_library_outlined, size: 18),
                    label: Text(
                      'Foto (${_photos.length}/$maxCommunityPostPhotos)',
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: _pickVideo,
                    icon: const Icon(Icons.videocam_outlined, size: 18),
                    label: Text(
                      _video == null ? 'Video (≤25 MB)' : 'Ganti Video',
                    ),
                  ),
                ],
              ),
              if (_photos.isNotEmpty) ...[
                const SizedBox(height: 10),
                SizedBox(
                  height: 76,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _photos.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (_, idx) => Stack(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.file(
                            _photos[idx],
                            width: 76,
                            height: 76,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          right: 2,
                          top: 2,
                          child: InkWell(
                            onTap: () => setState(() => _photos.removeAt(idx)),
                            child: const CircleAvatar(
                              radius: 11,
                              backgroundColor: Colors.black54,
                              child: Icon(
                                Icons.close,
                                size: 14,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              if (_video != null) ...[
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AppColors.sky100,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.movie_outlined,
                        color: AppColors.navy800,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _video!.path.split('/').last,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.bodySmall,
                        ),
                      ),
                      IconButton(
                        onPressed: () => setState(() {
                          _video = null;
                          _videoMime = null;
                        }),
                        icon: const Icon(Icons.close, size: 18),
                      ),
                    ],
                  ),
                ),
              ],
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                value: _anonymous,
                onChanged: (v) => setState(() => _anonymous = v),
                title: const Text('Kirim sebagai Anonim'),
                subtitle: const Text(
                  'Nama tampilan Anda disembunyikan dari publik.',
                ),
              ),
              if (_error != null) ...[
                Text(
                  _error!,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.triageRed,
                  ),
                ),
                const SizedBox(height: 8),
              ],
              const SizedBox(height: 6),
              ButtonInButton(label: 'Terbitkan Postingan', onPressed: _submit),
            ],
          ),
        ),
      ),
    );
  }
}
