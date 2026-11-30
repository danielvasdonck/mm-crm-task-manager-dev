import { Body, Controller, Delete, Param, Patch } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ContactsService } from './contacts.service';
import { UpdateContactDto } from './dto/update-contact.dto';

@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Patch(':id')
  @RequirePermissions(Permission.CONTACTS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateContactDto) {
    return this.contactsService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.CONTACTS_DELETE)
  remove(@Param('id') id: string) {
    return this.contactsService.remove(id);
  }
}
