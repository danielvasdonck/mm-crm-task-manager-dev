import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contacts.dto';

@Controller('clients/:clientId/contacts')
export class ClientContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  @RequirePermissions(Permission.CONTACTS_READ)
  findAll(@Param('clientId') clientId: string) {
    return this.contactsService.findAllByClient(clientId);
  }

  @Post()
  @RequirePermissions(Permission.CONTACTS_WRITE)
  create(@Param('clientId') clientId: string, @Body() dto: CreateContactDto) {
    return this.contactsService.create(clientId, dto);
  }
}
