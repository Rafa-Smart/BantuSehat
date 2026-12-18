import type { SoapGroupList, SoapGroupTarget } from '@/domain/entities/soap-group';
import type { ISoapGroupRepository } from '@/domain/repositories/soap-group-repository';
import {
  fetchSoapGroups,
  patchSoapGroup,
  patchSoapRecordTitle,
  postSoapGroup,
  putSoapRecordGroup,
} from './soap-group-client';
import { parseSoapGroupList } from './soap-group-mappers';

function targetBody(target: SoapGroupTarget): { group_id?: string; new_group_name?: string } {
  if (target.kind === 'existing') return { group_id: target.groupId };
  if (target.kind === 'new') return { new_group_name: target.name };
  return {};
}

export class SoapGroupRepositoryImpl implements ISoapGroupRepository {
  async listGroups(): Promise<SoapGroupList> {
    return parseSoapGroupList(await fetchSoapGroups());
  }

  async createGroup(name: string): Promise<{ id: string; name: string }> {
    const raw = (await postSoapGroup(name)) as { id?: unknown; name?: unknown };
    return { id: String(raw.id ?? ''), name: String(raw.name ?? name) };
  }

  renameGroup(groupId: string, name: string): Promise<void> {
    return patchSoapGroup(groupId, name);
  }

  renameRecord(recordId: string, title: string): Promise<void> {
    return patchSoapRecordTitle(recordId, title);
  }

  async moveRecord(recordId: string, target: SoapGroupTarget): Promise<void> {
    await putSoapRecordGroup(recordId, targetBody(target));
  }
}
