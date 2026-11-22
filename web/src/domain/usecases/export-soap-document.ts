import type { ExportedDocument } from '../entities/soap';
import type { ISoapRepository, SoapExportQuery } from '../repositories/soap-repository';

export class ExportSoapDocumentUseCase {
  constructor(private readonly repository: ISoapRepository) {}

  async execute(query: SoapExportQuery): Promise<ExportedDocument> {
    const trimmedId = query.recordId?.trim();
    if (!trimmedId) {
      throw new Error('ID rekam medis tidak boleh kosong untuk ekspor dokumen.');
    }

    const format = query.format ?? 'html';
    if (format !== 'html') {
      throw new Error('Format ekspor yang didukung saat ini adalah HTML.');
    }

    return this.repository.exportSoapDocument({
      recordId: trimmedId,
      format,
    });
  }
}
