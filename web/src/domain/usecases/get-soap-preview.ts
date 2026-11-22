import type { SoapRecord } from '../entities/soap';
import type { ISoapRepository, SoapPreviewQuery } from '../repositories/soap-repository';

export class GetSoapPreviewUseCase {
  constructor(private readonly repository: ISoapRepository) {}

  async execute(query?: SoapPreviewQuery): Promise<SoapRecord> {
    if (query) {
      const { latitude, longitude } = query;
      const hasLat = typeof latitude === 'number';
      const hasLng = typeof longitude === 'number';

      if (hasLat !== hasLng) {
        throw new Error('Koordinat latitude dan longitude harus dikirim bersamaan.');
      }

      if (hasLat && (isNaN(latitude!) || latitude! < -90 || latitude! > 90)) {
        throw new Error('Koordinat latitude tidak valid (-90 hingga 90).');
      }

      if (hasLng && (isNaN(longitude!) || longitude! < -180 || longitude! > 180)) {
        throw new Error('Koordinat longitude tidak valid (-180 hingga 180).');
      }
    }

    return this.repository.getSoapPreview(query);
  }
}
