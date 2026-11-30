import { Module } from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { ClientContactsController } from './client-contacts.controller';

@Module({
  controllers: [ClientContactsController, ContactsController],
  providers: [ContactsService],
})
export class ContactsModule {}