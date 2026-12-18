import type { SoapGroupTarget } from '../entities/soap-group';
import type { ISoapGroupRepository } from '../repositories/soap-group-repository';
import {
  normalizeSoapLabel,
  validateSoapGroupName,
  validateSoapRecordTitle,
} from '../soap/soap-group-rules';

/** Validasi di sisi domain sebelum permintaan dikirim. Server tetap memvalidasi ulang. */
export class ManageSoapGroupsUseCase {
  constructor(private readonly groups: ISoapGroupRepository) {}

  listGroups() {
    return this.groups.listGroups();
  }

  async createGroup(name: string): Promise<{ id: string; name: string }> {
    const error = validateSoapGroupName(name);
    if (error) throw new Error(error);
    return this.groups.createGroup(normalizeSoapLabel(name));
  }

  async renameGroup(groupId: string, name: string): Promise<void> {
    const error = validateSoapGroupName(name);
    if (error) throw new Error(error);
    await this.groups.renameGroup(groupId, normalizeSoapLabel(name));
  }

  async renameRecord(recordId: string, title: string): Promise<void> {
    const error = validateSoapRecordTitle(title);
    if (error) throw new Error(error);
    await this.groups.renameRecord(recordId, normalizeSoapLabel(title));
  }

  async moveRecord(recordId: string, target: SoapGroupTarget): Promise<void> {
    if (target.kind === 'new') {
      const error = validateSoapGroupName(target.name);
      if (error) throw new Error(error);
      await this.groups.moveRecord(recordId, { kind: 'new', name: normalizeSoapLabel(target.name) });
      return;
    }
    await this.groups.moveRecord(recordId, target);
  }
}
