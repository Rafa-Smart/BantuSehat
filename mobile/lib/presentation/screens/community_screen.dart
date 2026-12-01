import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../state/healty_app_state.dart';
import 'consultation_video_screen.dart';

class CommunityScreen extends StatefulWidget {
  final HealtyAppState appState;
  const CommunityScreen({super.key, required this.appState});

  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  late final ICommunityRepository _repo;
  final _caption = TextEditingController();
  final _specialty = TextEditingController();
  final _license = TextEditingController();
  List<Map<String, dynamic>> _posts = [];
  List<Map<String, dynamic>> _doctors = [];
  List<Map<String, dynamic>> _appointments = [];
  List<Map<String, dynamic>> _mySlots = [];
  List<Map<String, dynamic>> _applications = [];
  List<Map<String, dynamic>> _reports = [];
  Map<String, dynamic>? _me;
  File? _photo;
  File? _doctorProof;
  bool _anonymous = false;
  bool _loading = true;
  bool _sending = false;
  int _tab = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    _repo = widget.appState.communityRepository;
    _load();
  }

  @override
  void dispose() {
    _caption.dispose();
    _specialty.dispose();
    _license.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      Map<String, dynamic>? me;
      try {
        me = await _repo.me();
      } catch (_) {}
      final posts = await _repo.posts(authenticated: me != null);
      final doctors = await _repo.doctors(authenticated: me != null);
      List<Map<String, dynamic>> appointments = [];
      List<Map<String, dynamic>> mySlots = [];
      List<Map<String, dynamic>> applications = [];
      List<Map<String, dynamic>> reports = [];
      if (me != null) {
        appointments = await _repo.appointments();
        if (me['role'] == 'doctor') {
          mySlots = await _repo.slots(me['user_id'] as String);
        }
        if (me['role'] == 'admin') {
          applications = await _repo.applications();
          reports = await _repo.reports();
        }
      }
      if (!mounted) return;
      setState(() {
        _posts = posts;
        _doctors = doctors;
        _me = me;
        _appointments = appointments;
        _mySlots = mySlots;
        _applications = applications;
        _reports = reports;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = error.toString();
        });
      }
    }
  }

  void _notice(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(text), behavior: SnackBarBehavior.floating),
    );
  }

  Future<void> _pickPhoto() async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (picked != null && mounted) setState(() => _photo = File(picked.path));
  }

  Future<void> _pickDoctorProof() async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (picked != null && mounted) {
      setState(() => _doctorProof = File(picked.path));
    }
  }

  Future<void> _publish() async {
    if (_caption.text.trim().isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final post = await _repo.publish(
        _caption.text.trim(),
        anonymous: _anonymous,
      );
      if (_photo != null) {
        try {
          await _repo.uploadPhoto(post['id'] as String, _photo!);
        } catch (error) {
          _notice('Teks terbit, tetapi foto gagal diunggah: $error');
        }
      }
      _caption.clear();
      if (mounted) {
        setState(() {
          _photo = null;
          _anonymous = false;
        });
      }
      await _load();
    } catch (error) {
      _notice('Posting gagal: $error');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _openDoctor(Map<String, dynamic> doctor) async {
    try {
      final slots = await _repo.slots(doctor['user_id'] as String);
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        backgroundColor: AppColors.surfacePure,
        showDragHandle: true,
        builder: (sheetContext) => Padding(
          padding: EdgeInsets.fromLTRB(
            24,
            8,
            24,
            MediaQuery.viewInsetsOf(sheetContext).bottom + 32,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                doctor['display_name']?.toString() ?? 'Dokter',
                style: const TextStyle(
                  fontSize: 23,
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy900,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                doctor['specialty']?.toString() ?? '',
                style: const TextStyle(color: AppColors.textMuted),
              ),
              const SizedBox(height: 16),
              const Text(
                'Pilih jadwal 20 menit',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy900,
                ),
              ),
              if (slots.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 20),
                  child: Text('Belum ada slot tersedia.'),
                ),
              ...slots.map(
                (slot) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(_date(slot['starts_at']?.toString() ?? '')),
                  trailing: const Icon(
                    Icons.arrow_forward_ios_rounded,
                    size: 16,
                  ),
                  onTap: () async {
                    final noteController = TextEditingController();
                    final submitted = await showDialog<bool>(
                      context: sheetContext,
                      builder: (dialogContext) => AlertDialog(
                        title: const Text('Keluhan konsultasi'),
                        content: TextField(
                          controller: noteController,
                          maxLength: 500,
                          maxLines: 3,
                          decoration: const InputDecoration(
                            hintText: 'Tulis keluhan singkat untuk dokter (opsional)…',
                          ),
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(dialogContext, false),
                            child: const Text('Batal'),
                          ),
                          FilledButton(
                            onPressed: () => Navigator.pop(dialogContext, true),
                            child: const Text('Kirim Permintaan'),
                          ),
                        ],
                      ),
                    );
                    final note = noteController.text.trim();
                    noteController.dispose();
                    if (submitted != true) return;
                    try {
                      await _repo.book(slot['id'] as String, note: note);
                      if (sheetContext.mounted) Navigator.pop(sheetContext);
                      _notice('Permintaan konsultasi terkirim.');
                      await _load();
                    } catch (error) {
                      _notice('Tidak dapat memesan: $error');
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      );
    } catch (error) {
      _notice('Jadwal gagal dimuat: $error');
    }
  }

  static String _date(String raw) {
    final date = DateTime.tryParse(raw)?.toLocal();
    if (date == null) return raw;
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    return '${date.day} ${months[date.month - 1]} ${date.year}, ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
  }

  Future<void> _comment(String postId) async {
    final controller = TextEditingController();
    try {
      final comments = await _repo.comments(postId);
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        backgroundColor: Colors.white,
        builder: (sheetContext) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.viewInsetsOf(sheetContext).bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Diskusi',
                style: TextStyle(
                  fontSize: 21,
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy900,
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 230,
                child: comments.isEmpty
                    ? const Center(child: Text('Belum ada komentar.'))
                    : ListView.builder(
                        itemCount: comments.length,
                        itemBuilder: (_, index) {
                          final item = comments[index];
                          final author = item['author'] as Map?;
                          return ListTile(
                            title: Text(
                              author?['display_name']?.toString() ?? 'Anggota',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            subtitle: Text(item['body']?.toString() ?? ''),
                          );
                        },
                      ),
              ),
              if (_me != null)
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: controller,
                        maxLength: 1000,
                        decoration: const InputDecoration(
                          hintText: 'Tulis komentar…',
                        ),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(
                        Icons.send_rounded,
                        color: AppColors.navy900,
                      ),
                      onPressed: () async {
                        if (controller.text.trim().isEmpty) return;
                        try {
                          await _repo.comment(postId, controller.text.trim());
                          if (sheetContext.mounted) Navigator.pop(sheetContext);
                          _notice('Komentar terkirim.');
                        } catch (error) {
                          _notice('Komentar gagal: $error');
                        }
                      },
                    ),
                  ],
                ),
            ],
          ),
        ),
      );
    } catch (error) {
      _notice('Komentar gagal dimuat: $error');
    } finally {
      controller.dispose();
    }
  }

  Future<void> _report(String postId) async {
    final controller = TextEditingController();
    try {
      final reason = await showDialog<String>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Laporkan posting'),
          content: TextField(
            controller: controller,
            maxLength: 500,
            decoration: const InputDecoration(labelText: 'Alasan laporan'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, controller.text.trim()),
              child: const Text('Kirim'),
            ),
          ],
        ),
      );
      if (reason == null || reason.length < 5) return;
      await _repo.report(postId, reason);
      _notice('Laporan dikirim ke admin.');
    } catch (error) {
      _notice('Laporan gagal: $error');
    } finally {
      controller.dispose();
    }
  }

  Future<void> _applyDoctor() async {
    if (_doctorProof == null) {
      _notice('Pilih foto bukti kewenangan terlebih dahulu.');
      return;
    }
    try {
      await _repo.applyDoctor(_specialty.text.trim(), _license.text.trim());
      await _repo.uploadDoctorProof(_doctorProof!);
      _notice('Pengajuan dan bukti dokter terkirim.');
      await _load();
    } catch (error) {
      _notice('Pengajuan gagal: $error');
    }
  }

  Future<void> _addSlot() async {
    final date = await showDatePicker(
      context: context,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 60)),
    );
    if (date == null || !mounted) return;
    final clock = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
    );
    if (clock == null) return;
    try {
      await _repo.createSlot(
        DateTime(date.year, date.month, date.day, clock.hour, clock.minute),
      );
      _notice('Jadwal ditambahkan.');
    } catch (error) {
      _notice('Jadwal gagal: $error');
    }
  }

  Future<void> _reviewDoctor(Map<String, dynamic> item, bool approved) async {
    try {
      await _repo.reviewDoctor(
        item['user_id'] as String,
        approved,
        approved ? 'Disetujui admin' : 'Perlu verifikasi ulang',
      );
      await _load();
      _notice('Keputusan tersimpan.');
    } catch (error) {
      _notice('Verifikasi gagal: $error');
    }
  }

  Future<void> _showDoctorProof(String doctorId) async {
    try {
      final image = await _repo.doctorProof(doctorId);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (context) => Dialog(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Image.memory(image, fit: BoxFit.contain),
          ),
        ),
      );
    } catch (error) {
      _notice('Bukti gagal dibuka: $error');
    }
  }

  Future<void> _editProfile() async {
    final name = TextEditingController(
      text: _me?['display_name']?.toString() ?? '',
    );
    final bio = TextEditingController(text: _me?['bio']?.toString() ?? '');
    try {
      final save = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Profil komunitas'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: name,
                maxLength: 80,
                decoration: const InputDecoration(labelText: 'Nama tampilan'),
              ),
              TextField(
                controller: bio,
                maxLength: 500,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Bio'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Simpan'),
            ),
          ],
        ),
      );
      if (save == true) {
        await _repo.updateProfile(name.text.trim(), bio.text.trim());
        await _load();
        _notice('Profil tersimpan.');
      }
    } catch (error) {
      _notice('Profil gagal disimpan: $error');
    } finally {
      name.dispose();
      bio.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        backgroundColor: AppColors.canvasBg,
        title: const Text(
          'Komunitas BantuSehat',
          style: TextStyle(
            color: AppColors.navy900,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 28),
                children: [
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: AppColors.navy900,
                      borderRadius: BorderRadius.circular(28),
                    ),
                    child: const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Ruang bersama',
                          style: TextStyle(
                            color: AppColors.sky300,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Cerita sehat tumbuh dari percakapan.',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 25,
                            fontWeight: FontWeight.bold,
                            height: 1.15,
                          ),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Berbagi pengalaman dan temukan dokter terverifikasi.',
                          style: TextStyle(color: AppColors.sky100),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(value: 0, label: Text('Feed')),
                      ButtonSegment(value: 1, label: Text('Dokter')),
                      ButtonSegment(value: 2, label: Text('Akun')),
                    ],
                    selected: {_tab},
                    onSelectionChanged: (value) =>
                        setState(() => _tab = value.first),
                  ),
                  const SizedBox(height: 18),
                  if (_error != null)
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Text(_error!),
                      ),
                    ),
                  if (_tab == 0) ..._feed(),
                  if (_tab == 1) ..._directory(),
                  if (_tab == 2) ..._account(),
                ],
              ),
            ),
    );
  }

  Future<void> _editPost(Map<String, dynamic> post) async {
    final input = TextEditingController(
      text: post['caption']?.toString() ?? '',
    );
    try {
      final caption = await showDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Ubah cerita'),
          content: TextField(controller: input, maxLength: 3000, maxLines: 5),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, input.text.trim()),
              child: const Text('Simpan'),
            ),
          ],
        ),
      );
      if (caption == null || caption.isEmpty || caption == post['caption']) {
        return;
      }
      await _repo.editPost(post['id'] as String, caption);
      await _load();
      _notice('Cerita diperbarui.');
    } catch (error) {
      _notice('Cerita gagal diubah: $error');
    } finally {
      input.dispose();
    }
  }

  Future<void> _deletePost(Map<String, dynamic> post) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Hapus cerita?'),
        content: const Text('Cerita dan komentarnya akan dihapus permanen.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _repo.deletePost(post['id'] as String);
      await _load();
      _notice('Cerita dihapus.');
    } catch (error) {
      _notice('Cerita gagal dihapus: $error');
    }
  }

  List<Widget> _feed() => [
    if (_me != null)
      Card(
        color: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Bagikan cerita, ${_me!['display_name']}',
                style: const TextStyle(
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy900,
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _caption,
                maxLines: 4,
                maxLength: 3000,
                decoration: const InputDecoration(
                  hintText: 'Apa yang ingin Anda bagikan?',
                  border: OutlineInputBorder(),
                ),
              ),
              if (_photo != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text('Foto: ${_photo!.path.split('/').last}'),
                ),
              Row(
                children: [
                  TextButton.icon(
                    onPressed: _pickPhoto,
                    icon: const Icon(Icons.add_photo_alternate_outlined),
                    label: const Text('Foto'),
                  ),
                  if (_me!['role'] != 'doctor')
                    Expanded(
                      child: CheckboxListTile(
                        value: _anonymous,
                        onChanged: (value) =>
                            setState(() => _anonymous = value ?? false),
                        title: const Text(
                          'Anonim',
                          style: TextStyle(fontSize: 12),
                        ),
                        controlAffinity: ListTileControlAffinity.leading,
                        contentPadding: EdgeInsets.zero,
                      ),
                    ),
                  FilledButton(
                    onPressed: _sending ? null : _publish,
                    child: const Text('Terbitkan'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    if (_me == null)
      const Card(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Text('Masuk untuk membuat posting dan komentar.'),
        ),
      ),
    const Padding(
      padding: EdgeInsets.symmetric(vertical: 8),
      child: Text(
        'Forum ini terbuka untuk semua pengunjung. Jangan unggah hasil pemeriksaan atau identitas medis pribadi.',
        style: TextStyle(fontSize: 12, color: AppColors.textBody),
      ),
    ),
    const SizedBox(height: 12),
    if (_posts.isEmpty)
      const Card(
        child: Padding(
          padding: EdgeInsets.all(22),
          child: Text('Belum ada cerita.'),
        ),
      ),
    ..._posts.map((post) {
      final author = post['author'] as Map?;
      final imageUrl = post['image_url']?.toString();
      return Card(
        color: Colors.white,
        margin: const EdgeInsets.only(bottom: 14),
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ListTile(
              leading: CircleAvatar(
                backgroundColor: AppColors.sky100,
                child: Text((author?['display_name']?.toString() ?? 'A')[0]),
              ),
              title: Text(
                author?['display_name']?.toString() ?? 'Anggota',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              subtitle: Text(
                author?['role'] == 'doctor'
                    ? 'Dokter terverifikasi'
                    : _date(post['created_at']?.toString() ?? ''),
              ),
              trailing: post['viewer_is_author'] == true
                  ? PopupMenuButton<String>(
                      tooltip: 'Kelola cerita',
                      onSelected: (action) {
                        if (action == 'edit') _editPost(post);
                        if (action == 'delete') _deletePost(post);
                      },
                      itemBuilder: (_) => const [
                        PopupMenuItem(value: 'edit', child: Text('Ubah')),
                        PopupMenuItem(value: 'delete', child: Text('Hapus')),
                      ],
                    )
                  : null,
            ),
            if (imageUrl != null)
              Image.network(
                imageUrl,
                width: double.infinity,
                height: 240,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => const SizedBox(
                  height: 100,
                  child: Center(child: Text('Foto tidak dapat dimuat.')),
                ),
              ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                post['caption']?.toString() ?? '',
                style: const TextStyle(color: AppColors.textBody),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
              child: Row(
                children: [
                  TextButton.icon(
                    onPressed: () async {
                      try {
                        await _repo.like(post['id'] as String);
                        await _load();
                      } catch (error) {
                        _notice('Masuk untuk menyukai: $error');
                      }
                    },
                    icon: const Icon(Icons.favorite_border_rounded, size: 19),
                    label: Text('${post['likes_count'] ?? 0}'),
                  ),
                  TextButton.icon(
                    onPressed: () => _comment(post['id'] as String),
                    icon: const Icon(
                      Icons.chat_bubble_outline_rounded,
                      size: 19,
                    ),
                    label: const Text('Komentar'),
                  ),
                  const Spacer(),
                  IconButton(
                    tooltip: 'Laporkan',
                    onPressed: () => _report(post['id'] as String),
                    icon: const Icon(Icons.flag_outlined, size: 19),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }),
  ];

  List<Widget> _directory() => [
    const Text(
      'Dokter terverifikasi',
      style: TextStyle(
        fontSize: 21,
        fontWeight: FontWeight.bold,
        color: AppColors.navy900,
      ),
    ),
    const SizedBox(height: 8),
    if (_doctors.isEmpty)
      const Card(
        child: Padding(
          padding: EdgeInsets.all(20),
          child: Text('Belum ada dokter terverifikasi.'),
        ),
      ),
    ..._doctors.map(
      (doctor) => Card(
        color: Colors.white,
        child: ListTile(
          leading: const CircleAvatar(
            backgroundColor: AppColors.teal50,
            child: Icon(
              Icons.medical_services_outlined,
              color: AppColors.teal800,
            ),
          ),
          title: Text(doctor['display_name']?.toString() ?? 'Dokter'),
          subtitle: Text(doctor['specialty']?.toString() ?? ''),
          trailing: _me != null && doctor['user_id'] != _me!['user_id']
              ? TextButton(
                  onPressed: () async {
                    try {
                      await _repo.followDoctor(
                        doctor['user_id'] as String,
                        follow: doctor['viewer_is_following'] != true,
                      );
                      await _load();
                    } catch (error) {
                      _notice('Gagal mengubah ikuti: $error');
                    }
                  },
                  child: Text(
                    doctor['viewer_is_following'] == true ? 'Diikuti' : 'Ikuti',
                  ),
                )
              : const Icon(Icons.chevron_right_rounded),
          onTap: () => _openDoctor(doctor),
        ),
      ),
    ),
  ];

  List<Widget> _account() {
    final role = _me?['role']?.toString();
    if (_me == null) {
      return [
        const Card(
          child: Padding(
            padding: EdgeInsets.all(20),
            child: Text('Masuk untuk melihat jadwal dan dashboard.'),
          ),
        ),
      ];
    }
    return [
      Card(
        color: Colors.white,
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _me!['display_name']?.toString() ?? 'Akun',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy900,
                ),
              ),
              Text(
                role == 'admin'
                    ? 'Admin BantuSehat'
                    : role == 'doctor'
                    ? 'Dokter terverifikasi'
                    : role == 'doctor_applicant'
                    ? 'Calon dokter'
                    : 'Pasien',
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 12),
      Card(
        color: Colors.white,
        child: ListTile(
          leading: const Icon(Icons.edit_outlined, color: AppColors.navy800),
          title: const Text('Ubah profil komunitas'),
          subtitle: const Text('Nama tampilan dan bio publik'),
          onTap: _editProfile,
        ),
      ),
      if (role == 'patient' || role == 'doctor_applicant')
        Card(
          color: Colors.white,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Ajukan akun dokter',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                Text('Status: ${_me!['doctor_status']}'),
                const SizedBox(height: 12),
                TextField(
                  controller: _specialty,
                  maxLength: 100,
                  decoration: const InputDecoration(
                    labelText: 'Bidang praktik',
                  ),
                ),
                TextField(
                  controller: _license,
                  maxLength: 160,
                  decoration: const InputDecoration(
                    labelText: 'Referensi izin profesi',
                  ),
                ),
                TextButton.icon(
                  onPressed: _pickDoctorProof,
                  icon: const Icon(Icons.add_photo_alternate_outlined),
                  label: Text(
                    _doctorProof == null
                        ? 'Pilih foto bukti kewenangan'
                        : 'Bukti dipilih',
                  ),
                ),
                FilledButton(
                  onPressed: _applyDoctor,
                  child: const Text('Kirim untuk diverifikasi'),
                ),
              ],
            ),
          ),
        ),
      if (role == 'doctor')
        Card(
          color: Colors.white,
          child: ListTile(
            title: const Text('Jadwal dokter'),
            subtitle: const Text('Buat slot konsultasi 20 menit'),
            trailing: const Icon(Icons.add_rounded),
            onTap: _addSlot,
          ),
        ),
      if (role == 'doctor')
        ..._mySlots.map(
          (slot) => Card(
            color: Colors.white,
            child: ListTile(
              title: Text(_date(slot['starts_at']?.toString() ?? '')),
              subtitle: const Text('Jadwal tersedia · 20 menit'),
              trailing: IconButton(
                tooltip: 'Tutup jadwal',
                icon: const Icon(Icons.close_rounded),
                onPressed: () async {
                  try {
                    await _repo.closeSlot(slot['id'] as String);
                    await _load();
                    _notice('Jadwal ditutup.');
                  } catch (error) {
                    _notice('Jadwal gagal ditutup: $error');
                  }
                },
              ),
            ),
          ),
        ),
      if (_appointments.isNotEmpty) ...[
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Text(
            'Janji konsultasi',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
        ),
        ..._appointments.map((item) {
          final slot = item['doctor_slots'] as Map?;
          final status = item['status']?.toString() ?? '';
          final peerName = role == 'doctor'
              ? (item['patient_name']?.toString() ?? 'Pasien')
              : (item['doctor_name']?.toString() ?? 'Dokter');
          final note = item['note']?.toString() ?? '';
          final doctorNote = item['doctor_note']?.toString() ?? '';
          final statusText = switch (status) {
            'requested' => 'Menunggu konfirmasi',
            'confirmed' => 'Terkonfirmasi',
            'declined' => 'Ditolak dokter',
            'cancelled' => 'Dibatalkan',
            'completed' => 'Selesai',
            _ => status,
          };
          return Card(
            color: Colors.white,
            child: ListTile(
              title: Text(
                '$peerName • ${_date(slot?['starts_at']?.toString() ?? '')}',
              ),
              subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Status: $statusText'),
                  if (note.isNotEmpty) Text('Keluhan: $note'),
                  if (doctorNote.isNotEmpty)
                    Text(
                      'Catatan dokter: $doctorNote',
                      style: const TextStyle(color: AppColors.teal700),
                    ),
                ],
              ),
              trailing: role == 'doctor' && status == 'requested'
                  ? Wrap(
                      spacing: 4,
                      children: [
                        IconButton(
                          tooltip: 'Terima',
                          icon: const Icon(Icons.check_circle_outline),
                          onPressed: () async {
                            try {
                              await _repo.act(item['id'] as String, 'confirm');
                              await _load();
                            } catch (error) {
                              _notice('Gagal konfirmasi: $error');
                            }
                          },
                        ),
                        IconButton(
                          tooltip: 'Tolak',
                          icon: const Icon(Icons.cancel_outlined),
                          onPressed: () async {
                            try {
                              await _repo.act(item['id'] as String, 'decline');
                              await _load();
                            } catch (error) {
                              _notice('Gagal menolak: $error');
                            }
                          },
                        ),
                      ],
                    )
                  : status == 'confirmed' || status == 'requested'
                  ? Wrap(
                      children: [
                        if (status == 'confirmed')
                          IconButton(
                            tooltip: 'Masuk video',
                            icon: const Icon(Icons.video_call_rounded),
                            onPressed: () => Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => ConsultationVideoScreen(
                                  appState: widget.appState,
                                  appointmentId: item['id'] as String,
                                ),
                              ),
                            ),
                          ),
                        if (role == 'doctor' && status == 'confirmed')
                          IconButton(
                            tooltip: 'Tandai selesai',
                            icon: const Icon(Icons.task_alt_rounded),
                            onPressed: () async {
                              try {
                                await _repo.act(
                                  item['id'] as String,
                                  'complete',
                                );
                                await _load();
                                _notice('Konsultasi ditandai selesai.');
                              } catch (error) {
                                _notice('Gagal menyelesaikan: $error');
                              }
                            },
                          ),
                        IconButton(
                          tooltip: 'Batalkan janji',
                          icon: const Icon(Icons.event_busy_outlined),
                          onPressed: () async {
                            try {
                              await _repo.act(item['id'] as String, 'cancel');
                              await _load();
                              _notice('Janji dibatalkan.');
                            } catch (error) {
                              _notice('Janji gagal dibatalkan: $error');
                            }
                          },
                        ),
                      ],
                    )
                  : null,
            ),
          );
        }),
      ],
      if (role == 'admin') ...[
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Text(
            'Pengajuan dokter',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
        ),
        ..._applications.map(
          (item) => Card(
            color: Colors.white,
            child: Column(
              children: [
                ListTile(
                  title: Text(item['display_name']?.toString() ?? ''),
                  subtitle: Text(
                    '${item['specialty']} · ${item['license_reference']}',
                  ),
                ),
                TextButton(
                  onPressed: () => _showDoctorProof(item['user_id'] as String),
                  child: const Text('Lihat bukti privat'),
                ),
                Row(
                  children: [
                    TextButton(
                      onPressed: () => _reviewDoctor(item, true),
                      child: const Text('Setujui'),
                    ),
                    TextButton(
                      onPressed: () => _reviewDoctor(item, false),
                      child: const Text('Tolak'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Text(
            'Laporan komunitas',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
        ),
        ..._reports.map(
          (item) => Card(
            color: Colors.white,
            child: Column(
              children: [
                ListTile(
                  title: Text(item['reason']?.toString() ?? 'Laporan'),
                  subtitle: Text(
                    item['post_caption']?.toString() ??
                        'Posting tidak tersedia',
                  ),
                ),
                Row(
                  children: [
                    TextButton(
                      onPressed: () async {
                        await _repo.reviewReport(item['id'] as String, true);
                        await _load();
                      },
                      child: const Text('Sembunyikan'),
                    ),
                    TextButton(
                      onPressed: () async {
                        await _repo.reviewReport(item['id'] as String, false);
                        await _load();
                      },
                      child: const Text('Abaikan'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    ];
  }
}
