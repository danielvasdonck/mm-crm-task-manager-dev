import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/create-contacts.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureClientExists(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client) {
      throw new NotFoundException(`Client with id "${clientId}" not found`);
    }
    return client;
  }

  async findAllByClient(clientId: string) {
    await this.ensureClientExists(clientId);
    return this.prisma.contact.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(clientId: string, dto: CreateContactDto) {
    await this.ensureClientExists(clientId);

    if (dto.isPrimary) {
      await this.prisma.contact.updateMany({
        where: { clientId },
        data: { isPrimary: false },
      });
    }

    return this.prisma.contact.create({
      data: { ...dto, clientId },
    });
  }

  async findOne(id: string) {
    const contact = await this.prisma.contact.findUnique({ where: { id } });
    if (!contact) {
      throw new NotFoundException(`Contact with id "${id}" not found`);
    }
    return contact;
  }

  async update(id: string, dto: UpdateContactDto) {
    const contact = await this.findOne(id);

    if (dto.isPrimary) {
      await this.prisma.contact.updateMany({
        where: { clientId: contact.clientId },
        data: { isPrimary: false },
      });
    }

    return this.prisma.contact.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.contact.delete({ where: { id } });
  }
}
