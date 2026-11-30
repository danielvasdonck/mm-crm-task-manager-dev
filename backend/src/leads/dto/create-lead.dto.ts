import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateLeadDto {
  @IsString() @MinLength(1) @MaxLength(200) companyName: string;
  @IsString() @MinLength(1) @MaxLength(200) contactName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string;
  @ValidateIf((o: CreateLeadDto) => !!o.website?.trim())
  @IsUrl({}, { message: 'website must be a valid URL' })
  website?: string;
  @IsOptional() @IsString() @MaxLength(100) source?: string;
  @IsOptional() @IsString() @MaxLength(16000) summary?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) leadScore?: number;
}