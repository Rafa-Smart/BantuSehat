import type { SoapGroupList, SoapGroupTarget } from '../entities/soap-group';

export interface ISoapGroupRepository {
  listGroups(): Promise<SoapGroupList>;
  createGroup(name: string): Promise<{ id: string; name: string }>;
  renameGroup(groupId: string, name: string): Promise<void>;
  renameRecord(recordId: string, title: string): Promise<void>;
  moveRecord(recordId: string, target: SoapGroupTarget): Promise<void>;
}
