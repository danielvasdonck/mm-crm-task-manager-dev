import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { DealsService } from './deals.service';
import { CreateDealDto } from './dto/create-deal.dto';
import { UpdateDealDto } from './dto/update-deal.dto';

type AuthRequest = {
  user: { userId: string; role: UserRole };
};

@Controller('deals')
export class DealsController {
  constructor(private readonly dealsService: DealsService) {}

  @Get()
  @RequirePermissions(Permission.DEALS_READ)
  findAll() {
    return this.dealsService.findAll();
  }

  @Get(':id')
  @RequirePermissions(Permission.DEALS_READ)
  findOne(@Param('id') id: string) {
    return this.dealsService.findOne(id);
  }

  @Post()
  @RequirePermissions(Permission.DEALS_WRITE)
  create(@Req() req: AuthRequest, @Body() dto: CreateDealDto) {
    return this.dealsService.create(dto, req.user.userId);
  }

  @Patch(':id')
  @RequirePermissions(Permission.DEALS_WRITE)
  update(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateDealDto,
  ) {
    return this.dealsService.update(id, dto, req.user.userId);
  }

  @Delete(':id')
  @RequirePermissions(Permission.DEALS_DELETE)
  remove(@Param('id') id: string) {
    return this.dealsService.remove(id);
  }
}