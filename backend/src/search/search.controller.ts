import { Controller, Get, Query } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @RequirePermissions(Permission.LEADS_READ)
  global(@Query('q') q?: string) {
    return this.search.search(q ?? '');
  }
}
