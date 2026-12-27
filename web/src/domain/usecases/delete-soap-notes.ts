import type { ISoapDeleteRepository } from '../repositories/soap-delete-repository';

export class DeleteSoapNotesUseCase {
  constructor(private readonly repository: ISoapDeleteRepository) {}

  deleteRecord(recordId: string): Promise<void> {
    if (!recordId.trim()) throw new Error('Catatan tidak valid.');
    return this.repository.deleteRecord(recordId);
  }

  deleteGroup(groupId: string): Promise<void> {
    if (!groupId.trim()) throw new Error('Grup tidak valid.');
    return this.repository.deleteGroup(groupId);
  }
}
