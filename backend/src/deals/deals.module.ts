import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { TimelineModule } from '../timeline/timeline.module';
import { DealsService } from './deals.service';
import { DealsController } from './deals.controller';

@Module({
  imports: [ClientsModule, TimelineModule],
  controllers: [DealsController],
  providers: [DealsService],
})
export class DealsModule {}
