import { Global, Module, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLog } from '../database/entities';

@Injectable()
export class AuditService {
  constructor(private db: DataSource) {}
  /** Pass the transaction manager so the log commits with the change. */
  log(m: EntityManager, actorId: string, action: string, target: string) {
    return m.insert(AuditLog, { actorId, action, target });
  }
  latest() {
    return this.db.getRepository(AuditLog).find({ order: { createdAt: 'DESC' }, take: 100 });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
