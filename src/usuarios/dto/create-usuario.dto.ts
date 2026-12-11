import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { RolUsuario } from '../../generated/prisma/enums.js';

export class CreateUsuarioDto {
  @ApiProperty({ example: 'Nallely Zurita' })
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  nombre: string;

  @ApiProperty({ example: 'nallely@aitec.edu.ec' })
  @IsEmail({}, { message: 'El correo no tiene un formato valido' })
  @MaxLength(160)
  email: string;

  @ApiPropertyOptional({ enum: RolUsuario, default: RolUsuario.ESTUDIANTE })
  @IsOptional()
  @IsEnum(RolUsuario)
  rol?: RolUsuario;
}
