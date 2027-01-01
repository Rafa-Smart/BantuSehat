import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/doctor_credentials.dart';
import 'admin_panel_widgets.dart';
import 'admin_pill_tabs.dart';

/// Tab "Verifikasi Dokter": filter Menunggu/Ditolak dan aksi cek KKI, setujui, tolak, atau lihat bukti.
class AdminApplicationsTab extends StatelessWidget {
  final List<AdminApplicationEntity> shown;
  final int pendingCount;
  final int rejectedCount;
  final String filter;
  final ValueChanged<String> onFilter;
  final ValueChanged<String> onViewProof;
  final void Function(String userId, {required bool approve, String note})
  onReview;

  const AdminApplicationsTab({
    super.key,
    required this.shown,
    required this.pendingCount,
    required this.rejectedCount,
    required this.filter,
    required this.onFilter,
    required this.onViewProof,
    required this.onReview,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AdminPillTabs(
          compact: true,
          tabs: [
            AdminPillTab('Menunggu', count: pendingCount),
            AdminPillTab('Ditolak', count: rejectedCount),
          ],
          selected: filter == 'rejected' ? 1 : 0,
          onSelect: (i) => onFilter(i == 1 ? 'rejected' : 'pending'),
        ),
        const SizedBox(height: 10),
        if (shown.isEmpty)
          const AdminEmptyCard('Tidak ada pengajuan pada kategori ini.')
        else
          for (final app in shown)
            _ApplicationCard(
              key: ValueKey(app.member.userId),
              app: app,
              onViewProof: onViewProof,
              onReview: onReview,
            ),
      ],
    );
  }
}

class _ApplicationCard extends StatefulWidget {
  const _ApplicationCard({
    super.key,
    required this.app,
    required this.onViewProof,
    required this.onReview,
  });

  final AdminApplicationEntity app;
  final ValueChanged<String> onViewProof;
  final void Function(String userId, {required bool approve, String note})
  onReview;

  @override
  State<_ApplicationCard> createState() => _ApplicationCardState();
}

class _ApplicationCardState extends State<_ApplicationCard> {
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _openKki() async {
    final opened = await launchUrl(
      Uri.parse(kkiCheckUrl),
      mode: LaunchMode.externalApplication,
    );
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tidak dapat membuka situs KKI.')),
      );
    }
  }

  Future<void> _copyLicense() async {
    await Clipboard.setData(
      ClipboardData(
        text: parseLicenseReference(widget.app.licenseReference).str,
      ),
    );
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Nomor STR disalin.')));
  }

  void _review({required bool approve}) {
    final note = _note.text.trim();
    // Sama dengan web: alasan penolakan wajib minimal 5 karakter.
    if (!approve && note.length < 5) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Sertakan alasan penolakan minimal 5 karakter.'),
        ),
      );
      return;
    }
    widget.onReview(widget.app.member.userId, approve: approve, note: note);
  }

  Widget _detail(String label, String value, {Widget? trailing}) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(width: 96, child: Text(label, style: AppTypography.caption)),
        Expanded(child: Text(value, style: AppTypography.bodySmall)),
        if (trailing != null) ...[const SizedBox(width: 8), trailing],
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final app = widget.app;
    final m = app.member;
    final legalName = m.legalName.isNotEmpty ? m.legalName : m.displayName;
    final license = parseLicenseReference(app.licenseReference);
    return AdminItemCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(legalName, style: AppTypography.titleMedium),
          if (m.legalName.isNotEmpty && m.legalName != m.displayName)
            Text('Nama akun: ${m.displayName}', style: AppTypography.caption),
          const SizedBox(height: 4),
          Text(
            app.hasProof ? 'Bukti tersedia' : 'Belum unggah bukti',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 10),
          _detail('Jenis profesi', professionTypeLabel(m.professionType)),
          _detail(
            'Profesi',
            m.specialty?.isNotEmpty == true ? m.specialty! : '-',
          ),
          _detail(
            'Nomor STR',
            license.str.isNotEmpty ? license.str : 'Tidak dicantumkan',
            trailing: license.str.isNotEmpty
                ? TextButton.icon(
                    onPressed: _copyLicense,
                    style: TextButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    icon: const Icon(Icons.copy_rounded, size: 14),
                    label: const Text('Salin'),
                  )
                : null,
          ),
          _detail('Nomor SIP', license.sip.isNotEmpty ? license.sip : '-'),
          if (app.updatedAt != null)
            _detail(
              m.doctorStatus == 'rejected' ? 'Ditolak pada' : 'Diajukan pada',
              formatDateTimeId(app.updatedAt),
            ),
          if (license.str.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text(
                'Dokter hanya mencantumkan SIP. KKI hanya bisa mencari lewat nomor STR, '
                'jadi minta dokter melengkapi STR (tolak dengan catatan, lalu dokter bisa mengajukan ulang).',
                style: AppTypography.caption,
              ),
            ),
          const SizedBox(height: 4),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              FilledButton.icon(
                onPressed: _openKki,
                icon: const Icon(Icons.open_in_new_rounded, size: 16),
                label: const Text('Cek validitas di KKI'),
              ),
              if (app.hasProof)
                OutlinedButton(
                  onPressed: () => widget.onViewProof(m.userId),
                  child: const Text('Lihat Bukti'),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Di situs KKI pilih jenis profesi di atas, tipe pencarian "No STR", '
            'tempel nomor STR yang disalin, lalu cocokkan nama dan profesi dengan foto bukti.',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _note,
            maxLength: 500,
            minLines: 2,
            maxLines: 4,
            decoration: const InputDecoration(
              labelText: 'Catatan verifikasi',
              helperText: 'Wajib diisi minimal 5 karakter bila ditolak.',
              helperMaxLines: 2,
            ),
          ),
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  onPressed: app.hasProof ? () => _review(approve: true) : null,
                  child: const Text('Setujui'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  onPressed: () => _review(approve: false),
                  child: const Text('Tolak'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
