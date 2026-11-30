import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { canAssignRole, canManageUser } from '../auth/role-policy';
import { serializePublicUser } from '../auth/serialize-user';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private toPublic(user: User) {
    return serializePublicUser(user);
  }

  findAll() {
    return this.prisma.user
      .findMany({ orderBy: { createdAt: 'desc' } })
      .then((users) => users.map((user) => this.toPublic(user)));
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }
    return this.toPublic(user);
  }

  async create(actorRole: UserRole, dto: CreateUserDto) {
    if (!canAssignRole(actorRole, dto.role)) {
      throw new ForbiddenException('You cannot assign this role');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email.toLowerCase(),
          name: dto.name,
          role: dto.role,
          passwordHash,
        },
      });
      return this.toPublic(user);
    } catch {
      throw new BadRequestException('Email already in use');
    }
  }

  async update(
    actorId: string,
    actorRole: UserRole,
    id: string,
    dto: UpdateUserDto,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (!canManageUser(actorRole, user.role)) {
      throw new ForbiddenException('You cannot manage this user');
    }

    if (dto.isActive === false && user.id === actorId) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    if (dto.isActive === false && user.role === UserRole.SUPER_ADMIN) {
      const superAdminCount = await this.prisma.user.count({
        where: { role: UserRole.SUPER_ADMIN, isActive: true },
      });
      if (superAdminCount <= 1) {
        throw new BadRequestException(
          'Cannot deactivate the last active super admin',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name,
        email: dto.email?.toLowerCase(),
        isActive: dto.isActive,
      },
    });
    return this.toPublic(updated);
  }

  async updateRole(
    actorId: string,
    actorRole: UserRole,
    id: string,
    dto: UpdateUserRoleDto,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (!canAssignRole(actorRole, dto.role)) {
      throw new ForbiddenException('You cannot assign this role');
    }

    if (!canManageUser(actorRole, user.role)) {
      throw new ForbiddenException('You cannot manage this user');
    }

    if (
      user.role === UserRole.SUPER_ADMIN &&
      dto.role !== UserRole.SUPER_ADMIN
    ) {
      const superAdminCount = await this.prisma.user.count({
        where: { role: UserRole.SUPER_ADMIN, isActive: true },
      });
      if (superAdminCount <= 1) {
        throw new BadRequestException(
          'Cannot demote the last active super admin',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { role: dto.role },
    });
    return this.toPublic(updated);
  }

  async remove(actorId: string, actorRole: UserRole, id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (user.id === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    if (!canManageUser(actorRole, user.role)) {
      throw new ForbiddenException('You cannot delete this user');
    }

    if (user.role === UserRole.SUPER_ADMIN) {
      const superAdminCount = await this.prisma.user.count({
        where: { role: UserRole.SUPER_ADMIN, isActive: true },
      });
      if (superAdminCount <= 1) {
        throw new BadRequestException('Cannot delete the last super admin');
      }
    }

    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
  }

  findAssignable(actorRole: UserRole) {
    const roleFilter =
      actorRole === UserRole.SUPER_ADMIN
        ? { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.USER] }
        : actorRole === UserRole.ADMIN
          ? { in: [UserRole.ADMIN, UserRole.USER] } // was: UserRole.USER
          : null;

    if (!roleFilter) return [];

    return this.prisma.user
      .findMany({
        where: { isActive: true, role: roleFilter },
        orderBy: { name: 'asc' },
      })
      .then((users) => users.map((user) => this.toPublic(user)));
  }
}
